import { redirect } from "next/navigation";
import { PageHero, Section } from "@/components/page-shell";
import { AdminNav } from "@/components/admin-nav";
import { WorkerNav } from "@/components/worker-nav";
import { ChangePasswordForm, ChangePinForm } from "@/components/account-forms";
import { QuickUnlockSetup } from "@/components/quick-unlock-setup";
import { getAdminContext, getWorker } from "@/lib/session";
import { listCredentials } from "@/lib/webauthn";

export const dynamic = "force-dynamic";
export const metadata = { title: "Account settings" };

export default async function Page() {
  const admin = await getAdminContext();
  const worker = admin ? null : await getWorker();
  if (!admin && !worker) redirect("/login");

  const email = admin?.email ?? worker?.email ?? "";
  const name = admin?.name ?? worker?.name ?? "";
  const employeeNumber = admin?.employeeNumber ?? worker?.employeeNumber ?? "pending";
  const devices = email ? await listCredentials(email) : [];

  return (
    <>
      {admin ? <AdminNav /> : <WorkerNav name={name} />}
      <PageHero
        crumbs={[{ label: "Account settings" }]}
        title="Account settings"
        lead={`${name} \u00b7 Employee number ${employeeNumber}`}
      />
      <Section className="grid gap-6 sm:grid-cols-2">
        <ChangePasswordForm />
        <ChangePinForm />
        <QuickUnlockSetup devices={devices} />
      </Section>
    </>
  );
}
