"use client";

import { usePathname } from "next/navigation";
import { Header } from "./header";
import { Footer } from "./footer";
import { MobileCta } from "./mobile-cta";
import { isAppRoute } from "@/lib/app-routes";

/** Decides, in one place, whether a page gets the full public marketing chrome (header with the nav
 * menu, footer with the service catalog and legal links, the floating "Request a Consultation" bar) or
 * none of it. The sign-in screen and every signed-in portal (admin/workspace/portal/account) already
 * have their own dedicated nav bar and don't need the marketing site wrapped around them too — on a
 * phone, that pushed the actual sign-in form below the fold and the floating CTA bar sat right on top of
 * it. The bottom padding that reserves room for that floating bar is skipped on app routes too, since
 * there's nothing there to reserve room for. */
export function SiteChrome({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  const app = isAppRoute(path);
  return (
    <div className={`flex min-h-full flex-col${app ? "" : " pb-20 sm:pb-0"}`}>
      {!app && <Header />}
      <main id="main" className="flex-1">
        {children}
      </main>
      {!app && <Footer />}
      <MobileCta />
    </div>
  );
}
