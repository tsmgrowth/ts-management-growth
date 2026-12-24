import Link from "next/link";
import { PageHero, Section } from "@/components/page-shell";
import { AdminNav } from "@/components/admin-nav";
import { loadEmployees } from "@/lib/payroll";
import { requireAdmin } from "@/lib/session";
import { usd } from "@/lib/money";
import { payPeriodsPerYear } from "@/lib/payroll-tax";

export const dynamic = "force-dynamic";
export const metadata = { title: "Employees" };

export default async function Page() {
  await requireAdmin();
  const employees = await loadEmployees();

  return (
    <>
      <AdminNav />
      <PageHero crumbs={[{ label: "Admin", href: "/admin" }, { label: "Payroll", href: "/admin/payroll" }, { label: "Employees" }]} title="Employees" />
      <Section>
        <div className="mb-6"><Link href="/admin/payroll/employees/new" className="btn btn-primary">Add an employee</Link></div>
        {employees.length === 0 ? (
          <p className="text-muted">No employees yet.</p>
        ) : (
          <div className="card overflow-x-auto">
            <table className="w-full text-left">
              <caption className="sr-only">Employees</caption>
              <thead className="text-sm text-muted"><tr><th scope="col" className="py-2 pr-3">Name</th><th scope="col" className="py-2 pr-3">Employee #</th><th scope="col" className="py-2 pr-3">Status</th><th scope="col" className="py-2 pr-3">Pay</th><th scope="col" className="py-2 pr-3">Filing status</th></tr></thead>
              <tbody>
                {employees.map((e) => (
                  <tr key={e.id} className="border-t border-line">
                    <th scope="row" className="py-3 pr-3 font-medium"><Link href={`/admin/payroll/employees/${e.id}`} className="text-brand-700 underline">{e.full_name}</Link></th>
                    <td className="py-3 pr-3 text-sm text-muted">{e.employee_number ?? "pending"}</td>
                    <td className="py-3 pr-3 capitalize">{e.status}</td>
                    <td className="py-3 pr-3">{e.pay_type === "hourly" ? `${usd(e.pay_rate_cents)}/hr` : `${usd(e.pay_rate_cents)}/yr`} &middot; {e.pay_frequency} ({payPeriodsPerYear[e.pay_frequency]}/yr)</td>
                    <td className="py-3 pr-3">{e.filing_status === "mfj" ? "Married filing jointly" : "Single / MFS / HoH"}{e.multiple_jobs ? " · Step 2 checked (manual review)" : ""}</td>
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
