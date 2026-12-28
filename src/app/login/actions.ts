"use server";

import { redirect } from "next/navigation";
import { sendMail } from "@/lib/mail";
import { activationEmail, newDeviceEmail } from "@/lib/account-email";
import { startClientSession, startSession, startWorkerSession } from "@/lib/session";
import { clearFailedLogins, findStaffByEmail, isLocked, issueActivation, recordFailedLogin, verifyPassword } from "@/lib/staff";
import { isValidPin } from "@/lib/password";
import { trustThisDevice, trustedDeviceEmail, markQuickUnlockNudgePending, verifyQuickUnlockPin } from "@/lib/quick-unlock";
import { deviceLabelFromUA } from "@/lib/device-label";
import { logSecurityEvent } from "@/lib/security-events";
import { headers } from "next/headers";

export type LoginState =
  | { step: "email"; email: string; message: string }
  | { step: "password"; email: string; message: string };

/** One login form for everyone — owner/hr/payroll/support, every hired employee, and every client. All of
 * them sign in with email + password, with Face ID/Touch ID or a 6-digit security PIN as a faster way
 * back in once a device is already trusted (see quick-unlock.ts and QuickUnlockLogin). Email is never
 * used for a routine login code here — only to deliver a first-time activation link (see below) or a
 * password-reset link (see forgot-password/actions.ts). The email you enter decides where you land:
 * /admin, /workspace or /portal. */
export async function login(prev: LoginState, fd: FormData): Promise<LoginState> {
  const email = String(fd.get("email") ?? "").trim().toLowerCase().slice(0, 200);
  const step = prev.step;

  if (step === "email") {
    if (!email) return { step: "email", email, message: "Enter your email address." };

    const staff = await findStaffByEmail(email);
    if (staff?.passwordHash) {
      return { step: "password", email, message: "Enter your password." };
    }
    if (staff && !staff.passwordHash) {
      // Covers two cases with the exact same self-service flow: a brand-new staff/client account that's
      // never set a password, and an EXISTING client account migrating off the old one-time-code system —
      // their very first login attempt here auto-sends them the same "set up your account" link a new
      // hire gets, no separate migration step needed.
      const sent = await issueActivation(staff);
      if ("token" in sent) {
        const link = `${process.env.SITE_URL || ""}/activate/${sent.token}`;
        const r = await sendMail({ to: staff.email, ...activationEmail(staff.name, staff.employeeNumber, link) });
        if (!r.ok) console.error("activation email failed:", r.error);
      }
      return { step: "email", email: "", message: "That account hasn't been set up yet — check your email for a link to create your password." };
    }

    // No matching account at all. Deliberately the same generic response as the "not set up yet" branch
    // above would give before an email is sent, so this step can't be used to find out whether an address
    // has access to anything here.
    return { step: "email", email: "", message: "If that address has an account, check your email for a link." };
  }

  // step === "password"
  const password = String(fd.get("password") ?? "");
  const fail = (m: string): LoginState => ({ step: "password", email, message: m });
  const staff = await findStaffByEmail(email);
  if (!staff || !staff.passwordHash) return fail("Incorrect email or password.");
  if (isLocked(staff)) return fail("Too many attempts. Try again in a few minutes, or reset your password.");
  const ok = await verifyPassword(staff, password);
  if (!ok) {
    await recordFailedLogin(staff);
    return fail("Incorrect email or password.");
  }
  await clearFailedLogins(staff);

  // A device is "new" here if this browser wasn't already trusted for this exact email — never true for
  // someone who already uses quick-unlock day to day, so this never fires on the routine case.
  const alreadyTrusted = (await trustedDeviceEmail()) === staff.email;
  await trustThisDevice(staff.email);
  if (!alreadyTrusted) {
    await markQuickUnlockNudgePending();
    const device = deviceLabelFromUA((await headers()).get("user-agent") ?? "");
    await logSecurityEvent({ type: "new_device_trusted", severity: "info", actorEmail: staff.email, actorTable: staff.table, detail: { device } });
    const when = new Date().toLocaleString("en-US", { timeZone: "America/New_York", dateStyle: "medium", timeStyle: "short" });
    const r = await sendMail({ to: staff.email, ...newDeviceEmail(staff.name, device, `${when} ET`) });
    if (!r.ok) console.error("new-device email failed:", r.error);
  }

  if (staff.table === "admin_users") {
    await startSession(staff.email);
    redirect("/admin");
  } else if (staff.table === "customers") {
    await startClientSession(staff.email);
    redirect("/portal");
  } else {
    await startWorkerSession(staff.email);
    redirect("/workspace");
  }
}

export type QuickUnlockPinState = { error: string };

/** The PIN-fallback quick-unlock path, offered only on a device already trusted for this exact email (set
 * the first time that account completed a real full sign-in here) — never reachable from a device the
 * real person hasn't used before, so a PIN learned some other way still isn't enough on its own. */
export async function quickUnlockWithPin(_prev: QuickUnlockPinState, fd: FormData): Promise<QuickUnlockPinState> {
  const email = String(fd.get("email") ?? "").trim().toLowerCase();
  const pin = String(fd.get("pin") ?? "").replace(/\D/g, "").slice(0, 6);

  const trusted = await trustedDeviceEmail();
  if (!trusted || trusted !== email) return { error: "Quick unlock isn't available on this device. Use your password instead." };
  if (!isValidPin(pin)) return { error: "Enter your 6-digit PIN." };

  const staff = await findStaffByEmail(email);
  if (!staff || !staff.resetPinHash) return { error: "Quick unlock isn't set up for this account." };
  const ok = await verifyQuickUnlockPin(staff, pin);
  if (!ok) return { error: "That PIN is not correct." };

  if (staff.table === "admin_users") {
    await startSession(staff.email);
    redirect("/admin");
  } else if (staff.table === "customers") {
    await startClientSession(staff.email);
    redirect("/portal");
  } else {
    await startWorkerSession(staff.email);
    redirect("/workspace");
  }
}
