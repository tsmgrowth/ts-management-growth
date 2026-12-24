import { NextResponse } from "next/server";
import { trustedDeviceEmail } from "@/lib/quick-unlock";
import { beginAuthentication } from "@/lib/webauthn";

/** Step 1 of signing in with an already-enrolled device, called from /login BEFORE any session exists.
 * Deliberately only ever offered when this exact browser is already trusted for this exact email (set
 * the first time that account completed a real full sign-in here) — this is never a way to find out
 * whether an arbitrary email has quick-unlock set up, so it always answers the same generic
 * { available: false } for an untrusted device, an unrecognized email, or an account with nothing
 * enrolled. */
export async function POST(req: Request) {
  const body = (await req.json().catch(() => null)) as { email?: string } | null;
  const email = (body?.email ?? "").trim().toLowerCase();
  const trusted = await trustedDeviceEmail();
  if (!trusted || !email || trusted !== email) return NextResponse.json({ available: false });

  const options = await beginAuthentication(trusted);
  if (!options) return NextResponse.json({ available: false });
  return NextResponse.json({ available: true, options });
}
