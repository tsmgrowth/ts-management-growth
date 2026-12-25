import { PageHero, Section } from "@/components/page-shell";
import { AdminNav } from "@/components/admin-nav";
import { ExpenseForm, ExpenseRow } from "@/components/expense-form";
import { requireRole } from "@/lib/session";
import { monthlyFigures, listExpenses } from "@/lib/finances";
import { usd } from "@/lib/money";

export const dynamic = "force-dynamic";
export const metadata = { title: "Finances" };

export default async function Page() {
  await requireRole(["owner"]);
  const months = await monthlyFigures(11);
  const current = months[months.length - 1];
  const earliest = months[0].monthStart;
  const expenses = await listExpenses(earliest, new Date().toISOString().slice(0, 10));

  return (
    <>
      <AdminNav />
      <PageHero
        crumbs={[{ label: "Finances" }]}
        title="Finances"
        lead="Revenue, payroll cost and other expenses, month by month — TSM's own books. This is an internal, rough view to help run the company; it is not tax preparation or tax advice."
      />
      <Section className="space-y-10">
        <div className="grid gap-4 sm:grid-cols-4">
          <div className="card"><p className="text-sm text-muted">Revenue this month</p><p className="mt-1 text-2xl font-semibold">{usd(current.revenueCents)}</p></div>
          <div className="card"><p className="text-sm text-muted">Payroll cost</p><p className="mt-1 text-2xl font-semibold">{usd(current.payrollCents)}</p></div>
          <div className="card"><p className="text-sm text-muted">Other expenses</p><p className="mt-1 text-2xl font-semibold">{usd(current.expensesCents)}</p></div>
          <div className="card"><p className="text-sm text-muted">Net income</p><p className={`mt-1 text-2xl font-semibold ${current.netCents >= 0 ? "text-green-700" : "text-red-700"}`}>{usd(current.netCents)}</p></div>
        </div>

        <div>
          <h2 className="text-xl font-semibold">Last 12 months</h2>
          <div className="mt-4 overflow-x-auto">
            <table className="w-full border-collapse">
              <thead>
                <tr className="border-b border-line text-left text-sm text-muted">
                  <th className="py-2 pr-3 font-medium">Month</th>
                  <th className="py-2 pr-3 font-medium text-right">Revenue</th>
                  <th className="py-2 pr-3 font-medium text-right">Payroll</th>
                  <th className="py-2 pr-3 font-medium text-right">Expenses</th>
                  <th className="py-2 pr-3 font-medium text-right">Net</th>
                </tr>
              </thead>
              <tbody>
                {[...months].reverse().map((m) => (
                  <tr key={m.monthStart} className="border-b border-line text-sm last:border-0">
                    <td className="py-2 pr-3">{m.label}</td>
                    <td className="py-2 pr-3 text-right">{usd(m.revenueCents)}</td>
                    <td className="py-2 pr-3 text-right">{usd(m.payrollCents)}</td>
                    <td className="py-2 pr-3 text-right">{usd(m.expensesCents)}</td>
                    <td className={`py-2 pr-3 text-right font-semibold ${m.netCents >= 0 ? "text-green-700" : "text-red-700"}`}>{usd(m.netCents)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div>
          <h2 className="text-xl font-semibold">Add an expense</h2>
          <div className="mt-4"><ExpenseForm /></div>
        </div>

        <div>
          <h2 className="text-xl font-semibold">Expenses (last 12 months)</h2>
          <div className="mt-4 overflow-x-auto">
            {expenses.length ? (
              <table className="w-full border-collapse">
                <thead>
                  <tr className="border-b border-line text-left text-sm text-muted">
                    <th className="py-2 pr-3 font-medium">Date</th>
                    <th className="py-2 pr-3 font-medium">Description</th>
                    <th className="py-2 pr-3 font-medium">Category</th>
                    <th className="py-2 pr-3 font-medium text-right">Amount</th>
                    <th className="py-2 pr-3" />
                  </tr>
                </thead>
                <tbody>
                  {expenses.map((e) => <ExpenseRow key={e.id} expense={e} />)}
                </tbody>
              </table>
            ) : (
              <p className="text-sm text-muted">No expenses logged yet.</p>
            )}
          </div>
        </div>
      </Section>
    </>
  );
}
