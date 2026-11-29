"""Cross-feature state used by the shared case journey."""

from datetime import datetime

from sqlalchemy import func, select

from ..db import now
from ..models import (
    AccessGrant,
    CollectionSubmission,
    DeliveryRecord,
    Issue,
    MaterialPacket,
    RuleSet,
    WorkItem,
)
from ..review.structure import child_ids, source_versions_valid
from .documents import documents_for
from .material_review import material_review
from .subjects import case_subjects


def _counts(rows):
    return {str(key): int(value) for key, value in rows}


def _blocking_problem_count(report):
    rules = {rule["id"]: rule for rule in report["requirements"]}
    children = child_ids(report["requirements"])
    confirmed = {
        attestation["requirement_id"] for attestation in report["attestations"]
    }
    count = 0
    for finding in report["findings"]:
        rule = rules.get(finding["requirement_id"])
        if not rule or finding["requirement_id"] in children:
            continue
        if (
            not rule["required"]
            or rule.get("parameters", {}).get("severity", "blocking") != "blocking"
            or finding["applicability"] != "applicable"
        ):
            continue
        resolved = (
            finding["verdict"] == "pass"
            or finding.get("satisfied_by_confirmation", False)
            or (
                finding["method"] == "manual"
                and finding["requirement_id"] in confirmed
            )
        )
        if not resolved:
            count += 1
    return count


def _overdue_work_count(items):
    count = 0
    current = now()
    for status, detail in items:
        if status in ("done", "dismissed") or not detail.get("due_at"):
            continue
        try:
            due = datetime.fromisoformat(detail["due_at"])
        except (TypeError, ValueError):
            continue
        if due.tzinfo is None:
            due = due.replace(tzinfo=current.tzinfo)
        if due <= current:
            count += 1
    return count


def workflow_summary(db, case, report):
    documents = documents_for(db, case.id)
    sources = [document for document in documents if document.purpose == "source"]
    materials = [document for document in documents if document.purpose == "material"]
    confirmations = [material_review(document)["state"] for document in materials]
    subjects = case_subjects(db, case)
    rules = db.get(RuleSet, case.active_rules_id) if case.active_rules_id else None
    required_subject_kind = (case.scenario_snapshot or {}).get(
        "primary_subject_kind"
    )
    issue_counts = _counts(
        db.execute(
            select(Issue.status, func.count())
            .where(Issue.case_id == case.id)
            .group_by(Issue.status)
        ).all()
    )
    work_rows = db.execute(
        select(WorkItem.status, WorkItem.detail).where(WorkItem.case_id == case.id)
    ).all()
    work_counts = {}
    for status, _ in work_rows:
        work_counts[status] = work_counts.get(status, 0) + 1

    latest_packet = db.execute(
        select(
            MaterialPacket.id,
            MaterialPacket.case_revision,
            MaterialPacket.created_at,
        )
        .where(MaterialPacket.case_id == case.id)
        .order_by(MaterialPacket.created_at.desc(), MaterialPacket.id.desc())
        .limit(1)
    ).first()
    delivery_status = "not_recorded"
    if latest_packet:
        delivery_status = (
            db.scalar(
                select(DeliveryRecord.status)
                .where(DeliveryRecord.packet_id == latest_packet.id)
                .order_by(DeliveryRecord.occurred_at.desc(), DeliveryRecord.id.desc())
                .limit(1)
            )
            or "not_recorded"
        )

    active_grants = db.scalar(
        select(func.count())
        .select_from(AccessGrant)
        .where(
            AccessGrant.case_id == case.id,
            ~AccessGrant.revoked,
            AccessGrant.expires_at > now(),
        )
    )
    pending_submissions = db.scalar(
        select(func.count())
        .select_from(CollectionSubmission)
        .join(AccessGrant, AccessGrant.id == CollectionSubmission.grant_id)
        .where(
            AccessGrant.case_id == case.id,
            CollectionSubmission.status == "submitted",
        )
    )
    packet_count = (
        db.scalar(
            select(func.count())
            .select_from(MaterialPacket)
            .where(MaterialPacket.case_id == case.id)
        )
        or 0
    )

    return {
        "subject_count": len(subjects),
        "applicant_count": sum(
            subject["role"] == "applicant" and not subject["archived"]
            for subject in subjects
        ),
        "subject_valid": any(
            subject["role"] == "applicant"
            and not subject["archived"]
            and (
                not required_subject_kind
                or subject["kind"] == required_subject_kind
            )
            for subject in subjects
        ),
        "source_count": len(sources),
        "readable_source_count": sum(
            document.parse_status == "ready" for document in sources
        ),
        "material_count": len(materials),
        "readable_material_count": sum(
            document.parse_status == "ready" for document in materials
        ),
        "unreadable_material_count": sum(
            document.parse_status != "ready" for document in materials
        ),
        "confirmed_material_count": confirmations.count("confirmed"),
        "pending_confirmation_count": len(materials)
        - confirmations.count("confirmed"),
        "requirement_count": len(report["requirements"]),
        "rules_current": bool(
            rules and source_versions_valid(rules, documents)
        ),
        "problem_count": _blocking_problem_count(report),
        "issue_counts": issue_counts,
        "open_issue_count": sum(
            issue_counts.get(status, 0)
            for status in ("open", "requested", "submitted", "exception")
        ),
        "work_counts": work_counts,
        "open_work_count": sum(
            work_counts.get(status, 0)
            for status in ("todo", "doing", "waiting")
        ),
        "overdue_work_count": _overdue_work_count(work_rows),
        "packet_count": packet_count,
        "latest_packet": (
            {
                "id": latest_packet.id,
                "case_revision": latest_packet.case_revision,
                "created_at": latest_packet.created_at.isoformat(),
                "delivery_status": delivery_status,
                "changed": latest_packet.case_revision != case.revision,
            }
            if latest_packet
            else None
        ),
        "active_grant_count": int(active_grants or 0),
        "pending_submission_count": int(pending_submissions or 0),
    }
