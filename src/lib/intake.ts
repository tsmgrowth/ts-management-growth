// Post-payment client intake: once an invoice is paid, the customer fills out the real business
// details we need to actually file their entity. One row per invoice, keyed by the same pay token
// so the flow reuses the link the customer already has (no separate login).
import { db } from "./db";
import { loadByToken as loadInvoiceByToken } from "./invoices";
import type { EntityKind } from "./entity-fees";

export type IntakeStatus = "not_started" | "in_progress" | "submitted";

export type LlcMember = { name: string; address: string; percent: string };
export type LlcIntakeData = {
  kind: "llc";
  businessName: string;
  principalAddress: string;
  mailingAddress: string;
  managementType: "member-managed" | "manager-managed" | "";
  members: LlcMember[];
  businessPurpose: string;
};
export const emptyLlcIntake: LlcIntakeData = {
  kind: "llc",
  businessName: "",
  principalAddress: "",
  mailingAddress: "",
  managementType: "",
  members: [{ name: "", address: "", percent: "" }],
  businessPurpose: "",
};

export type CorpOfficer = { name: string; title: string; address: string };
export type CorpDirector = { name: string; address: string };
export type CorpIntakeData = {
  kind: "corporation";
  businessName: string;
  principalAddress: string;
  mailingAddress: string;
  authorizedShares: string;
  parValue: string;
  incorporatorName: string;
  officers: CorpOfficer[];
  directors: CorpDirector[];
};
export const emptyCorpIntake: CorpIntakeData = {
  kind: "corporation",
  businessName: "",
  principalAddress: "",
  mailingAddress: "",
  authorizedShares: "",
  parValue: "",
  incorporatorName: "",
  officers: [{ name: "", title: "President", address: "" }],
  directors: [{ name: "", address: "" }],
};

export type IntakeData = LlcIntakeData | CorpIntakeData;

export type IntakeSubmission = {
  id: string;
  invoice_id: string;
  customer_id: string;
  entity_kind: EntityKind;
  data: IntakeData;
  status: "in_progress" | "submitted";
  submitted_at: string | null;
  created_at: string;
  updated_at: string;
};

export async function loadIntakeByToken(token: string) {
  const f = await loadInvoiceByToken(token);
  if (!f || f.invoice.status !== "paid") return null;
  const { data } = await db().from("intake_submissions").select("*").eq("invoice_id", f.invoice.id).maybeSingle();
  return { ...f, submission: (data as IntakeSubmission | null) };
}

export async function loadIntakeByInvoiceId(invoiceId: string) {
  const { data } = await db().from("intake_submissions").select("*").eq("invoice_id", invoiceId).maybeSingle();
  return data as IntakeSubmission | null;
}

/** Create the intake row once the customer picks LLC or Corporation, pre-filled with the right empty
 * shape. Uses an upsert on invoice_id (which is unique) so a double-click never creates a duplicate
 * or throws — a second call just leaves the first row alone. */
export async function createIntake(invoiceId: string, customerId: string, kind: EntityKind) {
  const empty = kind === "llc" ? emptyLlcIntake : emptyCorpIntake;
  const { data } = await db()
    .from("intake_submissions")
    .upsert({ invoice_id: invoiceId, customer_id: customerId, entity_kind: kind, data: empty, status: "in_progress" }, { onConflict: "invoice_id", ignoreDuplicates: true })
    .select("*")
    .maybeSingle();
  if (data) return data as IntakeSubmission;
  // ignoreDuplicates means an existing row returns no data here, so fetch what's already there.
  const existing = await db().from("intake_submissions").select("*").eq("invoice_id", invoiceId).single();
  return existing.data as IntakeSubmission;
}
