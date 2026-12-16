import Link from "next/link";
import { AdminNav } from "@/components/admin-nav";
import { PageHero, Section } from "@/components/page-shell";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/session";
import type { Customer } from "@/lib/invoices";

export const dynamic = "force-dynamic";
export const metadata = { title: "Customers" };

export default async function Page({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  await requireAdmin();
  const { q } = await searchParams;
  const query = (q ?? "").trim().slice(0, 100);
  // PostgREST's or() filter uses commas and parens as syntax, so strip them from free-text search input.
  const safe = query.replace(/[,()"]/g, " ").trim();
  const d = db();
  let req = d.from("customers").select("*").order("created_at", { ascending: false }).limit(500);
  if (safe) req = req.or(`name.ilike.%${safe}%,email.ilike.%${safe}%,company.ilike.%${safe}%`);
  const { data } = await req;
  const customers = (data ?? []) as Customer[];

  return (
    <>
      <AdminNav />
      <PageHero crumbs={[{ label: "Admin", href: "/admin" }, { label: "Customers" }]} title="Customers" lead={`${customers.length} shown${query ? ` matching "${query}"` : ""}.`} />
      <Section>
        <div className="flex flex-wrap items-center justify-between gap-4">
          <form className="min-w-64 max-w-sm flex-1">
            <input type="search" name="q" defaultValue={query} placeholder="Search name, email or company" className="w-full rounded-xl border border-line bg-white px-4 py-3 text-base" />
          </form>
          <Link href="/admin/customers/new" className="btn btn-primary">New customer</Link>
        </div>
        <div className="mt-6 overflow-x-auto rounded-2xl border border-line">
          <table className="w-full text-left text-[0.98rem]">
            <caption className="sr-only">Customers</caption>
            <thead className="bg-mist text-sm"><tr><th scope="col" className="px-4 py-3">Name</th><th scope="col" className="px-4 py-3">Email</th><th scope="col" className="px-4 py-3">Phone</th><th scope="col" className="px-4 py-3">Country</th></tr></thead>
            <tbody>
              {customers.map((c) => (
                <tr key={c.id} className="border-t border-line">
                  <th scope="row" className="px-4 py-3 font-medium"><Link className="text-brand-700 underline" href={`/admin/customers/${c.id}`}>{c.name}</Link>{c.company ? <span className="font-normal text-muted"> ({c.company})</span> : null}</th>
                  <td className="px-4 py-3">{c.email}</td>
                  <td className="px-4 py-3 text-muted">{c.phone ?? ""}</td>
                  <td className="px-4 py-3 text-muted">{c.country ?? ""}</td>
                </tr>
              ))}
              {customers.length === 0 && <tr><td colSpan={4} className="px-4 py-6 text-muted">{query ? "No customers match that search." : "No customers yet."}</td></tr>}
            </tbody>
          </table>
        </div>
      </Section>
    </>
  );
}
