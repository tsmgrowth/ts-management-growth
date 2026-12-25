import Link from "next/link";
import { signOut } from "@/app/admin/actions";
import { LogoMark } from "./logo";
import { newLeadCount } from "@/lib/leads";
import { getAdminContext } from "@/lib/session";
import { InstallPrompt } from "./install-prompt";

export async function AdminNav() {
  const [newLeads, ctx] = await Promise.all([newLeadCount(), getAdminContext()]);
  return (
    <>
    <div className="border-b border-line bg-navy-900 text-white">
      <div className="container-x flex flex-wrap items-center gap-x-6 gap-y-2 py-3 text-sm">
        <span className="flex items-center gap-3">
          <LogoMark light />
          <strong className="text-base font-semibold text-white/70">My Admin</strong>
        </span>
        <nav aria-label="Admin" className="flex flex-wrap items-center gap-x-5 gap-y-1">
          <Link href="/admin" className="hover:underline">Dashboard</Link>
          <Link href="/admin/leads" className="flex items-center gap-1.5 hover:underline">
            Leads
            {newLeads > 0 && <span className="rounded-full bg-gold px-2 py-0.5 text-xs font-bold text-navy-900">{newLeads}</span>}
          </Link>
          <Link href="/admin/customers" className="hover:underline">Customers</Link>
          <Link href="/admin/invoices" className="hover:underline">Invoices</Link>
          <Link href="/admin/payroll" className="hover:underline">Payroll</Link>
          <Link href="/admin/assistant" className="hover:underline">Assistant</Link>
          {ctx?.role === "owner" && <Link href="/admin/finances" className="hover:underline">Finances</Link>}
          {ctx?.role === "owner" && <Link href="/admin/team" className="hover:underline">Team</Link>}
          {ctx?.role === "owner" && <Link href="/admin/security" className="hover:underline">Security</Link>}
          <Link href="/admin/customers/new" className="hover:underline">New customer</Link>
          <Link href="/admin/invoices/new" className="hover:underline">New invoice</Link>
          <Link href="/account" className="hover:underline">Account</Link>
        </nav>
        <span className="ml-auto flex items-center gap-4">
          {ctx && <span className="text-xs text-white/60">{ctx.name} &middot; {ctx.role}</span>}
          <form action={signOut} className="flex items-center">
            <button className="rounded-full border border-white/30 px-3 py-1 hover:bg-white/10">Sign out</button>
          </form>
        </span>
      </div>
    </div>
    <InstallPrompt />
    </>
  );
}
