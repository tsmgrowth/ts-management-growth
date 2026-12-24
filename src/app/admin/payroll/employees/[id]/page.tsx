import { notFound } from "next/navigation";
import { PageHero, Section } from "@/components/page-shell";
import { AdminNav } from "@/components/admin-nav";
import { EmployeeForm } from "@/components/payroll-forms";
import { SsnVaultPanel } from "@/components/ssn-vault-panel";
import { employeeHasFullSsn, loadEmployee } from "@/lib/payroll";
import { getAdminContext, requireAdmin } from "@/lib/session";

export const dynamic = "force-dynamic";
export const metadata = { title: "Edit employee" };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin();
  const ctx = await getAdminContext();
  const { id } = await params;
  const employee = await loadEmployee(id);
  if (!employee) notFound();
  // The full-SSN vault is owner/payroll only — everyone else just doesn't see this panel at all, the
  // same way "Team" and "Security" are hidden from the nav for anyone who isn't the owner.
  const canSeeSsnVault = ctx?.role === "owner" || ctx?.role === "payroll";
  const hasFullSsn = canSeeSsnVault ? await employeeHasFullSsn(id) : false;
  return (
    <>
      <AdminNav />
      <PageHero
        crumbs={[{ label: "Admin", href: "/admin" }, { label: "Payroll", href: "/admin/payroll" }, { label: "Employees", href: "/admin/payroll/employees" }, { label: employee.full_name }]}
        title={employee.full_name}
        lead={`Employee number ${employee.employee_number ?? "pending"}`}
      />
      <Section className="mx-auto max-w-3xl space-y-6">
        <EmployeeForm employee={employee} submit="Save changes" />
        {canSeeSsnVault && <SsnVaultPanel employeeId={id} hasFullSsn={hasFullSsn} />}
      </Section>
    </>
  );
}
