import { C, FONT, SITE, button, esc, pill, shell } from "./email";

/** Sent when a staff (admin or employee) account is created, or when an existing client account gets its
 * very first password set up (employeeNumber is null for clients — they don't have one), so the person
 * can set their own password and security PIN for the first time. Link is valid for 7 days. */
export function activationEmail(name: string, employeeNumber: string | null, link: string) {
  const employeeLine = employeeNumber ? `Your employee number is ${esc(employeeNumber)}. ` : "";
  const employeeLineText = employeeNumber ? `Your employee number is ${employeeNumber}. ` : "";
  const hero = `${pill("ACCOUNT CREATED")}<div style="margin-top:16px;font:800 30px/1.15 ${FONT};color:#ffffff;letter-spacing:-0.02em;">Welcome, ${esc(name)}.</div><div style="margin-top:10px;font:400 15px/1.5 ${FONT};color:#c3d1ec;">${employeeLine}Set your password and security PIN to finish setting up your account.</div>`;
  const body = `
    <div style="font:400 16px/1.6 ${FONT};color:${C.ink};">An account has been created for you. Use the button below to choose your own password and a 6-digit security PIN &mdash; the PIN is only used if you ever need to reset your password, so keep it to yourself.</div>
    <div style="margin-top:24px;">${button(link, "Set up my account")}</div>
    <div style="margin-top:16px;font:400 13px/1.6 ${FONT};color:${C.muted};">This link expires in 7 days and can only be used once. If you weren't expecting this, you can ignore this email.</div>`;
  return {
    subject: "Set up your TS Management Growth account",
    text: `Welcome. ${employeeLineText}Set up your account (password + security PIN): ${link}\nThis link expires in 7 days.`,
    html: shell({ preheader: "Set your password and security PIN to finish setting up your account.", hero, body, footNote: "Account setup." }),
  };
}

/** Step 3 of "forgot password" — sent only after the PIN check succeeds, and only to the email already on
 * file for the account (never anywhere typed in by the requester). Link is valid for 30 minutes. */
export function passwordResetEmail(name: string, link: string) {
  const hero = `${pill("PASSWORD RESET")}<div style="margin-top:16px;font:800 30px/1.15 ${FONT};color:#ffffff;letter-spacing:-0.02em;">Reset your password</div><div style="margin-top:10px;font:400 15px/1.5 ${FONT};color:#c3d1ec;">Hi ${esc(name)} &mdash; here's your link.</div>`;
  const body = `
    <div style="font:400 16px/1.6 ${FONT};color:${C.ink};">You asked to reset your password and verified your security PIN. Use the button below to choose a new password.</div>
    <div style="margin-top:24px;">${button(link, "Reset my password")}</div>
    <div style="margin-top:16px;font:400 13px/1.6 ${FONT};color:${C.muted};">This link expires in 30 minutes and can only be used once. If you didn't request this, your PIN may need to change &mdash; contact the owner.</div>`;
  return {
    subject: "Reset your TS Management Growth password",
    text: `Reset your password: ${link}\nThis link expires in 30 minutes.`,
    html: shell({ preheader: "Your password reset link.", hero, body, footNote: "Security notice." }),
  };
}

/** Confirmation sent every time a password actually changes (activation, self-service reset, or a change
 * from account settings) — so the real owner of the account notices immediately if something changed
 * that they didn't do. */
export function passwordChangedEmail(name: string) {
  const hero = `${pill("SECURITY")}<div style="margin-top:16px;font:800 30px/1.15 ${FONT};color:#ffffff;letter-spacing:-0.02em;">Your password was changed</div>`;
  const body = `
    <div style="font:400 16px/1.6 ${FONT};color:${C.ink};">Hi ${esc(name)} &mdash; this confirms your TS Management Growth account password was just changed. If this was you, no action is needed.</div>
    <div style="margin-top:16px;font:400 14px/1.6 ${FONT};color:${C.muted};">If you didn't make this change, contact the owner right away at <a href="${esc(SITE)}" style="color:${C.b700};">${esc(SITE)}</a>.</div>`;
  return {
    subject: "Your TS Management Growth password was changed",
    text: `Your password was just changed. If this wasn't you, contact the owner right away.`,
    html: shell({ preheader: "Confirming your password was changed.", hero, body, footNote: "Security notice." }),
  };
}

/** Sent every time a password sign-in trusts a device that hasn't signed into this account before —
 * purely informational (nothing is blocked), the same idea as the "new sign-in" notice most accounts
 * send. Deliberately not sent for the routine, same-device case, so a person who signs in from their own
 * phone and laptop every day doesn't get an email every time. */
export function newDeviceEmail(name: string, device: string, when: string) {
  const hero = `${pill("SECURITY")}<div style="margin-top:16px;font:800 30px/1.15 ${FONT};color:#ffffff;letter-spacing:-0.02em;">New device signed in</div>`;
  const body = `
    <div style="font:400 16px/1.6 ${FONT};color:${C.ink};">Hi ${esc(name)} &mdash; your TS Management Growth account was just signed into from a device we haven't seen before: <strong>${esc(device)}</strong>, ${esc(when)}.</div>
    <div style="margin-top:16px;font:400 14px/1.6 ${FONT};color:${C.ink};">If this was you, no action is needed &mdash; you can keep using quick unlock (Face ID, Touch ID or your PIN) on that device from now on.</div>
    <div style="margin-top:16px;font:400 14px/1.6 ${FONT};color:${C.muted};">If this wasn't you, change your password right away at <a href="${esc(SITE)}/account" style="color:${C.b700};">${esc(SITE)}/account</a> and contact the owner.</div>`;
  return {
    subject: "New device signed in to your TS Management Growth account",
    text: `Your account was just signed into from a new device: ${device}, ${when}. If this wasn't you, change your password right away.`,
    html: shell({ preheader: "A new device just signed in to your account.", hero, body, footNote: "Security notice." }),
  };
}
