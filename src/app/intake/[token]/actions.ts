"use server";

import { db } from "@/lib/db";
import { createIntake, loadIntakeByToken, type IntakeData } from "@/lib/intake";
import { sendMail } from "@/lib/mail";
import { intakeSubmittedEmail } from "@/lib/invoice-email";

export type IntakeActionState = { error: string; ok?: string };

const t = (v: unknown) => String(v ?? "").trim();

/** First step: the customer picks LLC or Corporation (we never guess this from the invoice). */
export async function chooseEntityKind(token: string, _prev: IntakeActionState, fd: FormData): Promise<IntakeActionState> {
  const kind = fd.get("kind");
  if (kind !== "llc" && kind !== "corporation") return { error: "Please choose LLC or Corporation." };
  const ctx = await loadIntakeByToken(token);
  if (!ctx) return { error: "This link is not available." };
  if (!ctx.submission) await createIntake(ctx.invoice.id, ctx.customer.id, kind);
  return { error: "", ok: "chosen" };
}

/** Saves the form as a draft, or marks it submitted and notifies the owner, depending on `intent`. */
export async function saveIntake(token: string, _prev: IntakeActionState, fd: FormData): Promise<IntakeActionState> {
  const ctx = await loadIntakeByToken(token);
  if (!ctx || !ctx.submission) return { error: "This link is not available." };

  const intent = fd.get("intent") === "submit" ? "submit" : "draft";
  let data: IntakeData;
  try {
    data = JSON.parse(String(fd.get("payload") ?? "{}"));
  } catch {
    return { error: "Something went wrong reading the form. Please try again." };
  }

  // Required-field checks only block a final submit, never a draft save, so people can leave and come back.
  if (intent === "submit") {
    if (!t(data.businessName)) return { error: "Business name is required to submit." };
    if (!t(data.principalAddress)) return { error: "Principal business address is required to submit." };
    if (data.kind === "llc") {
      if (!data.managementType) return { error: "Please choose member-managed or manager-managed." };
      if (!data.members.some((m) => t(m.name))) return { error: "At least one member is required." };
    } else {
      if (!data.officers.some((o) => t(o.name))) return { error: "At least one officer is required." };
      if (!t(data.incorporatorName)) return { error: "Incorporator name is required." };
    }
  }

  await db()
    .from("intake_submissions")
    .update({
      data,
      status: intent === "submit" ? "submitted" : "in_progress",
      submitted_at: intent === "submit" ? new Date().toISOString() : ctx.submission.submitted_at,
      updated_at: new Date().toISOString(),
    })
    .eq("id", ctx.submission.id);

  if (intent === "submit") {
    await sendMail({
      to: process.env.NOTIFY_EMAIL || "",
      ...intakeSubmittedEmail(ctx.customer.name, t(data.businessName) || "(no business name given)", ctx.submission.entity_kind, ctx.invoice.id),
    });
    return { error: "", ok: "Submitted. We'll be in touch once we begin filing." };
  }
  return { error: "", ok: "Draft saved. Come back any time before submitting." };
}
