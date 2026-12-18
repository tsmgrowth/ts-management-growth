import { redirect } from "next/navigation";

// This URL still exists for anyone with it bookmarked, but sign-in now lives at the one shared /login
// page (it detects whether you're an admin or a client), so just send people there.
export default function Page() {
  redirect("/login");
}
