"use server";

import { revalidatePath } from "next/cache";
import { requireRole } from "@/lib/session";
import { resolveSecurityEvent } from "@/lib/security-events";

export type ActionState = { error: string; ok?: string };

/** Only the owner can mark a security event resolved — this screen is the one place that lets anyone
 * see every failed-login/lockout event across every staff account, so it's gated the same way /admin/team is. */
export async function resolveEvent(id: string, _p: ActionState, _fd: FormData): Promise<ActionState> {
  const actor = await requireRole(["owner"]);
  await resolveSecurityEvent(id, actor.email);
  revalidatePath("/admin/security");
  return { error: "", ok: "Marked resolved." };
}
