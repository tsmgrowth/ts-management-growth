"use client";

import { useActionState } from "react";
import { activate, type ActivateState } from "@/app/activate/[token]/actions";
import { inputCls, labelCls } from "./ui";
import { Msg } from "./admin-forms";

const init: ActivateState = { error: "" };

export function ActivateForm({ token }: { token: string }) {
  const [state, formAction, pending] = useActionState(activate, init);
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
      <div>
        <label htmlFor="pin" className={labelCls}>Security PIN (6 digits)</label>
        <input id="pin" name="pin" inputMode="numeric" maxLength={6} required className={inputCls} />
        <p className="mt-1.5 text-sm text-muted">Only you should know this. You&rsquo;ll need it to reset your password if you ever forget it &mdash; it&rsquo;s not your password and no one else can see it.</p>
      </div>
      <div>
        <label htmlFor="confirm_pin" className={labelCls}>Confirm PIN</label>
        <input id="confirm_pin" name="confirm_pin" inputMode="numeric" maxLength={6} required className={inputCls} />
      </div>
      <button disabled={pending} className="btn btn-primary w-full">{pending ? "Setting up..." : "Finish setting up my account"}</button>
    </form>
  );
}
