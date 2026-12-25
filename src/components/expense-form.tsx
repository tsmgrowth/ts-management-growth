"use client";

import { useActionState } from "react";
import { createExpense, removeExpense, type ActionState } from "@/app/admin/finances/actions";
import { ActionButton, Msg } from "./admin-forms";
import { inputCls, labelCls } from "./ui";
import { EXPENSE_CATEGORIES, type Expense } from "@/lib/finances";
import { usd } from "@/lib/money";

const init: ActionState = { error: "" };

const today = () => new Date().toISOString().slice(0, 10);

export function ExpenseForm() {
  const [state, dispatch, pending] = useActionState(createExpense, init);
  return (
    <form action={dispatch} className="card grid gap-4 sm:grid-cols-2">
      <div className="sm:col-span-2">
        <label htmlFor="description" className={labelCls}>Description</label>
        <input id="description" name="description" required placeholder="e.g. Sunbiz annual report fee" className={inputCls} />
      </div>
      <div>
        <label htmlFor="category" className={labelCls}>Category</label>
        <select id="category" name="category" defaultValue="other" className={inputCls}>
          {EXPENSE_CATEGORIES.map((c) => (
            <option key={c.value} value={c.value}>{c.label}</option>
          ))}
        </select>
      </div>
      <div>
        <label htmlFor="amount" className={labelCls}>Amount</label>
        <input id="amount" name="amount" inputMode="decimal" required placeholder="125.00" className={inputCls} />
      </div>
      <div>
        <label htmlFor="expense_date" className={labelCls}>Date</label>
        <input id="expense_date" name="expense_date" type="date" required defaultValue={today()} className={inputCls} />
      </div>
      <div className="sm:col-span-2">
        <label htmlFor="notes" className={labelCls}>Notes (optional)</label>
        <input id="notes" name="notes" className={inputCls} />
      </div>
      <div className="sm:col-span-2 flex items-center gap-3">
        <button disabled={pending} className="btn btn-primary">{pending ? "Saving..." : "Add expense"}</button>
        <Msg text={state.error} />
      </div>
    </form>
  );
}

export function ExpenseRow({ expense }: { expense: Expense }) {
  const label = EXPENSE_CATEGORIES.find((c) => c.value === expense.category)?.label ?? expense.category;
  return (
    <tr className="border-b border-line last:border-0">
      <td className="py-3 pr-3 text-sm text-muted">{expense.expense_date}</td>
      <td className="py-3 pr-3 text-sm">{expense.description}{expense.notes && <span className="block text-xs text-muted">{expense.notes}</span>}</td>
      <td className="py-3 pr-3 text-sm text-muted">{label}</td>
      <td className="py-3 pr-3 text-right text-sm font-semibold">{usd(expense.amount_cents)}</td>
      <td className="py-3 pr-3 text-right"><ActionButton action={removeExpense.bind(null, expense.id)} label="Delete" className="text-sm text-red-700 underline" /></td>
    </tr>
  );
}
