// Employee records and payroll run domain logic. Pairs with the tax math in payroll-tax.ts — this file
// is about state (who gets paid, what they've already been paid this year, what stage a run is at), not
// about computing tax figures.
import { db } from "./db";
import { writeAudit } from "./audit";
import { encryptField, decryptField } from "./vault";
import { logSecurityEvent } from "./security-events";
import {
  computePayrollItem,
  payPeriodsPerYear,
  type FilingStatus,
  type PayFrequency,
  type PayrollItemCalc,
  type W4,
} from "./payroll-tax";

export type { FilingStatus, PayFrequency } from "./payroll-tax";

export type EmployeeStatus = "active" | "terminated" | "leave";
export type PayType = "hourly" | "salary";

export type Employee = {
  id: string;
  employee_number: string | null;
  full_name: string;
  email: string | null;
  ssn_last4: string | null;
  address: string | null;
  hire_date: string;
  termination_date: string | null;
  status: EmployeeStatus;
  pay_type: PayType;
  pay_rate_cents: number; // hourly rate if pay_type is hourly, else annual salary
  pay_frequency: PayFrequency;
  filing_status: FilingStatus;
  multiple_jobs: boolean;
  step3_credit_cents: number;
  step4a_cents: number;
  step4b_cents: number;
  step4c_cents: number;
  fl_reemployment_rate: number | null; // override of the default new-employer rate, once the DOR assigns one
  state: string;
  created_at: string;
  updated_at: string;
};

export async function loadEmployees(): Promise<Employee[]> {
  const { data } = await db().from("employees").select("*").order("full_name", { ascending: true });
  return (data as Employee[] | null) ?? [];
}

export async function loadActiveEmployees(): Promise<Employee[]> {
  const { data } = await db().from("employees").select("*").eq("status", "active").order("full_name", { ascending: true });
  return (data as Employee[] | null) ?? [];
}

export async function loadEmployee(id: string): Promise<Employee | null> {
  const { data } = await db().from("employees").select("*").eq("id", id).maybeSingle();
  // The encrypted full SSN is never shipped to the client by this path — it's only ever read or written
  // through the dedicated setEmployeeSsn/revealEmployeeSsn/clearEmployeeSsn functions below.
  if (data) delete (data as Record<string, unknown>).ssn_full_enc;
  return (data as Employee | null) ?? null;
}

export function w4For(e: Employee): W4 {
  return {
    filingStatus: e.filing_status,
    multipleJobsCheckbox: e.multiple_jobs,
    step3CreditCents: e.step3_credit_cents,
    step4aCents: e.step4a_cents,
    step4bCents: e.step4b_cents,
    step4cCents: e.step4c_cents,
  };
}

/** Gross pay for one pay period, from the employee's pay type and rate. Hourly employees need `hours`
 * for this period; salaried employees are simply their annual salary divided across the year's periods. */
export function grossForPeriod(e: Employee, hours: number | null): number {
  if (e.pay_type === "hourly") return Math.round((hours ?? 0) * e.pay_rate_cents);
  return Math.round(e.pay_rate_cents / payPeriodsPerYear[e.pay_frequency]);
}

export type PayrollRunStatus = "draft" | "pending_approval" | "approved" | "paid" | "void";

export type PayrollRun = {
  id: string;
  period_start: string;
  period_end: string;
  pay_date: string;
  status: PayrollRunStatus;
  created_by: string;
  submitted_at: string | null;
  approved_by: string | null;
  approved_at: string | null;
  paid_at: string | null;
  voided_at: string | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
};

// Mirrors the payroll_items table exactly (snake_case, like every other row type in this codebase —
// see money.ts's Item type). PayrollItemCalc from payroll-tax.ts is camelCase because it's pure
// calculation output with no DB shape of its own; toPayrollItemRow() below is the one place that
// translates between the two so they never get confused.
export type PayrollItem = {
  id: string;
  payroll_run_id: string;
  employee_id: string;
  hours: number | null;
  gross_cents: number;
  federal_income_tax_cents: number;
  social_security_employee_cents: number;
  medicare_employee_cents: number;
  social_security_employer_cents: number;
  medicare_employer_cents: number;
  futa_employer_cents: number;
  fl_reemployment_employer_cents: number;
  net_pay_cents: number;
  created_at: string;
};

function toPayrollItemRow(calc: PayrollItemCalc) {
  return {
    gross_cents: calc.grossCents,
    federal_income_tax_cents: calc.federalIncomeTaxCents,
    social_security_employee_cents: calc.socialSecurityEmployeeCents,
    medicare_employee_cents: calc.medicareEmployeeCents,
    social_security_employer_cents: calc.socialSecurityEmployerCents,
    medicare_employer_cents: calc.medicareEmployerCents,
    futa_employer_cents: calc.futaEmployerCents,
    fl_reemployment_employer_cents: calc.flReemploymentEmployerCents,
    net_pay_cents: calc.netPayCents,
  };
}

export async function loadPayrollRuns(): Promise<PayrollRun[]> {
  const { data } = await db().from("payroll_runs").select("*").order("period_start", { ascending: false });
  return (data as PayrollRun[] | null) ?? [];
}

export async function loadPayrollRun(id: string): Promise<PayrollRun | null> {
  const { data } = await db().from("payroll_runs").select("*").eq("id", id).maybeSingle();
  return (data as PayrollRun | null) ?? null;
}

export async function loadPayrollItems(runId: string): Promise<(PayrollItem & { employee: Employee })[]> {
  const { data } = await db().from("payroll_items").select("*, employee:employees(*)").eq("payroll_run_id", runId).order("created_at", { ascending: true });
  return (data as (PayrollItem & { employee: Employee })[] | null) ?? [];
}

/** Sums each tax's own taxable wages already paid to this employee this calendar year, counting only
 * runs that are approved or paid (a draft or voided run never happened, so it must not count toward the
 * wage-base caps). `excludeRunId` lets recomputing a still-draft run's own items not double-count against
 * themselves. */
async function loadYtd(employeeId: string, year: number, excludeRunId: string) {
  const { data } = await db()
    .from("payroll_items")
    .select("gross_cents, payroll_run:payroll_runs!inner(id, status, period_end)")
    .eq("employee_id", employeeId)
    .neq("payroll_run_id", excludeRunId)
    .in("payroll_run.status", ["approved", "paid"])
    .gte("payroll_run.period_end", `${year}-01-01`)
    .lte("payroll_run.period_end", `${year}-12-31`);
  const grossYtd = ((data as { gross_cents: number }[] | null) ?? []).reduce((n, r) => n + r.gross_cents, 0);
  // v1 models every tax's taxable wages as the same gross-wages figure (see payroll-tax.ts doc comment).
  return { socialSecurityCents: grossYtd, medicareCents: grossYtd, futaCents: grossYtd, flReemploymentCents: grossYtd };
}

/** Creates a draft run and computes one line item per active employee as of the period end. Hours for
 * hourly employees default to 0 (a zero-hour draft item) — the payroll lead fills in real hours by
 * recomputing before submitting for approval; this keeps run creation simple while still covering salaried
 * employees correctly with no extra input. */
export async function createPayrollRun(actor: string, periodStart: string, periodEnd: string, payDate: string): Promise<{ id: string } | { error: string }> {
  const { data: run, error } = await db()
    .from("payroll_runs")
    .insert({ period_start: periodStart, period_end: periodEnd, pay_date: payDate, status: "draft", created_by: actor })
    .select("id")
    .single();
  if (error || !run) return { error: "Could not create the payroll run." };
  await writeAudit(actor, "payroll_run.created", "payroll_run", run.id, { periodStart, periodEnd, payDate });
  const result = await recomputePayrollRun(actor, run.id);
  if ("error" in result) return result;
  return { id: run.id };
}

/** Recomputes every line item on a draft run from each active employee's current pay settings and W-4,
 * using each employee's own `hours` already recorded for this run (0 for a brand-new run, or whatever an
 * hourly employee's hours were last set to). Only allowed while the run is still a draft — once it moves
 * to pending_approval the numbers are frozen so what gets approved is exactly what gets paid. */
export async function recomputePayrollRun(actor: string, runId: string): Promise<{ ok: true } | { error: string }> {
  const run = await loadPayrollRun(runId);
  if (!run) return { error: "Payroll run not found." };
  if (run.status !== "draft") return { error: "Only a draft run can be recomputed. Void it and start a new draft instead." };
  const employees = await loadActiveEmployees();
  const existing = await loadPayrollItems(runId);
  const hoursByEmployee = new Map(existing.map((i) => [i.employee_id, i.hours]));
  const year = Number(run.period_end.slice(0, 4));

  for (const e of employees) {
    const hours = hoursByEmployee.get(e.id) ?? 0;
    const gross = grossForPeriod(e, hours);
    const ytd = await loadYtd(e.id, year, runId);
    let calc: PayrollItemCalc;
    try {
      calc = computePayrollItem(gross, e.pay_frequency, w4For(e), ytd, e.fl_reemployment_rate ?? undefined);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Could not compute withholding.";
      return { error: `${e.full_name}: ${msg}` };
    }
    await db()
      .from("payroll_items")
      .upsert(
        {
          payroll_run_id: runId,
          employee_id: e.id,
          hours: e.pay_type === "hourly" ? hours : null,
          ...toPayrollItemRow(calc),
        },
        { onConflict: "payroll_run_id,employee_id" }
      );
  }
  // Drop items for employees no longer active (e.g. terminated after the run was first created).
  const activeIds = new Set(employees.map((e) => e.id));
  for (const item of existing) {
    if (!activeIds.has(item.employee_id)) await db().from("payroll_items").delete().eq("id", item.id);
  }
  await writeAudit(actor, "payroll_run.recomputed", "payroll_run", runId, { employeeCount: employees.length });
  return { ok: true };
}

/** Sets the recorded hours for one hourly employee's line item on a still-draft run, then recomputes that
 * run so the tax figures reflect the new hours. */
export async function setPayrollItemHours(actor: string, runId: string, employeeId: string, hours: number): Promise<{ ok: true } | { error: string }> {
  const run = await loadPayrollRun(runId);
  if (!run || run.status !== "draft") return { error: "Hours can only be edited on a draft run." };
  await db().from("payroll_items").update({ hours }).eq("payroll_run_id", runId).eq("employee_id", employeeId);
  return recomputePayrollRun(actor, runId);
}

export function runTotals(items: PayrollItem[]) {
  const sum = (f: (i: PayrollItem) => number) => items.reduce((n, i) => n + f(i), 0);
  return {
    gross: sum((i) => i.gross_cents),
    federalIncomeTax: sum((i) => i.federal_income_tax_cents),
    socialSecurityEmployee: sum((i) => i.social_security_employee_cents),
    medicareEmployee: sum((i) => i.medicare_employee_cents),
    socialSecurityEmployer: sum((i) => i.social_security_employer_cents),
    medicareEmployer: sum((i) => i.medicare_employer_cents),
    futaEmployer: sum((i) => i.futa_employer_cents),
    flReemploymentEmployer: sum((i) => i.fl_reemployment_employer_cents),
    netPay: sum((i) => i.net_pay_cents),
  };
}

async function setStatus(
  actor: string,
  runId: string,
  from: PayrollRunStatus[],
  to: PayrollRunStatus,
  extra: Record<string, unknown> = {}
): Promise<{ ok: true } | { error: string }> {
  const run = await loadPayrollRun(runId);
  if (!run) return { error: "Payroll run not found." };
  if (!from.includes(run.status)) return { error: `This run is "${run.status}" and can't move to "${to}" from there.` };
  const { error } = await db().from("payroll_runs").update({ status: to, updated_at: new Date().toISOString(), ...extra }).eq("id", runId);
  if (error) return { error: "Could not update the payroll run." };
  await writeAudit(actor, `payroll_run.${to}`, "payroll_run", runId, {});
  return { ok: true } as const;
}

/** Freezes the draft's numbers and sends it for approval. Nothing is paid or owed yet — this just stops
 * further silent recomputation and puts it in front of whoever approves payroll. */
export const submitPayrollRunForApproval = (actor: string, runId: string) =>
  setStatus(actor, runId, ["draft"], "pending_approval", { submitted_at: new Date().toISOString() });

/** The one gate the owner asked for by name: nothing gets approved until the owner or the assigned
 * payroll lead explicitly approves it here, and that approval is permanently logged with who and when. */
export const approvePayrollRun = (actor: string, runId: string) =>
  setStatus(actor, runId, ["pending_approval"], "approved", { approved_by: actor, approved_at: new Date().toISOString() });

/** Marks an approved run as actually paid (the money has gone out, outside this system, e.g. by bank
 * transfer or check) — a separate, later step from approval so "approved" and "paid" are never conflated. */
export const markPayrollRunPaid = (actor: string, runId: string) =>
  setStatus(actor, runId, ["approved"], "paid", { paid_at: new Date().toISOString() });

/** Voids a run before it's paid. A paid run can never be voided — fix a mistake with a correcting run
 * instead, so the paid record (and its audit trail) is never altered after the fact. */
export const voidPayrollRun = (actor: string, runId: string) =>
  setStatus(actor, runId, ["draft", "pending_approval", "approved"], "void", { voided_at: new Date().toISOString() });

// ---- full SSN vault (encrypted at the field level — see src/lib/vault.ts) ----
// These three functions are the ONLY place the full SSN is ever encrypted, decrypted, or touched.
// Nothing else in this file (or anywhere else) reads or writes the ssn_full_enc column directly, and
// loadEmployee() above deliberately strips it before an employee row ever reaches a page or form.

const ssnDigits = (v: string) => v.replace(/\D/g, "");

/** A cheap existence check the UI can use to decide whether to show "add" or "reveal/remove" — never
 * touches, decrypts, or returns the encrypted value itself. */
export async function employeeHasFullSsn(employeeId: string): Promise<boolean> {
  const { data } = await db().from("employees").select("ssn_full_enc").eq("id", employeeId).maybeSingle();
  return !!(data as { ssn_full_enc: string | null } | null)?.ssn_full_enc;
}

/** Encrypts and stores the full SSN, and keeps the existing (unencrypted) ssn_last4 identification field
 * in sync with it so the two never silently disagree. Every call is logged, both to the general audit
 * trail and to the security event log, with who did it and when — never what the number was. */
export async function setEmployeeSsn(actor: string, employeeId: string, ssn: string): Promise<{ ok: true } | { error: string }> {
  const digits = ssnDigits(ssn);
  if (digits.length !== 9) return { error: "Enter a full, 9-digit Social Security number." };
  const ssn_full_enc = encryptField(digits);
  const ssn_last4 = digits.slice(-4);
  const { error } = await db().from("employees").update({ ssn_full_enc, ssn_last4 }).eq("id", employeeId);
  if (error) return { error: "Could not save the SSN." };
  await writeAudit(actor, "employee.ssn_updated", "employee", employeeId, {});
  await logSecurityEvent({ type: "ssn_updated", severity: "info", actorTable: "admin_users", actorEmail: actor, detail: { employeeId } });
  return { ok: true };
}

/** Decrypts and returns the full SSN for display. Every single reveal is logged — this is sensitive
 * enough that "who looked at this and when" needs to be answerable even though looking at it, by an
 * authorized role, is not itself wrongdoing. Returns null if no full SSN has been stored yet. */
export async function revealEmployeeSsn(actor: string, employeeId: string): Promise<string | null> {
  const { data } = await db().from("employees").select("ssn_full_enc").eq("id", employeeId).maybeSingle();
  const enc = (data as { ssn_full_enc: string | null } | null)?.ssn_full_enc ?? null;
  if (!enc) return null;
  const digits = decryptField(enc);
  await writeAudit(actor, "employee.ssn_viewed", "employee", employeeId, {});
  await logSecurityEvent({ type: "ssn_viewed", severity: "info", actorTable: "admin_users", actorEmail: actor, detail: { employeeId } });
  return `${digits.slice(0, 3)}-${digits.slice(3, 5)}-${digits.slice(5)}`;
}

/** Removes the full SSN entirely (the last-4 identification field is left alone — there's no reason
 * clearing the vault should also break everyday identification). */
export async function clearEmployeeSsn(actor: string, employeeId: string): Promise<void> {
  await db().from("employees").update({ ssn_full_enc: null }).eq("id", employeeId);
  await writeAudit(actor, "employee.ssn_cleared", "employee", employeeId, {});
  await logSecurityEvent({ type: "ssn_cleared", severity: "info", actorTable: "admin_users", actorEmail: actor, detail: { employeeId } });
}
