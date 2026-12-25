import { Logo } from "./logo";
import { InstallPrompt } from "./install-prompt";

/** A minimal top bar for the sign-in/account-recovery screens (login, forgot-password, activate,
 * reset-password) — just the brand mark, no marketing nav links, matching the same slim, uncluttered
 * style as AdminNav/WorkerNav/PortalNav so "the app" always looks consistent. This is also the one place
 * a signed-out visitor sees the "add to Home Screen" install prompt, since the signed-in navs only ever
 * render for someone already past this screen. */
export function AuthNav() {
  return (
    <>
      <div className="border-b border-line bg-white">
        <div className="container-x flex items-center py-3">
          <Logo />
        </div>
      </div>
      <InstallPrompt />
    </>
  );
}
