import type { Case, Finding } from "../../api/types";

type Checklist = Case["checklist"];

export function findingIsHandled(
  finding: Finding | undefined,
  confirmed: Set<string>,
  stale: boolean,
) {
  return Boolean(
    !stale &&
      finding?.evaluation_state === "evaluated" &&
      (finding.verdict === "pass" ||
        finding.applicability === "not_applicable" ||
        confirmed.has(finding.requirement_id) ||
        finding.satisfied_by_confirmation),
  );
}

export function reviewProgress(item: Pick<Case, "checklist">) {
  const checklist = item.checklist;
  const findings = new Map(
    checklist.findings.map((finding) => [finding.requirement_id, finding]),
  );
  const confirmed = new Set(
    checklist.attestations.map((attestation) => attestation.requirement_id),
  );
  const requirements = checklist.requirements;
  const doneCount = requirements.filter((requirement) =>
    findingIsHandled(findings.get(requirement.id), confirmed, checklist.stale),
  ).length;
  const total = requirements.length;
  const percentage = total ? Math.round((doneCount / total) * 100) : 0;
  return {
    doneCount,
    total,
    percentage,
    evaluatedCount: checklist.coverage.evaluated_count,
  };
}
