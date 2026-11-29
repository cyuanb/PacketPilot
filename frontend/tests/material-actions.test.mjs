import assert from "node:assert/strict";
import { test } from "node:test";
import { findingMaterialConfirmation } from "../src/features/review/materialActions.ts";

test("verified finding materials expose pending and confirmed actions", () => {
  const item = {
    documents: [
      {
        id: "a",
        confirmation: { state: "confirmed" },
      },
      {
        id: "b",
        confirmation: { state: "pending" },
      },
      {
        id: "c",
        confirmation: { state: "excluded" },
      },
      {
        id: "d",
        confirmation: { state: "confirmed" },
      },
    ],
  };
  const finding = {
    material_matches: [
      { document_id: "a", status: "verified" },
      { document_id: "b", status: "verified" },
      { document_id: "c", status: "unverified" },
      { document_id: "d", status: "verified" },
    ],
  };
  const result = findingMaterialConfirmation(item, finding);
  assert.equal(result.total, 3);
  assert.deepEqual(
    result.confirmed.map((document) => document.id),
    ["a", "d"],
  );
  assert.deepEqual(
    result.pending.map((document) => document.id),
    ["b"],
  );
  assert.equal(result.allConfirmed, false);
});

test("a requirement without verified material has no confirmation action", () => {
  const result = findingMaterialConfirmation(
    { documents: [] },
    { material_matches: [] },
  );
  assert.equal(result.total, 0);
  assert.equal(result.allConfirmed, false);
});
