import { createHmac, randomBytes, randomInt, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { db } from "./db";
import { adminRoles, type AdminRole } from "./roles";
export type { AdminRole };
export { adminRoles };

// Three separate sign-ins share this file: admin accounts (owner/hr/payroll/support — they land in
// /admin, password-based), worker accounts (any hired employee with a payroll record — they land in
// /workspace, also password-based) and client accounts (any customer record's email — they land in
// /portal, still the original emailed one-time code). All three sign in at the shared /login page. The
// signed session token embeds which "kind" of session it is, and that kind is checked on every read, so
// one kind of cookie can never be replayed as another. Each cookie is also scoped to its own path
// (/admin, /workspace, /portal), so the browser won't even send one where another is expected.
const ADMIN_COOKIE = "tsmg_admin";
const WORKER_COOKIE = "tsmg_worker";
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

type SessionKind = "admin" | "worker" | "client";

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
// Activation links and password-reset links carry a high-entropy random token (newToken(), 256 bits of
// randomness). Unlike a password or a PIN, there's nothing realistic to brute-force here, so — same as
// hashCode() above for one-time login codes — a plain keyed HMAC is the right (and queryable-by-value)
// way to store these, rather than the slow, salted scrypt hashing in password.ts that passwords and PINs
// need.
export const hashToken = (token: string) => mac(`reset-token:${token}`);

export type AdminAccount = { email: string; name: string; role: AdminRole; fromEnv: boolean; employeeNumber: string | null };

/** Looks up whether `email` is allowed into the admin portal and, if so, their current name, role and
 * employee number. Always hits the database (except for the env-var break-glass owner, who may not have
 * a database row yet) so a role change or a disabled account is reflected immediately, not just on next
 * login. */
export async function lookupAdminAccount(email: string): Promise<AdminAccount | null> {
  const e = email.trim().toLowerCase();
  if (!e) return null;
  const { data } = await db().from("admin_users").select("email,name,role,status,employee_number").eq("email", e).eq("status", "active").maybeSingle();
  if (data) return { email: data.email as string, name: data.name as string, role: data.role as AdminRole, fromEnv: false, employeeNumber: (data.employee_number as string | null) ?? null };
  const envOwner = adminEmail();
  if (envOwner && e === envOwner) return { email: e, name: "Owner", role: "owner", fromEnv: true, employeeNumber: null };
  return null;
}

export type ClientAccount = { email: string; name: string; customerId: string };

export type WorkerAccount = { email: string; name: string; employeeId: string; employeeNumber: string | null };

/** Looks up whether `email` belongs to an active, hired employee record — the plain "worker" portal
 * (distinct from the admin roles above): anyone on payroll who has activated their account can sign in
 * and see their own workspace. Requires status "active" (not terminated or on leave). */
export async function lookupWorkerAccount(email: string): Promise<WorkerAccount | null> {
  const e = email.trim().toLowerCase();
  if (!e) return null;
  const { data } = await db().from("employees").select("id,full_name,email,employee_number,status").eq("email", e).eq("status", "active").limit(1).maybeSingle();
  if (!data) return null;
  return { email: (data.email as string).toLowerCase(), name: data.full_name as string, employeeId: data.id as string, employeeNumber: (data.employee_number as string | null) ?? null };
}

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

// ---- worker session (cookie scoped to /workspace) ----

export async function getWorker(): Promise<WorkerAccount | null> {
  const email = verify("worker", (await cookies()).get(WORKER_COOKIE)?.value);
  if (!email) return null;
  return lookupWorkerAccount(email);
}

export async function requireWorker() {
  const w = await getWorker();
  if (!w) redirect("/login");
  return w;
}

export async function startWorkerSession(email: string) {
  (await cookies()).set(WORKER_COOKIE, sign("worker", email), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/workspace",
    maxAge: TTL_MS / 1000,
  });
}

export async function endWorkerSession() {
  (await cookies()).delete(WORKER_COOKIE);
}
