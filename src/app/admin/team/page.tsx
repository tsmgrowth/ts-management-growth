import { PageHero, Section } from "@/components/page-shell";
import { AdminNav } from "@/components/admin-nav";
import { ActionButton } from "@/components/admin-forms";
import { AddAdminForm, RoleSelect } from "@/components/team-forms";
import { resendActivation, setAdminStatus } from "./actions";
import { adminEmail, requireRole, type AdminRole } from "@/lib/session";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";
export const metadata = { title: "Team" };

type Row = {
  id: string;
  email: string;
  name: string;
  role: AdminRole;
  status: "active" | "disabled";
  last_login_at: string | null;
  employee_number: string | null;
  password_hash: string | null;
};

export default async function Page() {
  await requireRole(["owner"]);
  const envOwner = adminEmail();
  const { data } = await db().from("admin_users").select("id,email,name,role,status,last_login_at,employee_number,password_hash").order("created_at", { ascending: true });
  const rows: Row[] = (data ?? []) as Row[];
  // The env-var owner shows as its own row only until a real database row for that email exists (that
  // happens automatically the first time they interact with the new password system) — after that, the
  // real row is the single source of truth and showing both would just be a confusing duplicate.
  const envOwnerHasRow = !!envOwner && rows.some((r) => r.email === envOwner);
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
            <thead className="text-sm text-muted">
              <tr>
                <th scope="col" className="py-2 pr-3">Name</th>
                <th scope="col" className="py-2 pr-3">Employee #</th>
                <th scope="col" className="py-2 pr-3">Email</th>
                <th scope="col" className="py-2 pr-3">Role</th>
                <th scope="col" className="py-2 pr-3">Last sign-in</th>
                <th scope="col" className="py-2 pr-3">Status</th>
              </tr>
            </thead>
            <tbody>
              {envOwner && !envOwnerHasRow && (
                <tr className="border-t border-line">
                  <th scope="row" className="py-3 pr-3 font-medium">Owner</th>
                  <td className="py-3 pr-3 text-muted">&mdash;</td>
                  <td className="py-3 pr-3">{envOwner}</td>
                  <td className="py-3 pr-3">Owner (fixed)</td>
                  <td className="py-3 pr-3 text-muted">&mdash;</td>
                  <td className="py-3 pr-3 text-muted">Always active &mdash; set by the ADMIN_EMAIL environment variable; signing in once creates a real account row with a password</td>
                </tr>
              )}
              {rows.map((r) => (
                <tr key={r.id} className="border-t border-line">
                  <th scope="row" className="py-3 pr-3 font-medium">{r.name}</th>
                  <td className="py-3 pr-3 text-sm text-muted">{r.employee_number ?? "pending"}</td>
                  <td className="py-3 pr-3">{r.email}</td>
                  <td className="py-3 pr-3"><RoleSelect id={r.id} role={r.role} /></td>
                  <td className="py-3 pr-3 text-sm text-muted">{fmt(r.last_login_at)}</td>
                  <td className="py-3 pr-3">
                    <div className="flex items-center gap-3">
                      {r.status === "active" ? (
                        <ActionButton action={setAdminStatus.bind(null, r.id, "disabled")} label="Disable" className="text-sm text-red-700 underline" />
                      ) : (
                        <>
                          <span className="text-sm text-muted">Disabled</span>
                          <ActionButton action={setAdminStatus.bind(null, r.id, "active")} label="Reactivate" className="text-sm text-brand-700 underline" />
                        </>
                      )}
                      {!r.password_hash && (
                        <ActionButton action={resendActivation.bind(null, r.id)} label="Resend setup email" className="text-sm text-brand-700 underline" />
                      )}
                    </div>
                  </td>
                </tr>
              ))}
              {rows.length === 0 && !envOwner && (
                <tr><td colSpan={6} className="py-6 text-center text-muted">No admin accounts yet.</td></tr>
              )}
            </tbody>
          </table>
        </div>

        <AddAdminForm />
      </Section>
    </>
  );
}
