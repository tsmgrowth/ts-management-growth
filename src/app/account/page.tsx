import { redirect } from "next/navigation";
import { PageHero, Section } from "@/components/page-shell";
import { AdminNav } from "@/components/admin-nav";
import { WorkerNav } from "@/components/worker-nav";
import { PortalNav } from "@/components/portal-nav";
import { ChangePasswordForm, ChangePinForm } from "@/components/account-forms";
import { QuickUnlockSetup } from "@/components/quick-unlock-setup";
import { getAdminContext, getClient, getWorker } from "@/lib/session";
import { listCredentials } from "@/lib/webauthn";

export const dynamic = "force-dynamic";
export const metadata = { title: "Account settings" };

export default async function Page() {
  const admin = await getAdminContext();
  const worker = admin ? null : await getWorker();
  const client = admin || worker ? null : await getClient();
  if (!admin && !worker && !client) redirect("/login");

  const email = admin?.email ?? worker?.email ?? client?.email ?? "";
  const name = admin?.name ?? worker?.name ?? client?.name ?? "";
  const employeeNumber = admin?.employeeNumber ?? worker?.employeeNumber ?? null;
  const devices = email ? await listCredentials(email) : [];

  return (
    <>
      {admin ? <AdminNav /> : worker ? <WorkerNav name={name} /> : <PortalNav name={name} />}
      <PageHero
        crumbs={[{ label: "Account settings" }]}
        title="Account settings"
        lead={employeeNumber ? `${name} \u00b7 Employee number ${employeeNumber}` : name}
      />
      <Section className="grid gap-6 sm:grid-cols-2">
        <ChangePasswordForm />
        <ChangePinForm />
        <QuickUnlockSetup devices={devices} />
      </Section>
    </>
  );
}
