import { createHmac, randomBytes, randomInt, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { db } from "./db";
import { adminRoles, type AdminRole } from "./roles";
export type { AdminRole };
export { adminRoles };

// Two separate sign-ins share this file: admin accounts (owner/hr/payroll/support — they land in
// /admin) and client accounts (any customer record's email — they land in /portal). Both sign in at
// the same place, /login, with the same mechanic: an emailed one-time code, no password. The signed
// session token embeds which "kind" of session it is, and that kind is checked on every read, so an
// admin cookie can never be replayed as a client session or vice versa. Each cookie is also scoped to
// its own path (/admin, /portal), so the browser won't even send one where the other is expected.
const ADMIN_COOKIE = "tsmg_admin";
const CLIENT_COOKIE = "tsmg_client";
const TTL_MS = 8 * 60 * 60 * 1000;

function secret() {
  const s = process.env.SESSION_SECRET;
  if (!s || s.length < 32) throw new Error("SESSION_SECRET is missing or too short");
  return s;
}
const mac = (v: string) => createHmac("sha256", secret()).update(v).digest("base64url");
const same = (a: string, b: string) => {
  const x = Buffer.from(a), y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
};

type SessionKind = "admin" | "client";

function sign(kind: SessionKind, email: string, now = Date.now()) {
  const v = `${kind}.${Buffer.from(email).toString("base64url")}.${now + TTL_MS}`;
  return `${v}.${mac(v)}`;
}

function verify(kind: SessionKind, token: string | undefined, now = Date.now()): string | null {
  if (!token) return null;
  const parts = token.split(".");
  if (parts.length !== 4) return null;
  const [k, e, exp, sig] = parts;
  if (k !== kind) return null;
  if (!same(sig, mac(`${k}.${e}.${exp}`))) return null;
  if (!(Number(exp) > now)) return null;
  return Buffer.from(e, "base64url").toString();
}

export const adminEmail = () => (process.env.ADMIN_EMAIL || "").trim().toLowerCase();

export const hashCode = (email: string, code: string) => mac(`code:${email}:${code}`);
export const sameHash = same;
export const newCode = () => String(randomInt(0, 1_000_000)).padStart(6, "0");
export const newToken = () => randomBytes(32).toString("base64url");

export type AdminAccount = { email: string; name: string; role: AdminRole; fromEnv: boolean };

/** Looks up whether `email` is allowed into the admin portal and, if so, their current name and role.
 * Always hits the database (except for the env-var break-glass owner) so a role change or a disabled
 * account is reflected immediately, not just on next login. */
export async function lookupAdminAccount(email: string): Promise<AdminAccount | null> {
  const e = email.trim().toLowerCase();
  if (!e) return null;
  const envOwner = adminEmail();
  if (envOwner && e === envOwner) return { email: e, name: "Owner", role: "owner", fromEnv: true };
  const { data } = await db().from("admin_users").select("email,name,role,status").eq("email", e).eq("status", "active").maybeSingle();
  if (!data) return null;
  return { email: data.email as string, name: data.name as string, role: data.role as AdminRole, fromEnv: false };
}

export type ClientAccount = { email: string; name: string; customerId: string };

/** Looks up whether `email` belongs to a known customer record — that's the whole client account system
 * for now: anyone already in the customers table can sign in and see their own invoices and submissions.
 * There's no separate invite step and no password; access is the same emailed one-time code as admin
 * sign-in. */
export async function lookupClientAccount(email: string): Promise<ClientAccount | null> {
  const e = email.trim().toLowerCase();
  if (!e) return null;
  const { data } = await db().from("customers").select("id,name,email").eq("email", e).limit(1).maybeSingle();
  if (!data) return null;
  return { email: (data.email as string).toLowerCase(), name: data.name as string, customerId: data.id as string };
}

export type Account = { kind: "admin"; admin: AdminAccount } | { kind: "client"; client: ClientAccount };

/** The single lookup the shared /login page uses: is this email an admin account, a client account, or
 * neither? Admin is checked first, so if the same address were ever both (shouldn't happen) the admin
 * side wins. */
export async function lookupAccount(email: string): Promise<Account | null> {
  const admin = await lookupAdminAccount(email);
  if (admin) return { kind: "admin", admin };
  const client = await lookupClientAccount(email);
  if (client) return { kind: "client", client };
  return null;
}

// ---- admin session (cookie scoped to /admin) ----

export async function getAdmin(): Promise<string | null> {
  const email = verify("admin", (await cookies()).get(ADMIN_COOKIE)?.value);
  if (!email) return null;
  const acct = await lookupAdminAccount(email);
  return acct ? acct.email : null;
}

/** The email plus role and display name for whoever is signed in as an admin, or null. Use this (not
 * getAdmin) when a page or action needs to know the role, not just whether someone is signed in. */
export async function getAdminContext(): Promise<AdminAccount | null> {
  const email = verify("admin", (await cookies()).get(ADMIN_COOKIE)?.value);
  if (!email) return null;
  return lookupAdminAccount(email);
}

export async function requireAdmin() {
  const a = await getAdmin();
  if (!a) redirect("/login");
  return a;
}

/** Like requireAdmin, but also enforces that the signed-in account's role is one of `allowed`. Redirects
 * to the login page if not signed in, or back to the admin dashboard (with a notice) if signed in as the
 * wrong role — so, for example, only the owner role can manage the team, and only owner or payroll can
 * approve a payroll run. */
export async function requireRole(allowed: AdminRole[]) {
  const ctx = await getAdminContext();
  if (!ctx) redirect("/login");
  if (!allowed.includes(ctx.role)) redirect("/admin?denied=1");
  return ctx;
}

export async function startSession(email: string) {
  (await cookies()).set(ADMIN_COOKIE, sign("admin", email), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/admin",
    maxAge: TTL_MS / 1000,
  });
}

export async function endSession() {
  (await cookies()).delete(ADMIN_COOKIE);
}

// ---- client session (cookie scoped to /portal) ----

export async function getClient(): Promise<ClientAccount | null> {
  const email = verify("client", (await cookies()).get(CLIENT_COOKIE)?.value);
  if (!email) return null;
  return lookupClientAccount(email);
}

export async function requireClient() {
  const c = await getClient();
  if (!c) redirect("/login");
  return c;
}

export async function startClientSession(email: string) {
  (await cookies()).set(CLIENT_COOKIE, sign("client", email), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/portal",
    maxAge: TTL_MS / 1000,
  });
}

export async function endClientSession() {
  (await cookies()).delete(CLIENT_COOKIE);
}
