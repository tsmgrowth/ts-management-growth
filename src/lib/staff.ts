// Shared password/PIN/activation/reset logic for all three account tables: admin_users (owner, hr,
// payroll, support — they land in /admin), employees (every hired worker's payroll record — they land
// in /workspace), and customers (every client — they land in /portal). All three sign in the same way:
// password first, Face ID/Touch ID or the 6-digit security PIN as quick re-entry on a device already
// trusted, and email used only to deliver an activation link (first password setup) or a password-reset
// link — never a routine login code.
//
// admin_users and employees share the same new columns (see supabase_migration_staff_login.sql):
//   employee_number, password_hash, password_set_at, reset_pin_hash, reset_pin_set_at,
//   failed_login_attempts, locked_until, activation_token_hash, activation_token_expires_at,
//   activation_last_sent_at, reset_token_hash, reset_token_expires_at, reset_attempts, reset_locked_until
// customers has the same set MINUS employee_number, which doesn't apply to a client (see
// supabase_migration_customer_login.sql) — customers.employeeNumber is always null in a StaffRow.
import { db } from "./db";
import { adminEmail, hashToken, newToken, type AdminRole } from "./session";
import { hashSecret, verifySecret } from "./password";
import { logSecurityEvent } from "./security-events";

export type StaffTable = "admin_users" | "employees" | "customers";

export type StaffRow = {
  table: StaffTable;
  id: string;
  email: string;
  name: string;
  role: AdminRole | "worker" | "client";
  employeeNumber: string | null;
  passwordHash: string | null;
  resetPinHash: string | null;
  failedLoginAttempts: number;
  lockedUntil: string | null;
  activationTokenHash: string | null;
  activationTokenExpiresAt: string | null;
  activationLastSentAt: string | null;
  resetTokenHash: string | null;
  resetTokenExpiresAt: string | null;
  resetAttempts: number;
  resetLockedUntil: string | null;
};

const LOGIN_COLUMNS =
  "status,employee_number,password_hash,reset_pin_hash,failed_login_attempts,locked_until," +
  "activation_token_hash,activation_token_expires_at,activation_last_sent_at,reset_token_hash,reset_token_expires_at,reset_attempts,reset_locked_until";
const STAFF_COLUMNS = `id,email,name,role,${LOGIN_COLUMNS}`;
// Supabase/PostgREST column aliasing is "alias:column", not SQL's "column AS alias".
const WORKER_COLUMNS = `id,email,name:full_name,${LOGIN_COLUMNS}`;
// customers has no employee_number or role column, so this is LOGIN_COLUMNS minus employee_number.
const CLIENT_LOGIN_COLUMNS =
  "status,password_hash,reset_pin_hash,failed_login_attempts,locked_until," +
  "activation_token_hash,activation_token_expires_at,activation_last_sent_at,reset_token_hash,reset_token_expires_at,reset_attempts,reset_locked_until";
const CLIENT_COLUMNS = `id,email,name,${CLIENT_LOGIN_COLUMNS}`;

function fromAdminRow(data: Record<string, unknown>): StaffRow {
  return {
    table: "admin_users",
    id: data.id as string,
    email: data.email as string,
    name: data.name as string,
    role: data.role as AdminRole,
    employeeNumber: (data.employee_number as string | null) ?? null,
    passwordHash: (data.password_hash as string | null) ?? null,
    resetPinHash: (data.reset_pin_hash as string | null) ?? null,
    failedLoginAttempts: (data.failed_login_attempts as number) ?? 0,
    lockedUntil: (data.locked_until as string | null) ?? null,
    activationTokenHash: (data.activation_token_hash as string | null) ?? null,
    activationTokenExpiresAt: (data.activation_token_expires_at as string | null) ?? null,
    activationLastSentAt: (data.activation_last_sent_at as string | null) ?? null,
    resetTokenHash: (data.reset_token_hash as string | null) ?? null,
    resetTokenExpiresAt: (data.reset_token_expires_at as string | null) ?? null,
    resetAttempts: (data.reset_attempts as number) ?? 0,
    resetLockedUntil: (data.reset_locked_until as string | null) ?? null,
  };
}

function fromEmployeeRow(data: Record<string, unknown>): StaffRow {
  // WORKER_COLUMNS already selects "full_name as name", so `data.name` is populated the same way an
  // admin_users row's `name` column would be.
  return { ...fromAdminRow(data), table: "employees", role: "worker" };
}

function fromClientRow(data: Record<string, unknown>): StaffRow {
  return {
    table: "customers",
    id: data.id as string,
    email: data.email as string,
    name: data.name as string,
    role: "client",
    employeeNumber: null,
    passwordHash: (data.password_hash as string | null) ?? null,
    resetPinHash: (data.reset_pin_hash as string | null) ?? null,
    failedLoginAttempts: (data.failed_login_attempts as number) ?? 0,
    lockedUntil: (data.locked_until as string | null) ?? null,
    activationTokenHash: (data.activation_token_hash as string | null) ?? null,
    activationTokenExpiresAt: (data.activation_token_expires_at as string | null) ?? null,
    activationLastSentAt: (data.activation_last_sent_at as string | null) ?? null,
    resetTokenHash: (data.reset_token_hash as string | null) ?? null,
    resetTokenExpiresAt: (data.reset_token_expires_at as string | null) ?? null,
    resetAttempts: (data.reset_attempts as number) ?? 0,
    resetLockedUntil: (data.reset_locked_until as string | null) ?? null,
  };
}

/** Finds the owner/hr/payroll/support account for this email, auto-provisioning a real database row for
 * the ADMIN_EMAIL break-glass owner the first time they're looked up this way (so the owner gets an
 * employee number and can set a password just like everyone else) — but only once; after that the real
 * row is the source of truth, and ADMIN_EMAIL stays a safety net that still identifies them as the owner
 * even if that row is ever deleted. */
async function findAdminStaff(email: string): Promise<StaffRow | null> {
  const e = email.trim().toLowerCase();
  const { data } = await db().from("admin_users").select(STAFF_COLUMNS).eq("email", e).eq("status", "active").maybeSingle();
  if (data) return fromAdminRow(data);
  const envOwner = adminEmail();
  if (!envOwner || e !== envOwner) return null;
  const number = await nextEmployeeNumber();
  const { data: created } = await db()
    .from("admin_users")
    .insert({ email: e, name: "Owner", role: "owner", status: "active", employee_number: number })
    .select(STAFF_COLUMNS)
    .single();
  return created ? fromAdminRow(created) : null;
}

async function findWorkerStaff(email: string): Promise<StaffRow | null> {
  const e = email.trim().toLowerCase();
  const { data } = await db().from("employees").select(WORKER_COLUMNS).eq("email", e).eq("status", "active").limit(1).maybeSingle();
  return data ? fromEmployeeRow(data) : null;
}

async function findClientStaff(email: string): Promise<StaffRow | null> {
  const e = email.trim().toLowerCase();
  const { data } = await db().from("customers").select(CLIENT_COLUMNS).eq("email", e).eq("status", "active").maybeSingle();
  return data ? fromClientRow(data) : null;
}

/** The one lookup the login/forgot-password flows need: is this email an admin, worker, or client
 * account? Checked in that order; an email shouldn't realistically be more than one. */
export async function findStaffByEmail(email: string): Promise<StaffRow | null> {
  return (await findAdminStaff(email)) ?? (await findWorkerStaff(email)) ?? (await findClientStaff(email));
}

async function refetch(row: StaffRow): Promise<StaffRow> {
  if (row.table === "admin_users") {
    const { data } = await db().from("admin_users").select(STAFF_COLUMNS).eq("id", row.id).single();
    if (!data) throw new Error("Staff row disappeared");
    return fromAdminRow(data);
  }
  if (row.table === "customers") {
    const { data } = await db().from("customers").select(CLIENT_COLUMNS).eq("id", row.id).single();
    if (!data) throw new Error("Staff row disappeared");
    return fromClientRow(data);
  }
  const { data } = await db().from("employees").select(WORKER_COLUMNS).eq("id", row.id).single();
  if (!data) throw new Error("Staff row disappeared");
  return fromEmployeeRow(data);
}

export async function nextEmployeeNumber(): Promise<string> {
  const { data, error } = await db().rpc("next_employee_number");
  if (error || !data) throw new Error("Could not assign an employee number");
  return data as string;
}

const LOCK_AFTER_ATTEMPTS = 5;
const LOCK_MINUTES = 15;
const RESET_LOCK_AFTER_ATTEMPTS = 5;
const RESET_LOCK_MINUTES = 30;
const ACTIVATION_RESEND_COOLDOWN_SECONDS = 60;
const ACTIVATION_TTL_HOURS = 168; // 7 days
const RESET_TOKEN_TTL_MINUTES = 30;

export function isLocked(row: StaffRow): boolean {
  return !!row.lockedUntil && new Date(row.lockedUntil).getTime() > Date.now();
}

export function isResetLocked(row: StaffRow): boolean {
  return !!row.resetLockedUntil && new Date(row.resetLockedUntil).getTime() > Date.now();
}

export async function verifyPassword(row: StaffRow, password: string): Promise<boolean> {
  return verifySecret(password, row.passwordHash);
}

export async function recordFailedLogin(row: StaffRow): Promise<void> {
  const attempts = row.failedLoginAttempts + 1;
  const patch: Record<string, unknown> = { failed_login_attempts: attempts };
  const locked = attempts >= LOCK_AFTER_ATTEMPTS;
  if (locked) patch.locked_until = new Date(Date.now() + LOCK_MINUTES * 60 * 1000).toISOString();
  await db().from(row.table).update(patch).eq("id", row.id);
  await logSecurityEvent({
    type: locked ? "login_locked" : "login_failed",
    severity: locked ? "critical" : "info",
    actorTable: row.table,
    actorEmail: row.email,
    detail: { attempts },
  });
}

export async function clearFailedLogins(row: StaffRow): Promise<void> {
  await db().from(row.table).update({ failed_login_attempts: 0, locked_until: null }).eq("id", row.id);
}

export async function setPassword(row: StaffRow, password: string): Promise<void> {
  const password_hash = await hashSecret(password);
  await db().from(row.table).update({ password_hash, password_set_at: new Date().toISOString(), failed_login_attempts: 0, locked_until: null }).eq("id", row.id);
}

export async function setResetPin(row: StaffRow, pin: string): Promise<void> {
  const reset_pin_hash = await hashSecret(pin);
  await db().from(row.table).update({ reset_pin_hash, reset_pin_set_at: new Date().toISOString(), reset_attempts: 0, reset_locked_until: null }).eq("id", row.id);
}

/** Sends (or re-sends) the activation link that lets a newly hired account set its own password and PIN
 * for the first time. Throttled to one per minute so a repeatedly-submitted email step can't be used to
 * spam someone's inbox. Returns the raw token to put in the email link — only the HMAC of it is stored. */
export async function issueActivation(row: StaffRow): Promise<{ token: string } | { tooSoon: true }> {
  if (row.activationLastSentAt && Date.now() - new Date(row.activationLastSentAt).getTime() < ACTIVATION_RESEND_COOLDOWN_SECONDS * 1000) {
    return { tooSoon: true };
  }
  const token = newToken();
  await db()
    .from(row.table)
    .update({
      activation_token_hash: hashToken(token),
      activation_token_expires_at: new Date(Date.now() + ACTIVATION_TTL_HOURS * 60 * 60 * 1000).toISOString(),
      activation_last_sent_at: new Date().toISOString(),
    })
    .eq("id", row.id);
  return { token };
}

/** Looks a raw activation token up across all three account tables. Null if not found or expired. */
export async function consumeActivationToken(token: string): Promise<StaffRow | null> {
  const hash = hashToken(token);
  const now = new Date().toISOString();
  const { data: a } = await db().from("admin_users").select(STAFF_COLUMNS).eq("activation_token_hash", hash).gte("activation_token_expires_at", now).maybeSingle();
  if (a) return fromAdminRow(a);
  const { data: w } = await db().from("employees").select(WORKER_COLUMNS).eq("activation_token_hash", hash).gte("activation_token_expires_at", now).maybeSingle();
  if (w) return fromEmployeeRow(w);
  const { data: c } = await db().from("customers").select(CLIENT_COLUMNS).eq("activation_token_hash", hash).gte("activation_token_expires_at", now).maybeSingle();
  return c ? fromClientRow(c) : null;
}

export async function clearActivationToken(row: StaffRow): Promise<void> {
  await db().from(row.table).update({ activation_token_hash: null, activation_token_expires_at: null }).eq("id", row.id);
}

/** Step 2 of "forgot password": verifies the 6-digit security PIN, rate-limited the same way a login
 * password is (lock out after repeated wrong guesses) — this matters even more here than for login
 * because a PIN is only 6 digits, so without a hard lockout it would be brute-forceable. */
export async function verifyResetPin(row: StaffRow, pin: string): Promise<boolean> {
  const ok = await verifySecret(pin, row.resetPinHash);
  if (ok) {
    await db().from(row.table).update({ reset_attempts: 0, reset_locked_until: null }).eq("id", row.id);
    return true;
  }
  const attempts = row.resetAttempts + 1;
  const patch: Record<string, unknown> = { reset_attempts: attempts };
  const locked = attempts >= RESET_LOCK_AFTER_ATTEMPTS;
  if (locked) patch.reset_locked_until = new Date(Date.now() + RESET_LOCK_MINUTES * 60 * 1000).toISOString();
  await db().from(row.table).update(patch).eq("id", row.id);
  await logSecurityEvent({
    type: locked ? "pin_reset_locked" : "pin_reset_failed",
    severity: locked ? "critical" : "info",
    actorTable: row.table,
    actorEmail: row.email,
    detail: { attempts },
  });
  return false;
}

/** Step 3 of "forgot password": the PIN checked out, so issue a short-lived (30 minute) reset token and
 * email a reset link. Unconditionally sent to row.email — the address already on file for this account,
 * never anywhere the requester types in, so a reset can only ever reach the real account holder. */
export async function issuePasswordReset(row: StaffRow): Promise<string> {
  const token = newToken();
  await db()
    .from(row.table)
    .update({
      reset_token_hash: hashToken(token),
      reset_token_expires_at: new Date(Date.now() + RESET_TOKEN_TTL_MINUTES * 60 * 1000).toISOString(),
    })
    .eq("id", row.id);
  return token;
}

export async function consumeResetToken(token: string): Promise<StaffRow | null> {
  const hash = hashToken(token);
  const now = new Date().toISOString();
  const { data: a } = await db().from("admin_users").select(STAFF_COLUMNS).eq("reset_token_hash", hash).gte("reset_token_expires_at", now).maybeSingle();
  if (a) return fromAdminRow(a);
  const { data: w } = await db().from("employees").select(WORKER_COLUMNS).eq("reset_token_hash", hash).gte("reset_token_expires_at", now).maybeSingle();
  if (w) return fromEmployeeRow(w);
  const { data: c } = await db().from("customers").select(CLIENT_COLUMNS).eq("reset_token_hash", hash).gte("reset_token_expires_at", now).maybeSingle();
  return c ? fromClientRow(c) : null;
}

export async function clearResetToken(row: StaffRow): Promise<void> {
  await db().from(row.table).update({ reset_token_hash: null, reset_token_expires_at: null }).eq("id", row.id);
}

export async function refreshStaffRow(row: StaffRow): Promise<StaffRow> {
  return refetch(row);
}

/** Looks a staff row up by its table + id directly (as opposed to by email) — used by admin screens that
 * already know which row they're acting on, e.g. to resend an activation email. */
export async function getStaffRow(table: StaffTable, id: string): Promise<StaffRow | null> {
  if (table === "admin_users") {
    const { data } = await db().from("admin_users").select(STAFF_COLUMNS).eq("id", id).maybeSingle();
    return data ? fromAdminRow(data) : null;
  }
  if (table === "customers") {
    const { data } = await db().from("customers").select(CLIENT_COLUMNS).eq("id", id).maybeSingle();
    return data ? fromClientRow(data) : null;
  }
  const { data } = await db().from("employees").select(WORKER_COLUMNS).eq("id", id).maybeSingle();
  return data ? fromEmployeeRow(data) : null;
}
