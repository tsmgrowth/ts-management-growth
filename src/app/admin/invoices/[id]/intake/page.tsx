import Link from "next/link";
import { notFound } from "next/navigation";
import { PageHero, Section } from "@/components/page-shell";
import { AdminNav } from "@/components/admin-nav";
import { loadById, invoiceLabel } from "@/lib/invoices";
import { loadIntakeByInvoiceId } from "@/lib/intake";
import { requireAdmin } from "@/lib/session";

export const dynamic = "force-dynamic";
export const metadata = { title: "Client intake" };

const Row = ({ label, value }: { label: string; value: string }) => (
  <div className="grid grid-cols-3 gap-3 border-t border-line py-2 first:border-t-0">
    <dt className="text-sm font-semibold text-muted">{label}</dt>
    <dd className="col-span-2">{value || <span className="text-muted">Not provided</span>}</dd>
  </div>
);

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin();
  const { id } = await params;
  const f = await loadById(id);
  if (!f) notFound();
  const intake = await loadIntakeByInvoiceId(id);
  if (!intake) notFound();
  const { data } = intake;

  return (
    <>
      <AdminNav />
      <PageHero
        crumbs={[{ label: "Admin", href: "/admin" }, { label: f.customer.name, href: `/admin/customers/${f.customer.id}` }, { label: invoiceLabel(f.invoice.number), href: `/admin/invoices/${id}` }, { label: "Intake" }]}
        title={`${f.customer.name}'s ${data.kind === "llc" ? "LLC" : "corporation"} details`}
        lead={intake.status === "submitted" ? `Submitted ${intake.submitted_at ? new Date(intake.submitted_at).toLocaleString("en-US", { timeZone: "America/New_York" }) + " ET" : ""}` : "Draft in progress — not yet submitted by the customer."}
      />
      <Section>
        <div className="mx-auto max-w-2xl space-y-6">
          <div className="card">
            <h2 className="text-xl font-semibold">Business</h2>
            <dl className="mt-3">
              <Row label="Business name" value={data.businessName} />
              <Row label="Principal address" value={data.principalAddress} />
              <Row label="Mailing address" value={data.mailingAddress} />
              {data.kind === "llc" ? (
                <>
                  <Row label="Management type" value={data.managementType} />
                  <Row label="Business purpose" value={data.businessPurpose} />
                </>
              ) : (
                <>
                  <Row label="Authorized shares" value={data.authorizedShares} />
                  <Row label="Par value" value={data.parValue} />
                  <Row label="Incorporator" value={data.incorporatorName} />
                </>
              )}
            </dl>
          </div>

          {data.kind === "llc" ? (
            <div className="card">
              <h2 className="text-xl font-semibold">Members</h2>
              <ul className="mt-3 space-y-3">
                {data.members.map((m, i) => (
                  <li key={i} className="rounded-xl border border-line p-3 text-sm">
                    <p className="font-semibold">{m.name || "(no name given)"}{m.percent ? ` — ${m.percent}%` : ""}</p>
                    <p className="text-muted">{m.address || "No address given"}</p>
                  </li>
                ))}
              </ul>
            </div>
          ) : (
            <>
              <div className="card">
                <h2 className="text-xl font-semibold">Officers</h2>
                <ul className="mt-3 space-y-3">
                  {data.officers.map((o, i) => (
                    <li key={i} className="rounded-xl border border-line p-3 text-sm">
                      <p className="font-semibold">{o.name || "(no name given)"}{o.title ? ` — ${o.title}` : ""}</p>
                      <p className="text-muted">{o.address || "No address given"}</p>
                    </li>
                  ))}
                </ul>
              </div>
              <div className="card">
                <h2 className="text-xl font-semibold">Directors</h2>
                <ul className="mt-3 space-y-3">
                  {data.directors.map((d, i) => (
                    <li key={i} className="rounded-xl border border-line p-3 text-sm">
                      <p className="font-semibold">{d.name || "(no name given)"}</p>
                      <p className="text-muted">{d.address || "No address given"}</p>
                    </li>
                  ))}
                </ul>
              </div>
            </>
          )}

          <Link href={`/admin/invoices/${id}`} className="inline-block text-sm font-semibold text-brand-700 underline">Back to invoice</Link>
        </div>
      </Section>
    </>
  );
}
