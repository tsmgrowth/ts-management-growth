import Link from "next/link";
import { AdminNav } from "@/components/admin-nav";
import { LeadActions } from "@/components/admin-forms";
import { PageHero, Section } from "@/components/page-shell";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/session";
import { getService, preferredTimeLabel, requestTypeTitle } from "@/lib/site";
import { leadStatuses, type Lead } from "@/lib/leads";

export const dynamic = "force-dynamic";
export const metadata = { title: "Leads" };

const TABS = [{ value: "open", label: "Open" }, ...leadStatuses.map((s) => ({ value: s.value as string, label: s.label })), { value: "all", label: "All" }];

export default async function Page({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  await requireAdmin();
  const { status } = await searchParams;
  const tab = status && TABS.some((t) => t.value === status) ? status : "open";
  const d = db();
  let q = d.from("consultation_requests").select("*").order("created_at", { ascending: false }).limit(300);
  if (tab === "open") q = q.in("status", ["new", "contacted"]);
  else if (tab !== "all") q = q.eq("status", tab);
  const { data } = await q;
  const leads = (data ?? []) as Lead[];

  return (
    <>
      <AdminNav />
      <PageHero crumbs={[{ label: "Admin", href: "/admin" }, { label: "Leads" }]} title="Consultation leads" lead="Every request submitted on the contact form lives here, from first message to converted customer." />
      <Section>
        <div className="flex flex-wrap gap-2">
          {TABS.map((t) => (
            <Link
              key={t.value}
              href={`/admin/leads?status=${t.value}`}
              className={`rounded-full border px-4 py-1.5 text-sm font-medium ${tab === t.value ? "border-brand-600 bg-brand-600 text-white" : "border-line text-muted hover:text-ink"}`}
            >
              {t.label}
            </Link>
          ))}
        </div>

        <ul className="mt-6 space-y-4">
          {leads.map((l) => {
            const serviceTitle = l.service_slug ? (getService(l.service_slug)?.title ?? requestTypeTitle(l.service_slug) ?? "Not specified") : "Not sure yet";
            return (
              <li key={l.id} className="card !p-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="text-lg font-semibold">
                      {l.name} <span className="ml-2 rounded-full bg-mist px-2.5 py-0.5 text-xs font-semibold capitalize text-muted">{l.status}</span>
                    </p>
                    <p className="mt-1 text-sm text-muted">
                      {l.email}
                      {l.phone ? ` · ${l.phone}` : ""} · {serviceTitle}
                    </p>
                    {l.preferred_time && <p className="mt-1 text-sm font-medium text-brand-700">Best time to reach: {preferredTimeLabel(l.preferred_time)}</p>}
                  </div>
                  <p className="text-xs text-muted">{new Date(l.created_at).toLocaleString("en-US", { timeZone: "America/New_York" })} ET</p>
                </div>
                <p className="mt-3 whitespace-pre-wrap rounded-xl bg-mist p-3 text-sm text-ink">{l.message}</p>
                <LeadActions lead={l} />
              </li>
            );
          })}
          {leads.length === 0 && <li className="text-muted">No leads here.</li>}
        </ul>
      </Section>
    </>
  );
}
