"use client";

import { useActionState } from "react";
import { createEmployee, updateEmployee, setHours, createRun, type ActionState } from "@/app/admin/payroll/actions";
import { inputCls, labelCls } from "./ui";
import { Msg } from "./admin-forms";
import type { Employee } from "@/lib/payroll";

const init: ActionState = { error: "" };

function dollars(cents: number) {
  return (cents / 100).toFixed(2);
}

/** Shared fields for creating or editing an employee: pay setup plus the handful of W-4 numbers the tax
 * engine needs. Full SSN is deliberately not collected here — see payroll-tax.ts's module doc comment. */
export function EmployeeForm({ employee, submit }: { employee?: Employee; submit: string }) {
  const action = employee ? updateEmployee.bind(null, employee.id) : createEmployee;
  const [state, formAction, pending] = useActionState(action, init);
  const e = employee;

  return (
    <form action={formAction} className="card space-y-6">
      <Msg text={state.error} ok={state.ok} />

      <div className="grid gap-5 sm:grid-cols-2">
        <div><label htmlFor="full_name" className={labelCls}>Full legal name</label><input id="full_name" name="full_name" required defaultValue={e?.full_name} className={inputCls} /></div>
        <div><label htmlFor="email" className={labelCls}>Email (optional)</label><input id="email" name="email" type="email" defaultValue={e?.email ?? ""} className={inputCls} /></div>
        <div>
          <label htmlFor="ssn_last4" className={labelCls}>SSN, last 4 digits only</label>
          <input id="ssn_last4" name="ssn_last4" inputMode="numeric" maxLength={4} defaultValue={e?.ssn_last4 ?? ""} className={inputCls} />
          <p className="mt-1.5 text-sm text-muted">We only store the last 4 digits here, for identification. The full SSN is handled outside this system until a dedicated secure vault is built — ask before entering it anywhere else.</p>
        </div>
        <div><label htmlFor="address" className={labelCls}>Address</label><input id="address" name="address" defaultValue={e?.address ?? ""} className={inputCls} /></div>
        <div><label htmlFor="hire_date" className={labelCls}>Hire date</label><input id="hire_date" name="hire_date" type="date" required defaultValue={e?.hire_date} className={inputCls} /></div>
        {e && (
          <div>
            <label htmlFor="status" className={labelCls}>Status</label>
            <select id="status" name="status" defaultValue={e.status} className={inputCls}>
              <option value="active">Active</option>
              <option value="leave">On leave</option>
              <option value="terminated">Terminated</option>
            </select>
          </div>
        )}
        {e && (
          <div><label htmlFor="termination_date" className={labelCls}>Termination date (if applicable)</label><input id="termination_date" name="termination_date" type="date" defaultValue={e.termination_date ?? ""} className={inputCls} /></div>
        )}
      </div>

      <div className="border-t border-line pt-5">
        <h3 className="font-semibold">Pay</h3>
        <div className="mt-3 grid gap-5 sm:grid-cols-2">
          <div>
            <label htmlFor="pay_type" className={labelCls}>Pay type</label>
            <select id="pay_type" name="pay_type" defaultValue={e?.pay_type ?? "salary"} className={inputCls}>
              <option value="salary">Salary (fixed annual amount)</option>
              <option value="hourly">Hourly</option>
            </select>
          </div>
          <div>
            <label htmlFor="pay_rate" className={labelCls}>Rate</label>
            <input id="pay_rate" name="pay_rate" defaultValue={e ? dollars(e.pay_rate_cents) : ""} placeholder="Hourly rate, or annual salary" className={inputCls} />
          </div>
          <div>
            <label htmlFor="pay_frequency" className={labelCls}>Pay frequency</label>
            <select id="pay_frequency" name="pay_frequency" defaultValue={e?.pay_frequency ?? "biweekly"} className={inputCls}>
              <option value="weekly">Weekly (52/year)</option>
              <option value="biweekly">Biweekly (26/year)</option>
              <option value="semimonthly">Semimonthly (24/year)</option>
              <option value="monthly">Monthly (12/year)</option>
            </select>
          </div>
        </div>
      </div>

      <div className="border-t border-line pt-5">
        <h3 className="font-semibold">Form W-4 (for federal withholding)</h3>
        <div className="mt-3 grid gap-5 sm:grid-cols-2">
          <div>
            <label htmlFor="filing_status" className={labelCls}>Filing status (Step 1c)</label>
            <select id="filing_status" name="filing_status" defaultValue={e?.filing_status ?? "single_or_other"} className={inputCls}>
              <option value="single_or_other">Single, Married filing separately, or Head of household</option>
              <option value="mfj">Married filing jointly</option>
            </select>
          </div>
          <div className="flex items-end pb-3">
            <label className="flex items-center gap-2 text-sm font-medium text-ink">
              <input type="checkbox" name="multiple_jobs" defaultChecked={e?.multiple_jobs ?? false} />
              Step 2 box is checked on their W-4 (multiple jobs / spouse works)
            </label>
          </div>
          <div><label htmlFor="step3_credit" className={labelCls}>Step 3: dependents credit ($/year)</label><input id="step3_credit" name="step3_credit" defaultValue={e ? dollars(e.step3_credit_cents) : "0"} className={inputCls} /></div>
          <div><label htmlFor="step4a" className={labelCls}>Step 4(a): other income ($/year)</label><input id="step4a" name="step4a" defaultValue={e ? dollars(e.step4a_cents) : "0"} className={inputCls} /></div>
          <div><label htmlFor="step4b" className={labelCls}>Step 4(b): deductions ($/year)</label><input id="step4b" name="step4b" defaultValue={e ? dollars(e.step4b_cents) : "0"} className={inputCls} /></div>
          <div><label htmlFor="step4c" className={labelCls}>Step 4(c): extra withholding ($/pay period)</label><input id="step4c" name="step4c" defaultValue={e ? dollars(e.step4c_cents) : "0"} className={inputCls} /></div>
        </div>
        <p className="mt-3 text-sm text-muted">
          If the Step 2 box is checked, this system cannot calculate withholding for this employee automatically (it only implements the IRS Standard Withholding tables) &mdash; route their payroll to the assigned payroll lead or an outside CPA instead.
        </p>
      </div>

      <button disabled={pending} className="btn btn-primary">{pending ? "Saving..." : submit}</button>
    </form>
  );
}

/** Creates a new draft payroll run for a pay period. One line item is computed for every active employee
 * immediately on creation, using 0 hours for hourly employees until their hours are entered. */
export function NewRunForm() {
  const [state, formAction, pending] = useActionState(createRun, init);
  return (
    <form action={formAction} className="card space-y-5">
      <Msg text={state.error} />
      <div className="grid gap-5 sm:grid-cols-3">
        <div><label htmlFor="period_start" className={labelCls}>Period start</label><input id="period_start" name="period_start" type="date" required className={inputCls} /></div>
        <div><label htmlFor="period_end" className={labelCls}>Period end</label><input id="period_end" name="period_end" type="date" required className={inputCls} /></div>
        <div><label htmlFor="pay_date" className={labelCls}>Pay date</label><input id="pay_date" name="pay_date" type="date" required className={inputCls} /></div>
      </div>
      <button disabled={pending} className="btn btn-primary">{pending ? "Creating..." : "Create draft run"}</button>
    </form>
  );
}

/** Inline hours editor for one hourly employee's line item on a draft run. Submitting recomputes the
 * whole run so every tax figure reflects the new hours immediately. */
export function HoursForm({ runId, employeeId, hours }: { runId: string; employeeId: string; hours: number | null }) {
  const [state, formAction, pending] = useActionState(setHours.bind(null, runId, employeeId), init);
  return (
    <form action={formAction} className="flex items-center gap-2">
      <input name="hours" type="number" step="0.01" min="0" defaultValue={hours ?? 0} className={`${inputCls} !mt-0 !py-2 w-24`} aria-label="Hours this period" />
      <button disabled={pending} className="btn btn-ghost !px-3 !py-2 !text-sm">{pending ? "..." : "Update"}</button>
      <Msg text={state.error} />
    </form>
  );
}
