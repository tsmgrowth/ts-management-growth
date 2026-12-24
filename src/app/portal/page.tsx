import Link from "next/link";
import { PageHero, Section } from "@/components/page-shell";
import { PortalNav } from "@/components/portal-nav";
import { DocumentsPanel } from "@/components/documents-panel";
import { requireClient } from "@/lib/session";
import { db } from "@/lib/db";
import { invoiceLabel, type Invoice } from "@/lib/invoices";
import { totals, usd, type Item } from "@/lib/money";
import type { IntakeSubmission } from "@/lib/intake";
import { listDocuments } from "@/lib/documents";
import { uploadMyDocument, downloadMyDocument, deleteMyDocument } from "./documents-actions";

export const dynamic = "force-dynamic";
export const metadata = { title: "Your account" };

export default async function Page() {
  const client = await requireClient();
  const d = db();
  const { data: invoiceRows } = await d.from("invoices").select("*").eq("customer_id", client.customerId).order("created_at", { ascending: false });
  const invoices = (invoiceRows ?? []) as Invoice[];
  const ids = invoices.map((i) => i.id);

  const [{ data: itemRows }, { data: submissionRows }] = await Promise.all([
    ids.length ? d.from("invoice_items").select("*").in("invoice_id", ids) : Promise.resolve({ data: [] as (Item & { invoice_id: string })[] }),
    ids.length ? d.from("intake_submissions").select("*").in("invoice_id", ids) : Promise.resolve({ data: [] as IntakeSubmission[] }),
  ]);
  const byInv = new Map<string, Item[]>();
  for (const it of (itemRows ?? []) as (Item & { invoice_id: string })[]) byInv.set(it.invoice_id, [...(byInv.get(it.invoice_id) ?? []), it]);
  const subByInv = new Map(((submissionRows ?? []) as IntakeSubmission[]).map((s) => [s.invoice_id, s]));
  const value = (i: Invoice) => totals(byInv.get(i.id) ?? [], new Set(i.selections ?? [])).dueToday;
  const documents = await listDocuments(client.customerId);

  return (
    <>
      <PortalNav name={client.name} />
      <PageHero crumbs={[{ label: "Your account" }]} title={`Welcome, ${client.name}`} lead="Your invoices, and the intake forms you've submitted to us." />
      <Section className="space-y-6">
        <div className="card overflow-x-auto">
          <h2 className="text-xl font-semibold">Invoices</h2>
          <table className="mt-4 w-full text-left">
            <caption className="sr-only">Your invoices</caption>
            <thead className="text-sm text-muted">
              <tr>
                <th scope="col" className="py-2 pr-3">Invoice</th>
                <th scope="col" className="py-2 pr-3">Status</th>
                <th scope="col" className="py-2 pr-3">Amount</th>
                <th scope="col" className="py-2 pr-3">Intake</th>
                <th scope="col" className="py-2 pr-3"></th>
              </tr>
            </thead>
            <tbody>
              {invoices.map((i) => {
                const sub = subByInv.get(i.id);
                return (
                  <tr key={i.id} className="border-t border-line">
                    <th scope="row" className="py-3 pr-3 font-medium">{invoiceLabel(i.number)}</th>
                    <td className="py-3 pr-3 capitalize">{i.status}</td>
                    <td className="py-3 pr-3">{usd(value(i))}</td>
                    <td className="py-3 pr-3 text-muted">
                      {i.status === "paid" ? (sub ? (sub.status === "submitted" ? "Submitted" : "In progress") : "Not started") : "\u2014"}
                    </td>
                    <td className="py-3 pr-3">
                      {i.status !== "paid" ? (
                        <Link href={`/pay/${i.token}`} className="text-sm font-semibold text-brand-700 underline">Pay</Link>
                      ) : (
                        <Link href={`/intake/${i.token}`} className="text-sm font-semibold text-brand-700 underline">
                          {sub?.status === "submitted" ? "View intake" : "Complete intake"}
                        </Link>
                      )}
                    </td>
                  </tr>
                );
              })}
              {invoices.length === 0 && (
                <tr><td colSpan={5} className="py-6 text-center text-muted">No invoices yet.</td></tr>
              )}
            </tbody>
          </table>
        </div>
        <DocumentsPanel
          documents={documents}
          uploadAction={uploadMyDocument}
          downloadAction={(id) => downloadMyDocument.bind(null, id)}
          deleteAction={(id) => deleteMyDocument.bind(null, id)}
        />
      </Section>
    </>
  );
}
