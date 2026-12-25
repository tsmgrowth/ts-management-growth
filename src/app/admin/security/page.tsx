import { PageHero, Section } from "@/components/page-shell";
import { AdminNav } from "@/components/admin-nav";
import { ActionButton } from "@/components/admin-forms";
import { requireRole } from "@/lib/session";
import { listSecurityEvents } from "@/lib/security-events";
import { resolveEvent } from "./actions";

export const dynamic = "force-dynamic";
export const metadata = { title: "Security" };

const typeLabel: Record<string, string> = {
  login_failed: "Failed sign-in",
  login_locked: "Account locked",
  pin_reset_failed: "Failed security PIN attempt",
  pin_reset_locked: "Password-reset PIN locked",
  ai_injection_blocked: "Blocked AI prompt-injection attempt",
  quick_unlock_biometric_failed: "Failed Face ID/Touch ID quick-unlock attempt",
  ssn_viewed: "Full SSN viewed",
  ssn_updated: "Full SSN added or changed",
  ssn_cleared: "Full SSN removed",
  document_uploaded: "Client document uploaded",
  document_upload_rejected: "Client document upload rejected",
  document_downloaded: "Client document downloaded",
  document_deleted: "Client document deleted",
  ai_assistant_used: "AI assistant used",
  new_device_trusted: "New device signed in",
};

const severityStyle: Record<string, string> = {
  info: "bg-mist text-muted",
  warning: "bg-gold/20 text-navy-900",
  critical: "bg-red-100 text-red-800",
};

export default async function Page() {
  await requireRole(["owner"]);
  const events = await listSecurityEvents(200);
  const fmt = (d: string) => new Date(d).toLocaleString("en-US", { timeZone: "America/New_York" });
  const open = events.filter((e) => !e.resolved);
  const resolved = events.filter((e) => e.resolved);

  return (
    <>
      <AdminNav />
      <PageHero
        crumbs={[{ label: "Admin", href: "/admin" }, { label: "Security" }]}
        title="Security log"
        lead="Every failed sign-in, lockout and PIN-reset attempt across every staff account. Only the owner role can see this page. Nothing here changes an account automatically — lockouts already happen on their own; this is a record and, for repeat patterns, an emailed recommendation to take a closer look."
      />
      <Section className="space-y-10">
        <div className="card">
          <h2 className="text-xl font-semibold">Needs a look ({open.length})</h2>
          {open.length === 0 ? (
            <p className="mt-3 text-muted">Nothing open right now.</p>
          ) : (
            <div className="mt-4 overflow-x-auto">
              <table className="w-full text-left">
                <thead><tr className="border-b border-line text-sm text-muted"><th className="py-2 pr-3">When</th><th className="py-2 pr-3">Event</th><th className="py-2 pr-3">Account</th><th className="py-2 pr-3">Attempts</th><th className="py-2 pr-3" /></tr></thead>
                <tbody>
                  {open.map((e) => (
                    <tr key={e.id} className="border-t border-line">
                      <td className="py-3 pr-3 text-sm text-muted">{fmt(e.created_at)}</td>
                      <td className="py-3 pr-3">
                        <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${severityStyle[e.severity] ?? "bg-mist text-muted"}`}>{typeLabel[e.event_type] ?? e.event_type}</span>
                      </td>
                      <td className="py-3 pr-3 text-sm">{e.actor_email ?? "—"}{e.actor_table ? <span className="text-muted"> &middot; {e.actor_table}</span> : null}</td>
                      <td className="py-3 pr-3 text-sm text-muted">{typeof e.detail?.attempts === "number" ? e.detail.attempts : typeof e.detail?.count === "number" ? `${e.detail.count} this week` : "—"}</td>
                      <td className="py-3 pr-3"><ActionButton action={resolveEvent.bind(null, e.id)} label="Mark resolved" className="text-sm text-brand-700 underline" /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {resolved.length > 0 && (
          <div className="card">
            <h2 className="text-xl font-semibold">Resolved</h2>
            <div className="mt-4 overflow-x-auto">
              <table className="w-full text-left">
                <thead><tr className="border-b border-line text-sm text-muted"><th className="py-2 pr-3">When</th><th className="py-2 pr-3">Event</th><th className="py-2 pr-3">Account</th><th className="py-2 pr-3">Resolved by</th></tr></thead>
                <tbody>
                  {resolved.map((e) => (
                    <tr key={e.id} className="border-t border-line">
                      <td className="py-3 pr-3 text-sm text-muted">{fmt(e.created_at)}</td>
                      <td className="py-3 pr-3 text-sm">{typeLabel[e.event_type] ?? e.event_type}</td>
                      <td className="py-3 pr-3 text-sm">{e.actor_email ?? "—"}</td>
                      <td className="py-3 pr-3 text-sm text-muted">{e.resolved_by ?? "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </Section>
    </>
  );
}
