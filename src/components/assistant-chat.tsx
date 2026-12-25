"use client";

import { useActionState } from "react";
import { useRouter } from "next/navigation";
import { sendChatMessage, type ChatState } from "@/app/admin/assistant/actions";
import { Msg } from "./admin-forms";

const init: ChatState = { error: "" };

/** The message box itself. Sending a message persists both the user's text and the assistant's reply
 * server-side (inside sendMessage()), so once the action succeeds this just asks the server component to
 * re-render with the now-current conversation — there's no separate client-side message list to keep in
 * sync by hand. */
export function AssistantComposer({ conversationId }: { conversationId: string }) {
  const router = useRouter();
  const [state, dispatch, pending] = useActionState(async (prev: ChatState, fd: FormData) => {
    const result = await sendChatMessage(conversationId, prev, fd);
    if (!result.error) router.refresh();
    return result;
  }, init);

  return (
    <form action={dispatch} className="space-y-3">
      <textarea
        name="message"
        rows={3}
        required
        placeholder="Ask about an employee, a payroll run, an invoice, or anything else your role can see..."
        className="w-full rounded-xl border border-line bg-white px-4 py-3 text-base text-ink placeholder:text-muted/60 focus:border-brand-600"
      />
      <Msg text={state.error} />
      <button disabled={pending} className="btn btn-primary">
        {pending ? "Thinking..." : "Send"}
      </button>
    </form>
  );
}
