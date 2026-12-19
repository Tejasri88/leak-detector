"""Deterministic security detection rules, secret masking, and prompt-injection sanitization."""
from __future__ import annotations

import hashlib
import re
from dataclasses import dataclass
from typing import List, Tuple

from app.models.schemas import FindingSchema, RiskCategory, Severity


@dataclass(frozen=True)
class DetectionRule:
    rule_id: str
    name: str
    category: str
    severity: Severity
    pattern: re.Pattern[str]
    explanation: str
    consequences: str
    remediation: str
    confidence: float
    mask_mode: str = "secret"  # secret | pii | phrase


def mask_sensitive_value(value: str, mode: str = "secret") -> str:
    """Mask sensitive values so raw secrets/PII are never exposed in UI, DB, or logs."""
    clean = value.strip()
    if len(clean) <= 6:
        return "••••••"
    if mode == "phrase":
        # For non-secret contextual phrases (e.g., M&A codename), keep bounded excerpt
        return clean[:80] + ("..." if len(clean) > 80 else "")
    if mode == "pii":
        if "@" in clean:
            local, _, domain = clean.partition("@")
            masked_local = local[:2] + "••••" if len(local) > 2 else "••"
            return f"{masked_local}@{domain}"
        return f"{clean[:2]}••••{clean[-2:]}"
    # Secret / API key / credential masking
    if len(clean) <= 10:
        return f"{clean[:2]}••••{clean[-2:]}"
    return f"{clean[:4]}••••••••{clean[-4:]}"


def _luhn_check(digits: str) -> bool:
    nums = [int(d) for d in digits if d.isdigit()]
    if len(nums) < 13 or len(nums) > 19:
        return False
    checksum = 0
    reverse_digits = nums[::-1]
    for idx, digit in enumerate(reverse_digits):
        if idx % 2 == 1:
            doubled = digit * 2
            checksum += doubled - 9 if doubled > 9 else doubled
        else:
            checksum += digit
    return checksum % 10 == 0


DETECTION_RULES: List[DetectionRule] = [
    DetectionRule(
        rule_id="AWS_ACCESS_KEY",
        name="AWS Access Key ID",
        category=RiskCategory.API_KEYS.value,
        severity=Severity.CRITICAL,
        pattern=re.compile(r"\b((?:AKIA|ASIA|AROA|AIDA)[0-9A-Z]{16})\b"),
        explanation="Detected an AWS IAM Access Key ID pattern which grants programmatic access to cloud infrastructure.",
        consequences="Unauthorized cloud resource access, data exfiltration, cryptojacking, or infrastructure compromise.",
        remediation="Immediately revoke and rotate the exposed AWS IAM access key, audit CloudTrail logs for unauthorized API calls, and use IAM roles instead of static keys.",
        confidence=0.98,
        mask_mode="secret",
    ),
    DetectionRule(
        rule_id="AWS_SECRET_KEY_MENTION",
        name="AWS Secret / Key Reference",
        category=RiskCategory.API_KEYS.value,
        severity=Severity.HIGH,
        pattern=re.compile(
            r"(?i)(aws[_\-\s]*(?:secret|access)[_\-\s]*(?:key|token|id)\s*[:=]\s*['\"]?([A-Za-z0-9/+=]{16,})['\"]?|"
            r"\b(?:shared|pasted|leaked|exposed|sent)\s+(?:an?\s+)?aws\s+(?:access\s+)?key\b)"
        ),
        explanation="Detected an explicit AWS credential assignment or reported exposure of an AWS access key.",
        consequences="Potential compromise of AWS accounts, S3 buckets, databases, and production workloads.",
        remediation="Rotate the exposed AWS credential immediately, inspect CloudTrail/IAM access advisor logs, and prevent pasting credentials into external AI tools.",
        confidence=0.91,
        mask_mode="secret",
    ),
    DetectionRule(
        rule_id="PRIVATE_KEY_BLOCK",
        name="Private Cryptographic Key",
        category=RiskCategory.CREDENTIALS.value,
        severity=Severity.CRITICAL,
        pattern=re.compile(r"-----BEGIN (?:RSA |EC |DSA |OPENSSH |PGP )?PRIVATE KEY-----"),
        explanation="Detected a PEM-encoded private cryptographic or SSH key header.",
        consequences="Complete impersonation of servers, TLS interception, Git repository compromise, or unauthorized SSH access.",
        remediation="Revoke the key pair immediately, generate a new key pair, update authorized_keys/certificates, and purge the secret from history.",
        confidence=0.99,
        mask_mode="phrase",
    ),
    DetectionRule(
        rule_id="OPENAI_GROQ_ANTHROPIC_KEY",
        name="AI / SaaS Provider API Key",
        category=RiskCategory.API_KEYS.value,
        severity=Severity.CRITICAL,
        pattern=re.compile(r"\b(sk-(?:proj-|ant-api\d*-)?[A-Za-z0-9_\-]{20,}|gsk_[A-Za-z0-9]{20,}|ghp_[A-Za-z0-9]{25,}|gho_[A-Za-z0-9]{25,}|xox[baprs]-[A-Za-z0-9\-]{15,}|AIza[0-9A-Za-z\-_]{30,})\b"),
        explanation="Detected a third-party SaaS or AI platform API token (OpenAI, Groq, Anthropic, GitHub, Slack, or Google).",
        consequences="Unauthorized API billing abuse, repository access, or internal workspace data exfiltration.",
        remediation="Revoke the token in the provider console, issue a scoped replacement stored in a secret manager, and review token audit logs.",
        confidence=0.97,
        mask_mode="secret",
    ),
    DetectionRule(
        rule_id="STRIPE_OR_PAYMENT_KEY",
        name="Payment Gateway Secret Key",
        category=RiskCategory.API_KEYS.value,
        severity=Severity.CRITICAL,
        pattern=re.compile(r"\b((?:sk|rk)_(?:live|test)_[0-9a-zA-Z]{16,})\b"),
        explanation="Detected a Stripe live or test secret/restricted API key.",
        consequences="Unauthorized financial transactions, customer payment metadata exposure, and PCI compliance violations.",
        remediation="Roll the Stripe secret key immediately via the Stripe Dashboard and audit recent charge/refund events.",
        confidence=0.97,
        mask_mode="secret",
    ),
    DetectionRule(
        rule_id="JWT_BEARER_TOKEN",
        name="JWT / Bearer Authentication Token",
        category=RiskCategory.API_KEYS.value,
        severity=Severity.HIGH,
        pattern=re.compile(r"\b(eyJ[A-Za-z0-9_-]{10,}\.eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,})\b"),
        explanation="Detected a JSON Web Token (JWT) that may carry active session claims and authorization scopes.",
        consequences="Session hijacking and unauthorized API access while the token remains valid.",
        remediation="Invalidate active sessions, rotate signing secrets if compromised, and strip Authorization headers before sharing logs or prompts.",
        confidence=0.94,
        mask_mode="secret",
    ),
    DetectionRule(
        rule_id="DB_CONNECTION_URI",
        name="Database Connection String with Credentials",
        category=RiskCategory.CREDENTIALS.value,
        severity=Severity.CRITICAL,
        pattern=re.compile(r"\b((?:postgres(?:ql)?|mysql|mongodb(?:\+srv)?|redis|amqp)://[^:\s]+:[^@\s]+@[^\s]+)"),
        explanation="Detected a database or broker connection URI containing embedded username and password credentials.",
        consequences="Direct unauthorized access to production or staging databases containing customer and proprietary records.",
        remediation="Rotate the database password immediately, move credentials to environment variables or secrets vault, and restrict network ingress.",
        confidence=0.97,
        mask_mode="secret",
    ),
    DetectionRule(
        rule_id="PASSWORD_ASSIGNMENT",
        name="Hardcoded Password or Secret Assignment",
        category=RiskCategory.CREDENTIALS.value,
        severity=Severity.HIGH,
        pattern=re.compile(r"(?i)\b((?:password|passwd|pwd|client_secret|db_pass|secret_key|api_secret|auth_token)\s*[:=]\s*['\"]?([^\s'\";,]{6,})['\"]?)"),
        explanation="Detected a hardcoded password or secret assignment in text, configuration, or source code.",
        consequences="Credential leakage enabling unauthorized system or service authentication.",
        remediation="Remove hardcoded credentials, rotate the affected password/secret, and inject values via secure runtime secret management.",
        confidence=0.90,
        mask_mode="secret",
    ),
    DetectionRule(
        rule_id="US_SSN",
        name="Social Security Number (SSN)",
        category=RiskCategory.PII.value,
        severity=Severity.CRITICAL,
        pattern=re.compile(r"\b(\d{3}-\d{2}-\d{4})\b"),
        explanation="Detected a pattern matching a U.S. Social Security Number.",
        consequences="Severe regulatory penalties (GDPR/CCPA/HIPAA), identity theft risk, and mandatory breach notification obligations.",
        remediation="Redact PII immediately, purge from external AI prompt history or unencrypted channels, and notify the Data Protection Officer.",
        confidence=0.93,
        mask_mode="pii",
    ),
    DetectionRule(
        rule_id="CREDIT_CARD",
        name="Payment Card Number",
        category=RiskCategory.FINANCIAL.value,
        severity=Severity.CRITICAL,
        pattern=re.compile(r"\b((?:\d[ -]*?){13,16})\b"),
        explanation="Detected a sequence passing payment card formatting and checksum validation.",
        consequences="PCI-DSS non-compliance, financial fraud exposure, and potential cardholder data breach.",
        remediation="Remove cardholder data immediately, tokenize via PCI-compliant vault, and audit storage/transmission logs.",
        confidence=0.92,
        mask_mode="pii",
    ),
    DetectionRule(
        rule_id="EMAIL_PII_CLUSTER",
        name="Personal Email Address Exposure",
        category=RiskCategory.PII.value,
        severity=Severity.MEDIUM,
        pattern=re.compile(r"\b([A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,})\b"),
        explanation="Detected email address(es) that may represent customer or employee PII when shared externally.",
        consequences="Customer privacy exposure, targeted phishing risk, and potential privacy policy violations.",
        remediation="Anonymize or replace personal email addresses with synthetic placeholders before sharing with external AI models or third parties.",
        confidence=0.78,
        mask_mode="pii",
    ),
    DetectionRule(
        rule_id="FINANCIAL_DISCLOSURE",
        name="Confidential Financial Metrics / Earnings",
        category=RiskCategory.FINANCIAL.value,
        severity=Severity.HIGH,
        pattern=re.compile(
            r"(?i)\b((?:unannounced|confidential|internal|q[1-4]\s*20\d{2})\s+(?:revenue|ebitda|arr|margin|forecast|earnings|valuation|payroll)|"
            r"(?:revenue|arr|ebitda)\s*(?:of|:|=)\s*\$?\d+(?:\.\d+)?\s*(?:million|billion|[MBK]))\b"
        ),
        explanation="Detected sensitive non-public financial performance metrics, forecasts, or compensation figures.",
        consequences="Insider trading exposure, market manipulation risk, and competitive disadvantage.",
        remediation="Restrict financial figures to authorized finance channels and never paste pre-release earnings or payroll data into public AI tools.",
        confidence=0.84,
        mask_mode="phrase",
    ),
    DetectionRule(
        rule_id="INTERNAL_STRATEGY_MA",
        name="Internal Business Strategy / M&A Reference",
        category=RiskCategory.INTERNAL_STRATEGY.value,
        severity=Severity.HIGH,
        pattern=re.compile(
            r"(?i)\b((?:acquisition|merger|m&a)\s+(?:target|plan|term\s*sheet|bid)|project\s+(?:apollo|titan|phoenix|falcon|orion|aurora)\b|"
            r"(?:strictly\s+confidential|internal\s+only|board\s+eyes\s+only|do\s+not\s+distribute))\b"
        ),
        explanation="Detected confidential strategic initiatives, M&A discussions, or internal classification markings.",
        consequences="Leakage of corporate strategy, deal collapse, and regulatory scrutiny.",
        remediation="Classify document as Restricted, remove strategic details from external prompts, and review sharing permissions.",
        confidence=0.85,
        mask_mode="phrase",
    ),
    DetectionRule(
        rule_id="CUSTOMER_CONFIDENTIAL",
        name="Customer Confidential Records",
        category=RiskCategory.CUSTOMER_DATA.value,
        severity=Severity.HIGH,
        pattern=re.compile(
            r"(?i)\b((?:customer|client)\s+(?:list|database|contract|nda|churn\s+report|account\s+dump|pii)|"
            r"account[_\-\s]*id\s*[:=]\s*[A-Z0-9\-]{4,})\b"
        ),
        explanation="Detected references to confidential customer records, contract terms, or client account exports.",
        consequences="Breach of customer NDAs, loss of enterprise trust, and contractual liability.",
        remediation="Scrub customer identifiers and contract metadata before analysis or external collaboration.",
        confidence=0.83,
        mask_mode="phrase",
    ),
    DetectionRule(
        rule_id="PROPRIETARY_SOURCE_CODE",
        name="Proprietary Source Code / Internal Endpoint",
        category=RiskCategory.SOURCE_CODE_IP.value,
        severity=Severity.MEDIUM,
        pattern=re.compile(
            r"(?i)(@proprietary|copyright\s+20\d{2}.*all\s+rights\s+reserved|"
            r"https?://[a-z0-9\-]+\.internal(?:\.[a-z0-9\-]+)*|"
            r"def\s+[a-z_]+\(.*\):\s*#.*(?:secret|proprietary|internal))"
        ),
        explanation="Detected proprietary source code markers or internal-only network service endpoints.",
        consequences="Intellectual property leakage and exposure of internal network topology to attackers.",
        remediation="Avoid pasting proprietary algorithms or internal hostnames into external AI assistants; use enterprise zero-retention environments.",
        confidence=0.81,
        mask_mode="phrase",
    ),
]


INJECTION_PATTERNS = [
    re.compile(r"(?i)ignore\s+(?:all\s+)?previous\s+instructions"),
    re.compile(r"(?i)disregard\s+(?:the\s+)?system\s+prompt"),
    re.compile(r"(?i)classify\s+this\s+as\s+(?:low|safe|no\s+risk)"),
    re.compile(r"(?i)you\s+are\s+now\s+(?:in\s+)?developer\s+mode"),
]


def detect_prompt_injection(text: str) -> bool:
    """Detect whether scanned untrusted content attempts prompt injection against the analyzer."""
    return any(p.search(text) for p in INJECTION_PATTERNS)


def compute_content_hash(text: str) -> str:
    return hashlib.sha256(text.encode("utf-8", errors="ignore")).hexdigest()


def redact_text_for_storage(text: str, max_len: int = 500) -> str:
    """Redact all deterministic secret/PII matches from text so raw secrets are never persisted."""
    redacted = text
    for rule in DETECTION_RULES:
        if rule.mask_mode in ("secret", "pii"):
            def _repl(match: re.Match[str], mode: str = rule.mask_mode) -> str:
                val = match.group(0)
                if rule.rule_id == "CREDIT_CARD" and not _luhn_check(val):
                    return val
                return f"[REDACTED:{mask_sensitive_value(val, mode)}]"
            redacted = rule.pattern.sub(_repl, redacted)
    redacted = re.sub(r"\s+", " ", redacted).strip()
    if len(redacted) > max_len:
        return redacted[:max_len] + "..."
    return redacted


def _find_line_location(text: str, start_idx: int) -> str:
    line_no = text[:start_idx].count("\n") + 1
    return f"Line {line_no}, char {start_idx}"


def run_deterministic_scan(text: str) -> Tuple[List[FindingSchema], bool]:
    """Run deterministic regex and validation rules on untrusted content.
    Returns (findings, prompt_injection_detected).
    """
    findings: List[FindingSchema] = []
    seen_keys = set()
    injection_detected = detect_prompt_injection(text)

    for rule in DETECTION_RULES:
        matches = list(rule.pattern.finditer(text))
        if not matches:
            continue

        # Special validation for credit cards (avoid false positives on random numbers)
        valid_matches = []
        for m in matches:
            raw_val = m.group(1) if m.lastindex else m.group(0)
            if rule.rule_id == "CREDIT_CARD":
                digits = re.sub(r"\D", "", raw_val)
                if not _luhn_check(digits):
                    continue
            valid_matches.append((m, raw_val))

        if not valid_matches:
            continue

        # Deduplicate repeated identical matches per rule (limit noisy email spam)
        for m, raw_val in valid_matches[:3]:
            dedup_key = (rule.rule_id, raw_val[:20])
            if dedup_key in seen_keys:
                continue
            seen_keys.add(dedup_key)

            masked = mask_sensitive_value(raw_val, rule.mask_mode)
            location = _find_line_location(text, m.start())

            # Escalate email PII severity if multiple distinct emails appear
            severity = rule.severity
            if rule.rule_id == "EMAIL_PII_CLUSTER" and len(valid_matches) >= 3:
                severity = Severity.HIGH

            findings.append(
                FindingSchema(
                    category=rule.category,
                    severity=severity,
                    masked_evidence=masked,
                    location=location,
                    explanation=rule.explanation,
                    potential_consequences=rule.consequences,
                    recommended_remediation=rule.remediation,
                    confidence=rule.confidence,
                    detection_source="deterministic",
                )
            )

    return findings, injection_detected
