import { PageHero, Section } from "@/components/page-shell";
import { AuthNav } from "@/components/auth-nav";
import { ForgotPasswordForm } from "@/components/forgot-password-form";

export const dynamic = "force-dynamic";
export const metadata = { title: "Forgot password", robots: { index: false, follow: false } };

export default function Page() {
  return (
    <>
      <AuthNav />
      <PageHero
        crumbs={[{ label: "Sign in", href: "/login" }, { label: "Forgot password" }]}
        title="Forgot your password?"
        lead="Enter your email, then the 6-digit security PIN you set up when you created your account. We'll email a reset link only to the address already on file."
      />
      <Section><div className="mx-auto max-w-md"><ForgotPasswordForm /></div></Section>
    </>
  );
}
