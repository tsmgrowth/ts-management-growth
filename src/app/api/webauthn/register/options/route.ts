import { NextResponse } from "next/server";
import { getAdminContext, getWorker } from "@/lib/session";
import { findStaffByEmail } from "@/lib/staff";
import { beginRegistration } from "@/lib/webauthn";

/** Step 1 of enrolling THIS device for quick-unlock, called from /account. Requires a real, already
 * signed-in admin or worker session — there's no way to reach this without having just proven a real
 * password (or, for an already-enrolled device, a prior quick-unlock). */
export async function POST() {
  const admin = await getAdminContext();
  const worker = admin ? null : await getWorker();
  const email = admin?.email ?? worker?.email;
  if (!email) return NextResponse.json({ error: "Not signed in." }, { status: 401 });

  const staff = await findStaffByEmail(email);
  if (!staff) return NextResponse.json({ error: "Account not found." }, { status: 404 });

  const options = await beginRegistration(staff);
  return NextResponse.json(options);
}
