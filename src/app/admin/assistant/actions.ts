"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { getAdminContext } from "@/lib/session";
import { startConversation, sendMessage, applyDraft, discardDraft } from "@/lib/ai-assistant";

export type ChatState = { error: string; reply?: string; draftId?: string | null };
export type DraftActionState = { error: string; ok?: string };

async function requireAdminContext() {
  const ctx = await getAdminContext();
  if (!ctx) redirect("/login");
  return ctx;
}

export async function newConversation(): Promise<string> {
  const ctx = await requireAdminContext();
  return startConversation(ctx.email, ctx.role);
}

export async function sendChatMessage(conversationId: string, _p: ChatState, fd: FormData): Promise<ChatState> {
  const ctx = await requireAdminContext();
  const text = String(fd.get("message") ?? "");
  const result = await sendMessage(ctx.email, ctx.role, conversationId, text);
  if ("error" in result) return { error: result.error };
  return { error: "", reply: result.reply, draftId: result.draftId };
}

export async function applyAssistantDraft(draftId: string, _p: DraftActionState, _fd: FormData): Promise<DraftActionState> {
  const ctx = await requireAdminContext();
  const result = await applyDraft(ctx.email, draftId);
  if ("error" in result) return { error: result.error };
  revalidatePath("/admin/assistant");
  return { error: "", ok: "Applied to the invoice." };
}

export async function discardAssistantDraft(draftId: string, _p: DraftActionState, _fd: FormData): Promise<DraftActionState> {
  const ctx = await requireAdminContext();
  const result = await discardDraft(ctx.email, draftId);
  if ("error" in result) return { error: result.error };
  revalidatePath("/admin/assistant");
  return { error: "", ok: "Discarded." };
}
