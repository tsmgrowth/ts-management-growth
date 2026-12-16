import { notFound } from "next/navigation";
import { PageHero, Section } from "@/components/page-shell";
import { AdminNav } from "@/components/admin-nav";
import { ActionButton } from "@/components/admin-forms";
import { HoursForm } from "@/components/payroll-forms";
import { approveRun, markPaid, recomputeRun, submitRun, voidRun } from "@/app/admin/payroll/actions";
import { loadPayrollItems, loadPayrollRun, runTotals } from "@/lib/payroll";
import { loadAuditFor } from "@/lib/audit";
import { requireAdmin } from "@/lib/session";
import { usd } from "@/lib/money";

export const dynamic = "force-dynamic";
export const metadata = { title: "Payroll run" };

const statusLabel: Record<string, string> = {
  draft: "Draft",
  pending_approval: "Awaiting approval",
  approved: "Approved, not yet paid",
  paid: "Paid",
  void: "Void",
};

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin();
  const { id } = await params;
  const run = await loadPayrollRun(id);
  if (!run) notFound();
  const items = await loadPayrollItems(id);
  const totals = runTotals(items);
  const employerTaxes = totals.socialSecurityEmployer + totals.medicareEmployer + totals.futaEmployer + totals.flReemploymentEmployer;
  const audit = await loadAuditFor("payroll_run", id);
  const fmt = (d: string) => new Date(`${d}T12:00:00Z`).toLocaleDateString("en-US", { timeZone: "America/New_York", month: "short", day: "numeric", year: "numeric" });
  const fmtStamp = (d: string) => new Date(d).toLocaleString("en-US", { timeZone: "America/New_York" });

  return (
    <>
      <AdminNav />
      <PageHero
        crumbs={[{ label: "Admin", href: "/admin" }, { label: "Payroll", href: "/admin/payroll" }, { label: `${fmt(run.period_start)} \u2013 ${fmt(run.period_end)}` }]}
        title={`${fmt(run.period_start)} \u2013 ${fmt(run.period_end)}`}
        lead={`${statusLabel[run.status] ?? run.status} · Pay date ${fmt(run.pay_date)}`}
      />
      <Section className="grid gap-10 lg:grid-cols-[1.5fr_1fr]">
        <div className="space-y-6">
          <div className="card overflow-x-auto">
            <h2 className="text-xl font-semibold">Line items</h2>
            <table className="mt-4 w-full text-left">
              <caption className="sr-only">Payroll line items</caption>
              <thead className="text-sm text-muted"><tr><th scope="col" className="py-2 pr-3">Employee</th><th scope="col" className="py-2 pr-3">Hours</th><th scope="col" className="py-2 pr-3 text-right">Gross</th><th scope="col" className="py-2 pr-3 text-right">Federal tax</th><th scope="col" className="py-2 pr-3 text-right">SS + Medicare</th><th scope="col" className="py-2 pr-3 text-right">Net pay</th></tr></thead>
              <tbody>
                {items.map((i) => (
                  <tr key={i.id} className="border-t border-line">
                    <th scope="row" className="py-3 pr-3 font-medium">{i.employee.full_name}</th>
                    <td className="py-3 pr-3">
                      {i.employee.pay_type === "hourly" ? (
                        run.status === "draft" ? <HoursForm runId={id} employeeId={i.employee_id} hours={i.hours} /> : i.hours
                      ) : (
                        <span className="text-muted">Salary</span>
                      )}
                    </td>
                    <td className="py-3 pr-3 text-right">{usd(i.gross_cents)}</td>
                    <td className="py-3 pr-3 text-right">{usd(i.federal_income_tax_cents)}</td>
                    <td className="py-3 pr-3 text-right">{usd(i.social_security_employee_cents + i.medicare_employee_cents)}</td>
                    <td className="py-3 pr-3 text-right font-semibold">{usd(i.net_pay_cents)}</td>
                  </tr>
                ))}
                {items.length === 0 && (
                  <tr><td colSpan={6} className="py-6 text-center text-muted">No active employees to pay.</td></tr>
                )}
              </tbody>
            </table>
          </div>

          <div className="card">
            <h2 className="text-xl font-semibold">Totals</h2>
            <dl className="mt-3 space-y-1">
              <div className="flex justify-between"><dt className="text-muted">Gross pay</dt><dd className="font-semibold">{usd(totals.gross)}</dd></div>
              <div className="flex justify-between"><dt className="text-muted">Federal income tax withheld</dt><dd>{usd(totals.federalIncomeTax)}</dd></div>
              <div className="flex justify-between"><dt className="text-muted">Social Security withheld (employee)</dt><dd>{usd(totals.socialSecurityEmployee)}</dd></div>
              <div className="flex justify-between"><dt className="text-muted">Medicare withheld (employee)</dt><dd>{usd(totals.medicareEmployee)}</dd></div>
              <div className="flex justify-between border-t border-line pt-2 text-lg"><dt className="font-semibold">Net pay (what employees receive)</dt><dd className="font-semibold">{usd(totals.netPay)}</dd></div>
            </dl>
            <h3 className="mt-5 font-semibold">Employer-side cost (on top of net pay)</h3>
            <dl className="mt-3 space-y-1">
              <div className="flex justify-between"><dt className="text-muted">Social Security match</dt><dd>{usd(totals.socialSecurityEmployer)}</dd></div>
              <div className="flex justify-between"><dt className="text-muted">Medicare match</dt><dd>{usd(totals.medicareEmployer)}</dd></div>
              <div className="flex justify-between"><dt className="text-muted">FUTA (federal unemployment)</dt><dd>{usd(totals.futaEmployer)}</dd></div>
              <div className="flex justify-between"><dt className="text-muted">Florida reemployment tax</dt><dd>{usd(totals.flReemploymentEmployer)}</dd></div>
              <div className="flex justify-between border-t border-line pt-2"><dt className="font-semibold">Total employer taxes</dt><dd className="font-semibold">{usd(employerTaxes)}</dd></div>
              <div className="flex justify-between text-lg"><dt className="font-semibold">Total cost of this run</dt><dd className="font-semibold">{usd(totals.gross + employerTaxes)}</dd></div>
            </dl>
          </div>
        </div>

        <div className="space-y-5">
          <div className="card space-y-4">
            <h2 className="text-xl font-semibold">Actions</h2>
            {run.status === "draft" && (
              <>
                <ActionButton action={recomputeRun.bind(null, id)} label="Recompute all line items" className="btn btn-ghost" />
                <ActionButton action={submitRun.bind(null, id)} label="Submit for approval" className="btn btn-primary" />
                <ActionButton action={voidRun.bind(null, id)} label="Void this run" className="text-sm text-red-700 underline" />
              </>
            )}
            {run.status === "pending_approval" && (
              <>
                <p className="text-sm text-muted">Nothing is paid until this is approved. Approving this run is logged with your name and the time.</p>
                <ActionButton action={approveRun.bind(null, id)} label="Approve this run" className="btn btn-primary" />
                <ActionButton action={voidRun.bind(null, id)} label="Void this run" className="text-sm text-red-700 underline" />
              </>
            )}
            {run.status === "approved" && (
              <>
                <p className="text-sm text-muted">Mark this run paid once funds have actually gone out (by bank transfer, check, etc. &mdash; outside this system).</p>
                <ActionButton action={markPaid.bind(null, id)} label="Mark as paid" className="btn btn-primary" />
                <ActionButton action={voidRun.bind(null, id)} label="Void this run" className="text-sm text-red-700 underline" />
              </>
            )}
            {(run.status === "paid" || run.status === "void") && (
              <p className="text-sm text-muted">{run.status === "paid" ? "This run is paid and locked. Fix a mistake with a new, correcting run instead of editing this one." : "This run was voided and will not be paid."}</p>
            )}
          </div>

          <div className="card">
            <h2 className="text-xl font-semibold">Audit trail</h2>
            <ul className="mt-3 space-y-2 text-sm">
              {audit.map((a) => (
                <li key={a.id} className="border-t border-line pt-2 first:border-t-0 first:pt-0">
                  <span className="font-medium">{a.action}</span> by {a.actor} &middot; <span className="text-muted">{fmtStamp(a.created_at)}</span>
                </li>
              ))}
              {audit.length === 0 && <li className="text-muted">No actions recorded yet.</li>}
            </ul>
          </div>
        </div>
      </Section>
    </>
  );
}
