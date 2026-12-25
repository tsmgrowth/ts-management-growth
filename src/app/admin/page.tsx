import Link from "next/link";
import { PageHero, Section } from "@/components/page-shell";
import { AdminNav } from "@/components/admin-nav";
import { GoalForm } from "@/components/goal-form";
import { QuickUnlockNudge } from "@/components/quick-unlock-nudge";
import { consumeQuickUnlockNudge } from "@/lib/quick-unlock";
import { listCredentials } from "@/lib/webauthn";
import { db } from "@/lib/db";
import { getAdminContext, requireAdmin } from "@/lib/session";
import { invoiceLabel, type Customer, type Invoice } from "@/lib/invoices";
import { newLeadCount } from "@/lib/leads";
import { totals, usd, type Item } from "@/lib/money";
import { loadEmployees, loadPayrollRuns } from "@/lib/payroll";
import { currentGoal, computePace } from "@/lib/goals";

export const dynamic = "force-dynamic";
export const metadata = { title: "Dashboard" };

const isOverdue = (i: Invoice) => i.status === "sent" && !!i.due_date && i.due_date < new Date().toISOString().slice(0, 10);
const monthStart = () => new Date(Date.UTC(new Date().getUTCFullYear(), new Date().getUTCMonth(), 1)).toISOString().slice(0, 10);

/** Customers/invoices overview — the original dashboard content, now scoped to the roles that actually
 * work with customer data (owner and support). HR and payroll never see this section. */
async function CustomerInvoiceSection() {
  const d = db();
  const [{ count: customerCount }, { data: statInvoices }, { data: recentCustomers }, { data: recentInvoices }, newLeads] = await Promise.all([
    d.from("customers").select("id", { count: "exact", head: true }),
    d.from("invoices").select("*").in("status", ["sent", "paid"]),
    d.from("customers").select("*").order("created_at", { ascending: false }).limit(8),
    d.from("invoices").select("*").order("created_at", { ascending: false }).limit(8),
    newLeadCount(),
  ]);

  const stat = (statInvoices ?? []) as Invoice[];
  const recent = (recentInvoices ?? []) as Invoice[];
  const custMap = new Map(((recentCustomers ?? []) as Customer[]).map((c) => [c.id, c]));
  const missingCustomerIds = [...new Set(recent.map((i) => i.customer_id).filter((id) => !custMap.has(id)))];
  if (missingCustomerIds.length) {
    const { data: extra } = await d.from("customers").select("*").in("id", missingCustomerIds);
    for (const c of (extra ?? []) as Customer[]) custMap.set(c.id, c);
  }

  const allIds = [...new Set([...stat.map((i) => i.id), ...recent.map((i) => i.id)])];
  const { data: itemRows } = allIds.length ? await d.from("invoice_items").select("*").in("invoice_id", allIds) : { data: [] as (Item & { invoice_id: string })[] };
  const byInv = new Map<string, Item[]>();
  for (const it of (itemRows ?? []) as (Item & { invoice_id: string })[]) byInv.set(it.invoice_id, [...(byInv.get(it.invoice_id) ?? []), it]);
  const value = (i: Invoice) => totals(byInv.get(i.id) ?? [], new Set(i.selections ?? [])).dueToday;

  const open = stat.filter((i) => i.status === "sent");
  const paid = stat.filter((i) => i.status === "paid");
  const overdue = open.filter(isOverdue);

  return (
    <>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Link href="/admin/leads" className="card transition hover:border-brand-600"><p className="text-sm text-muted">New leads</p><p className="mt-1 text-2xl font-semibold">{newLeads}</p></Link>
        <Link href="/admin/customers" className="card transition hover:border-brand-600"><p className="text-sm text-muted">Customers</p><p className="mt-1 text-2xl font-semibold">{customerCount ?? 0}</p></Link>
        <Link href="/admin/invoices?status=sent" className="card transition hover:border-brand-600">
          <p className="text-sm text-muted">Awaiting payment</p>
          <p className="mt-1 text-2xl font-semibold">{open.length} ({usd(open.reduce((n, i) => n + value(i), 0))})</p>
          {overdue.length > 0 && <p className="mt-1 text-sm font-semibold text-red-700">{overdue.length} overdue</p>}
        </Link>
        <Link href="/admin/invoices?status=paid" className="card transition hover:border-brand-600"><p className="text-sm text-muted">Paid</p><p className="mt-1 text-2xl font-semibold">{paid.length} ({usd(paid.reduce((n, i) => n + value(i), 0))})</p></Link>
      </div>

      <div className="mt-10 flex flex-wrap items-center justify-between gap-4">
        <h2 className="text-2xl font-semibold tracking-tight">Recent customers</h2>
        <div className="flex gap-3">
          <Link href="/admin/customers" className="btn btn-ghost">View all</Link>
          <Link href="/admin/customers/new" className="btn btn-primary">New customer</Link>
        </div>
      </div>
      <div className="mt-4 overflow-x-auto rounded-2xl border border-line">
        <table className="w-full text-left text-[0.98rem]">
          <caption className="sr-only">Recent customers</caption>
          <thead className="bg-mist text-sm"><tr><th scope="col" className="px-4 py-3">Name</th><th scope="col" className="px-4 py-3">Email</th><th scope="col" className="px-4 py-3">Country</th></tr></thead>
          <tbody>
            {((recentCustomers ?? []) as Customer[]).map((c) => (
              <tr key={c.id} className="border-t border-line"><th scope="row" className="px-4 py-3 font-medium"><Link className="text-brand-700 underline" href={`/admin/customers/${c.id}`}>{c.name}</Link>{c.company ? <span className="font-normal text-muted"> ({c.company})</span> : null}</th><td className="px-4 py-3">{c.email}</td><td className="px-4 py-3 text-muted">{c.country ?? ""}</td></tr>
            ))}
            {(recentCustomers ?? []).length === 0 && <tr><td colSpan={3} className="px-4 py-6 text-muted">No customers yet.</td></tr>}
          </tbody>
        </table>
      </div>

      <div className="mt-12 flex flex-wrap items-center justify-between gap-4">
        <h2 className="text-2xl font-semibold tracking-tight">Recent invoices</h2>
        <Link href="/admin/invoices" className="btn btn-ghost">View all</Link>
      </div>
      <div className="mt-4 overflow-x-auto rounded-2xl border border-line">
        <table className="w-full text-left text-[0.98rem]">
          <caption className="sr-only">Recent invoices</caption>
          <thead className="bg-mist text-sm"><tr><th scope="col" className="px-4 py-3">Invoice</th><th scope="col" className="px-4 py-3">Customer</th><th scope="col" className="px-4 py-3">Status</th><th scope="col" className="px-4 py-3">Amount</th></tr></thead>
          <tbody>
            {recent.map((i) => (
              <tr key={i.id} className="border-t border-line">
                <th scope="row" className="px-4 py-3 font-medium"><Link className="text-brand-700 underline" href={`/admin/invoices/${i.id}`}>{invoiceLabel(i.number)}</Link></th>
                <td className="px-4 py-3">{custMap.get(i.customer_id)?.name ?? ""}</td>
                <td className="px-4 py-3 capitalize">{i.status}{isOverdue(i) ? <span className="ml-2 rounded-full bg-red-100 px-2 py-0.5 text-xs font-semibold normal-case text-red-800">Overdue</span> : null}</td>
                <td className="px-4 py-3">{usd(value(i))}</td>
              </tr>
            ))}
            {recent.length === 0 && <tr><td colSpan={4} className="px-4 py-6 text-muted">No invoices yet.</td></tr>}
          </tbody>
        </table>
      </div>
    </>
  );
}

/** Employee headcount by status — all an HR account needs at a glance, with no payroll dollar figures
 * or customer data mixed in. */
async function HrSection() {
  const employees = await loadEmployees();
  const active = employees.filter((e) => e.status === "active").length;
  const onLeave = employees.filter((e) => e.status === "leave").length;
  const terminated = employees.filter((e) => e.status === "terminated").length;
  return (
    <div>
      <h2 className="text-2xl font-semibold tracking-tight">Employees</h2>
      <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Link href="/admin/payroll/employees" className="card transition hover:border-brand-600"><p className="text-sm text-muted">Active</p><p className="mt-1 text-2xl font-semibold">{active}</p></Link>
        <Link href="/admin/payroll/employees" className="card transition hover:border-brand-600"><p className="text-sm text-muted">On leave</p><p className="mt-1 text-2xl font-semibold">{onLeave}</p></Link>
        <Link href="/admin/payroll/employees" className="card transition hover:border-brand-600"><p className="text-sm text-muted">Terminated</p><p className="mt-1 text-2xl font-semibold">{terminated}</p></Link>
        <Link href="/admin/payroll/employees/new" className="card flex items-center justify-center text-center font-semibold text-brand-700 transition hover:border-brand-600">Add an employee</Link>
      </div>
    </div>
  );
}

/** Payroll run status counts — what a payroll lead actually checks first: is anything waiting on them. */
async function PayrollSection() {
  const runs = await loadPayrollRuns();
  const byStatus = (s: string) => runs.filter((r) => r.status === s).length;
  return (
    <div>
      <h2 className="text-2xl font-semibold tracking-tight">Payroll runs</h2>
      <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Link href="/admin/payroll" className="card transition hover:border-brand-600"><p className="text-sm text-muted">Draft</p><p className="mt-1 text-2xl font-semibold">{byStatus("draft")}</p></Link>
        <Link href="/admin/payroll" className="card transition hover:border-brand-600"><p className="text-sm text-muted">Awaiting approval</p><p className="mt-1 text-2xl font-semibold">{byStatus("pending_approval")}</p></Link>
        <Link href="/admin/payroll" className="card transition hover:border-brand-600"><p className="text-sm text-muted">Approved, not paid</p><p className="mt-1 text-2xl font-semibold">{byStatus("approved")}</p></Link>
        <Link href="/admin/payroll/new" className="card flex items-center justify-center text-center font-semibold text-brand-700 transition hover:border-brand-600">Start a new run</Link>
      </div>
    </div>
  );
}

/** Owner-only: this month's revenue goal and whether paid invoices so far put the company on pace to
 * hit it by month's end. */
async function GoalSection() {
  const [goal, { data: paidRows }] = await Promise.all([
    currentGoal(),
    db().from("invoices").select("*").eq("status", "paid").gte("paid_at", monthStart()),
  ]);
  const paid = (paidRows ?? []) as Invoice[];
  const ids = paid.map((i) => i.id);
  const { data: itemRows } = ids.length ? await db().from("invoice_items").select("*").in("invoice_id", ids) : { data: [] as (Item & { invoice_id: string })[] };
  const byInv = new Map<string, Item[]>();
  for (const it of (itemRows ?? []) as (Item & { invoice_id: string })[]) byInv.set(it.invoice_id, [...(byInv.get(it.invoice_id) ?? []), it]);
  const actualCents = paid.reduce((n, i) => n + totals(byInv.get(i.id) ?? [], new Set(i.selections ?? [])).dueToday, 0);
  const pace = goal ? computePace(goal.goal_cents, actualCents) : null;

  return (
    <div className="card">
      <h2 className="text-xl font-semibold">This month&rsquo;s goal</h2>
      {pace ? (
        <div className="mt-3 space-y-2">
          <p className="text-3xl font-semibold">{usd(pace.actualCents)} <span className="text-base font-normal text-muted">of {usd(pace.goalCents)} ({pace.percentOfGoal}%)</span></p>
          <p className={`text-sm font-medium ${pace.onPace ? "text-green-700" : "text-red-700"}`}>
            {pace.onPace ? "On pace" : "Behind pace"} &mdash; projected {usd(pace.projectedCents)} by month&rsquo;s end (day {pace.daysElapsed} of {pace.daysInPeriod}).
          </p>
        </div>
      ) : (
        <p className="mt-2 text-sm text-muted">No goal set for this month yet.</p>
      )}
      <div className="mt-4 border-t border-line pt-4">
        <GoalForm currentCents={goal?.goal_cents ?? null} />
      </div>
    </div>
  );
}

export default async function Page({ searchParams }: { searchParams: Promise<{ denied?: string }> }) {
  await requireAdmin();
  const ctx = await getAdminContext();
  const { denied } = await searchParams;
  const role = ctx?.role;

  // Only bother checking for an existing credential when the nudge might actually show — this read
  // happens on literally every dashboard load otherwise, for a banner that's almost never relevant.
  const nudgePending = await consumeQuickUnlockNudge();
  const showNudge = nudgePending && ctx ? (await listCredentials(ctx.email)).length === 0 : false;

  return (
    <>
      <AdminNav />
      <PageHero crumbs={[{ label: "Admin" }]} title={`Welcome back, ${ctx?.name ?? "there"}`} />
      <Section className="space-y-12">
        {showNudge && <QuickUnlockNudge />}
        {denied && (
          <p className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
            Your account&rsquo;s role doesn&rsquo;t have access to that section.
          </p>
        )}
        {role === "owner" && <GoalSection />}
        {(role === "owner" || role === "support") && <CustomerInvoiceSection />}
        {(role === "owner" || role === "hr") && <HrSection />}
        {(role === "owner" || role === "payroll") && <PayrollSection />}
      </Section>
    </>
  );
}
