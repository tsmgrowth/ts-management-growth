import Link from "next/link";
import { PageHero, Section } from "@/components/page-shell";
import { AdminNav } from "@/components/admin-nav";
import { InvoiceBuilder, type CatalogItem } from "@/components/invoice-builder";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/session";
import { services } from "@/lib/site";
import { stateFeeLineItems } from "@/lib/entity-fees";
import type { Customer } from "@/lib/invoices";

export const dynamic = "force-dynamic";
export const metadata = { title: "New invoice" };

export default async function Page({ searchParams }: { searchParams: Promise<{ customer?: string; q?: string }> }) {
  await requireAdmin();
  const { customer, q } = await searchParams;
  const validId = customer && /^[0-9a-f-]{36}$/i.test(customer);
  const d = db();

  if (validId) {
    const { data: c } = await d.from("customers").select("id,name").eq("id", customer).maybeSingle();
    if (c) {
      const catalog: CatalogItem[] = services.filter((s) => s.from !== null).map((s) => ({ slug: s.slug, title: s.title, price: s.from as number, recurring: s.unit === "per month" }));
      return (
        <>
          <AdminNav />
          <PageHero crumbs={[{ label: "Admin", href: "/admin" }, { label: c.name, href: `/admin/customers/${c.id}` }, { label: "New invoice" }]} title={`New invoice for ${c.name}`} lead="Prices come from your service list and you can change any of them. Government fees are not included unless you add them as a line." />
          <Section><div className="mx-auto max-w-3xl"><InvoiceBuilder customerId={c.id} catalog={catalog} stateFees={stateFeeLineItems} /></div></Section>
        </>
      );
    }
  }

  // No valid customer picked yet: help the owner find one instead of a dead-end 404.
  const query = (q ?? "").trim().slice(0, 100);
  const safe = query.replace(/[,()"]/g, " ").trim();
  let req = d.from("customers").select("*").order("created_at", { ascending: false }).limit(100);
  if (safe) req = req.or(`name.ilike.%${safe}%,email.ilike.%${safe}%,company.ilike.%${safe}%`);
  const { data } = await req;
  const customers = (data ?? []) as Customer[];

  return (
    <>
      <AdminNav />
      <PageHero crumbs={[{ label: "Admin", href: "/admin" }, { label: "New invoice" }]} title="Who is this invoice for?" lead="Pick an existing customer, or add a new one first." />
      <Section>
        <div className="mx-auto max-w-2xl">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <form className="min-w-56 max-w-sm flex-1">
              <input type="search" name="q" defaultValue={query} placeholder="Search customers" className="w-full rounded-xl border border-line bg-white px-4 py-3 text-base" />
            </form>
            <Link href="/admin/customers/new" className="btn btn-ghost">New customer</Link>
          </div>
          <ul className="mt-6 divide-y divide-line rounded-2xl border border-line">
            {customers.map((c) => (
              <li key={c.id}>
                <Link href={`/admin/invoices/new?customer=${c.id}`} className="flex items-center justify-between gap-4 px-4 py-3 hover:bg-mist">
                  <span className="font-medium">{c.name}{c.company ? <span className="font-normal text-muted"> ({c.company})</span> : null}</span>
                  <span className="text-sm text-muted">{c.email}</span>
                </Link>
              </li>
            ))}
            {customers.length === 0 && <li className="px-4 py-6 text-muted">{query ? "No customers match that search." : "No customers yet."}</li>}
          </ul>
        </div>
      </Section>
    </>
  );
}
