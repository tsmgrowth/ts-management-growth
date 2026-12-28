"use server";

import { redirect } from "next/navigation";
import { sendMail } from "@/lib/mail";
import { passwordChangedEmail } from "@/lib/account-email";
import { isStrongPassword } from "@/lib/password";
import { startClientSession, startSession, startWorkerSession } from "@/lib/session";
import { clearResetToken, consumeResetToken, setPassword } from "@/lib/staff";
import { trustThisDevice } from "@/lib/quick-unlock";

export type ResetState = { error: string };

export async function resetPassword(_prev: ResetState, fd: FormData): Promise<ResetState> {
  const token = String(fd.get("token") ?? "");
  const password = String(fd.get("password") ?? "");
  const confirmPassword = String(fd.get("confirm_password") ?? "");

  const row = await consumeResetToken(token);
  if (!row) return { error: "This reset link has expired or was already used. Request a new one." };
  if (!isStrongPassword(password)) return { error: "Password must be at least 10 characters and include a letter and a number." };
  if (password !== confirmPassword) return { error: "Passwords don't match." };

  await setPassword(row, password);
  await clearResetToken(row);
  const r = await sendMail({ to: row.email, ...passwordChangedEmail(row.name) });
  if (!r.ok) console.error("password-changed email failed:", r.error);
  await trustThisDevice(row.email);

  if (row.table === "admin_users") {
    await startSession(row.email);
    redirect("/admin");
  } else if (row.table === "customers") {
    await startClientSession(row.email);
    redirect("/portal");
  } else {
    await startWorkerSession(row.email);
    redirect("/workspace");
  }
}
