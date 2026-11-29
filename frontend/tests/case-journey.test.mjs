import assert from "node:assert/strict";
import { test } from "node:test";
import { deriveCaseJourney } from "../src/features/cases/journeyState.ts";

function item(overrides = {}) {
  return {
    scenario: { primary_subject_kind: "person" },
    subjects: [],
    documents: [],
    checklist: {
      requirements: [],
      findings: [],
      coverage: { evaluated_count: 0 },
      stale: false,
      stale_reason: "",
      run_id: null,
      can_export: false,
      status: "not_ready",
    },
    workflow: {
      subject_count: 0,
      applicant_count: 0,
      subject_valid: false,
      source_count: 0,
      readable_source_count: 0,
      material_count: 0,
      readable_material_count: 0,
      unreadable_material_count: 0,
      confirmed_material_count: 0,
      pending_confirmation_count: 0,
      requirement_count: 0,
      rules_current: false,
      problem_count: 0,
      issue_counts: {},
      open_issue_count: 0,
      work_counts: {},
      open_work_count: 0,
      overdue_work_count: 0,
      packet_count: 0,
      latest_packet: null,
      active_grant_count: 0,
      pending_submission_count: 0,
    },
    ...overrides,
  };
}

function ready(overrides = {}) {
  const base = item();
  return {
    ...base,
    subjects: [{ role: "applicant", kind: "person", archived: false }],
    documents: [
      {
        id: "notice",
        purpose: "source",
        parse_status: "ready",
        parse_revision_id: "p1",
      },
      {
        id: "material",
        purpose: "material",
        parse_status: "ready",
        parse_revision_id: "p1",
      },
    ],
    checklist: {
      ...base.checklist,
      requirements: [
        {
          id: "r1",
          source_evidence: [
            { document_id: "notice", parse_revision_id: "p1" },
          ],
        },
      ],
      findings: [
        {
          requirement_id: "r1",
          evaluation_state: "evaluated",
          verdict: "pass",
          applicability: "applicable",
        },
      ],
      coverage: { evaluated_count: 1 },
      run_id: "run",
      can_export: true,
      status: "ready",
    },
    workflow: {
      ...base.workflow,
      subject_count: 1,
      applicant_count: 1,
      subject_valid: true,
      source_count: 1,
      readable_source_count: 1,
      material_count: 1,
      readable_material_count: 1,
      confirmed_material_count: 1,
      requirement_count: 1,
      rules_current: true,
    },
    ...overrides,
  };
}

test("an empty case starts with the applicant subject", () => {
  const journey = deriveCaseJourney(item());
  assert.equal(journey.stage, "申请主体");
  assert.equal(journey.nextAction.target, "subject");
  assert.equal(journey.completion, 0);
});

test("cross-feature problems become the next issue action", () => {
  const value = ready({
    workflow: {
      ...ready().workflow,
      problem_count: 2,
    },
    checklist: {
      ...ready().checklist,
      status: "blocked",
    },
  });
  const journey = deriveCaseJourney(value);
  assert.match(journey.nextAction.label, /2 个阻塞问题/);
  assert.equal(journey.nextAction.target, "issues");
});

test("stale checks take precedence over delivery", () => {
  const value = ready();
  value.checklist.stale = true;
  value.workflow.packet_count = 1;
  value.workflow.latest_packet = {
    id: "packet",
    case_revision: 1,
    created_at: "2026-11-29T00:00:00+08:00",
    delivery_status: "not_recorded",
    changed: false,
  };
  const journey = deriveCaseJourney(value);
  assert.equal(journey.nextAction.label, "重新预检当前材料");
  assert.equal(journey.nextAction.target, "overview");
});

test("a received delivery completes the journey", () => {
  const value = ready();
  value.workflow.packet_count = 1;
  value.workflow.latest_packet = {
    id: "packet",
    case_revision: 1,
    created_at: "2026-11-29T00:00:00+08:00",
    delivery_status: "received",
    changed: false,
  };
  const journey = deriveCaseJourney(value);
  assert.equal(journey.complete, true);
  assert.equal(journey.completion, 100);
  assert.equal(journey.nextAction.target, "overview");
});
