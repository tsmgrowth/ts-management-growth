"use server";

import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { sendMail } from "@/lib/mail";
import { loginCodeEmail } from "@/lib/invoice-email";
import { activationEmail } from "@/lib/account-email";
import { hashCode, lookupClientAccount, newCode, sameHash, startClientSession, startSession, startWorkerSession } from "@/lib/session";
import { clearFailedLogins, findStaffByEmail, isLocked, issueActivation, recordFailedLogin, verifyPassword } from "@/lib/staff";

export type LoginState =
  | { step: "email"; email: string; message: string }
  | { step: "password"; email: string; message: string }
  | { step: "code"; email: string; message: string };

const GENERIC = "If that address is recognized, a sign-in code was sent. It expires in 10 minutes.";

/** One login form for everyone. Staff (owner/hr/payroll/support, and every hired employee) sign in with
 * email + password. Clients sign in the original way, with an emailed one-time code. The email you enter
 * decides which path you're shown next, and where you land: /admin, /workspace or /portal. */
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
      const sent = await issueActivation(staff);
      if ("token" in sent) {
        const link = `${process.env.SITE_URL || ""}/activate/${sent.token}`;
        const r = await sendMail({ to: staff.email, ...activationEmail(staff.name, staff.employeeNumber ?? "pending", link) });
        if (!r.ok) console.error("activation email failed:", r.error);
      }
      return { step: "email", email: "", message: "That account hasn't been set up yet — check your email for a link to create your password." };
    }

    // Not staff — maybe a client. Same generic response either way so this step can't be used to find
    // out whether an address has access to anything.
    const client = await lookupClientAccount(email);
    if (client) {
      const d = db();
      const since = new Date(Date.now() - 10 * 60 * 1000).toISOString();
      const { count } = await d.from("admin_codes").select("id", { count: "exact", head: true }).eq("email", email).gte("created_at", since);
      if ((count ?? 0) < 3) {
        const code = newCode();
        await d.from("admin_codes").insert({ email, code_hash: hashCode(email, code), expires_at: new Date(Date.now() + 10 * 60 * 1000).toISOString() });
        const r = await sendMail({ to: client.email, ...loginCodeEmail(code) });
        if (!r.ok) console.error("login email failed:", r.error);
      }
    }
    return { step: "code", email, message: GENERIC };
  }

  if (step === "password") {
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
    if (staff.table === "admin_users") {
      await startSession(staff.email);
      redirect("/admin");
    } else {
      await startWorkerSession(staff.email);
      redirect("/workspace");
    }
  }

  // step === "code" (client one-time code, unchanged from before)
  const code = String(fd.get("code") ?? "").replace(/\D/g, "").slice(0, 6);
  const fail = (m: string): LoginState => ({ step: "code", email, message: m });
  if (code.length !== 6) return fail("Enter the 6-digit code.");
  const d = db();
  const { data: row } = await d
    .from("admin_codes")
    .select("*")
    .eq("email", email)
    .eq("used", false)
    .gte("expires_at", new Date().toISOString())
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (!row || row.attempts >= 5) return fail("That code is not valid. Request a new one.");
  await d.from("admin_codes").update({ attempts: row.attempts + 1 }).eq("id", row.id);
  const client = await lookupClientAccount(email);
  if (!client || !sameHash(row.code_hash, hashCode(email, code))) return fail("That code is not correct.");
  await d.from("admin_codes").update({ used: true }).eq("id", row.id);
  await startClientSession(client.email);
  redirect("/portal");
}
