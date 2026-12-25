"use client";

import { useActionState } from "react";
import { applyAssistantDraft, discardAssistantDraft, type DraftActionState } from "@/app/admin/assistant/actions";
import { Msg } from "./admin-forms";
import type { DraftRow } from "@/lib/ai-assistant";

const init: DraftActionState = { error: "" };
const usd = (cents: number) => (cents / 100).toLocaleString("en-US", { style: "currency", currency: "USD" });

/** The assistant never applies anything itself — this is the one place a human actually confirms a
 * proposed change before it touches a real invoice. */
export function DraftsPanel({ drafts }: { drafts: DraftRow[] }) {
  return (
    <div className="card space-y-4">
      <h2 className="text-xl font-semibold">Pending drafts</h2>
      {drafts.length === 0 ? (
        <p className="text-sm text-muted">Nothing pending. When the assistant drafts a new invoice line item, it shows up here for you to review.</p>
      ) : (
        <ul className="space-y-4">
          {drafts.map((d) => (
            <DraftRowItem key={d.id} draft={d} />
          ))}
        </ul>
      )}
    </div>
  );
}

function DraftRowItem({ draft }: { draft: DraftRow }) {
  const [applyState, applyDispatch, applyPending] = useActionState(applyAssistantDraft.bind(null, draft.id), init);
  const [discardState, discardDispatch, discardPending] = useActionState(discardAssistantDraft.bind(null, draft.id), init);
  return (
    <li className="rounded-xl border border-line p-4 text-sm">
      <p className="font-medium text-ink">{draft.payload.description}</p>
      <p className="text-muted">
        {usd(draft.payload.amountCents)} &middot; invoice {draft.payload.invoiceId.slice(0, 8)}&hellip;
      </p>
      <div className="mt-3 flex gap-3">
        <form action={applyDispatch}>
          <button disabled={applyPending} className="btn btn-primary !px-4 !py-1.5 !text-sm">
            {applyPending ? "Applying..." : "Apply"}
          </button>
        </form>
        <form action={discardDispatch}>
          <button disabled={discardPending} className="text-sm text-red-700 underline">
            {discardPending ? "..." : "Discard"}
          </button>
        </form>
      </div>
      <Msg text={applyState.error} ok={applyState.ok} />
      <Msg text={discardState.error} ok={discardState.ok} />
    </li>
  );
}
