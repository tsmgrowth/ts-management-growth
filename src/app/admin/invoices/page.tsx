import Link from "next/link";
import { AdminNav } from "@/components/admin-nav";
import { PageHero, Section } from "@/components/page-shell";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/session";
import { invoiceLabel, type Customer, type Invoice } from "@/lib/invoices";
import { totals, usd, type Item } from "@/lib/money";

export const dynamic = "force-dynamic";
export const metadata = { title: "Invoices" };

const TABS = [
  { value: "all", label: "All" },
  { value: "draft", label: "Draft" },
  { value: "sent", label: "Sent" },
  { value: "paid", label: "Paid" },
  { value: "void", label: "Void" },
];

export default async function Page({ searchParams }: { searchParams: Promise<{ status?: string; q?: string }> }) {
  await requireAdmin();
  const { status, q } = await searchParams;
  const tab = status && TABS.some((t) => t.value === status) ? status : "all";
  const query = (q ?? "").trim().slice(0, 100);
  const d = db();

  let req = d.from("invoices").select("*").order("created_at", { ascending: false }).limit(500);
  if (tab !== "all") req = req.eq("status", tab);
  const { data } = await req;
  let inv = (data ?? []) as Invoice[];

  const custIds = [...new Set(inv.map((i) => i.customer_id))];
  const { data: custData } = custIds.length ? await d.from("customers").select("*").in("id", custIds) : { data: [] as Customer[] };
  const cust = new Map(((custData ?? []) as Customer[]).map((c) => [c.id, c]));

  if (query) {
    const ql = query.toLowerCase();
    inv = inv.filter((i) => invoiceLabel(i.number).toLowerCase().includes(ql) || cust.get(i.customer_id)?.name.toLowerCase().includes(ql) || cust.get(i.customer_id)?.email.toLowerCase().includes(ql));
  }

  const { data: itemRows } = inv.length ? await d.from("invoice_items").select("*").in("invoice_id", inv.map((i) => i.id)) : { data: [] as (Item & { invoice_id: string })[] };
  const byInv = new Map<string, Item[]>();
  for (const it of (itemRows ?? []) as (Item & { invoice_id: string })[]) byInv.set(it.invoice_id, [...(byInv.get(it.invoice_id) ?? []), it]);
  const value = (i: Invoice) => totals(byInv.get(i.id) ?? [], new Set(i.selections ?? [])).dueToday;
  const isOverdue = (i: Invoice) => i.status === "sent" && !!i.due_date && i.due_date < new Date().toISOString().slice(0, 10);

  return (
    <>
      <AdminNav />
      <PageHero crumbs={[{ label: "Admin", href: "/admin" }, { label: "Invoices" }]} title="Invoices" lead={`${inv.length} shown${query ? ` matching "${query}"` : ""}.`} />
      <Section>
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap gap-2">
            {TABS.map((t) => (
              <Link key={t.value} href={`/admin/invoices?status=${t.value}${query ? `&q=${encodeURIComponent(query)}` : ""}`} className={`rounded-full border px-4 py-1.5 text-sm font-medium ${tab === t.value ? "border-brand-600 bg-brand-600 text-white" : "border-line text-muted hover:text-ink"}`}>
                {t.label}
              </Link>
            ))}
          </div>
          <form className="w-full max-w-sm sm:w-auto">
            <input type="hidden" name="status" value={tab} />
            <input type="search" name="q" defaultValue={query} placeholder="Search invoice # or customer" className="w-full rounded-xl border border-line bg-white px-4 py-3 text-base" />
          </form>
        </div>

        <div className="mt-6 overflow-x-auto rounded-2xl border border-line">
          <table className="w-full text-left text-[0.98rem]">
            <caption className="sr-only">Invoices</caption>
            <thead className="bg-mist text-sm"><tr><th scope="col" className="px-4 py-3">Invoice</th><th scope="col" className="px-4 py-3">Customer</th><th scope="col" className="px-4 py-3">Status</th><th scope="col" className="px-4 py-3">Due</th><th scope="col" className="px-4 py-3">Amount</th></tr></thead>
            <tbody>
              {inv.map((i) => (
                <tr key={i.id} className="border-t border-line">
                  <th scope="row" className="px-4 py-3 font-medium"><Link className="text-brand-700 underline" href={`/admin/invoices/${i.id}`}>{invoiceLabel(i.number)}</Link></th>
                  <td className="px-4 py-3">{cust.get(i.customer_id)?.name ?? ""}</td>
                  <td className="px-4 py-3 capitalize">
                    {i.status}
                    {isOverdue(i) && <span className="ml-2 rounded-full bg-red-100 px-2 py-0.5 text-xs font-semibold normal-case text-red-800">Overdue</span>}
                  </td>
                  <td className="px-4 py-3 text-muted">{i.due_date ?? ""}</td>
                  <td className="px-4 py-3">{usd(value(i))}</td>
                </tr>
              ))}
              {inv.length === 0 && <tr><td colSpan={5} className="px-4 py-6 text-muted">No invoices here.</td></tr>}
            </tbody>
          </table>
        </div>
      </Section>
    </>
  );
}
