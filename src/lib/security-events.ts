// A single place every suspicious thing in the app writes to: failed logins, lockouts, PIN-reset abuse,
// and anything else worth a permanent record. Nothing here is ever deleted or edited by the system itself
// (only an owner marking an event "resolved" touches an existing row). Logging never throws into the
// caller's flow — a failure here should never block the login check or lockout it's recording, but it is
// reported to the console so it is not silently lost.
import { db } from "./db";
import { sendMail } from "./mail";
import { securityAlertEmail } from "./security-email";

export type SecuritySeverity = "info" | "warning" | "critical";
export type SecurityActorTable = "admin_users" | "employees" | "customers";

export type SecurityEventType =
  | "login_failed"
  | "login_locked"
  | "pin_reset_failed"
  | "pin_reset_locked"
  | "ai_injection_blocked"
  | "quick_unlock_biometric_failed"
  | "ssn_viewed"
  | "ssn_updated"
  | "ssn_cleared"
  | "document_uploaded"
  | "document_upload_rejected"
  | "document_downloaded"
  | "document_deleted"
  | "ai_assistant_used"
  | "new_device_trusted";

// Only "warning"/"critical" events ever try to alert the owner — a single mistyped password shouldn't
// land in their inbox, but an account actually getting locked out should. Capped at 5 emails/hour across
// ALL security events combined, so a determined attempt against one account can't flood the owner into
// missing something else.
const ALERT_SEVERITIES: SecuritySeverity[] = ["warning", "critical"];
const ALERT_WINDOW_MS = 60 * 60 * 1000;
const MAX_ALERTS_PER_WINDOW = 5;

// If the same person racks up repeated lockout-grade events within a week, that's no longer "someone
// mistyped their password" — it's worth a second look. We only ever recommend action by email; nothing
// here auto-disables an account. The owner (or whoever has the role) always makes that call.
const ESCALATE_WINDOW_MS = 7 * 24 * 60 * 60 * 1000;
const ESCALATE_REVIEW_THRESHOLD = 3;
const ESCALATE_SUSPEND_THRESHOLD = 5;

export type LogSecurityEventInput = {
  type: SecurityEventType;
  severity: SecuritySeverity;
  actorTable?: SecurityActorTable;
  actorEmail?: string | null;
  detail?: Record<string, unknown>;
};

export async function logSecurityEvent(input: LogSecurityEventInput): Promise<void> {
  try {
    const { data, error } = await db()
      .from("security_events")
      .insert({
        event_type: input.type,
        severity: input.severity,
        actor_table: input.actorTable ?? null,
        actor_email: input.actorEmail ?? null,
        detail: input.detail ?? {},
      })
      .select("id")
      .single();
    if (error || !data) {
      console.error("security event log failed:", error);
      return;
    }
    if (ALERT_SEVERITIES.includes(input.severity)) await maybeAlertOwner(input, data.id as string);
    if (input.actorEmail) await maybeEscalate(input.actorEmail, input.actorTable);
  } catch (e) {
    console.error("security event log threw:", e);
  }
}

async function maybeAlertOwner(input: LogSecurityEventInput, eventId: string): Promise<void> {
  const since = new Date(Date.now() - ALERT_WINDOW_MS).toISOString();
  const { count } = await db().from("security_events").select("id", { count: "exact", head: true }).eq("alert_sent", true).gte("created_at", since);
  if ((count ?? 0) >= MAX_ALERTS_PER_WINDOW) return;

  const r = await sendMail({ to: process.env.NOTIFY_EMAIL || "", ...securityAlertEmail(input) });
  if (r.ok) {
    await db().from("security_events").update({ alert_sent: true }).eq("id", eventId);
  } else {
    console.error("security alert email failed:", r.error);
  }
}

/** Counts this person's warning/critical events in the last 7 days and, the moment the count first
 * reaches a threshold, emails the owner a recommendation (review, then suspend). Exact-equality (not
 * >=) is intentional: events are logged one at a time as they happen, so each threshold is crossed
 * exactly once per 7-day window rather than re-firing on every event after it. */
async function maybeEscalate(actorEmail: string, actorTable?: SecurityActorTable): Promise<void> {
  const since = new Date(Date.now() - ESCALATE_WINDOW_MS).toISOString();
  const { count } = await db()
    .from("security_events")
    .select("id", { count: "exact", head: true })
    .eq("actor_email", actorEmail)
    .in("severity", ["warning", "critical"])
    .gte("created_at", since);
  const n = count ?? 0;
  if (n === ESCALATE_REVIEW_THRESHOLD) {
    const r = await sendMail({ to: process.env.NOTIFY_EMAIL || "", ...securityAlertEmail({ type: "login_locked", severity: "critical", actorEmail, actorTable, detail: { escalation: "review", count: n } }) });
    if (!r.ok) console.error("security escalation (review) email failed:", r.error);
  } else if (n === ESCALATE_SUSPEND_THRESHOLD) {
    const r = await sendMail({ to: process.env.NOTIFY_EMAIL || "", ...securityAlertEmail({ type: "login_locked", severity: "critical", actorEmail, actorTable, detail: { escalation: "suspend", count: n } }) });
    if (!r.ok) console.error("security escalation (suspend) email failed:", r.error);
  }
}

export type SecurityEventRow = {
  id: string;
  created_at: string;
  event_type: SecurityEventType;
  severity: SecuritySeverity;
  actor_table: SecurityActorTable | null;
  actor_email: string | null;
  detail: Record<string, unknown>;
  resolved: boolean;
  resolved_by: string | null;
  resolved_at: string | null;
};

export async function listSecurityEvents(limit = 200): Promise<SecurityEventRow[]> {
  const { data } = await db().from("security_events").select("*").order("created_at", { ascending: false }).limit(limit);
  return (data as SecurityEventRow[] | null) ?? [];
}

export async function resolveSecurityEvent(id: string, actor: string): Promise<void> {
  await db().from("security_events").update({ resolved: true, resolved_by: actor, resolved_at: new Date().toISOString() }).eq("id", id);
}
