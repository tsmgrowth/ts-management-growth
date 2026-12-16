import { PageHero, Section } from "@/components/page-shell";
import { AdminNav } from "@/components/admin-nav";
import { EmployeeForm } from "@/components/payroll-forms";
import { requireAdmin } from "@/lib/session";

export const dynamic = "force-dynamic";
export const metadata = { title: "Add an employee" };

export default async function Page() {
  await requireAdmin();
  return (
    <>
      <AdminNav />
      <PageHero crumbs={[{ label: "Admin", href: "/admin" }, { label: "Payroll", href: "/admin/payroll" }, { label: "Employees", href: "/admin/payroll/employees" }, { label: "Add" }]} title="Add an employee" />
      <Section><div className="mx-auto max-w-3xl"><EmployeeForm submit="Save employee" /></div></Section>
    </>
  );
}
