// A simple monthly revenue goal the owner can set, and the "pace" math to go with it — not just "how
// much have we been paid this month" but "at this rate, will we hit the goal by month's end."
import { db } from "./db";

export type GoalRow = { id: string; period_start: string; period_end: string; goal_cents: number; created_by: string; created_at: string };

function monthRange(now = new Date()): { start: string; end: string } {
  const start = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
  const end = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 0));
  const fmt = (x: Date) => x.toISOString().slice(0, 10);
  return { start: fmt(start), end: fmt(end) };
}

export async function currentGoal(): Promise<GoalRow | null> {
  const { start, end } = monthRange();
  const { data } = await db().from("revenue_goals").select("*").eq("period_start", start).eq("period_end", end).maybeSingle();
  return (data as GoalRow | null) ?? null;
}

export async function setCurrentGoal(actor: string, goalCents: number): Promise<{ ok: true } | { error: string }> {
  if (!Number.isFinite(goalCents) || goalCents <= 0) return { error: "Enter a valid goal amount." };
  const { start, end } = monthRange();
  const { error } = await db()
    .from("revenue_goals")
    .upsert({ period_start: start, period_end: end, goal_cents: Math.round(goalCents), created_by: actor }, { onConflict: "period_start,period_end" });
  if (error) return { error: "Could not save this goal." };
  return { ok: true };
}

export type Pace = { goalCents: number; actualCents: number; percentOfGoal: number; projectedCents: number; onPace: boolean; daysElapsed: number; daysInPeriod: number };

/** actualCents should already be scoped to the current calendar month (paid invoices with paid_at in
 * this month) — this function is pure math over whatever total the caller hands it. */
export function computePace(goalCents: number, actualCents: number): Pace {
  const { start, end } = monthRange();
  const now = new Date();
  const s = new Date(`${start}T00:00:00Z`);
  const e = new Date(`${end}T00:00:00Z`);
  const daysInPeriod = Math.round((e.getTime() - s.getTime()) / 86_400_000) + 1;
  const daysElapsed = Math.min(daysInPeriod, Math.max(1, Math.round((now.getTime() - s.getTime()) / 86_400_000) + 1));
  const projectedCents = Math.round((actualCents / daysElapsed) * daysInPeriod);
  const percentOfGoal = goalCents > 0 ? Math.round((actualCents / goalCents) * 100) : 0;
  return { goalCents, actualCents, percentOfGoal, projectedCents, onPace: projectedCents >= goalCents, daysElapsed, daysInPeriod };
}
