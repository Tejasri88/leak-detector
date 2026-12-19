"""Security policy management service."""
from __future__ import annotations

import json
from typing import List, Optional

from sqlalchemy.orm import Session

from app.database.models import AuditTrailModel, PolicyModel
from app.models.schemas import PolicyCreate, PolicySchema, PolicyUpdate, Severity


def _to_schema(row: PolicyModel) -> PolicySchema:
    return PolicySchema(
        id=row.id,
        name=row.name,
        description=row.description,
        category=row.category,
        severity_override=Severity(row.severity_override),
        rule_keywords=json.loads(row.rule_keywords_json or "[]"),
        enabled=row.enabled,
        is_synthetic=row.is_synthetic,
        created_at=row.created_at,
    )


def list_policies(db: Session, enabled_only: bool = False) -> List[PolicySchema]:
    query = db.query(PolicyModel)
    if enabled_only:
        query = query.filter(PolicyModel.enabled.is_(True))
    rows = query.order_by(PolicyModel.created_at.desc()).all()
    return [_to_schema(r) for r in rows]


def create_policy(db: Session, payload: PolicyCreate) -> PolicySchema:
    row = PolicyModel(
        name=payload.name.strip(),
        description=payload.description.strip(),
        category=payload.category.strip(),
        severity_override=payload.severity_override.value,
        rule_keywords_json=json.dumps([k.strip().lower() for k in payload.rule_keywords if k.strip()]),
        enabled=payload.enabled,
        is_synthetic=False,
    )
    db.add(row)
    db.flush()
    db.add(
        AuditTrailModel(
            actor="security-admin",
            action="create_policy",
            target_id=row.id,
            details=f"Created security policy '{row.name}' for category '{row.category}'.",
        )
    )
    db.commit()
    db.refresh(row)
    return _to_schema(row)


def update_policy(db: Session, policy_id: str, payload: PolicyUpdate) -> Optional[PolicySchema]:
    row = db.query(PolicyModel).filter(PolicyModel.id == policy_id).first()
    if not row:
        return None
    if payload.name is not None:
        row.name = payload.name.strip()
    if payload.description is not None:
        row.description = payload.description.strip()
    if payload.category is not None:
        row.category = payload.category.strip()
    if payload.severity_override is not None:
        row.severity_override = payload.severity_override.value
    if payload.rule_keywords is not None:
        row.rule_keywords_json = json.dumps([k.strip().lower() for k in payload.rule_keywords if k.strip()])
    if payload.enabled is not None:
        row.enabled = payload.enabled

    db.add(
        AuditTrailModel(
            actor="security-admin",
            action="update_policy",
            target_id=row.id,
            details=f"Updated security policy '{row.name}' (enabled={row.enabled}).",
        )
    )
    db.commit()
    db.refresh(row)
    return _to_schema(row)


def delete_policy(db: Session, policy_id: str) -> bool:
    row = db.query(PolicyModel).filter(PolicyModel.id == policy_id).first()
    if not row:
        return False
    db.delete(row)
    db.add(
        AuditTrailModel(
            actor="security-admin",
            action="delete_policy",
            target_id=policy_id,
            details=f"Deleted policy '{row.name}'.",
        )
    )
    db.commit()
    return True


def match_policies(text: str, detected_categories: List[str], policies: List[PolicySchema]) -> List[PolicySchema]:
    """Match enabled company policies against scanned content keywords and detected categories."""
    lower_text = text.lower()
    matched: List[PolicySchema] = []
    for policy in policies:
        if not policy.enabled:
            continue
        cat_match = policy.category in detected_categories
        kw_match = any(kw in lower_text for kw in policy.rule_keywords if kw)
        if cat_match or kw_match:
            matched.append(policy)
    return matched
