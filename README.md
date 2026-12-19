# Invisible Knowledge Leak Detector (Sentinel)

> **“Traditional security scanners detect what happened. Sentinel remembers what happened, understands why it happened, and learns how to prevent it from happening again.”**

Sentinel is a full-stack cybersecurity AI agent built for the **AI Agents That Learn Using Hindsight by Vectorize** hackathon. It detects sensitive knowledge leaks across AI prompts, emails, source code, and uploaded documents (TXT, PDF, DOCX), explains business impact, enforces company security policies, and builds persistent organizational security memory using **Hindsight by Vectorize** and **Groq**.

---

## Core Architecture

```text
├── backend/
│   ├── app/
│   │   ├── main.py                  # FastAPI app & lifespan DB seeding
│   │   ├── config/settings.py       # Pydantic Settings (.env)
│   │   ├── database/                # SQLAlchemy models (SQLite default, PostgreSQL-ready) + synthetic seeder
│   │   ├── detection/               # Deterministic secret/PII regex + Luhn validation + masking + PDF/DOCX/TXT extractor
│   │   ├── memory/                  # Official hindsight-client SDK (aretain, arecall, areflect, acreate_bank) + demo fallback
│   │   ├── agents/                  # Groq LLM structured JSON analyzer + Sentinel 6-step orchestrator
│   │   ├── services/                # Incidents, Policies, Analytics services
│   │   └── api/                     # Modular REST endpoints (/api/scan, /incidents, /memory, /assistant, /policies, /demo, /settings)
│   └── tests/test_api_flows.py      # End-to-end API & security tests
└── frontend/
    └── src/
        ├── layouts/                 # Dark SOC DashboardLayout (collapsible sidebar + live status header)
        ├── pages/                   # Overview, Scan Content, Incident Center, Memory Intelligence, Assistant, Policies, Live Demo, Settings
        ├── components/ui/           # Shadcn-inspired dark cybersecurity UI primitives
        └── services/api.ts          # Typed REST client
```

---

## How Sentinel Learns (6-Step Memory Loop)

1. **SCAN**: Deterministic rules (with strict secret/PII masking and prompt-injection neutralization) + Policy matching scan text or uploaded files (`TXT`, `PDF`, `DOCX`).
2. **RECALL**: Before classifying, `HindsightMemoryService.recall_memories()` calls `hindsight_client.Hindsight.arecall()` to retrieve similar historical incidents, remediation playbooks, and analyst false-positive decisions.
3. **ANALYZE**: `GroqAnalyzer` evaluates redacted content alongside deterministic findings, active policies, and recalled Hindsight memories using structured JSON output (`openai/gpt-oss-120b` or `qwen/qwen3-32b`).
4. **RECOMMEND**: Produces an overall risk score, severity (`Critical`, `High`, `Medium`, `Low`), masked evidence, consequences, and memory-informed remediation steps.
5. **RETAIN**: Calls `hindsight_client.Hindsight.aretain()` with a **privacy-safe incident summary** (never storing raw credentials or full confidential documents).
6. **LEARN**: When an analyst marks an incident as `true_positive`, `false_positive`, `resolved`, or `escalated`, that outcome is retained in Hindsight so subsequent scans and the **Sentinel AI Assistant** (`arecall` + `areflect`) adapt over time.

---

## Quick Start

### 1. Configure Environment Variables

Copy `.env.example` to `.env` in the repository root:

```bash
cp .env.example .env
```

Edit `.env`:

```env
# Groq LLM (https://console.groq.com/keys)
GROQ_API_KEY=gsk_your_key_here
GROQ_MODEL=openai/gpt-oss-120b

# Hindsight by Vectorize (Cloud or Local Docker)
# Option A: Hindsight Cloud
HINDSIGHT_BASE_URL=https://api.hindsight.vectorize.io
HINDSIGHT_API_KEY=your_hindsight_api_key

# Option B: Local Hindsight Docker
# HINDSIGHT_BASE_URL=http://localhost:8888
# HINDSIGHT_API_KEY=

HINDSIGHT_BANK_ID=sentinel-org-security
DATABASE_URL=sqlite:///./knowledge_leaks.db
```

#### Running Local Hindsight via Docker (Optional)
```bash
docker run -it --pull always --name hindsight \
  -p 8888:8888 -p 9999:9999 \
  -e HINDSIGHT_API_LLM_API_KEY=$GROQ_API_KEY \
  -v hindsight-data:/home/hindsight/.pg0 \
  ghcr.io/vectorize-io/hindsight:latest
```

> **Demo Mode Behavior**: If `GROQ_API_KEY` or a reachable Hindsight instance is not present, Sentinel automatically runs in a **clearly labeled Demo Fallback Mode** (deterministic rules + local SQLite audit-log recall) and never falsely claims that live Hindsight or Groq is connected.

---

### 2. Run the Backend (FastAPI)

```bash
cd backend
python -m venv .venv
# Windows:
.venv\Scripts\activate
# macOS/Linux:
# source .venv/bin/activate

pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```

API docs will be available at `http://localhost:8000/docs`.

---

### 3. Run the Frontend (React + Vite)

```bash
cd frontend
npm install
npm run dev
```

Open `http://localhost:5173` in your browser.

---

## Hackathon Live Demo Walkthrough

Navigate to **Live Hackathon Demo** (or **Memory Intelligence → Interactive Test Memory**) to run the full showcase:

1. Review the seeded baseline dashboard (**synthetic demo records are clearly tagged**).
2. Submit an AI prompt containing an exposed AWS access key (`AKIA...`).
3. Observe `Critical` classification, masked evidence (`AKIA••••••••MPLE`), and privacy-safe memory retention.
4. Mark the incident as **True Positive & Resolved** (rotating the key & checking CloudTrail logs).
5. Submit a second similar AWS key prompt via **Run Second Scan & Compare** to see a side-by-side comparison between **Stateless AI (`use_memory=false`)** and **Sentinel (`use_memory=true`)**.

---

## Security Controls Implemented

- **Secret & PII Masking**: API keys, passwords, database URIs, SSNs, and Luhn-validated payment cards are masked before UI display, database storage, LLM prompts, and Hindsight memory retention.
- **Prompt Injection Defense**: Scanned content is isolated inside `<untrusted_scanned_content>` tags with explicit anti-override system prompts and injection pattern detection.
- **Safe File Uploads**: Strict extension allowlist (`.txt`, `.pdf`, `.docx`, `.md`, `.csv`, `.json`, `.py`, `.ts`, `.js`, `.log`), 10 MB limit, and control-character sanitization.
- **Audit Trail**: Every scan, policy mutation, and feedback event is logged in `audit_trail`.

---

## Running Verification Tests

```bash
cd backend
.venv\Scripts\python.exe tests\test_api_flows.py
```
