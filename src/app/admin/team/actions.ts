"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { adminRoles, requireRole, type AdminRole } from "@/lib/session";
import { writeAudit } from "@/lib/audit";
import { getStaffRow, issueActivation, nextEmployeeNumber } from "@/lib/staff";
import { sendMail } from "@/lib/mail";
import { activationEmail } from "@/lib/account-email";

export type ActionState = { error: string; ok?: string };
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const t = (v: FormDataEntryValue | null, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");
const isRole = (v: string): v is AdminRole => (adminRoles as string[]).includes(v);

/** Only the owner can add, re-role or disable an admin account — this is the one screen in the whole app
 * that controls who can get into any of the others. Adding someone assigns their employee number and
 * emails them a link to set up their own password and security PIN; nobody here ever sets a password for
 * someone else. */
export async function addAdmin(_p: ActionState, fd: FormData): Promise<ActionState> {
  const actor = await requireRole(["owner"]);
  const email = t(fd.get("email"), 200).toLowerCase();
  const name = t(fd.get("name"), 160);
  const role = t(fd.get("role"), 20);
  if (!EMAIL.test(email)) return { error: "Enter a valid email address." };
  if (name.length < 2) return { error: "Enter their name." };
  if (!isRole(role)) return { error: "Choose a role." };
  const employee_number = await nextEmployeeNumber();
  const { data, error } = await db().from("admin_users").insert({ email, name, role, employee_number }).select("id").single();
  if (error) {
    if (error.code === "23505") return { error: "Someone with this email already has an admin account." };
    return { error: "Could not add this admin." };
  }
  await writeAudit(actor.email, "admin_user.created", "admin_user", data.id, { email, name, role, employee_number });

  const row = await getStaffRow("admin_users", data.id);
  const sent = row ? await issueActivation(row) : { tooSoon: true as const };
  if ("token" in sent) {
    const link = `${process.env.SITE_URL || ""}/activate/${sent.token}`;
    const r = await sendMail({ to: email, ...activationEmail(name, employee_number, link) });
    if (!r.ok) console.error("activation email failed:", r.error);
  }

  revalidatePath("/admin/team");
  return { error: "", ok: `Added ${name} as ${role} (${employee_number}). They'll get an email to set up their password.` };
}

/** Resends the setup email for someone who hasn't activated their account yet (lost the original email,
 * or it expired). Throttled the same way the automatic resend is, so this can't be used to spam them. */
export async function resendActivation(id: string, _p: ActionState, _fd: FormData): Promise<ActionState> {
  await requireRole(["owner"]);
  const row = await getStaffRow("admin_users", id);
  if (!row) return { error: "Not found." };
  if (row.passwordHash) return { error: "This account has already been set up." };
  const sent = await issueActivation(row);
  if ("tooSoon" in sent) return { error: "An email was just sent — wait a minute before resending." };
  const link = `${process.env.SITE_URL || ""}/activate/${sent.token}`;
  const r = await sendMail({ to: row.email, ...activationEmail(row.name, row.employeeNumber ?? "pending", link) });
  if (!r.ok) return { error: `Could not send the email: ${r.error}` };
  return { error: "", ok: "Setup email resent." };
}

export async function setAdminRole(id: string, _p: ActionState, fd: FormData): Promise<ActionState> {
  const actor = await requireRole(["owner"]);
  const role = t(fd.get("role"), 20);
  if (!isRole(role)) return { error: "Invalid role." };
  const { error } = await db().from("admin_users").update({ role, updated_at: new Date().toISOString() }).eq("id", id);
  if (error) return { error: "Could not update this person's role." };
  await writeAudit(actor.email, "admin_user.role_changed", "admin_user", id, { role });
  revalidatePath("/admin/team");
  return { error: "" };
}

export async function setAdminStatus(id: string, status: "active" | "disabled", _p: ActionState, _fd: FormData): Promise<ActionState> {
  const actor = await requireRole(["owner"]);
  const { error } = await db().from("admin_users").update({ status, updated_at: new Date().toISOString() }).eq("id", id);
  if (error) return { error: "Could not update this account." };
  await writeAudit(actor.email, `admin_user.${status}`, "admin_user", id, {});
  revalidatePath("/admin/team");
  return { error: "" };
}
