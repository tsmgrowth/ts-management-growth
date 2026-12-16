import { notFound } from "next/navigation";
import { PageHero, Section } from "@/components/page-shell";
import { EntityKindPicker, IntakeForm } from "@/components/intake-form";
import { loadIntakeByToken, emptyLlcIntake, emptyCorpIntake } from "@/lib/intake";

export const dynamic = "force-dynamic";
export const metadata = { title: "Your business details", robots: { index: false, follow: false } };

export default async function Page({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const ctx = await loadIntakeByToken(token);
  if (!ctx) notFound();
  const { customer, submission } = ctx;
  const hi = customer.name.trim().split(/\s+/)[0] || "there";

  if (!submission) {
    return (
      <>
        <PageHero crumbs={[{ label: "Your details" }]} title={`Hi ${hi}, let's get your filing details`} lead="A couple of quick questions so we file with the right information the first time." />
        <Section><div className="mx-auto max-w-2xl"><EntityKindPicker token={token} /></div></Section>
      </>
    );
  }

  const initial = submission.data ?? (submission.entity_kind === "llc" ? emptyLlcIntake : emptyCorpIntake);

  return (
    <>
      <PageHero
        crumbs={[{ label: "Your details" }]}
        title={`Hi ${hi}, tell us about your ${submission.entity_kind === "llc" ? "LLC" : "corporation"}`}
        lead="Fill in what you have now and save a draft, or finish and submit when you're ready. You can come back to this same link any time."
      />
      <Section>
        <div className="mx-auto max-w-2xl">
          <IntakeForm token={token} initial={initial} submittedAt={submission.submitted_at} />
        </div>
      </Section>
    </>
  );
}
