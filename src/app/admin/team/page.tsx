import { PageHero, Section } from "@/components/page-shell";
import { AdminNav } from "@/components/admin-nav";
import { ActionButton } from "@/components/admin-forms";
import { AddAdminForm, RoleSelect } from "@/components/team-forms";
import { setAdminStatus } from "./actions";
import { adminEmail, requireRole, type AdminAccount } from "@/lib/session";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";
export const metadata = { title: "Team" };

type Row = Omit<AdminAccount, "fromEnv"> & { id: string | null; status: "active" | "disabled"; last_login_at: string | null };

export default async function Page() {
  await requireRole(["owner"]);
  const envOwner = adminEmail();
  const { data } = await db().from("admin_users").select("id,email,name,role,status,last_login_at").order("created_at", { ascending: true });
  const rows: Row[] = (data ?? []) as Row[];
  const fmt = (d: string | null) => (d ? new Date(d).toLocaleString("en-US", { timeZone: "America/New_York" }) : "Never");

  return (
    <>
      <AdminNav />
      <PageHero
        crumbs={[{ label: "Admin", href: "/admin" }, { label: "Team" }]}
        title="Team"
        lead="Who can sign in, and what each person's role lets them do. Only the owner role can see or change this page."
      />
      <Section className="space-y-8">
        <div className="card overflow-x-auto">
          <h2 className="text-xl font-semibold">Everyone with access</h2>
          <table className="mt-4 w-full text-left">
            <caption className="sr-only">Admin accounts</caption>
            <thead className="text-sm text-muted"><tr><th scope="col" className="py-2 pr-3">Name</th><th scope="col" className="py-2 pr-3">Email</th><th scope="col" className="py-2 pr-3">Role</th><th scope="col" className="py-2 pr-3">Last sign-in</th><th scope="col" className="py-2 pr-3">Status</th></tr></thead>
            <tbody>
              {envOwner && (
                <tr className="border-t border-line">
                  <th scope="row" className="py-3 pr-3 font-medium">Owner</th>
                  <td className="py-3 pr-3">{envOwner}</td>
                  <td className="py-3 pr-3">Owner (fixed)</td>
                  <td className="py-3 pr-3 text-muted">&mdash;</td>
                  <td className="py-3 pr-3 text-muted">Always active &mdash; set by the ADMIN_EMAIL environment variable, can&rsquo;t be disabled here</td>
                </tr>
              )}
              {rows.map((r) => (
                <tr key={r.id} className="border-t border-line">
                  <th scope="row" className="py-3 pr-3 font-medium">{r.name}</th>
                  <td className="py-3 pr-3">{r.email}</td>
                  <td className="py-3 pr-3"><RoleSelect id={r.id!} role={r.role} /></td>
                  <td className="py-3 pr-3 text-sm text-muted">{fmt(r.last_login_at)}</td>
                  <td className="py-3 pr-3">
                    {r.status === "active" ? (
                      <ActionButton action={setAdminStatus.bind(null, r.id!, "disabled")} label="Disable" className="text-sm text-red-700 underline" />
                    ) : (
                      <span className="flex items-center gap-3">
                        <span className="text-sm text-muted">Disabled</span>
                        <ActionButton action={setAdminStatus.bind(null, r.id!, "active")} label="Reactivate" className="text-sm text-brand-700 underline" />
                      </span>
                    )}
                  </td>
                </tr>
              ))}
              {rows.length === 0 && !envOwner && (
                <tr><td colSpan={5} className="py-6 text-center text-muted">No admin accounts yet.</td></tr>
              )}
            </tbody>
          </table>
        </div>

        <AddAdminForm />
      </Section>
    </>
  );
}
