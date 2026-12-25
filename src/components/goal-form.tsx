"use client";

import { useActionState } from "react";
import { setMonthlyGoal, type ActionState } from "@/app/admin/actions";
import { Msg } from "./admin-forms";
import { inputCls, labelCls } from "./ui";

const init: ActionState = { error: "" };

export function GoalForm({ currentCents }: { currentCents: number | null }) {
  const [state, dispatch, pending] = useActionState(setMonthlyGoal, init);
  return (
    <form action={dispatch} className="flex flex-wrap items-end gap-3">
      <div>
        <label htmlFor="goal" className={labelCls}>
          {currentCents ? "Update this month's goal" : "Set this month's goal"}
        </label>
        <input id="goal" name="goal" inputMode="decimal" placeholder="25000" defaultValue={currentCents ? (currentCents / 100).toFixed(0) : ""} className={`${inputCls} w-40`} />
      </div>
      <button disabled={pending} className="btn btn-ghost">
        {pending ? "Saving..." : "Save goal"}
      </button>
      <Msg text={state.error} />
    </form>
  );
}
