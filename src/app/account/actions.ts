"use server";

import { redirect } from "next/navigation";
import { sendMail } from "@/lib/mail";
import { passwordChangedEmail } from "@/lib/account-email";
import { isStrongPassword, isValidPin } from "@/lib/password";
import { revalidatePath } from "next/cache";
import { getAdmin, getClient, getWorker } from "@/lib/session";
import { findStaffByEmail, setPassword, setResetPin, verifyPassword } from "@/lib/staff";
import { removeCredential } from "@/lib/webauthn";

export type ActionState = { error: string; ok?: string };

async function currentEmail(): Promise<string> {
  const admin = await getAdmin();
  if (admin) return admin;
  const worker = await getWorker();
  if (worker) return worker.email;
  const client = await getClient();
  if (client) return client.email;
  redirect("/login");
}

/** Changing either the password or the PIN requires the current password — there's no account screen
 * here that lets someone change security settings just by being logged in; proving you still know the
 * password is the one consistent check for both. */
export async function changePassword(_p: ActionState, fd: FormData): Promise<ActionState> {
  const email = await currentEmail();
  const current = String(fd.get("current_password") ?? "");
  const next = String(fd.get("new_password") ?? "");
  const confirm = String(fd.get("confirm_password") ?? "");

  const staff = await findStaffByEmail(email);
  if (!staff) return { error: "Account not found." };
  if (!(await verifyPassword(staff, current))) return { error: "Current password is incorrect." };
  if (!isStrongPassword(next)) return { error: "New password must be at least 10 characters and include a letter and a number." };
  if (next !== confirm) return { error: "New passwords don't match." };

  await setPassword(staff, next);
  const r = await sendMail({ to: staff.email, ...passwordChangedEmail(staff.name) });
  if (!r.ok) console.error("password-changed email failed:", r.error);
  return { error: "", ok: "Password updated." };
}

export async function changePin(_p: ActionState, fd: FormData): Promise<ActionState> {
  const email = await currentEmail();
  const current = String(fd.get("current_password") ?? "");
  const pin = String(fd.get("pin") ?? "");
  const confirm = String(fd.get("confirm_pin") ?? "");

  const staff = await findStaffByEmail(email);
  if (!staff) return { error: "Account not found." };
  if (!(await verifyPassword(staff, current))) return { error: "Current password is incorrect." };
  if (!isValidPin(pin)) return { error: "PIN must be exactly 6 digits." };
  if (pin !== confirm) return { error: "PINs don't match." };

  await setResetPin(staff, pin);
  return { error: "", ok: "Security PIN updated." };
}

/** Removing a quick-unlock device never requires the current password again — this is deliberately a
 * lighter-weight action, the same way "sign out of all other devices" usually is elsewhere, since it can
 * only ever make an account HARDER to get into, never easier. */
export async function removeDeviceCredential(id: string, _p: ActionState, _fd: FormData): Promise<ActionState> {
  const email = await currentEmail();
  await removeCredential(id, email);
  revalidatePath("/account");
  return { error: "", ok: "Removed." };
}
