import Link from "next/link";
import { PageHero, Section } from "@/components/page-shell";
import { WorkerNav } from "@/components/worker-nav";
import { QuickUnlockNudge } from "@/components/quick-unlock-nudge";
import { requireWorker } from "@/lib/session";
import { consumeQuickUnlockNudge } from "@/lib/quick-unlock";
import { listCredentials } from "@/lib/webauthn";

export const dynamic = "force-dynamic";
export const metadata = { title: "Your workspace" };

export default async function Page() {
  const worker = await requireWorker();
  const nudgePending = await consumeQuickUnlockNudge();
  const showNudge = nudgePending ? (await listCredentials(worker.email)).length === 0 : false;
  return (
    <>
      <WorkerNav name={worker.name} />
      <PageHero
        crumbs={[{ label: "Your workspace" }]}
        title={`Welcome, ${worker.name}`}
        lead={`Employee number ${worker.employeeNumber ?? "pending"}.`}
      />
      <Section className="space-y-6">
        {showNudge && <QuickUnlockNudge />}
        <div className="card">
          <h2 className="text-xl font-semibold">Your workspace is set up</h2>
          <p className="mt-2 text-ink">
            This is the start of your own space here &mdash; schedules, HR forms, documents and more are planned
            next. For now, you can manage your sign-in from your{" "}
            <Link href="/account" className="font-semibold text-brand-700 underline">account settings</Link>.
          </p>
        </div>
      </Section>
    </>
  );
}
