"""Dashboard analytics aggregation service."""
from __future__ import annotations

from collections import Counter, defaultdict
from typing import Any, Dict, List

from sqlalchemy.orm import Session

from app.database.models import IncidentModel, MemoryEventModel, ScanLogModel


def get_dashboard_analytics(db: Session) -> Dict[str, Any]:
    incidents = db.query(IncidentModel).order_by(IncidentModel.created_at.desc()).all()
    scans = db.query(ScanLogModel).order_by(ScanLogModel.created_at.asc()).all()
    memory_events = db.query(MemoryEventModel).all()

    total_scans = len(scans)
    total_incidents = len(incidents)
    critical_incidents = sum(1 for i in incidents if i.severity == "Critical")
    high_risk_incidents = sum(1 for i in incidents if i.severity == "High")
    resolved_incidents = sum(1 for i in incidents if i.status == "resolved")
    false_positives = sum(1 for i in incidents if i.status == "false_positive")
    open_incidents = sum(1 for i in incidents if i.status == "open")
    escalated_incidents = sum(1 for i in incidents if i.status == "escalated")

    synthetic_count = sum(1 for i in incidents if i.is_synthetic)
    live_count = total_incidents - synthetic_count

    severity_counts = Counter(i.severity for i in incidents)
    risk_distribution = [
        {"name": sev, "count": severity_counts.get(sev, 0)}
        for sev in ("Critical", "High", "Medium", "Low")
    ]

    category_counts = Counter(i.risk_category for i in incidents)
    top_categories = [
        {"category": cat, "count": cnt}
        for cat, cnt in category_counts.most_common(6)
    ]

    source_counts = Counter(i.source_type for i in incidents)
    by_source_type = [
        {"source_type": src, "count": cnt}
        for src, cnt in source_counts.most_common()
    ]

    # Daily trend over time
    trend_map: Dict[str, Dict[str, Any]] = defaultdict(
        lambda: {"date": "", "scans": 0, "incidents": 0, "critical": 0}
    )
    for s in scans:
        day = s.created_at.strftime("%b %d")
        trend_map[day]["date"] = day
        trend_map[day]["scans"] += 1
    for inc in incidents:
        day = inc.created_at.strftime("%b %d")
        trend_map[day]["date"] = day
        trend_map[day]["incidents"] += 1
        if inc.severity in ("Critical", "High"):
            trend_map[day]["critical"] += 1

    # Preserve chronological order from scans + incidents
    trend_items: List[Dict[str, Any]] = list(trend_map.values())

    # Repeated leakage patterns
    repeated_patterns = []
    for cat, cnt in category_counts.most_common(4):
        cat_incidents = [i for i in incidents if i.risk_category == cat]
        resolved_in_cat = sum(1 for i in cat_incidents if i.status == "resolved")
        repeated_patterns.append(
            {
                "pattern": cat,
                "occurrences": cnt,
                "resolved_count": resolved_in_cat,
                "dominant_source": Counter(i.source_type for i in cat_incidents).most_common(1)[0][0]
                if cat_incidents
                else "text",
                "highest_severity": "Critical"
                if any(i.severity == "Critical" for i in cat_incidents)
                else (cat_incidents[0].severity if cat_incidents else "Medium"),
            }
        )

    retained_count = sum(1 for m in memory_events if m.event_type in ("retain", "feedback"))
    recall_count = sum(1 for m in memory_events if m.event_type == "recall")

    return {
        "metrics": {
            "total_scans": total_scans,
            "total_incidents": total_incidents,
            "critical_incidents": critical_incidents,
            "high_risk_incidents": high_risk_incidents,
            "resolved_incidents": resolved_incidents,
            "false_positives": false_positives,
            "open_incidents": open_incidents,
            "escalated_incidents": escalated_incidents,
            "synthetic_incidents": synthetic_count,
            "live_incidents": live_count,
            "memories_retained": retained_count,
            "memory_recalls": recall_count,
        },
        "risk_distribution": risk_distribution,
        "top_categories": top_categories,
        "by_source_type": by_source_type,
        "incident_trends": trend_items,
        "repeated_patterns": repeated_patterns,
    }
