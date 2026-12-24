// Field-level encryption ("the vault") for the few pieces of data in this app that are sensitive enough
// to never sit in the database as plain text, even though the database itself is already locked down
// with RLS and a server-only key — a full Social Security number is the first (and, for now, only) use.
// This is deliberately NOT full-disk/column-level database encryption (Supabase/Postgres already
// encrypts data at rest) — it's an extra, independent layer so that even someone with direct database
// access (a leaked service-role key, a misconfigured policy, a backup that ends up somewhere it
// shouldn't) still can't read these specific values without the separate VAULT_KEY, which only lives in
// this app's server environment, never in the database.
import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";

const ALGO = "aes-256-gcm";
const IV_LEN = 12;
const TAG_LEN = 16;

function key(): Buffer {
  const b64 = process.env.VAULT_KEY;
  if (!b64) throw new Error("VAULT_KEY is not set.");
  const k = Buffer.from(b64, "base64");
  if (k.length !== 32) throw new Error("VAULT_KEY must be a base64-encoded 32-byte key (e.g. from `openssl rand -base64 32`).");
  return k;
}

/** Encrypts a plaintext string into a single opaque, storable string (base64 of iv + auth tag +
 * ciphertext). Each call uses a fresh random IV, so encrypting the same value twice produces different
 * output — that's expected and fine; it's still the same value once decrypted. */
export function encryptField(plaintext: string): string {
  const iv = randomBytes(IV_LEN);
  const cipher = createCipheriv(ALGO, key(), iv);
  const ciphertext = Buffer.concat([cipher.update(plaintext, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return Buffer.concat([iv, tag, ciphertext]).toString("base64");
}

/** Reverses encryptField. Throws if VAULT_KEY is wrong or the stored value has been tampered with
 * (GCM's authentication tag check fails) — callers should treat any throw here as "this value can't be
 * trusted," not attempt to recover a partial value. */
export function decryptField(blob: string): string {
  const raw = Buffer.from(blob, "base64");
  const iv = raw.subarray(0, IV_LEN);
  const tag = raw.subarray(IV_LEN, IV_LEN + TAG_LEN);
  const ciphertext = raw.subarray(IV_LEN + TAG_LEN);
  const decipher = createDecipheriv(ALGO, key(), iv);
  decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(ciphertext), decipher.final()]).toString("utf8");
}
