import { PageHero, Section } from "@/components/page-shell";
import { AdminNav } from "@/components/admin-nav";
import { CustomerForm } from "@/components/admin-forms";
import { createCustomer } from "@/app/admin/actions";
import { requireAdmin } from "@/lib/session";
import { loadLead } from "@/lib/leads";
import { getService, preferredTimeLabel, requestTypeTitle } from "@/lib/site";

export const dynamic = "force-dynamic";
export const metadata = { title: "New customer" };

export default async function Page({ searchParams }: { searchParams: Promise<{ lead?: string }> }) {
  await requireAdmin();
  const { lead: leadId } = await searchParams;
  const lead = leadId ? await loadLead(leadId) : null;
  const prefill = lead
    ? {
        name: lead.name,
        email: lead.email,
        phone: lead.phone,
        company: null,
        country: null,
        notes: `From the consultation request submitted ${new Date(lead.created_at).toLocaleDateString("en-US", { timeZone: "America/New_York" })}:\nService: ${
          lead.service_slug ? (getService(lead.service_slug)?.title ?? requestTypeTitle(lead.service_slug) ?? lead.service_slug) : "Not sure yet"
        }${lead.preferred_time ? `\nBest time to reach: ${preferredTimeLabel(lead.preferred_time)}` : ""}\n\n${lead.message}`,
      }
    : undefined;
  return (
    <>
      <AdminNav />
      <PageHero
        crumbs={[{ label: "Admin", href: "/admin" }, { label: "New customer" }]}
        title={lead ? `New customer from ${lead.name}'s request` : "New customer"}
        lead={lead ? "The details below are pulled from their consultation request. Review and adjust, then save to create the customer record." : undefined}
      />
      <Section><div className="mx-auto max-w-3xl"><CustomerForm action={createCustomer} values={prefill} submit="Save customer" leadId={lead?.id} /></div></Section>
    </>
  );
}
