import { PageHero, Section } from "@/components/page-shell";
import { AdminNav } from "@/components/admin-nav";
import { NewRunForm } from "@/components/payroll-forms";
import { requireAdmin } from "@/lib/session";

export const dynamic = "force-dynamic";
export const metadata = { title: "New payroll run" };

export default async function Page() {
  await requireAdmin();
  return (
    <>
      <AdminNav />
      <PageHero crumbs={[{ label: "Admin", href: "/admin" }, { label: "Payroll", href: "/admin/payroll" }, { label: "New run" }]} title="Start a new payroll run" lead="Every active employee gets a line item automatically. Enter hours for hourly employees on the next page, then submit for approval." />
      <Section><div className="mx-auto max-w-2xl"><NewRunForm /></div></Section>
    </>
  );
}
