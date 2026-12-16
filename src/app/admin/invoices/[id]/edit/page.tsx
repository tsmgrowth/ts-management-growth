import { notFound } from "next/navigation";
import { PageHero, Section } from "@/components/page-shell";
import { AdminNav } from "@/components/admin-nav";
import { InvoiceBuilder, type CatalogItem, type InitialRow } from "@/components/invoice-builder";
import { updateInvoice } from "@/app/admin/actions";
import { loadById, invoiceLabel } from "@/lib/invoices";
import { requireAdmin } from "@/lib/session";
import { services } from "@/lib/site";
import { stateFeeLineItems } from "@/lib/entity-fees";

export const dynamic = "force-dynamic";
export const metadata = { title: "Edit invoice" };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin();
  const { id } = await params;
  const f = await loadById(id);
  if (!f) notFound();
  const { invoice, customer, items } = f;
  if (!(invoice.status === "draft" || invoice.status === "sent")) notFound();

  const catalog: CatalogItem[] = services.filter((s) => s.from !== null).map((s) => ({ slug: s.slug, title: s.title, price: s.from as number, recurring: s.unit === "per month" }));
  const initialRows: InitialRow[] = items.map((i) => ({
    description: i.description,
    price: (i.unit_cents / 100).toFixed(2),
    qty: i.qty,
    optional: i.optional,
    recurring: i.recurring,
    service_slug: i.service_slug ?? null,
  }));

  return (
    <>
      <AdminNav />
      <PageHero
        crumbs={[{ label: "Admin", href: "/admin" }, { label: customer.name, href: `/admin/customers/${customer.id}` }, { label: invoiceLabel(invoice.number), href: `/admin/invoices/${invoice.id}` }, { label: "Edit" }]}
        title={`Edit ${invoiceLabel(invoice.number)}`}
        lead={invoice.status === "sent" ? "This invoice was already sent. Saving changes does not notify the customer automatically \u2014 resend it from the invoice page so they see the new breakdown." : "Change any line item, the note, or the due date, then save."}
      />
      <Section>
        <div className="mx-auto max-w-3xl">
          <InvoiceBuilder
            customerId={customer.id}
            catalog={catalog}
            stateFees={stateFeeLineItems}
            action={updateInvoice.bind(null, id)}
            initialRows={initialRows}
            initialMemo={invoice.memo ?? ""}
            initialDueDate={invoice.due_date ?? ""}
            cancelHref={`/admin/invoices/${id}`}
          />
        </div>
      </Section>
    </>
  );
}
