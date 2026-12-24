// Face ID / Touch ID / fingerprint ("WebAuthn") quick-unlock. All the actual cryptographic verification
// is done by @simplewebauthn/server — hand-rolling signature verification for a security credential is
// not something to do from scratch. This file only wires that library to this app's database and a
// short-lived signed cookie that carries the one-time challenge between the "begin" and "finish" steps
// of each round trip (registering a new device, or signing in with one already registered).
import { cookies } from "next/headers";
import { createHmac, timingSafeEqual } from "node:crypto";
import {
  generateRegistrationOptions,
  verifyRegistrationResponse,
  generateAuthenticationOptions,
  verifyAuthenticationResponse,
  type RegistrationResponseJSON,
  type AuthenticationResponseJSON,
  type PublicKeyCredentialCreationOptionsJSON,
  type PublicKeyCredentialRequestOptionsJSON,
  type VerifiedRegistrationResponse,
  type VerifiedAuthenticationResponse,
  type WebAuthnCredential,
} from "@simplewebauthn/server";
import { db } from "./db";
import { company } from "./site";
import { logSecurityEvent } from "./security-events";
import type { StaffRow, StaffTable } from "./staff";

const CHALLENGE_COOKIE = "tsmg_webauthn_challenge";
const CHALLENGE_TTL_MS = 2 * 60 * 1000;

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

// WebAuthn is strictly origin-bound, so these must exactly match the real site's domain/URL in
// production — reusing the same SITE_URL every other origin-sensitive thing in this app already relies on.
function rpID(): string {
  try {
    return new URL(company.siteUrl).hostname;
  } catch {
    return "localhost";
  }
}
function webOrigin(): string {
  return company.siteUrl.replace(/\/$/, "");
}

async function setChallengeCookie(email: string, challenge: string): Promise<void> {
  const exp = Date.now() + CHALLENGE_TTL_MS;
  const v = `${Buffer.from(email).toString("base64url")}.${Buffer.from(challenge).toString("base64url")}.${exp}`;
  (await cookies()).set(CHALLENGE_COOKIE, `${v}.${mac(v)}`, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: CHALLENGE_TTL_MS / 1000,
  });
}

async function readChallengeCookie(email: string): Promise<string | null> {
  const raw = (await cookies()).get(CHALLENGE_COOKIE)?.value;
  if (!raw) return null;
  const parts = raw.split(".");
  if (parts.length !== 4) return null;
  const [e, c, exp, sig] = parts;
  if (!same(sig, mac(`${e}.${c}.${exp}`))) return null;
  if (!(Number(exp) > Date.now())) return null;
  if (Buffer.from(e, "base64url").toString() !== email) return null;
  return Buffer.from(c, "base64url").toString();
}

async function clearChallengeCookie(): Promise<void> {
  (await cookies()).delete(CHALLENGE_COOKIE);
}

export type CredentialRow = {
  id: string;
  actor_table: StaffTable;
  actor_email: string;
  credential_id: string;
  public_key: string;
  counter: number;
  device_label: string | null;
  created_at: string;
  last_used_at: string | null;
};

export async function listCredentials(email: string): Promise<CredentialRow[]> {
  const { data } = await db().from("webauthn_credentials").select("*").eq("actor_email", email).order("created_at", { ascending: true });
  return (data as CredentialRow[] | null) ?? [];
}

/** Scoped to the owning email as well as the id, so one account's "remove a device" action can never
 * reach into another account's row. */
export async function removeCredential(id: string, email: string): Promise<void> {
  await db().from("webauthn_credentials").delete().eq("id", id).eq("actor_email", email);
}

/** Step 1 of enrolling a new device from /account: produces what the browser needs to show its
 * Face ID/Touch ID/fingerprint prompt, and remembers the challenge for the matching verify call. */
export async function beginRegistration(row: StaffRow): Promise<PublicKeyCredentialCreationOptionsJSON> {
  const existing = await listCredentials(row.email);
  const options = await generateRegistrationOptions({
    rpName: company.brand,
    rpID: rpID(),
    userName: row.email,
    userDisplayName: row.name,
    attestationType: "none",
    authenticatorSelection: { residentKey: "preferred", userVerification: "preferred", authenticatorAttachment: "platform" },
    excludeCredentials: existing.map((c) => ({ id: c.credential_id })),
  });
  await setChallengeCookie(row.email, options.challenge);
  return options;
}

/** Step 2: verifies the browser's response and, if it checks out, stores the new credential. */
export async function finishRegistration(
  row: StaffRow,
  response: RegistrationResponseJSON,
  deviceLabel: string | null
): Promise<{ ok: true } | { ok: false; error: string }> {
  const expectedChallenge = await readChallengeCookie(row.email);
  if (!expectedChallenge) return { ok: false, error: "This setup attempt expired. Try again." };
  await clearChallengeCookie();

  let verification: VerifiedRegistrationResponse;
  try {
    verification = await verifyRegistrationResponse({ response, expectedChallenge, expectedOrigin: webOrigin(), expectedRPID: rpID() });
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "Could not verify that device." };
  }
  if (!verification.verified || !verification.registrationInfo) return { ok: false, error: "Could not verify that device." };

  const { credential } = verification.registrationInfo;
  const { error } = await db().from("webauthn_credentials").insert({
    actor_table: row.table,
    actor_email: row.email,
    credential_id: credential.id,
    public_key: Buffer.from(credential.publicKey).toString("base64"),
    counter: credential.counter,
    device_label: deviceLabel,
  });
  if (error) return { ok: false, error: "Could not save that device." };
  return { ok: true };
}

/** Step 1 of quick-unlocking with an already-enrolled device. Returns null (meaning "fall back to the
 * PIN or password instead") if this account has no enrolled credential at all — callers are expected to
 * have already checked that this browser is a trusted device for this email before calling this. */
export async function beginAuthentication(email: string): Promise<PublicKeyCredentialRequestOptionsJSON | null> {
  const creds = await listCredentials(email);
  if (creds.length === 0) return null;
  const options = await generateAuthenticationOptions({
    rpID: rpID(),
    allowCredentials: creds.map((c) => ({ id: c.credential_id })),
    userVerification: "preferred",
  });
  await setChallengeCookie(email, options.challenge);
  return options;
}

/** Step 2: verifies the signed assertion against the matching stored credential and keeps its replay
 * counter current. Any failure here (unrecognized device, bad signature, expired challenge) is logged
 * as a security event the same way a bad login password would be. */
export async function finishAuthentication(
  email: string,
  response: AuthenticationResponseJSON
): Promise<{ ok: true; table: StaffTable } | { ok: false; error: string }> {
  const expectedChallenge = await readChallengeCookie(email);
  if (!expectedChallenge) return { ok: false, error: "This sign-in attempt expired. Try again." };
  await clearChallengeCookie();

  const { data } = await db().from("webauthn_credentials").select("*").eq("actor_email", email).eq("credential_id", response.id).maybeSingle();
  const row = data as CredentialRow | null;
  if (!row) {
    await logSecurityEvent({ type: "quick_unlock_biometric_failed", severity: "warning", actorEmail: email, detail: { reason: "unrecognized credential" } });
    return { ok: false, error: "That device isn't recognized." };
  }

  const credential: WebAuthnCredential = { id: row.credential_id, publicKey: new Uint8Array(Buffer.from(row.public_key, "base64")), counter: row.counter };

  let verification: VerifiedAuthenticationResponse;
  try {
    verification = await verifyAuthenticationResponse({ response, expectedChallenge, expectedOrigin: webOrigin(), expectedRPID: rpID(), credential });
  } catch (e) {
    await logSecurityEvent({ type: "quick_unlock_biometric_failed", severity: "warning", actorEmail: email, actorTable: row.actor_table, detail: { reason: e instanceof Error ? e.message : "verification error" } });
    return { ok: false, error: "Could not verify that device." };
  }
  if (!verification.verified) {
    await logSecurityEvent({ type: "quick_unlock_biometric_failed", severity: "warning", actorEmail: email, actorTable: row.actor_table, detail: { reason: "signature not verified" } });
    return { ok: false, error: "Could not verify that device." };
  }

  await db().from("webauthn_credentials").update({ counter: verification.authenticationInfo.newCounter, last_used_at: new Date().toISOString() }).eq("id", row.id);
  return { ok: true, table: row.actor_table };
}
