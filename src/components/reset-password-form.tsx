"use client";

import { useActionState } from "react";
import { resetPassword, type ResetState } from "@/app/reset-password/[token]/actions";
import { inputCls, labelCls } from "./ui";
import { Msg } from "./admin-forms";

const init: ResetState = { error: "" };

export function ResetPasswordForm({ token }: { token: string }) {
  const [state, formAction, pending] = useActionState(resetPassword, init);
  return (
    <form action={formAction} className="card space-y-5" noValidate>
      <input type="hidden" name="token" value={token} />
      <Msg text={state.error} />
      <div>
        <label htmlFor="password" className={labelCls}>New password</label>
        <input id="password" name="password" type="password" autoComplete="new-password" autoCapitalize="off" autoCorrect="off" spellCheck={false} required className={inputCls} />
        <p className="mt-1.5 text-sm text-muted">At least 10 characters, with a letter and a number.</p>
      </div>
      <div>
        <label htmlFor="confirm_password" className={labelCls}>Confirm password</label>
        <input id="confirm_password" name="confirm_password" type="password" autoComplete="new-password" autoCapitalize="off" autoCorrect="off" spellCheck={false} required className={inputCls} />
      </div>
      <button disabled={pending} className="btn btn-primary w-full">{pending ? "Saving..." : "Set new password"}</button>
    </form>
  );
}
