import { db } from "./db";

// A "lead" is a row in consultation_requests: a visitor's submission on the public contact form.
export type LeadStatus = "new" | "contacted" | "converted" | "archived";

export const leadStatuses: { value: LeadStatus; label: string }[] = [
  { value: "new", label: "New" },
  { value: "contacted", label: "Contacted" },
  { value: "converted", label: "Converted" },
  { value: "archived", label: "Archived" },
];

export const isLeadStatus = (v: string): v is LeadStatus => leadStatuses.some((s) => s.value === v);

export type Lead = {
  id: string;
  created_at: string;
  name: string;
  email: string;
  phone: string | null;
  service_slug: string | null;
  preferred_time: string | null;
  message: string;
  consent: boolean;
  status: string;
  converted_customer_id: string | null;
};

export async function loadLead(id: string): Promise<Lead | null> {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const { data } = await db().from("consultation_requests").select("*").eq("id", id).maybeSingle();
  return (data as Lead | null) ?? null;
}

/** Count of leads still awaiting a first reply, for the nav badge. */
export async function newLeadCount(): Promise<number> {
  const { count } = await db().from("consultation_requests").select("id", { count: "exact", head: true }).eq("status", "new");
  return count ?? 0;
}
