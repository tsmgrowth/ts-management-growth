import Link from "next/link";
import { redirect } from "next/navigation";
import { PageHero, Section } from "@/components/page-shell";
import { AdminNav } from "@/components/admin-nav";
import { AssistantComposer } from "@/components/assistant-chat";
import { DraftsPanel } from "@/components/assistant-drafts";
import { newConversation } from "./actions";
import { loadConversation, listPendingDrafts } from "@/lib/ai-assistant";
import { requireAdmin } from "@/lib/session";

export const dynamic = "force-dynamic";
export const metadata = { title: "Assistant" };

export default async function Page({ searchParams }: { searchParams: Promise<{ c?: string }> }) {
  await requireAdmin();
  const { c } = await searchParams;
  if (!c) {
    const conversationId = await newConversation();
    redirect(`/admin/assistant?c=${conversationId}`);
  }
  const [messages, drafts] = await Promise.all([loadConversation(c), listPendingDrafts()]);

  return (
    <>
      <AdminNav />
      <PageHero
        crumbs={[{ label: "Admin", href: "/admin" }, { label: "Assistant" }]}
        title="Assistant"
        lead="Ask about anything your role can see. It can also draft a new invoice line item for you to review and apply — it never applies anything on its own."
      />
      <Section className="grid gap-8 lg:grid-cols-[1.4fr_1fr]">
        <div className="card space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-xl font-semibold">Conversation</h2>
            <Link href="/admin/assistant" className="text-sm font-semibold text-brand-700 underline">
              New conversation
            </Link>
          </div>
          <div className="max-h-[28rem] space-y-4 overflow-y-auto">
            {messages.length === 0 && <p className="text-sm text-muted">No messages yet &mdash; ask it something.</p>}
            {messages.map((m, i) => (
              <div
                key={i}
                className={
                  m.role === "user"
                    ? "ml-auto max-w-[85%] rounded-2xl bg-mist px-4 py-2.5 text-sm"
                    : "mr-auto max-w-[85%] rounded-2xl border border-line px-4 py-2.5 text-sm"
                }
              >
                <p className="whitespace-pre-wrap">{m.content}</p>
              </div>
            ))}
          </div>
          <AssistantComposer conversationId={c ?? ""} />
        </div>
        <DraftsPanel drafts={drafts} />
      </Section>
    </>
  );
}
