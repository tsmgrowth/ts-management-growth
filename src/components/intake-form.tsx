"use client";

import { useActionState, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { chooseEntityKind, saveIntake, type IntakeActionState } from "@/app/intake/[token]/actions";
import { inputCls, labelCls } from "./ui";
import { Msg } from "./admin-forms";
import type { CorpDirector, CorpIntakeData, CorpOfficer, IntakeData, LlcIntakeData, LlcMember } from "@/lib/intake";

const init: IntakeActionState = { error: "" };

/** Shown once, before any submission row exists: the customer tells us which entity they're forming. */
export function EntityKindPicker({ token }: { token: string }) {
  const [state, formAction, pending] = useActionState(chooseEntityKind.bind(null, token), init);
  const router = useRouter();
  const seen = useRef(false);
  useEffect(() => {
    if (state.ok && !seen.current) {
      seen.current = true;
      router.refresh();
    }
  }, [state.ok, router]);

  return (
    <form action={formAction} className="card space-y-4">
      <h2 className="text-xl font-semibold">What are you forming?</h2>
      <p className="text-muted">We&rsquo;ll show you the right questions once you choose.</p>
      <div className="flex flex-wrap gap-3">
        <button name="kind" value="llc" disabled={pending} className="btn btn-primary">{pending ? "Working..." : "A Florida LLC"}</button>
        <button name="kind" value="corporation" disabled={pending} className="btn btn-ghost">{pending ? "Working..." : "A Florida Corporation (C-Corp or S-Corp)"}</button>
      </div>
      <Msg text={state.error} />
    </form>
  );
}

function Field({ label, value, onChange, textarea }: { label: string; value: string; onChange: (v: string) => void; textarea?: boolean }) {
  const id = useMemo(() => label.toLowerCase().replace(/[^a-z0-9]+/g, "-"), [label]);
  return (
    <div>
      <label htmlFor={id} className={labelCls}>{label}</label>
      {textarea ? (
        <textarea id={id} rows={2} value={value} onChange={(e) => onChange(e.target.value)} className={inputCls} />
      ) : (
        <input id={id} value={value} onChange={(e) => onChange(e.target.value)} className={inputCls} />
      )}
    </div>
  );
}

function LlcFields({ data, set }: { data: LlcIntakeData; set: (patch: Partial<LlcIntakeData>) => void }) {
  const setMember = (i: number, patch: Partial<LlcMember>) => set({ members: data.members.map((m, idx) => (idx === i ? { ...m, ...patch } : m)) });
  const addMember = () => set({ members: [...data.members, { name: "", address: "", percent: "" }] });
  const removeMember = (i: number) => set({ members: data.members.filter((_, idx) => idx !== i) });

  return (
    <>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Business name (with LLC)" value={data.businessName} onChange={(v) => set({ businessName: v })} />
        <div>
          <label htmlFor="mgmt" className={labelCls}>Management type</label>
          <select id="mgmt" value={data.managementType} onChange={(e) => set({ managementType: e.target.value as LlcIntakeData["managementType"] })} className={inputCls}>
            <option value="">Choose one</option>
            <option value="member-managed">Member-managed</option>
            <option value="manager-managed">Manager-managed</option>
          </select>
        </div>
      </div>
      <Field label="Principal business address" value={data.principalAddress} onChange={(v) => set({ principalAddress: v })} />
      <Field label="Mailing address (if different)" value={data.mailingAddress} onChange={(v) => set({ mailingAddress: v })} />
      <Field label="Business purpose (a sentence is fine)" value={data.businessPurpose} onChange={(v) => set({ businessPurpose: v })} textarea />

      <div className="space-y-3">
        <h3 className="font-semibold">Members</h3>
        {data.members.map((m, i) => (
          <div key={i} className="grid gap-3 rounded-2xl border border-line p-4 sm:grid-cols-[1fr_1fr_6rem]">
            <Field label="Name" value={m.name} onChange={(v) => setMember(i, { name: v })} />
            <Field label="Address" value={m.address} onChange={(v) => setMember(i, { address: v })} />
            <Field label="% owned" value={m.percent} onChange={(v) => setMember(i, { percent: v })} />
            {data.members.length > 1 && <button type="button" className="text-sm text-red-700 underline sm:col-span-3" onClick={() => removeMember(i)}>Remove member {i + 1}</button>}
          </div>
        ))}
        <button type="button" className="btn btn-ghost" onClick={addMember}>Add another member</button>
      </div>
    </>
  );
}

function CorpFields({ data, set }: { data: CorpIntakeData; set: (patch: Partial<CorpIntakeData>) => void }) {
  const setOfficer = (i: number, patch: Partial<CorpOfficer>) => set({ officers: data.officers.map((o, idx) => (idx === i ? { ...o, ...patch } : o)) });
  const addOfficer = () => set({ officers: [...data.officers, { name: "", title: "", address: "" }] });
  const removeOfficer = (i: number) => set({ officers: data.officers.filter((_, idx) => idx !== i) });
  const setDirector = (i: number, patch: Partial<CorpDirector>) => set({ directors: data.directors.map((d, idx) => (idx === i ? { ...d, ...patch } : d)) });
  const addDirector = () => set({ directors: [...data.directors, { name: "", address: "" }] });
  const removeDirector = (i: number) => set({ directors: data.directors.filter((_, idx) => idx !== i) });

  return (
    <>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Business name (with Inc., Corp. or similar)" value={data.businessName} onChange={(v) => set({ businessName: v })} />
        <Field label="Incorporator name" value={data.incorporatorName} onChange={(v) => set({ incorporatorName: v })} />
      </div>
      <Field label="Principal business address" value={data.principalAddress} onChange={(v) => set({ principalAddress: v })} />
      <Field label="Mailing address (if different)" value={data.mailingAddress} onChange={(v) => set({ mailingAddress: v })} />
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Authorized shares" value={data.authorizedShares} onChange={(v) => set({ authorizedShares: v })} />
        <Field label={'Par value per share (e.g. $0.01, or "no par")'} value={data.parValue} onChange={(v) => set({ parValue: v })} />
      </div>

      <div className="space-y-3">
        <h3 className="font-semibold">Officers</h3>
        {data.officers.map((o, i) => (
          <div key={i} className="grid gap-3 rounded-2xl border border-line p-4 sm:grid-cols-[1fr_1fr_1fr]">
            <Field label="Name" value={o.name} onChange={(v) => setOfficer(i, { name: v })} />
            <Field label="Title (President, Secretary, Treasurer...)" value={o.title} onChange={(v) => setOfficer(i, { title: v })} />
            <Field label="Address" value={o.address} onChange={(v) => setOfficer(i, { address: v })} />
            {data.officers.length > 1 && <button type="button" className="text-sm text-red-700 underline sm:col-span-3" onClick={() => removeOfficer(i)}>Remove officer {i + 1}</button>}
          </div>
        ))}
        <button type="button" className="btn btn-ghost" onClick={addOfficer}>Add another officer</button>
      </div>

      <div className="space-y-3">
        <h3 className="font-semibold">Directors</h3>
        {data.directors.map((d, i) => (
          <div key={i} className="grid gap-3 rounded-2xl border border-line p-4 sm:grid-cols-[1fr_1fr]">
            <Field label="Name" value={d.name} onChange={(v) => setDirector(i, { name: v })} />
            <Field label="Address" value={d.address} onChange={(v) => setDirector(i, { address: v })} />
            {data.directors.length > 1 && <button type="button" className="text-sm text-red-700 underline sm:col-span-2" onClick={() => removeDirector(i)}>Remove director {i + 1}</button>}
          </div>
        ))}
        <button type="button" className="btn btn-ghost" onClick={addDirector}>Add another director</button>
      </div>
    </>
  );
}

export function IntakeForm({ token, initial, submittedAt }: { token: string; initial: IntakeData; submittedAt: string | null }) {
  const [state, formAction, pending] = useActionState(saveIntake.bind(null, token), init);
  const [data, setData] = useState<IntakeData>(initial);
  const payload = useMemo(() => JSON.stringify(data), [data]);
  const set = (patch: Partial<IntakeData>) => setData((d) => ({ ...d, ...patch }) as IntakeData);

  return (
    <form action={formAction} className="space-y-6">
      <input type="hidden" name="payload" value={payload} />
      {submittedAt && (
        <p role="status" className="rounded-2xl border border-line bg-mist p-4 text-sm font-medium text-ink">
          Submitted {new Date(submittedAt).toLocaleString("en-US", { timeZone: "America/New_York" })} ET. You can still make changes and resubmit if anything needs correcting.
        </p>
      )}
      <div className="card space-y-4">
        {data.kind === "llc" ? <LlcFields data={data} set={set} /> : <CorpFields data={data} set={set} />}
      </div>
      <Msg text={state.error} ok={state.ok} />
      <div className="flex flex-wrap gap-3">
        <button name="intent" value="submit" disabled={pending} className="btn btn-primary">{pending ? "Working..." : submittedAt ? "Resubmit" : "Submit"}</button>
        <button name="intent" value="draft" disabled={pending} className="btn btn-ghost">{pending ? "Working..." : "Save draft"}</button>
      </div>
    </form>
  );
}
