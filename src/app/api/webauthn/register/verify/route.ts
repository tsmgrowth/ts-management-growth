import { NextResponse } from "next/server";
import type { RegistrationResponseJSON } from "@simplewebauthn/server";
import { getAdminContext, getClient, getWorker } from "@/lib/session";
import { findStaffByEmail } from "@/lib/staff";
import { finishRegistration } from "@/lib/webauthn";

/** Step 2 of enrolling this device — same signed-in requirement as the options step. */
export async function POST(req: Request) {
  const admin = await getAdminContext();
  const worker = admin ? null : await getWorker();
  const client = admin || worker ? null : await getClient();
  const email = admin?.email ?? worker?.email ?? client?.email;
  if (!email) return NextResponse.json({ error: "Not signed in." }, { status: 401 });

  const staff = await findStaffByEmail(email);
  if (!staff) return NextResponse.json({ error: "Account not found." }, { status: 404 });

  const body = (await req.json().catch(() => null)) as { response?: RegistrationResponseJSON; deviceLabel?: string } | null;
  if (!body?.response) return NextResponse.json({ error: "Missing response." }, { status: 400 });

  const result = await finishRegistration(staff, body.response, (body.deviceLabel ?? "").trim().slice(0, 100) || null);
  if (!result.ok) return NextResponse.json({ error: result.error }, { status: 400 });
  return NextResponse.json({ ok: true });
}
