// Owner-only financial reporting: how much the company actually brought in, spent, and kept, month by
// month. This is TSM's OWN bookkeeping (not anything about or shown to a customer, and not tax
// preparation or tax advice to anyone) -- a rough, internal "how is the business doing" view, same
// spirit as the existing monthly revenue goal.
import { db } from "./db";
import { totals, type Item } from "./money";
import type { Invoice } from "./invoices";

export type ExpenseCategory = "contractors" | "software" | "marketing" | "office" | "state_fees" | "bank_fees" | "legal_accounting" | "other";

export const EXPENSE_CATEGORIES: { value: ExpenseCategory; label: string }[] = [
  { value: "contractors", label: "Contractors" },
  { value: "software", label: "Software & subscriptions" },
  { value: "marketing", label: "Marketing & advertising" },
  { value: "office", label: "Office & supplies" },
  { value: "state_fees", label: "State & filing fees" },
  { value: "bank_fees", label: "Bank & processing fees" },
  { value: "legal_accounting", label: "Legal & accounting" },
  { value: "other", label: "Other" },
];

export type Expense = {
  id: string;
  description: string;
  category: ExpenseCategory;
  amount_cents: number;
  expense_date: string;
  notes: string | null;
  created_by: string;
  created_at: string;
};

export async function addExpense(
  actor: string,
  input: { description: string; category: ExpenseCategory; amountCents: number; expenseDate: string; notes?: string }
): Promise<{ ok: true } | { error: string }> {
  const description = input.description.trim();
  if (!description) return { error: "Enter a description." };
  if (!Number.isFinite(input.amountCents) || input.amountCents <= 0) return { error: "Enter a valid amount." };
  if (!/^\d{4}-\d{2}-\d{2}$/.test(input.expenseDate)) return { error: "Enter a valid date." };
  if (!EXPENSE_CATEGORIES.some((c) => c.value === input.category)) return { error: "Choose a category." };

  const { error } = await db().from("expenses").insert({
    description,
    category: input.category,
    amount_cents: Math.round(input.amountCents),
    expense_date: input.expenseDate,
    notes: input.notes?.trim() || null,
    created_by: actor,
  });
  if (error) return { error: "Could not save this expense." };
  return { ok: true };
}

export async function deleteExpense(id: string): Promise<void> {
  await db().from("expenses").delete().eq("id", id);
}

export async function listExpenses(start: string, end: string): Promise<Expense[]> {
  const { data } = await db().from("expenses").select("*").gte("expense_date", start).lte("expense_date", end).order("expense_date", { ascending: false });
  return (data ?? []) as Expense[];
}

/** Actual revenue recognized in [start, end] -- paid invoices, counting only the line items the
 * customer actually kept (same math the monthly revenue goal already uses). */
async function revenueCentsInRange(start: string, end: string): Promise<number> {
  const d = db();
  const { data: paidRows } = await d.from("invoices").select("*").eq("status", "paid").gte("paid_at", start).lte("paid_at", `${end}T23:59:59`);
  const paid = (paidRows ?? []) as Invoice[];
  if (!paid.length) return 0;
  const ids = paid.map((i) => i.id);
  const { data: itemRows } = await d.from("invoice_items").select("*").in("invoice_id", ids);
  const byInv = new Map<string, Item[]>();
  for (const it of (itemRows ?? []) as (Item & { invoice_id: string })[]) byInv.set(it.invoice_id, [...(byInv.get(it.invoice_id) ?? []), it]);
  return paid.reduce((n, i) => n + totals(byInv.get(i.id) ?? [], new Set(i.selections ?? [])).dueToday, 0);
}

/** What payroll actually cost the company in [start, end] -- gross pay plus the employer's own share of
 * taxes (not the employee's net pay, and not draft/unapproved runs that haven't actually happened). */
async function payrollCostCentsInRange(start: string, end: string): Promise<number> {
  const d = db();
  const { data: runs } = await d
    .from("payroll_runs")
    .select("id")
    .in("status", ["approved", "paid"])
    .gte("pay_date", start)
    .lte("pay_date", end);
  const runIds = ((runs ?? []) as { id: string }[]).map((r) => r.id);
  if (!runIds.length) return 0;
  const { data: items } = await d
    .from("payroll_items")
    .select("gross_cents, social_security_employer_cents, medicare_employer_cents, futa_employer_cents, fl_reemployment_employer_cents")
    .in("payroll_run_id", runIds);
  type Row = { gross_cents: number; social_security_employer_cents: number; medicare_employer_cents: number; futa_employer_cents: number; fl_reemployment_employer_cents: number };
  return ((items ?? []) as Row[]).reduce(
    (n, r) => n + r.gross_cents + r.social_security_employer_cents + r.medicare_employer_cents + r.futa_employer_cents + r.fl_reemployment_employer_cents,
    0
  );
}

function expensesCentsInRange(rows: Expense[], start: string, end: string): number {
  return rows.filter((e) => e.expense_date >= start && e.expense_date <= end).reduce((n, e) => n + e.amount_cents, 0);
}

export type MonthFigures = {
  monthStart: string;
  label: string;
  revenueCents: number;
  payrollCents: number;
  expensesCents: number;
  netCents: number;
};

/** Revenue, payroll cost, other expenses, and net income for the current month plus the `trailing`
 * months before it (oldest first) -- the data behind the finances dashboard's month-by-month table. */
export async function monthlyFigures(trailing = 11): Promise<MonthFigures[]> {
  const now = new Date();
  const months: { start: Date; end: Date }[] = [];
  for (let i = trailing; i >= 0; i--) {
    const start = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - i, 1));
    const end = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - i + 1, 0));
    months.push({ start, end });
  }
  const fmt = (x: Date) => x.toISOString().slice(0, 10);
  const earliest = fmt(months[0].start);
  const latest = fmt(months[months.length - 1].end);
  const allExpenses = await listExpenses(earliest, latest);

  const out: MonthFigures[] = [];
  for (const { start, end } of months) {
    const s = fmt(start);
    const e = fmt(end);
    const [revenueCents, payrollCents] = await Promise.all([revenueCentsInRange(s, e), payrollCostCentsInRange(s, e)]);
    const expensesCents = expensesCentsInRange(allExpenses, s, e);
    out.push({
      monthStart: s,
      label: start.toLocaleDateString("en-US", { month: "long", year: "numeric", timeZone: "UTC" }),
      revenueCents,
      payrollCents,
      expensesCents,
      netCents: revenueCents - payrollCents - expensesCents,
    });
  }
  return out;
}
