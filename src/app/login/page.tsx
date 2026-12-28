import { redirect } from "next/navigation";
import { PageHero, Section } from "@/components/page-shell";
import { AuthNav } from "@/components/auth-nav";
import { getAdmin, getClient, getWorker } from "@/lib/session";
import { trustedDeviceEmail } from "@/lib/quick-unlock";
import { LoginForm } from "./login-form";
import { QuickUnlockLogin } from "@/components/quick-unlock-login";
import { ShareQr } from "@/components/share-qr";

export const dynamic = "force-dynamic";
export const metadata = { title: "Sign in" };

export default async function Page() {
  if (await getAdmin()) redirect("/admin");
  if (await getWorker()) redirect("/workspace");
  if (await getClient()) redirect("/portal");
  // A device only ever gets marked trusted right after a real full password sign-in — so seeing one
  // here just offers a faster way back in on THIS browser, never a new way in on its own.
  const trusted = await trustedDeviceEmail();
  return (
    <>
      <AuthNav />
      <PageHero
        crumbs={[{ label: "Sign in" }]}
        title="Sign in"
        lead="One sign-in for everyone, with a password (plus Face ID, Touch ID or a quick PIN once this device is trusted). Enter your email to continue — where it takes you depends on who you are."
      />
      <Section>
        <div className="mx-auto max-w-md space-y-4">
          <ShareQr />
          {trusted ? <QuickUnlockLogin email={trusted} /> : <LoginForm />}
        </div>
      </Section>
    </>
  );
}
