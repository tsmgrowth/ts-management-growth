import { NextResponse } from "next/server";
import type { AuthenticationResponseJSON } from "@simplewebauthn/server";
import { trustedDeviceEmail } from "@/lib/quick-unlock";
import { finishAuthentication } from "@/lib/webauthn";
import { startClientSession, startSession, startWorkerSession } from "@/lib/session";

/** Step 2 of signing in with an already-enrolled device. Same trusted-device gate as the options step —
 * re-checked here too, independently, rather than trusting that the earlier check still holds. */
export async function POST(req: Request) {
  const body = (await req.json().catch(() => null)) as { email?: string; response?: AuthenticationResponseJSON } | null;
  const email = (body?.email ?? "").trim().toLowerCase();
  const trusted = await trustedDeviceEmail();
  if (!trusted || !email || trusted !== email || !body?.response) {
    return NextResponse.json({ error: "Quick unlock isn't available here." }, { status: 400 });
  }

  const result = await finishAuthentication(email, body.response);
  if (!result.ok) return NextResponse.json({ error: result.error }, { status: 400 });

  if (result.table === "admin_users") {
    await startSession(email);
    return NextResponse.json({ ok: true, redirect: "/admin" });
  }
  if (result.table === "customers") {
    await startClientSession(email);
    return NextResponse.json({ ok: true, redirect: "/portal" });
  }
  await startWorkerSession(email);
  return NextResponse.json({ ok: true, redirect: "/workspace" });
}
