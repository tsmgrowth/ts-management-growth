"use server";

import { redirect } from "next/navigation";
import { sendMail } from "@/lib/mail";
import { passwordChangedEmail } from "@/lib/account-email";
import { isStrongPassword, isValidPin } from "@/lib/password";
import { startClientSession, startSession, startWorkerSession } from "@/lib/session";
import { clearActivationToken, consumeActivationToken, setPassword, setResetPin } from "@/lib/staff";
import { trustThisDevice } from "@/lib/quick-unlock";

export type ActivateState = { error: string };

export async function activate(_prev: ActivateState, fd: FormData): Promise<ActivateState> {
  const token = String(fd.get("token") ?? "");
  const password = String(fd.get("password") ?? "");
  const confirmPassword = String(fd.get("confirm_password") ?? "");
  const pin = String(fd.get("pin") ?? "");
  const confirmPin = String(fd.get("confirm_pin") ?? "");

  const row = await consumeActivationToken(token);
  if (!row) return { error: "This link has expired or was already used. Ask the owner to resend it." };
  if (!isStrongPassword(password)) return { error: "Password must be at least 10 characters and include a letter and a number." };
  if (password !== confirmPassword) return { error: "Passwords don't match." };
  if (!isValidPin(pin)) return { error: "Security PIN must be exactly 6 digits." };
  if (pin !== confirmPin) return { error: "PINs don't match." };

  await setPassword(row, password);
  await setResetPin(row, pin);
  await clearActivationToken(row);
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
