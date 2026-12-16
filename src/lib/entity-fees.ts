// The Florida entity fee engine: sourced, dated Sunbiz fee data for every entity type we file.
//
// Important: Florida does not have a separate "S-Corp" filing. "S-Corp" and "C-Corp" are both
// federal IRS tax elections (Form 2553 for S-Corp status) layered on top of a Florida Profit
// Corporation filed with the Division of Corporations — they are not different state filings with
// different state fees. So this engine has exactly two Florida entity types (LLC and Corporation);
// the service catalog decides separately whether a corporation client also wants S-Corp tax election
// help, which has no additional Sunbiz filing fee attached to it.
//
// Every dollar figure here names the exact Sunbiz page it came from. Re-verify this whole file
// whenever `feesVerified` is more than a few months old, or whenever Sunbiz announces a fee change —
// fees do change, most recently indexed around the May 1 annual report cycle each year.

export const feesVerified = "December 16, 2026";

export type FeeSource = { label: string; href: string };

export const feeSrc = {
  llc: { label: "Florida Division of Corporations: LLC fees", href: "https://dos.fl.gov/sunbiz/forms/fees/llc-fees/" },
  corp: { label: "Florida Division of Corporations: Corporate fees", href: "https://dos.fl.gov/sunbiz/forms/fees/corporate-fees/" },
  annual: { label: "Florida Division of Corporations: annual report", href: "https://dos.fl.gov/sunbiz/manage-business/efile/annual-report/" },
  index: { label: "Florida Division of Corporations: fee index", href: "https://dos.fl.gov/sunbiz/forms/fees/" },
};

export type EntityKind = "llc" | "corporation";

export type FeeLine = { item: string; amountCents: number; note?: string; source: FeeSource };

/** Formation fee lines: what it costs to actually file the entity with Sunbiz. */
export const formationFees: Record<EntityKind, FeeLine[]> = {
  llc: [
    { item: "Articles of Organization filing fee", amountCents: 10000, note: "Required", source: feeSrc.llc },
    { item: "Registered agent designation", amountCents: 2500, note: "Required", source: feeSrc.llc },
    { item: "Certified copy", amountCents: 3000, note: "Optional", source: feeSrc.llc },
    { item: "Certificate of status", amountCents: 500, note: "Optional", source: feeSrc.llc },
  ],
  corporation: [
    { item: "Articles of Incorporation filing fee", amountCents: 3500, note: "Required", source: feeSrc.corp },
    { item: "Registered agent designation", amountCents: 3500, note: "Required", source: feeSrc.corp },
    { item: "Certified copy", amountCents: 875, note: "Optional, mail-in rate", source: feeSrc.corp },
    { item: "Certificate of status", amountCents: 875, note: "Optional", source: feeSrc.corp },
  ],
};

/** Required-only formation total (filing fee + registered agent), before any optional add-ons. */
export function requiredFormationTotalCents(kind: EntityKind): number {
  return formationFees[kind].filter((f) => f.note === "Required").reduce((n, f) => n + f.amountCents, 0);
}

/** Annual report fees, due every year between January 1 and May 1. */
export const annualReportFees: Record<EntityKind, { onTimeCents: number; lateCents: number; lateFeeCents: number; amendedCents: number }> = {
  llc: { onTimeCents: 13875, lateCents: 53875, lateFeeCents: 40000, amendedCents: 5000 },
  corporation: { onTimeCents: 15000, lateCents: 55000, lateFeeCents: 40000, amendedCents: 6125 },
};

/** The annual filing window and dissolution cutoff. Sourced from the annual-report page; the exact
 * calendar dates shift year to year (third/fourth Friday of September), so only the fixed May 1
 * cutoff and the $400 late fee are hardcoded here — check feeSrc.annual for this year's exact dates. */
export const annualReportWindow = {
  opens: "January 1",
  dueBy: "May 1 (11:59 PM Eastern)",
  lateFeeCents: 40000,
  dissolutionNote:
    "An entity that still hasn't filed by the third Friday of September is administratively dissolved (LLC) or revoked (corporation) at close of business on the fourth Friday of September.",
  source: feeSrc.annual,
};

/** Common ancillary fees that apply after formation, shared or near-identical across both entity types. */
export const ancillaryFees: Record<EntityKind, FeeLine[]> = {
  llc: [
    { item: "Change of registered agent", amountCents: 2500, source: feeSrc.llc },
    { item: "Articles of correction", amountCents: 2500, source: feeSrc.llc },
    { item: "Articles of dissolution/withdrawal", amountCents: 2500, source: feeSrc.llc },
    { item: "Name reservation", amountCents: 2500, source: feeSrc.llc },
    { item: "Reinstatement after administrative dissolution", amountCents: 10000, note: "plus annual report fees for each year missed", source: feeSrc.llc },
  ],
  corporation: [
    { item: "Change of registered agent", amountCents: 3500, source: feeSrc.corp },
    { item: "Articles of correction", amountCents: 3500, source: feeSrc.corp },
    { item: "Articles of dissolution/withdrawal", amountCents: 3500, source: feeSrc.corp },
    { item: "Name reservation", amountCents: 3500, source: feeSrc.corp },
    { item: "Reinstatement after administrative dissolution", amountCents: 60000, note: "plus annual report fees for each year missed", source: feeSrc.corp },
  ],
};

/** Human label for an entity type, including how S-Corp/C-Corp map onto it. */
export const entityLabel: Record<EntityKind, string> = {
  llc: "Florida LLC",
  corporation: "Florida Profit Corporation (the filing used for both C-Corp and S-Corp tax elections)",
};

/** Quick-add state fee line items for the invoice builder, so an admin never has to retype a state
 * fee from memory. Each amount is the exact current Sunbiz figure, not an estimate. */
export const stateFeeLineItems: { label: string; amountCents: number }[] = [
  { label: "Florida LLC filing fee (state, paid to Sunbiz)", amountCents: requiredFormationTotalCents("llc") },
  { label: "Florida LLC annual report (state, filed Jan. 1 – May 1)", amountCents: annualReportFees.llc.onTimeCents },
  { label: "Florida LLC annual report (state, received after May 1 — includes $400 late fee)", amountCents: annualReportFees.llc.lateCents },
  { label: "Florida corporation filing fee (state, paid to Sunbiz — same filing for C-Corp or S-Corp)", amountCents: requiredFormationTotalCents("corporation") },
  { label: "Florida corporation annual report (state, filed Jan. 1 – May 1)", amountCents: annualReportFees.corporation.onTimeCents },
  { label: "Florida corporation annual report (state, received after May 1 — includes $400 late fee)", amountCents: annualReportFees.corporation.lateCents },
];
