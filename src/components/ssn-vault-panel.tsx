"use client";

import { useActionState, useState } from "react";
import { saveEmployeeSsn, revealEmployeeSsnAction, clearEmployeeSsnAction, type SsnActionState } from "@/app/admin/payroll/actions";
import { Msg } from "./admin-forms";
import { inputCls, labelCls } from "./ui";

const init: SsnActionState = { error: "" };

/** Owner/payroll-only panel for the full, 9-digit SSN — everything else in the employee record (name,
 * pay, the last-4 identification digits) is on the normal form above this; this is split out and gated
 * separately because it's the one field in the whole app that's encrypted at rest and logged on every
 * view, not just every change. */
export function SsnVaultPanel({ employeeId, hasFullSsn }: { employeeId: string; hasFullSsn: boolean }) {
  const [saveState, saveAction, savePending] = useActionState(saveEmployeeSsn.bind(null, employeeId), init);
  const [revealState, revealAction, revealPending] = useActionState(revealEmployeeSsnAction.bind(null, employeeId), init);
  const [clearState, clearAction, clearPending] = useActionState(clearEmployeeSsnAction.bind(null, employeeId), init);
  const [hidden, setHidden] = useState(true);
  const [editing, setEditing] = useState(!hasFullSsn);

  const stored = hasFullSsn || !!saveState.ok;
  const revealedValue = !hidden && revealState.ssn ? revealState.ssn : null;

  return (
    <div className="card space-y-4">
      <div>
        <h2 className="text-xl font-semibold">Full Social Security number</h2>
        <p className="mt-1 text-sm text-muted">
          Encrypted at rest and separate from everything else on this record. Every add, change, view or
          removal is logged in the security log with who and when &mdash; never what the number was.
        </p>
      </div>

      {stored && !editing ? (
        <div className="space-y-3">
          <p className="rounded-xl bg-mist p-3 font-mono text-lg tracking-wider text-ink">{revealedValue ?? "•••-••-••••"}</p>
          <Msg text={revealState.error} />
          <div className="flex flex-wrap items-center gap-3">
            {!revealedValue ? (
              <form action={revealAction}>
                <button type="submit" onClick={() => setHidden(false)} disabled={revealPending} className="btn btn-ghost">
                  {revealPending ? "Verifying..." : "Reveal"}
                </button>
              </form>
            ) : (
              <button type="button" onClick={() => setHidden(true)} className="btn btn-ghost">
                Hide
              </button>
            )}
            <button type="button" onClick={() => setEditing(true)} className="btn btn-ghost">
              Replace
            </button>
            <form action={clearAction}>
              <button disabled={clearPending} className="text-sm font-medium text-red-700 underline">
                {clearPending ? "Removing..." : "Remove"}
              </button>
            </form>
          </div>
          <Msg text={clearState.error} ok={clearState.ok} />
        </div>
      ) : (
        <form action={saveAction} className="space-y-3">
          <div>
            <label htmlFor="ssn" className={labelCls}>9-digit SSN</label>
            <input id="ssn" name="ssn" inputMode="numeric" maxLength={11} placeholder="123-45-6789" className={inputCls} />
          </div>
          <Msg text={saveState.error} ok={saveState.ok} />
          <div className="flex gap-3">
            <button disabled={savePending} className="btn btn-primary">
              {savePending ? "Saving..." : "Save"}
            </button>
            {stored && (
              <button type="button" onClick={() => setEditing(false)} className="btn btn-ghost">
                {saveState.ok ? "Done" : "Cancel"}
              </button>
            )}
          </div>
        </form>
      )}
    </div>
  );
}
