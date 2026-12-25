import Link from "next/link";
import { PageHero, Section } from "@/components/page-shell";
import { AuthNav } from "@/components/auth-nav";
import { ResetPasswordForm } from "@/components/reset-password-form";
import { consumeResetToken } from "@/lib/staff";

export const dynamic = "force-dynamic";
export const metadata = { title: "Reset password", robots: { index: false, follow: false } };

export default async function Page({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const row = await consumeResetToken(token);

  if (!row) {
    return (
      <>
        <AuthNav />
        <PageHero crumbs={[{ label: "Reset password" }]} title="This link has expired" />
        <Section>
          <div className="mx-auto max-w-md card">
            <p className="text-ink">
              This reset link is no longer valid &mdash; it may have expired or already been used.{" "}
              <Link href="/forgot-password" className="font-semibold text-brand-700 underline">Request a new one</Link>.
            </p>
          </div>
        </Section>
      </>
    );
  }

  return (
    <>
      <AuthNav />
      <PageHero crumbs={[{ label: "Reset password" }]} title={`Reset your password, ${row.name}`} />
      <Section><div className="mx-auto max-w-md"><ResetPasswordForm token={token} /></div></Section>
    </>
  );
}
