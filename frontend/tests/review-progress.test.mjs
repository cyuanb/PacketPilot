import assert from "node:assert/strict";
import { test } from "node:test";
import { reviewProgress } from "../src/features/review/reviewProgress.ts";

const requirement = (id) => ({ id });

test("case list progress matches manually confirmed and not-applicable results", () => {
  const item = {
    checklist: {
      stale: false,
      requirements: [
        requirement("pass"),
        requirement("manual"),
        requirement("group"),
        requirement("missing"),
      ],
      findings: [
        {
          requirement_id: "pass",
          evaluation_state: "evaluated",
          verdict: "pass",
          applicability: "applicable",
        },
        {
          requirement_id: "manual",
          evaluation_state: "evaluated",
          verdict: "unknown",
          applicability: "applicable",
        },
        {
          requirement_id: "group",
          evaluation_state: "evaluated",
          verdict: "unknown",
          applicability: "applicable",
          satisfied_by_confirmation: true,
        },
        {
          requirement_id: "missing",
          evaluation_state: "evaluated",
          verdict: "missing",
          applicability: "applicable",
        },
      ],
      attestations: [{ requirement_id: "manual" }],
      coverage: { evaluated_count: 4 },
    },
  };
  assert.deepEqual(reviewProgress(item), {
    doneCount: 3,
    total: 4,
    percentage: 75,
    evaluatedCount: 4,
  });
});

test("stale checks never appear as current progress", () => {
  const progress = reviewProgress({
    checklist: {
      stale: true,
      requirements: [requirement("pass")],
      findings: [
        {
          requirement_id: "pass",
          evaluation_state: "evaluated",
          verdict: "pass",
          applicability: "applicable",
        },
      ],
      attestations: [],
      coverage: { evaluated_count: 1 },
    },
  });
  assert.equal(progress.doneCount, 0);
  assert.equal(progress.percentage, 0);
});
