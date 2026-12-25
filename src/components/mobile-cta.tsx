"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { isAppRoute } from "@/lib/app-routes";

export function MobileCta() {
  const path = usePathname();
  // Not shown anywhere in "the app" (sign-in, admin/workspace/portal/account) or on customer payment
  // pages — a floating "Request a Consultation" button has no business sitting over a sign-in form or a
  // payment page.
  if (isAppRoute(path) || path.startsWith("/pay")) return null;
  return (
    <aside aria-label="Quick action" className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-white/90 p-3 backdrop-blur-xl sm:hidden">
      <Link href="/contact" className="btn btn-primary w-full">Request a Consultation</Link>
    </aside>
  );
}
