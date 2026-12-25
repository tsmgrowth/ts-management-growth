// A simple, append-only audit trail. Every payroll action (and anything else worth a permanent record)
// writes one row here: who did it, what, to what, and any details worth keeping. Nothing in this app
// updates or deletes a row in this table — it is read-only history.
import { db } from "./db";

export type AuditEntityType = "employee" | "payroll_run" | "admin_user" | "customer" | "invoice" | "expense";

/** Writes one audit row. Never throws into the caller's flow — a logging failure should not block the
 * action it is logging, but it is reported to the console so it is not silently lost either. */
export async function writeAudit(actor: string, action: string, entityType: AuditEntityType, entityId: string, details: Record<string, unknown> = {}) {
  const { error } = await db().from("audit_log").insert({ actor, action, entity_type: entityType, entity_id: entityId, details });
  if (error) console.error(`audit log write failed: ${action} ${entityType}:${entityId}`, error);
}

export type AuditRow = {
  id: string;
  actor: string;
  action: string;
  entity_type: AuditEntityType;
  entity_id: string;
  details: Record<string, unknown>;
  created_at: string;
};

export async function loadAuditFor(entityType: AuditEntityType, entityId: string): Promise<AuditRow[]> {
  const { data } = await db().from("audit_log").select("*").eq("entity_type", entityType).eq("entity_id", entityId).order("created_at", { ascending: true });
  return (data as AuditRow[] | null) ?? [];
}
