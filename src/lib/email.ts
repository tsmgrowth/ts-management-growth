// Branded HTML emails. Table layout + inline styles so they render in Gmail, Apple Mail and Outlook.
// Self-contained on purpose (no imports) so every future message reuses the same look via shell().

export type Lead = {
  name: string;
  email: string;
  phone: string;
  serviceTitle: string;
  preferredTime: string;
  message: string;
  receivedAt: Date;
};

// Change to the real domain once it is live. The brand mark in the email header below is pure
// text/CSS (no logo image file), so it never needs a separate asset to stay in sync.
export const SITE = process.env.SITE_URL || "https://ts-management-growth.vercel.app";

export const C = {
  ink: "#0b1b3b", muted: "#4a5877", n950: "#050f26", n900: "#0a1f4d", b600: "#1f5fe0", b700: "#1449c9",
  sky: "#0089d7", glow: "#38bdf8", mist: "#f5f8fc", line: "#e3e8f0", silver: "#c9d1de",
  gold: "#c9a24b", goldLight: "#eccd82", goldDark: "#8a6a24",
};
export const FONT = "-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif";
export const SERIF = "Georgia,'Times New Roman',serif";

export const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
export const first = (name: string) => name.trim().split(/\s+/)[0] || "there";
const when = (d: Date) =>
  new Intl.DateTimeFormat("en-US", { timeZone: "America/New_York", weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }).format(d) + " ET";

// The large top hero gets a subtle gold glow plus a fine dot-grid texture: the "wow" layer every email shares.
const heroGradient = `background:${C.n900};background-image:radial-gradient(circle at 90% -10%,rgba(201,162,75,.35),rgba(201,162,75,0) 55%),radial-gradient(rgba(255,255,255,.14) 1px,transparent 1.4px);background-size:auto,14px 14px;`;
// A plainer navy gradient for smaller inline panels, where the texture would be too busy.
const navyGradient = `background:${C.n900};background-image:linear-gradient(135deg,${C.n900} 0%,${C.b700} 100%);`;
const btnGradient = `background:${C.b600};background-image:linear-gradient(135deg,#2b6cf0 0%,${C.b700} 100%);`;

export function button(href: string, label: string, kind: "primary" | "ghost" = "primary") {
  const style =
    kind === "primary"
      ? `${btnGradient}color:#ffffff;border:1px solid ${C.b700};`
      : `background:#ffffff;color:${C.n900};border:1px solid ${C.silver};`;
  return `<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="display:inline-table;margin:0 8px 10px 0;"><tr><td style="border-radius:999px;${style}"><a href="${esc(href)}" style="display:inline-block;padding:16px 32px;font:700 16px ${FONT};color:${kind === "primary" ? "#ffffff" : C.n900};text-decoration:none;border-radius:999px;">${label}</a></td></tr></table>`;
}

/** A small tracked-caps badge. A leading bullet glyph keeps every hero consistent without each caller repeating it. */
export function pill(text: string) {
  return `<span style="display:inline-flex;align-items:center;gap:7px;padding:8px 16px;border-radius:999px;background:rgba(201,162,75,0.16);border:1px solid rgba(201,162,75,0.55);font:700 11px ${FONT};letter-spacing:0.16em;color:${C.goldLight};">&#9679;&nbsp;${text}</span>`;
}

export function shell(opts: { preheader: string; hero: string; body: string; footNote: string }) {
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light only"><meta name="supported-color-schemes" content="light only"><title>TS Management Growth</title></head>
<body style="margin:0;padding:0;background:${C.n950};">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;color:${C.n950};font-size:1px;line-height:1px;">${esc(opts.preheader)}${"&nbsp;&zwnj;".repeat(40)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="${C.n950}" style="background:${C.n950};"><tr><td align="center" style="padding:28px 12px 36px;">
<table role="presentation" width="600" cellpadding="0" cellspacing="0" border="0" style="width:100%;max-width:600px;">
  <tr><td style="padding:0 6px 10px;">
    <table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr>
      <td style="vertical-align:baseline;font:700 30px ${SERIF};letter-spacing:-0.03em;color:#ffffff;">TS<span style="color:${C.gold};">M</span></td>
      <td style="vertical-align:middle;padding:0 14px;"><div style="width:1px;height:24px;background:${C.gold};"></div></td>
      <td style="vertical-align:middle;">
        <div style="font:italic 700 18px ${SERIF};color:#ffffff;line-height:1.1;">Growth</div>
        <div style="margin-top:3px;font:600 9px ${FONT};letter-spacing:0.22em;text-transform:uppercase;color:${C.goldLight};">Business Administrative Support</div>
      </td>
    </tr></table>
  </td></tr>
  <tr><td style="padding:0 6px 22px;"><div style="height:2px;background:linear-gradient(90deg,transparent,${C.gold},transparent);"></div></td></tr>
  <tr><td style="border-radius:26px;overflow:hidden;background:#ffffff;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
      <tr><td bgcolor="${C.n900}" style="${heroGradient}padding:42px 34px 36px;border-radius:26px 26px 0 0;">${opts.hero}</td></tr>
      <tr><td style="padding:30px 34px 34px;font:400 16px/1.6 ${FONT};color:${C.ink};">${opts.body}</td></tr>
    </table>
  </td></tr>
  <tr><td style="padding:26px 10px 0;text-align:center;">
    <div style="height:1px;background:rgba(255,255,255,.12);margin-bottom:18px;"></div>
    <div style="font:italic 600 13px ${SERIF};color:${C.goldLight};">Business Administration That Moves With Your Growth</div>
    <div style="margin-top:10px;font:400 12px/1.7 ${FONT};color:#7f8aa6;">
      ${opts.footNote}<br>
      TS Management Growth provides business administration and administrative support services. We do not provide legal, tax or accounting advice.
    </div>
  </td></tr>
</table>
</td></tr></table>
</body></html>`;
}

function stat(label: string, value: string) {
  return `<td width="33%" style="padding:16px 10px;text-align:center;border-right:1px solid ${C.line};"><div style="font:700 10px ${FONT};letter-spacing:0.12em;color:${C.muted};text-transform:uppercase;">${label}</div><div style="margin-top:6px;font:700 15px ${FONT};color:${C.n900};">${value}</div></td>`;
}

/** A quoted message, set off with a large decorative quotation mark rather than a plain border. */
const quote = (text: string) =>
  `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr><td style="background:${C.mist};border-radius:16px;padding:2px 20px 18px;">
    <div style="font:800 40px/1 ${SERIF};color:#dbe3f0;">&#8220;</div>
    <div style="margin-top:-14px;font:400 16px/1.65 ${FONT};color:${C.ink};white-space:pre-wrap;">${esc(text)}</div>
  </td></tr></table>`;

/** A three-up stat row in a bordered card, the layout shared by the lead and payment alert emails. */
function statCard(cells: [string, string][]) {
  const tds = cells.map(([l, v], i) => (i === cells.length - 1 ? `<td width="33%" style="padding:16px 10px;text-align:center;">${stat(l, v).replace(/<td[^>]*>/, "")}` : stat(l, v))).join("");
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="border:1px solid ${C.line};border-radius:18px;"><tr>${tds}</tr></table>`;
}

/** Alert that goes to the business owner when a new consultation request arrives. */
export function ownerEmail(l: Lead) {
  const f = esc(first(l.name));
  const initial = esc((l.name.trim()[0] || "?").toUpperCase());
  const subject = `New lead: ${l.name.replace(/[\r\n]+/g, " ")} (${l.serviceTitle})`;
  const replyHref = `mailto:${l.email}?subject=${encodeURIComponent("Your consultation request with TS Management Growth")}`;

  const hero = `${pill("NEW LEAD")}
    <div style="margin-top:18px;font:800 34px/1.12 ${FONT};color:#ffffff;letter-spacing:-0.02em;">${f} wants your help.</div>
    <div style="margin-top:12px;max-width:440px;font:400 17px/1.55 ${FONT};color:#c3d1ec;">A business owner is ready to move. The fastest, warmest reply usually wins the client.</div>`;

  const body = `
    ${statCard([["Service", esc(l.serviceTitle)], ["Received", esc(when(l.receivedAt))], ["Goal", `<span style="color:${C.b700};">Reply in 1 hour</span>`]])}

    <table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin-top:28px;"><tr>
      <td width="60" style="vertical-align:top;"><div style="width:56px;height:56px;line-height:56px;border-radius:28px;text-align:center;font:700 24px/56px ${FONT};color:#ffffff;${btnGradient}">${initial}</div></td>
      <td style="vertical-align:middle;padding-left:6px;">
        <div style="font:800 24px/1.2 ${FONT};color:${C.n900};">${esc(l.name)}</div>
        <div style="margin-top:4px;font:400 15px/1.5 ${FONT};"><a href="mailto:${esc(l.email)}" style="color:${C.b700};text-decoration:none;font-weight:600;">${esc(l.email)}</a>${l.phone ? ` &nbsp;·&nbsp; <a href="tel:${esc(l.phone)}" style="color:${C.b700};text-decoration:none;font-weight:600;">${esc(l.phone)}</a>` : ""}</div>
        ${l.preferredTime && l.preferredTime !== "No preference" ? `<div style="margin-top:6px;font:700 13px ${FONT};color:${C.b700};">Best time to reach them: ${esc(l.preferredTime)}</div>` : ""}
      </td>
    </tr></table>

    <div style="margin:28px 0 10px;font:700 12px ${FONT};letter-spacing:0.14em;color:${C.muted};">THEIR MESSAGE</div>
    ${quote(l.message)}

    <div style="margin-top:30px;">
      ${button(replyHref, `Reply to ${f} &rarr;`)}${l.phone ? button(`tel:${l.phone}`, "Call now", "ghost") : ""}
    </div>

    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin-top:22px;"><tr><td style="${navyGradient}border-radius:18px;padding:22px 24px;">
      <div style="font:800 17px ${FONT};color:#ffffff;">Make the first reply count</div>
      <div style="margin-top:9px;font:400 15px/1.75 ${FONT};color:#c3d1ec;">
        &#10003;&nbsp; Thank ${f} by name and confirm what you can help with.<br>
        &#10003;&nbsp; Agree the scope and price before any work begins.<br>
        &#10003;&nbsp; Never ask for a Social Security number by email.
      </div>
    </td></tr></table>`;

  const text = `NEW LEAD: ${l.name}\nService: ${l.serviceTitle}\nReceived: ${when(l.receivedAt)}\nEmail: ${l.email}\nPhone: ${l.phone || "not provided"}\nBest time to reach them: ${l.preferredTime}\n\nMessage:\n${l.message}\n\nGoal: reply within 1 hour. Confirm scope before any work begins. Never ask for an SSN by email.`;

  return {
    subject,
    text,
    html: shell({
      preheader: `${l.name} wants help: ${l.serviceTitle}. Reply while they are hot.`,
      hero,
      body,
      footNote: "You are receiving this because someone submitted the consultation form on your website. The request is also saved in your database.",
    }),
  };
}

/** Confirmation that goes to the customer. Only sent once a domain is verified (see SEND_CONFIRMATION). */
export function customerEmail(l: Lead) {
  const f = esc(first(l.name));
  const step = (n: number, title: string, text: string) => `
    <tr><td width="52" style="vertical-align:top;padding:0 0 18px;"><div style="width:38px;height:38px;line-height:38px;border-radius:19px;text-align:center;font:700 16px/38px ${FONT};color:#ffffff;${btnGradient}">${n}</div></td>
    <td style="vertical-align:top;padding:0 0 18px;"><div style="font:700 17px ${FONT};color:${C.n900};">${title}</div><div style="margin-top:3px;font:400 15px/1.55 ${FONT};color:${C.muted};">${text}</div></td></tr>`;

  const hasTime = l.preferredTime && l.preferredTime !== "No preference";

  const hero = `${pill("YOU MADE THE RIGHT CALL")}
    <div style="margin-top:18px;font:800 34px/1.12 ${FONT};color:#ffffff;letter-spacing:-0.02em;">Thank you for choosing us, ${f}.</div>
    <div style="margin-top:12px;max-width:440px;font:400 17px/1.55 ${FONT};color:#c3d1ec;">We don't take that lightly. Your request just landed on a desk, not in a queue &mdash; and from here, you get the kind of attention and care we'd want if the roles were reversed.</div>`;

  const body = `
    <div style="font:400 16px/1.65 ${FONT};color:${C.ink};">You are exactly where you need to be. Whatever brought you here, you now have a team in your corner that treats your business like it matters &mdash; because it does, and so do you.</div>

    <div style="margin-top:26px;font:800 22px ${FONT};color:${C.n900};">What happens next</div>
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin-top:18px;">
      ${step(1, "We review your request personally", "No automated runaround. A real person on our team reads what you sent and maps out the right path for you.")}
      ${step(2, "We confirm the scope and price", "You'll hear from us with exactly what we'll handle, what it costs, and nothing hidden in between.")}
      ${step(3, "You approve, then we start", "Nothing begins without your yes. You stay fully in control, every step of the way.")}
    </table>

    ${hasTime ? `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin-top:8px;"><tr><td style="background:${C.mist};border:1px solid ${C.line};border-radius:14px;padding:14px 18px;font:400 14px/1.6 ${FONT};color:${C.ink};">
      <strong style="color:${C.n900};">Good to know:</strong> you let us know <strong style="color:${C.n900};">${esc(l.preferredTime)}</strong> works best for you &mdash; that's when we'll plan to reach out.
    </td></tr></table>` : ""}

    <div style="margin:26px 0 10px;font:700 12px ${FONT};letter-spacing:0.14em;color:${C.muted};">WHAT YOU SENT US &nbsp;·&nbsp; ${esc(l.serviceTitle).toUpperCase()}</div>
    ${quote(l.message)}

    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin-top:26px;"><tr><td style="background:${C.mist};border:1px solid ${C.line};border-radius:18px;padding:18px 22px;font:400 14px/1.65 ${FONT};color:${C.muted};">
      <strong style="color:${C.n900};">A quick, friendly reminder.</strong> We provide administrative support only, not legal, tax or accounting advice. Please never email us Social Security numbers, taxpayer IDs, passwords, card numbers or ID documents. Government and third-party fees are always shown separately and up front.
    </td></tr></table>

    <div style="margin-top:28px;font:700 18px ${FONT};color:${C.n900};">You're not just another request to us.</div>
    <div style="margin-top:8px;font:400 15px/1.65 ${FONT};color:${C.muted};">We built this company to make business ownership feel less overwhelming and a lot more within reach. However big your plans are, you deserve support that matches that ambition &mdash; and that's exactly what you'll get here.</div>
    <div style="margin-top:18px;font:400 15px/1.6 ${FONT};color:${C.muted};">Talk soon,<br><strong style="color:${C.n900};">The TS Management Growth team</strong></div>`;

  const text = `Thank you for choosing us, ${first(l.name)}.\n\nYour request just landed on a real person's desk, not in a queue. We don't take that lightly, and you'll be treated with the care and attention your business deserves.\n\nWhat happens next:\n1. We review your request personally.\n2. We confirm the scope and price with you, nothing hidden.\n3. You approve, then we start. Nothing begins until you say yes.\n${hasTime ? `\nGood to know: you told us ${l.preferredTime} works best, so that's when we'll plan to reach out.\n` : ""}\nYou sent us (${l.serviceTitle}):\n${l.message}\n\nWe provide administrative support only, not legal, tax or accounting advice. Please never email us Social Security numbers, taxpayer IDs, passwords, card numbers or ID documents.\n\nYou're not just another request to us. However big your plans are, you deserve support that matches that ambition.\n\nThe TS Management Growth team`;

  return {
    subject: `Thank you for choosing TS Management Growth, ${first(l.name)}`,
    text,
    html: shell({
      preheader: `Thank you for choosing us. Here is exactly what happens next.`,
      hero,
      body,
      footNote: "You are receiving this because you requested a consultation on our website.",
    }),
  };
}
