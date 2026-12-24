"use server";

import { sendMail } from "@/lib/mail";
import { passwordResetEmail } from "@/lib/account-email";
import { isValidPin } from "@/lib/password";
import { findStaffByEmail, isResetLocked, issuePasswordReset, verifyResetPin } from "@/lib/staff";

export type ForgotState =
  | { step: "email"; email: string; message: string }
  | { step: "pin"; email: string; message: string }
  | { step: "sent"; email: string; message: string };

const PIN_PROMPT = "Enter the 6-digit security PIN you set up when you created your account.";

/** Two steps, both deliberately uninformative about whether the email is real: step 1 always advances to
 * "enter your PIN" regardless, and step 2 fails with the same message whether the account doesn't exist,
 * has no PIN set, or the PIN was just wrong — so this form can't be used to find out who has an account
 * here, only someone who already knows the right PIN can actually get a reset link. */
export async function forgotPassword(prev: ForgotState, fd: FormData): Promise<ForgotState> {
  const email = String(fd.get("email") ?? (prev.step !== "email" ? prev.email : "")).trim().toLowerCase().slice(0, 200);

  if (prev.step === "email") {
    if (!email) return { step: "email", email, message: "Enter your email address." };
    return { step: "pin", email, message: PIN_PROMPT };
  }

  if (prev.step === "pin") {
    const pin = String(fd.get("pin") ?? "").replace(/\D/g, "").slice(0, 6);
    const fail = (m: string): ForgotState => ({ step: "pin", email, message: m });
    if (!isValidPin(pin)) return fail("Enter your 6-digit PIN.");

    const staff = await findStaffByEmail(email);
    if (!staff || !staff.resetPinHash) return fail("That PIN is not correct.");
    if (isResetLocked(staff)) return fail("Too many attempts. Try again later, or contact the owner.");
    const ok = await verifyResetPin(staff, pin);
    if (!ok) return fail("That PIN is not correct.");

    const token = await issuePasswordReset(staff);
    const link = `${process.env.SITE_URL || ""}/reset-password/${token}`;
    const r = await sendMail({ to: staff.email, ...passwordResetEmail(staff.name, link) });
    if (!r.ok) console.error("password reset email failed:", r.error);
    return { step: "sent", email, message: "If everything matched, we've emailed a link to reset your password. It expires in 30 minutes." };
  }

  return prev;
}
