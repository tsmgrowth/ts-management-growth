"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { requireAdmin, requireRole } from "@/lib/session";
import { sendMail } from "@/lib/mail";
import { payrollRunEmail } from "@/lib/payroll-email";
import {
  approvePayrollRun,
  createPayrollRun,
  loadPayrollItems,
  loadPayrollRun,
  markPayrollRunPaid,
  recomputePayrollRun,
  runTotals,
  setPayrollItemHours,
  submitPayrollRunForApproval,
  voidPayrollRun,
  type EmployeeStatus,
  type FilingStatus,
  type PayFrequency,
  type PayType,
} from "@/lib/payroll";
import { toCents } from "@/lib/money";

export type ActionState = { error: string; ok?: string };
const t = (v: FormDataEntryValue | null, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");
const digits = (v: FormDataEntryValue | null) => (typeof v === "string" ? v.replace(/\D/g, "") : "");

function employeeFields(fd: FormData) {
  const payType = t(fd.get("pay_type"), 20) as PayType;
  // Same dollar-amount parser for both: an hourly rate ("28.50") or an annual salary ("65000"), just
  // different magnitudes of the same "dollars and cents" string.
  const rateCents = toCents(t(fd.get("pay_rate"), 20));
  return {
    full_name: t(fd.get("full_name"), 160),
    email: t(fd.get("email"), 200).toLowerCase() || null,
    ssn_last4: digits(fd.get("ssn_last4")).slice(0, 4) || null,
    address: t(fd.get("address"), 300) || null,
    hire_date: t(fd.get("hire_date"), 10),
    status: (t(fd.get("status"), 20) || "active") as EmployeeStatus,
    pay_type: payType,
    pay_rate_cents: rateCents,
    pay_frequency: t(fd.get("pay_frequency"), 20) as PayFrequency,
    filing_status: t(fd.get("filing_status"), 20) as FilingStatus,
    multiple_jobs: fd.get("multiple_jobs") === "on",
    step3_credit_cents: toCents(t(fd.get("step3_credit"), 20) || "0") ?? 0,
    step4a_cents: toCents(t(fd.get("step4a"), 20) || "0") ?? 0,
    step4b_cents: toCents(t(fd.get("step4b"), 20) || "0") ?? 0,
    step4c_cents: toCents(t(fd.get("step4c"), 20) || "0") ?? 0,
  };
}

export async function createEmployee(_p: ActionState, fd: FormData): Promise<ActionState> {
  await requireAdmin();
  const f = employeeFields(fd);
  if (f.full_name.length < 2) return { error: "Enter the employee's full name." };
  if (!f.hire_date) return { error: "Enter a hire date." };
  if (!["hourly", "salary"].includes(f.pay_type)) return { error: "Choose hourly or salary." };
  if (f.pay_rate_cents === null || f.pay_rate_cents <= 0) return { error: f.pay_type === "hourly" ? "Enter a valid hourly rate." : "Enter a valid annual salary." };
  if (!["weekly", "biweekly", "semimonthly", "monthly"].includes(f.pay_frequency)) return { error: "Choose a pay frequency." };
  if (!["mfj", "single_or_other"].includes(f.filing_status)) return { error: "Choose a W-4 filing status." };
  if (f.ssn_last4 && f.ssn_last4.length !== 4) return { error: "SSN last 4 must be exactly 4 digits, or leave it blank." };
  const { data, error } = await db().from("employees").insert(f).select("id").single();
  if (error || !data) return { error: "Could not save this employee." };
  redirect(`/admin/payroll/employees/${data.id}`);
}

export async function updateEmployee(id: string, _p: ActionState, fd: FormData): Promise<ActionState> {
  await requireAdmin();
  const f = employeeFields(fd);
  if (f.full_name.length < 2) return { error: "Enter the employee's full name." };
  if (f.pay_rate_cents === null || f.pay_rate_cents <= 0) return { error: f.pay_type === "hourly" ? "Enter a valid hourly rate." : "Enter a valid annual salary." };
  if (f.ssn_last4 && f.ssn_last4.length !== 4) return { error: "SSN last 4 must be exactly 4 digits, or leave it blank." };
  const termination_date = t(fd.get("termination_date"), 10) || null;
  const { error } = await db().from("employees").update({ ...f, termination_date, updated_at: new Date().toISOString() }).eq("id", id);
  if (error) return { error: "Could not save these changes." };
  revalidatePath(`/admin/payroll/employees/${id}`);
  return { error: "", ok: "Saved." };
}

export async function createRun(_p: ActionState, fd: FormData): Promise<ActionState> {
  const actor = await requireAdmin();
  const period_start = t(fd.get("period_start"), 10);
  const period_end = t(fd.get("period_end"), 10);
  const pay_date = t(fd.get("pay_date"), 10);
  if (!period_start || !period_end || !pay_date) return { error: "Enter the period start, period end, and pay date." };
  if (period_end < period_start) return { error: "The period end must be on or after the period start." };
  const result = await createPayrollRun(actor, period_start, period_end, pay_date);
  if ("error" in result) return { error: result.error };
  redirect(`/admin/payroll/${result.id}`);
}

export async function setHours(runId: string, employeeId: string, _p: ActionState, fd: FormData): Promise<ActionState> {
  const actor = await requireAdmin();
  const hours = Number(t(fd.get("hours"), 10));
  if (!Number.isFinite(hours) || hours < 0) return { error: "Enter a valid number of hours." };
  const result = await setPayrollItemHours(actor, runId, employeeId, hours);
  if ("error" in result) return { error: result.error };
  revalidatePath(`/admin/payroll/${runId}`);
  return { error: "" };
}

export async function recomputeRun(runId: string, _p: ActionState, _fd: FormData): Promise<ActionState> {
  const actor = await requireAdmin();
  const result = await recomputePayrollRun(actor, runId);
  if ("error" in result) return { error: result.error };
  revalidatePath(`/admin/payroll/${runId}`);
  return { error: "", ok: "Recomputed." };
}

async function notifyOwner(event: "submitted" | "approved" | "paid" | "voided", actor: string, runId: string) {
  const run = await loadPayrollRun(runId);
  if (!run) return;
  const items = await loadPayrollItems(runId);
  const totals = runTotals(items);
  const employerTaxes = totals.socialSecurityEmployer + totals.medicareEmployer + totals.futaEmployer + totals.flReemploymentEmployer;
  await sendMail({
    to: process.env.NOTIFY_EMAIL || "",
    ...payrollRunEmail(event, actor, runId, { start: run.period_start, end: run.period_end, payDate: run.pay_date }, { gross: totals.gross, netPay: totals.netPay, employerTaxes }, items.length),
  });
}

export async function submitRun(runId: string, _p: ActionState, _fd: FormData): Promise<ActionState> {
  const actor = await requireAdmin();
  const result = await submitPayrollRunForApproval(actor, runId);
  if ("error" in result) return { error: result.error };
  await notifyOwner("submitted", actor, runId);
  revalidatePath(`/admin/payroll/${runId}`);
  return { error: "" };
}

export async function approveRun(runId: string, _p: ActionState, _fd: FormData): Promise<ActionState> {
  // The approval gate: only the owner or whoever is assigned the payroll role can approve a run.
  const { email: actor } = await requireRole(["owner", "payroll"]);
  const result = await approvePayrollRun(actor, runId);
  if ("error" in result) return { error: result.error };
  await notifyOwner("approved", actor, runId);
  revalidatePath(`/admin/payroll/${runId}`);
  return { error: "" };
}

export async function markPaid(runId: string, _p: ActionState, _fd: FormData): Promise<ActionState> {
  // Same gate as approval: marking a run paid is a money-moving confirmation, not a clerical step.
  const { email: actor } = await requireRole(["owner", "payroll"]);
  const result = await markPayrollRunPaid(actor, runId);
  if ("error" in result) return { error: result.error };
  await notifyOwner("paid", actor, runId);
  revalidatePath(`/admin/payroll/${runId}`);
  return { error: "" };
}

export async function voidRun(runId: string, _p: ActionState, _fd: FormData): Promise<ActionState> {
  const actor = await requireAdmin();
  const result = await voidPayrollRun(actor, runId);
  if ("error" in result) return { error: result.error };
  await notifyOwner("voided", actor, runId);
  revalidatePath(`/admin/payroll/${runId}`);
  return { error: "" };
}
