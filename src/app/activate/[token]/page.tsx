import Link from "next/link";
import { PageHero, Section } from "@/components/page-shell";
import { AuthNav } from "@/components/auth-nav";
import { ActivateForm } from "@/components/activate-form";
import { consumeActivationToken } from "@/lib/staff";

export const dynamic = "force-dynamic";
export const metadata = { title: "Set up your account", robots: { index: false, follow: false } };

export default async function Page({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const row = await consumeActivationToken(token);

  if (!row) {
    return (
      <>
        <AuthNav />
        <PageHero crumbs={[{ label: "Set up your account" }]} title="This link has expired" />
        <Section>
          <div className="mx-auto max-w-md card">
            <p className="text-ink">
              This setup link is no longer valid &mdash; it may have expired or already been used. Ask the owner to resend your account setup email, or{" "}
              <Link href="/login" className="font-semibold text-brand-700 underline">try signing in</Link> if you&rsquo;ve already set up your account.
            </p>
          </div>
        </Section>
      </>
    );
  }

  return (
    <>
      <AuthNav />
      <PageHero
        crumbs={[{ label: "Set up your account" }]}
        title={`Welcome, ${row.name}`}
        lead={`Your employee number is ${row.employeeNumber ?? "pending"}. Choose a password and a security PIN to finish setting up your account.`}
      />
      <Section><div className="mx-auto max-w-md"><ActivateForm token={token} /></div></Section>
    </>
  );
}
