"use client";

import Link from "next/link";
import { useActionState } from "react";
import { forgotPassword, type ForgotState } from "@/app/forgot-password/actions";
import { inputCls, labelCls } from "./ui";

const initial: ForgotState = { step: "email", email: "", message: "" };

export function ForgotPasswordForm() {
  const [state, action, pending] = useActionState(forgotPassword, initial);

  if (state.step === "sent") {
    return (
      <div className="card space-y-4">
        <p role="status" className="rounded-xl bg-mist p-3 text-sm text-muted">{state.message}</p>
        <Link href="/login" className="font-semibold text-brand-700 underline">Back to sign in</Link>
      </div>
    );
  }

  return (
    <form action={action} className="card space-y-5" noValidate>
      {state.message && <p role="status" className="rounded-xl bg-mist p-3 text-sm text-muted">{state.message}</p>}

      {state.step === "email" ? (
        <div>
          <label htmlFor="email" className={labelCls}>Email</label>
          <input id="email" name="email" type="email" autoComplete="email" required className={inputCls} />
        </div>
      ) : (
        <>
          <input type="hidden" name="email" value={state.email} />
          <div>
            <label htmlFor="pin" className={labelCls}>Security PIN</label>
            <input id="pin" name="pin" inputMode="numeric" maxLength={6} required className={inputCls} />
          </div>
        </>
      )}

      <button type="submit" disabled={pending} className="btn btn-primary w-full">{pending ? "Working..." : "Continue"}</button>
      <Link href="/login" className="block text-center text-sm font-semibold text-brand-700 underline">Back to sign in</Link>
    </form>
  );
}
