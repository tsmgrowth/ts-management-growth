// The "remember this device" layer that sits between a real full sign-in (password) and the optional
// quick re-entry methods (Face ID/Touch ID, or the same 6-digit security PIN everyone already sets at
// activation). None of this grants access by itself — a trusted-device cookie only decides whether quick
// re-entry is even OFFERED on this browser; the actual proof of identity still comes from WebAuthn or the
// PIN check, each already rate-limited on its own. A PIN learned some other way still can't be used to
// sign in from a device the real person has never used, because quick-unlock is never offered there.
import { cookies } from "next/headers";
import { createHmac, timingSafeEqual } from "node:crypto";
import { isResetLocked, verifyResetPin, type StaffRow } from "./staff";

const TRUST_COOKIE = "tsmg_trusted_device";
const TRUST_TTL_MS = 180 * 24 * 60 * 60 * 1000; // 180 days

function secret(): string {
  const s = process.env.SESSION_SECRET;
  if (!s || s.length < 32) throw new Error("SESSION_SECRET is missing or too short");
  return s;
}
const mac = (v: string) => createHmac("sha256", secret()).update(v).digest("base64url");
const same = (a: string, b: string) => {
  const x = Buffer.from(a), y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
};

/** Call this right after a REAL full sign-in succeeds — a password login, finishing account
 * activation, or completing a password reset. Never call it from the quick-unlock paths themselves. */
export async function trustThisDevice(email: string): Promise<void> {
  const exp = Date.now() + TRUST_TTL_MS;
  const v = `${Buffer.from(email).toString("base64url")}.${exp}`;
  (await cookies()).set(TRUST_COOKIE, `${v}.${mac(v)}`, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: TRUST_TTL_MS / 1000,
  });
}

/** The email this browser is trusted for, if any — null if it was never trusted, has expired, or the
 * cookie was tampered with. */
export async function trustedDeviceEmail(): Promise<string | null> {
  const raw = (await cookies()).get(TRUST_COOKIE)?.value;
  if (!raw) return null;
  const parts = raw.split(".");
  if (parts.length !== 3) return null;
  const [e, exp, sig] = parts;
  if (!same(sig, mac(`${e}.${exp}`))) return null;
  if (!(Number(exp) > Date.now())) return null;
  return Buffer.from(e, "base64url").toString();
}

export async function forgetThisDevice(): Promise<void> {
  (await cookies()).delete(TRUST_COOKIE);
}

const NUDGE_COOKIE = "tsmg_nudge_pending";
const NUDGE_TTL_MS = 10 * 60 * 1000; // 10 minutes — just long enough to land on the post-login page

/** Call this right after trustThisDevice() establishes trust on a device that wasn't trusted before —
 * flags the very next page load to offer turning on Face ID/Touch ID right then, instead of making the
 * person find their way to Account settings separately. Not signed/sensitive: this cookie only decides
 * whether a one-time UI nudge shows, never whether anyone is authenticated. */
export async function markQuickUnlockNudgePending(): Promise<void> {
  (await cookies()).set(NUDGE_COOKIE, "1", {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: NUDGE_TTL_MS / 1000,
  });
}

/** Reads AND clears the one-time nudge flag in a single call, so the banner can only ever show once per
 * new-device sign-in, no matter how many pages get loaded afterward. */
export async function consumeQuickUnlockNudge(): Promise<boolean> {
  const c = await cookies();
  const present = c.get(NUDGE_COOKIE)?.value === "1";
  if (present) c.delete(NUDGE_COOKIE);
  return present;
}

/** The PIN-fallback quick-unlock check. Deliberately reuses the exact same PIN and the exact same
 * rate-limiting already used to authorize a password reset (src/lib/staff.ts's verifyResetPin) — one PIN
 * to remember, not two — so failed attempts here count toward, and are already logged by, the same
 * lockout and security-event machinery built for forgot-password. */
export async function verifyQuickUnlockPin(row: StaffRow, pin: string): Promise<boolean> {
  if (isResetLocked(row)) return false;
  return verifyResetPin(row, pin);
}
