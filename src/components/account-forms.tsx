"use client";

import { useActionState } from "react";
import { changePassword, changePin, type ActionState } from "@/app/account/actions";
import { inputCls, labelCls } from "./ui";
import { Msg } from "./admin-forms";

const init: ActionState = { error: "" };

export function ChangePasswordForm() {
  const [state, formAction, pending] = useActionState(changePassword, init);
  return (
    <form action={formAction} className="card space-y-4">
      <h2 className="text-xl font-semibold">Change password</h2>
      <Msg text={state.error} ok={state.ok} />
      <div><label htmlFor="current_password" className={labelCls}>Current password</label><input id="current_password" name="current_password" type="password" autoComplete="current-password" autoCapitalize="off" autoCorrect="off" spellCheck={false} required className={inputCls} /></div>
      <div><label htmlFor="new_password" className={labelCls}>New password</label><input id="new_password" name="new_password" type="password" autoComplete="new-password" autoCapitalize="off" autoCorrect="off" spellCheck={false} required className={inputCls} /><p className="mt-1.5 text-sm text-muted">At least 10 characters, with a letter and a number.</p></div>
      <div><label htmlFor="confirm_password" className={labelCls}>Confirm new password</label><input id="confirm_password" name="confirm_password" type="password" autoComplete="new-password" autoCapitalize="off" autoCorrect="off" spellCheck={false} required className={inputCls} /></div>
      <button disabled={pending} className="btn btn-primary">{pending ? "Saving..." : "Update password"}</button>
    </form>
  );
}

export function ChangePinForm() {
  const [state, formAction, pending] = useActionState(changePin, init);
  return (
    <form action={formAction} className="card space-y-4">
      <h2 className="text-xl font-semibold">Change security PIN</h2>
      <Msg text={state.error} ok={state.ok} />
      <p className="text-sm text-muted">This is the 6-digit PIN only you know, used to prove it&rsquo;s you before we&rsquo;ll email a password-reset link.</p>
      <div><label htmlFor="current_password_pin" className={labelCls}>Current password</label><input id="current_password_pin" name="current_password" type="password" autoComplete="current-password" autoCapitalize="off" autoCorrect="off" spellCheck={false} required className={inputCls} /></div>
      <div><label htmlFor="pin" className={labelCls}>New PIN (6 digits)</label><input id="pin" name="pin" inputMode="numeric" maxLength={6} required className={inputCls} /></div>
      <div><label htmlFor="confirm_pin" className={labelCls}>Confirm new PIN</label><input id="confirm_pin" name="confirm_pin" inputMode="numeric" maxLength={6} required className={inputCls} /></div>
      <button disabled={pending} className="btn btn-primary">{pending ? "Saving..." : "Update PIN"}</button>
    </form>
  );
}
