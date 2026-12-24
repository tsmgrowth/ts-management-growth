import { notFound } from "next/navigation";
import { PageHero, Section } from "@/components/page-shell";
import { AdminNav } from "@/components/admin-nav";
import { EmployeeForm } from "@/components/payroll-forms";
import { loadEmployee } from "@/lib/payroll";
import { requireAdmin } from "@/lib/session";

export const dynamic = "force-dynamic";
export const metadata = { title: "Edit employee" };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin();
  const { id } = await params;
  const employee = await loadEmployee(id);
  if (!employee) notFound();
  return (
    <>
      <AdminNav />
      <PageHero
        crumbs={[{ label: "Admin", href: "/admin" }, { label: "Payroll", href: "/admin/payroll" }, { label: "Employees", href: "/admin/payroll/employees" }, { label: employee.full_name }]}
        title={employee.full_name}
        lead={`Employee number ${employee.employee_number ?? "pending"}`}
      />
      <Section><div className="mx-auto max-w-3xl"><EmployeeForm employee={employee} submit="Save changes" /></div></Section>
    </>
  );
}
