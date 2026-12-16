import Link from "next/link";
import { PageHero, Section } from "@/components/page-shell";
import { AdminNav } from "@/components/admin-nav";
import { loadPayrollRuns } from "@/lib/payroll";
import { requireAdmin } from "@/lib/session";

export const dynamic = "force-dynamic";
export const metadata = { title: "Payroll" };

const statusLabel: Record<string, string> = {
  draft: "Draft",
  pending_approval: "Awaiting approval",
  approved: "Approved, not yet paid",
  paid: "Paid",
  void: "Void",
};

export default async function Page() {
  await requireAdmin();
  const runs = await loadPayrollRuns();
  const fmt = (d: string) => new Date(`${d}T12:00:00Z`).toLocaleDateString("en-US", { timeZone: "America/New_York", month: "short", day: "numeric", year: "numeric" });

  return (
    <>
      <AdminNav />
      <PageHero crumbs={[{ label: "Admin", href: "/admin" }, { label: "Payroll" }]} title="Payroll" lead="US/Florida W-2 payroll. Nothing gets paid until a run is approved." />
      <Section>
        <div className="mb-6 flex flex-wrap gap-3">
          <Link href="/admin/payroll/new" className="btn btn-primary">Start a new payroll run</Link>
          <Link href="/admin/payroll/employees" className="btn btn-ghost">Manage employees</Link>
        </div>
        {runs.length === 0 ? (
          <p className="text-muted">No payroll runs yet.</p>
        ) : (
          <div className="card overflow-x-auto">
            <table className="w-full text-left">
              <caption className="sr-only">Payroll runs</caption>
              <thead className="text-sm text-muted"><tr><th scope="col" className="py-2 pr-3">Period</th><th scope="col" className="py-2 pr-3">Pay date</th><th scope="col" className="py-2 pr-3">Status</th></tr></thead>
              <tbody>
                {runs.map((r) => (
                  <tr key={r.id} className="border-t border-line">
                    <th scope="row" className="py-3 pr-3 font-medium"><Link href={`/admin/payroll/${r.id}`} className="text-brand-700 underline">{fmt(r.period_start)} &ndash; {fmt(r.period_end)}</Link></th>
                    <td className="py-3 pr-3">{fmt(r.pay_date)}</td>
                    <td className="py-3 pr-3">{statusLabel[r.status] ?? r.status}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Section>
    </>
  );
}
