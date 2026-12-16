import { C, FONT, SITE, button, esc, first, pill, shell } from "./email";
import { invoiceLabel, type Full } from "./invoices";
import { lineTotal, totals, usd } from "./money";
import type { EntityKind } from "./entity-fees";

export const payUrl = (token: string) => `${SITE}/pay/${token}`;

/** Invoice email sent to the customer with a button to review and pay. */
export function invoiceEmail(f: Full) {
  const { invoice, customer, items } = f;
  const all = totals(items, new Set(items.map((i) => i.id)));
  const required = totals(items, new Set());
  const hasOptional = items.some((i) => i.optional);
  const url = payUrl(invoice.token);
  const label = invoiceLabel(invoice.number);

  const rows = items
    .map((i) => {
      const tag = i.optional ? `<span style="color:${C.sky};font-weight:700;"> &nbsp;OPTIONAL</span>` : i.recurring ? `<span style="color:${C.sky};font-weight:700;"> &nbsp;MONTHLY</span>` : "";
      const tag2 = i.optional && i.recurring ? `<span style="color:${C.sky};font-weight:700;"> &nbsp;MONTHLY</span>` : "";
      return `<tr><td style="padding:12px 0;border-bottom:1px solid ${C.line};font:600 15px ${FONT};color:${C.n900};">${esc(i.description)}${i.qty > 1 ? ` <span style="color:${C.muted};font-weight:400;">x ${i.qty}</span>` : ""}<div style="font:700 11px ${FONT};letter-spacing:0.1em;">${tag}${tag2}</div></td><td align="right" style="padding:12px 0;border-bottom:1px solid ${C.line};font:700 15px ${FONT};color:${C.n900};white-space:nowrap;">${usd(lineTotal(i))}${i.recurring ? "<span style=\"font-weight:400;color:" + C.muted + ";\">/mo</span>" : ""}</td></tr>`;
    })
    .join("");

  const hero = `${pill(`INVOICE ${esc(label)}`)}
    <div style="margin-top:16px;font:800 34px/1.1 ${FONT};color:#ffffff;letter-spacing:-0.02em;">Hi ${esc(first(customer.name))}, your breakdown is ready.</div>
    <div style="margin-top:12px;font:400 17px/1.55 ${FONT};color:#dbe7ff;">Review each item${hasOptional ? ", choose yes or no on the optional ones," : ""} and pay securely online.</div>`;

  // A receipt-style total box: itemized lines, a gold rule, then a bold "due today" row.
  const totalBox = `
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin-top:18px;border:1px solid ${C.line};border-radius:18px;overflow:hidden;">
      <tr><td style="padding:20px 22px 6px;">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
          <tr><td style="font:400 14px ${FONT};color:${C.muted};padding:6px 0;">Required items${required.monthly ? " (first month included)" : ""}</td><td align="right" style="font:700 15px ${FONT};color:${C.n900};padding:6px 0;">${usd(required.dueToday)}</td></tr>
          ${hasOptional ? `<tr><td style="font:400 14px ${FONT};color:${C.muted};padding:6px 0;">If you choose every optional item</td><td align="right" style="font:700 15px ${FONT};color:${C.n900};padding:6px 0;">${usd(all.dueToday)}</td></tr>` : ""}
        </table>
      </td></tr>
      <tr><td style="padding:0 22px;"><div style="height:1px;background:linear-gradient(90deg,transparent,${C.gold},transparent);"></div></td></tr>
      <tr><td style="padding:16px 22px 20px;${navyGradientHex()}">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr>
          <td style="font:700 12px ${FONT};letter-spacing:0.12em;color:${C.goldLight};">TOTAL DUE TODAY</td>
          <td align="right" style="font:800 22px ${FONT};color:#ffffff;">${usd(required.dueToday)}</td>
        </tr></table>
      </td></tr>
    </table>
    ${all.monthly ? `<div style="margin-top:12px;font:400 13px/1.5 ${FONT};color:${C.muted};">Monthly items renew automatically each month until you cancel &mdash; you can cancel any time and won't be charged for the next cycle.</div>` : ""}
    <div style="margin-top:4px;font:400 13px/1.5 ${FONT};color:${C.muted};">Amounts are before tax. Any applicable tax is calculated and shown at checkout.</div>`;

  const body = `
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">${rows}</table>
    ${totalBox}
    ${invoice.memo ? `<div style="margin-top:18px;background:${C.mist};border-left:4px solid ${C.b600};border-radius:14px;padding:14px 18px;font:400 15px/1.6 ${FONT};color:${C.ink};white-space:pre-wrap;">${esc(invoice.memo)}</div>` : ""}
    <div style="margin-top:26px;">${button(url, "Review and pay &rarr;")}</div>
    <div style="font:400 13px/1.6 ${FONT};color:${C.muted};">Or copy this link: <a href="${esc(url)}" style="color:${C.b700};">${esc(url)}</a></div>
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin-top:24px;"><tr><td style="background:${C.mist};border:1px solid ${C.line};border-radius:18px;padding:16px 20px;">
      <table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr>
        <td width="26" style="vertical-align:top;font:700 15px ${FONT};color:${C.gold};">&#128274;</td>
        <td style="font:400 13px/1.65 ${FONT};color:${C.muted};"><strong style="color:${C.n900};">Secure payment.</strong> Card details are entered on our payment provider's secure page. We never see or store your full card number. Please do not reply with card numbers or other sensitive information.</td>
      </tr></table>
    </td></tr></table>`;

  const text = `Hi ${first(customer.name)},\n\nYour invoice ${label} from TS Management Growth is ready.\n\n${items.map((i) => `- ${i.description}${i.optional ? " (optional)" : ""}${i.recurring ? " (monthly)" : ""}: ${usd(lineTotal(i))}`).join("\n")}\n\nRequired items: ${usd(required.dueToday)}\nTotal due today: ${usd(required.dueToday)}\nAmounts are before tax; any tax is shown at checkout.\n\nReview and pay: ${url}\n\nTS Management Growth`;

  return {
    subject: `Invoice ${label} from TS Management Growth`,
    text,
    html: shell({ preheader: `Your invoice ${label} is ready. Review each item and pay securely.`, hero, body, footNote: "You are receiving this because TS Management Growth sent you an invoice." }),
  };
}

// Small helper kept local to this file: the navy gradient used for the total-due row of the receipt box.
function navyGradientHex() {
  return `background:${C.n900};background-image:linear-gradient(135deg,${C.n900} 0%,${C.b700} 100%);border-radius:0 0 17px 17px;`;
}

export function paidOwnerEmail(f: Full, how: string) {
  const label = invoiceLabel(f.invoice.number);
  const hero = `${pill("PAYMENT RECEIVED")}<div style="margin-top:16px;font:800 32px/1.12 ${FONT};color:#ffffff;letter-spacing:-0.02em;">${esc(f.customer.name)} just paid.</div><div style="margin-top:10px;font:400 16px/1.5 ${FONT};color:#c3d1ec;">One less thing to chase. Here's the summary.</div>`;
  const body = `
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="border:1px solid ${C.line};border-radius:18px;"><tr>
      <td width="33%" style="padding:16px 10px;text-align:center;border-right:1px solid ${C.line};"><div style="font:700 10px ${FONT};letter-spacing:0.12em;color:${C.muted};text-transform:uppercase;">Invoice</div><div style="margin-top:6px;font:700 15px ${FONT};color:${C.n900};">${esc(label)}</div></td>
      <td width="33%" style="padding:16px 10px;text-align:center;border-right:1px solid ${C.line};"><div style="font:700 10px ${FONT};letter-spacing:0.12em;color:${C.muted};text-transform:uppercase;">Amount</div><div style="margin-top:6px;font:700 15px ${FONT};color:${C.n900};">${usd(totals(f.items, new Set(f.items.filter((i) => i.optional).map((i) => i.id))).dueToday)}</div></td>
      <td width="33%" style="padding:16px 10px;text-align:center;"><div style="font:700 10px ${FONT};letter-spacing:0.12em;color:${C.muted};text-transform:uppercase;">Method</div><div style="margin-top:6px;font:700 15px ${FONT};color:${C.n900};">${esc(how)}</div></td>
    </tr></table>
    <div style="margin-top:22px;font:400 15px/1.6 ${FONT};color:${C.muted};">Full details, receipt and line items are in the portal.</div>
    <div style="margin-top:18px;">${button(`${SITE}/admin/invoices/${f.invoice.id}`, "Open invoice &rarr;")}</div>`;
  return {
    subject: `Paid: ${label} (${f.customer.name})`,
    text: `${f.customer.name} paid ${label} (${how}). ${SITE}/admin/invoices/${f.invoice.id}`,
    html: shell({ preheader: `${label} was paid by ${f.customer.name}.`, hero, body, footNote: "Automatic notice from your portal." }),
  };
}

export function cashOwnerEmail(f: Full) {
  const label = invoiceLabel(f.invoice.number);
  const hero = `${pill("CASH SELECTED")}<div style="margin-top:16px;font:800 32px/1.12 ${FONT};color:#ffffff;letter-spacing:-0.02em;">${esc(f.customer.name)} wants to pay in cash.</div><div style="margin-top:10px;font:400 16px/1.5 ${FONT};color:#c3d1ec;">Reach out to arrange it, then mark the invoice paid once it's in hand.</div>`;
  const body = `
    <table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr>
      <td style="vertical-align:top;"><div style="font:700 15px ${FONT};color:${C.n900};">${esc(f.customer.name)}</div><div style="margin-top:4px;font:400 15px ${FONT};"><a href="mailto:${esc(f.customer.email)}" style="color:${C.b700};text-decoration:none;font-weight:600;">${esc(f.customer.email)}</a></div></td>
    </tr></table>
    <div style="margin-top:18px;font:400 15px/1.6 ${FONT};color:${C.muted};">Invoice <strong style="color:${C.n900};">${esc(label)}</strong> will stay marked unpaid until you confirm it in the portal.</div>
    <div style="margin-top:18px;">${button(`${SITE}/admin/invoices/${f.invoice.id}`, "Open invoice &rarr;")}</div>`;
  return {
    subject: `Cash selected: ${label} (${f.customer.name})`,
    text: `${f.customer.name} chose cash for ${label}. ${SITE}/admin/invoices/${f.invoice.id}`,
    html: shell({ preheader: `${label}: cash selected by ${f.customer.name}.`, hero, body, footNote: "Automatic notice from your portal." }),
  };
}

export function intakeSubmittedEmail(customerName: string, businessName: string, entityKind: EntityKind, invoiceId: string) {
  const entityLabel = entityKind === "llc" ? "LLC" : "Corporation";
  const hero = `${pill("INTAKE SUBMITTED")}<div style="margin-top:16px;font:800 32px/1.12 ${FONT};color:#ffffff;letter-spacing:-0.02em;">${esc(customerName)}'s details are in.</div><div style="margin-top:10px;font:400 16px/1.5 ${FONT};color:#c3d1ec;">Ready to review and start filing.</div>`;
  const body = `
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="border:1px solid ${C.line};border-radius:18px;"><tr>
      <td width="50%" style="padding:16px 10px;text-align:center;border-right:1px solid ${C.line};"><div style="font:700 10px ${FONT};letter-spacing:0.12em;color:${C.muted};text-transform:uppercase;">Business name</div><div style="margin-top:6px;font:700 15px ${FONT};color:${C.n900};">${esc(businessName)}</div></td>
      <td width="50%" style="padding:16px 10px;text-align:center;"><div style="font:700 10px ${FONT};letter-spacing:0.12em;color:${C.muted};text-transform:uppercase;">Entity type</div><div style="margin-top:6px;font:700 15px ${FONT};color:${C.n900};">${entityLabel}</div></td>
    </tr></table>
    <div style="margin-top:22px;font:400 15px/1.6 ${FONT};color:${C.muted};">Open the invoice in the portal to review the full submission and begin filing.</div>
    <div style="margin-top:18px;">${button(`${SITE}/admin/invoices/${invoiceId}`, "Open invoice &rarr;")}</div>`;
  return {
    subject: `Intake ready: ${businessName} (${entityLabel})`,
    text: `${customerName} submitted their intake for ${businessName} (${entityLabel}). ${SITE}/admin/invoices/${invoiceId}`,
    html: shell({ preheader: `${businessName}'s intake is ready to review.`, hero, body, footNote: "Automatic notice from your portal." }),
  };
}

export function loginCodeEmail(code: string) {
  const hero = `${pill("ADMIN SIGN-IN")}<div style="margin-top:16px;font:800 30px/1.15 ${FONT};color:#ffffff;letter-spacing:-0.02em;">Sign in to the portal</div><div style="margin-top:10px;font:400 15px/1.5 ${FONT};color:#c3d1ec;">Enter this code to finish signing in.</div>`;
  const body = `
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr><td style="background:${C.mist};border:1px solid ${C.gold};border-radius:16px;padding:22px 20px;text-align:center;">
      <div style="font:700 11px ${FONT};letter-spacing:0.16em;color:${C.muted};text-transform:uppercase;">Your sign-in code</div>
      <div style="margin-top:10px;font:800 42px ${FONT};letter-spacing:0.3em;color:${C.n900};">${esc(code)}</div>
    </td></tr></table>
    <div style="margin-top:16px;font:400 14px/1.6 ${FONT};color:${C.muted};">It expires in 10 minutes. If you did not request it, you can safely ignore this email &mdash; no one can sign in without it.</div>`;
  return {
    subject: "Your TS Management Growth sign-in code",
    text: `Your sign-in code is ${code}. It expires in 10 minutes.`,
    html: shell({ preheader: "Your one-time sign-in code.", hero, body, footNote: "Security notice." }),
  };
}
