// Owner notifications for payroll events. Per the owner's own requirement, every meaningful payroll
// action sends an email here — nothing happens silently.
import { C, FONT, SITE, button, esc, pill, shell } from "./email";
import { usd } from "./money";

export type PayrollNotifyEvent = "submitted" | "approved" | "paid" | "voided";

const copy: Record<PayrollNotifyEvent, { label: string; headline: (actor: string) => string; sub: string }> = {
  submitted: { label: "AWAITING YOUR APPROVAL", headline: (a) => `${a} submitted a payroll run for your approval.`, sub: "Nothing gets paid until this is approved." },
  approved: { label: "PAYROLL APPROVED", headline: (a) => `${a} approved a payroll run.`, sub: "It's ready to be marked paid once funds actually go out." },
  paid: { label: "PAYROLL PAID", headline: (a) => `${a} marked a payroll run as paid.`, sub: "Funds have gone out for this period." },
  voided: { label: "PAYROLL VOIDED", headline: (a) => `${a} voided a payroll run.`, sub: "This run will not be paid." },
};

export function payrollRunEmail(
  event: PayrollNotifyEvent,
  actor: string,
  runId: string,
  period: { start: string; end: string; payDate: string },
  totals: { gross: number; netPay: number; employerTaxes: number },
  employeeCount: number
) {
  const c = copy[event];
  const fmt = (d: string) => new Date(`${d}T12:00:00Z`).toLocaleDateString("en-US", { timeZone: "America/New_York", month: "short", day: "numeric", year: "numeric" });
  const hero = `${pill(c.label)}<div style="margin-top:16px;font:800 30px/1.15 ${FONT};color:#ffffff;letter-spacing:-0.02em;">${esc(c.headline(actor))}</div><div style="margin-top:10px;font:400 15px/1.5 ${FONT};color:#c3d1ec;">${c.sub}</div>`;
  const body = `
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="border:1px solid ${C.line};border-radius:18px;"><tr>
      <td width="25%" style="padding:16px 8px;text-align:center;border-right:1px solid ${C.line};"><div style="font:700 10px ${FONT};letter-spacing:0.1em;color:${C.muted};text-transform:uppercase;">Period</div><div style="margin-top:6px;font:700 13px ${FONT};color:${C.n900};">${fmt(period.start)}&ndash;${fmt(period.end)}</div></td>
      <td width="25%" style="padding:16px 8px;text-align:center;border-right:1px solid ${C.line};"><div style="font:700 10px ${FONT};letter-spacing:0.1em;color:${C.muted};text-transform:uppercase;">Employees</div><div style="margin-top:6px;font:700 15px ${FONT};color:${C.n900};">${employeeCount}</div></td>
      <td width="25%" style="padding:16px 8px;text-align:center;border-right:1px solid ${C.line};"><div style="font:700 10px ${FONT};letter-spacing:0.1em;color:${C.muted};text-transform:uppercase;">Gross</div><div style="margin-top:6px;font:700 15px ${FONT};color:${C.n900};">${usd(totals.gross)}</div></td>
      <td width="25%" style="padding:16px 8px;text-align:center;"><div style="font:700 10px ${FONT};letter-spacing:0.1em;color:${C.muted};text-transform:uppercase;">Net pay</div><div style="margin-top:6px;font:700 15px ${FONT};color:${C.n900};">${usd(totals.netPay)}</div></td>
    </tr></table>
    <div style="margin-top:18px;font:400 14px/1.6 ${FONT};color:${C.muted};">Pay date ${fmt(period.payDate)}. Employer-side taxes owed on top of net pay (Social Security match, Medicare match, FUTA, Florida reemployment): <strong style="color:${C.n900};">${usd(totals.employerTaxes)}</strong>.</div>
    <div style="margin-top:18px;">${button(`${SITE}/admin/payroll/${runId}`, "Open payroll run &rarr;")}</div>`;
  return {
    subject: `Payroll ${event}: ${fmt(period.start)}\u2013${fmt(period.end)}`,
    text: `${c.headline(actor)} Period ${fmt(period.start)}-${fmt(period.end)}, ${employeeCount} employees, gross ${usd(totals.gross)}, net pay ${usd(totals.netPay)}. ${SITE}/admin/payroll/${runId}`,
    html: shell({ preheader: c.headline(actor), hero, body, footNote: "Automatic payroll notice. Every payroll action is logged." }),
  };
}
