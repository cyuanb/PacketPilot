import type { Case, Doc, Finding } from "../../api/types";

export type FindingMaterialConfirmation = {
  documents: Doc[];
  confirmed: Doc[];
  pending: Doc[];
  excluded: Doc[];
  total: number;
  allConfirmed: boolean;
};

export function findingMaterialConfirmation(
  item: Case,
  finding?: Finding,
): FindingMaterialConfirmation {
  const verifiedIds = new Set(
    (finding?.material_matches || [])
      .filter((match) => match.status === "verified")
      .map((match) => match.document_id),
  );
  const documents = Array.from(verifiedIds)
    .map((identifier) =>
      item.documents?.find((document) => document.id === identifier),
    )
    .filter((document): document is Doc => Boolean(document));
  const confirmed = documents.filter(
    (document) => document.confirmation?.state === "confirmed",
  );
  const pending = documents.filter(
    (document) =>
      document.confirmation?.state !== "confirmed" &&
      document.confirmation?.state !== "excluded",
  );
  const excluded = documents.filter(
    (document) => document.confirmation?.state === "excluded",
  );
  return {
    documents,
    confirmed,
    pending,
    excluded,
    total: documents.length,
    allConfirmed: documents.length > 0 && pending.length === 0,
  };
}
