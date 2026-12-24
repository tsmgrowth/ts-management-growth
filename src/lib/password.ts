import { randomBytes, scrypt as scryptCb, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";

const scrypt = promisify(scryptCb) as (password: string, salt: Buffer, keylen: number) => Promise<Buffer>;
const KEYLEN = 64;

// Passwords and the reset PIN are both "secrets someone could try to guess offline if they ever got a
// copy of the database," so both are hashed the same way: scrypt (memory-hard, built into Node — no
// extra dependency) with a fresh random salt per secret, stored as "saltHex:hashHex". This is different
// from hashToken()/hashCode() in session.ts, which hash high-entropy, short-lived, single-use random
// values with a plain keyed HMAC — fine for those because there's nothing worth brute-forcing in a
// 256-bit random token, but a password or a 6-digit PIN absolutely needs the slow, salted treatment.

export async function hashSecret(secret: string): Promise<string> {
  const salt = randomBytes(16);
  const hash = await scrypt(secret, salt, KEYLEN);
  return `${salt.toString("hex")}:${hash.toString("hex")}`;
}

export async function verifySecret(secret: string, stored: string | null | undefined): Promise<boolean> {
  if (!stored) return false;
  const [saltHex, hashHex] = stored.split(":");
  if (!saltHex || !hashHex) return false;
  let salt: Buffer, expected: Buffer;
  try {
    salt = Buffer.from(saltHex, "hex");
    expected = Buffer.from(hashHex, "hex");
  } catch {
    return false;
  }
  if (expected.length === 0) return false;
  const actual = await scrypt(secret, salt, expected.length);
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}

/** At least 10 characters with a letter and a number. Not a full complexity policy (no special-character
 * requirement) because length matters far more than character variety and overly strict rules just push
 * people toward "Password1!" — but this blocks the truly weak cases. */
export function isStrongPassword(pw: string): boolean {
  return pw.length >= 10 && pw.length <= 200 && /[A-Za-z]/.test(pw) && /[0-9]/.test(pw);
}

/** The security PIN used to authorize a password reset. Exactly 6 digits — a 4-digit PIN only has 10,000
 * possibilities, which matters a lot more here than for a bank card PIN since this one isn't backed by a
 * physical card and a 3-strikes ATM; 6 digits (a million possibilities) combined with the attempt lockout
 * in staff.ts is what actually makes this safe to rely on. */
export function isValidPin(pin: string): boolean {
  return /^[0-9]{6}$/.test(pin);
}
