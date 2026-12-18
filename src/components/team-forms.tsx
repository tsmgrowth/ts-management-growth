"use client";

import { useActionState } from "react";
import { addAdmin, setAdminRole, type ActionState } from "@/app/admin/team/actions";
import { inputCls, labelCls } from "./ui";
import { Msg } from "./admin-forms";
import { adminRoles, type AdminRole } from "@/lib/roles";

const init: ActionState = { error: "" };

const roleLabel: Record<AdminRole, string> = {
  owner: "Owner (full access, including Team)",
  hr: "HR",
  payroll: "Payroll",
  support: "Support",
};

export function AddAdminForm() {
  const [state, formAction, pending] = useActionState(addAdmin, init);
  return (
    <form action={formAction} className="card space-y-4">
      <h2 className="text-xl font-semibold">Add someone</h2>
      <Msg text={state.error} ok={state.ok} />
      <div className="grid gap-4 sm:grid-cols-3">
        <div><label htmlFor="name" className={labelCls}>Name</label><input id="name" name="name" required className={inputCls} /></div>
        <div><label htmlFor="email" className={labelCls}>Email</label><input id="email" name="email" type="email" required className={inputCls} /></div>
        <div>
          <label htmlFor="role" className={labelCls}>Role</label>
          <select id="role" name="role" defaultValue="support" className={inputCls}>
            {adminRoles.map((r) => <option key={r} value={r}>{roleLabel[r]}</option>)}
          </select>
        </div>
      </div>
      <p className="text-sm text-muted">They sign in the same way as everyone else &mdash; no password, just a one-time code emailed to this address.</p>
      <button disabled={pending} className="btn btn-primary">{pending ? "Adding..." : "Add"}</button>
    </form>
  );
}

/** Inline role dropdown that saves itself on change — one less click than a separate save button, and
 * this is a low-risk field to auto-save since it only takes effect for an owner who is already looking
 * right at the result. */
export function RoleSelect({ id, role }: { id: string; role: AdminRole }) {
  const [state, formAction] = useActionState(setAdminRole.bind(null, id), init);
  return (
    <form action={formAction}>
      <select
        name="role"
        defaultValue={role}
        className={`${inputCls} !mt-0 !py-1.5 text-sm`}
        onChange={(e) => e.currentTarget.form?.requestSubmit()}
      >
        {adminRoles.map((r) => <option key={r} value={r}>{roleLabel[r]}</option>)}
      </select>
      <Msg text={state.error} />
    </form>
  );
}
