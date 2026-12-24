"use client";

import { useEffect, useState } from "react";

// Chrome/Edge/Android fire this event when the page qualifies for installation; it's not in TypeScript's
// standard DOM types since it's a non-standard (though widely supported) browser API.
type InstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
};

const DISMISS_KEY = "tsmg_install_dismissed";

/** Shown once, right after sign-in, on every portal (admin/workspace/client) so each kind of account
 * gets the same nudge to add the app to their device. On Chrome/Android/Edge this offers a real one-tap
 * install button; Safari on iOS never exposes that API, so there it's just the manual "Share > Add to
 * Home Screen" instructions instead. Dismissing it is remembered per-device (not account-wide) so it
 * never nags again on a device someone has already decided not to install on. */
export function InstallPrompt() {
  const [installEvent, setInstallEvent] = useState<InstallPromptEvent | null>(null);
  const [showIosHint, setShowIosHint] = useState(false);
  const [hidden, setHidden] = useState(true);

  useEffect(() => {
    let alreadyDismissed = false;
    try {
      alreadyDismissed = localStorage.getItem(DISMISS_KEY) === "1";
    } catch {
      return; // storage blocked (e.g. private browsing) — just skip the prompt entirely
    }
    if (alreadyDismissed) return;
    // This banner is entirely a function of browser-only state (localStorage, user agent, display
    // mode) that doesn't exist during server rendering, so there's no way to compute it up front —
    // it has to reveal itself after mount. That's exactly the one case this lint rule's own docs
    // call out as a legitimate exception.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setHidden(false);

    const onBeforeInstallPrompt = (e: Event) => {
      e.preventDefault();
      setInstallEvent(e as InstallPromptEvent);
    };
    window.addEventListener("beforeinstallprompt", onBeforeInstallPrompt);

    const nav = window.navigator as Navigator & { standalone?: boolean };
    const isStandalone = window.matchMedia("(display-mode: standalone)").matches || nav.standalone === true;
    const isIOS = /iphone|ipad|ipod/i.test(window.navigator.userAgent);
    if (isIOS && !isStandalone) setShowIosHint(true);

    if ("serviceWorker" in navigator) navigator.serviceWorker.register("/sw.js").catch(() => {});

    return () => window.removeEventListener("beforeinstallprompt", onBeforeInstallPrompt);
  }, []);

  const dismiss = () => {
    setHidden(true);
    try {
      localStorage.setItem(DISMISS_KEY, "1");
    } catch {
      // nothing to do — worst case it asks again next time
    }
  };

  const install = async () => {
    if (!installEvent) return;
    await installEvent.prompt();
    await installEvent.userChoice;
    setInstallEvent(null);
    dismiss();
  };

  if (hidden || (!installEvent && !showIosHint)) return null;

  return (
    <div className="border-b border-line bg-mist">
      <div className="container-x flex flex-wrap items-center justify-between gap-3 py-2.5 text-sm">
        <span className="text-ink">
          {installEvent
            ? "Add this to your home screen for quick, one-tap access next time."
            : "Add this to your Home Screen: tap the Share icon, then \u201cAdd to Home Screen.\u201d"}
        </span>
        <span className="flex items-center gap-3">
          {installEvent && (
            <button onClick={install} className="btn btn-primary !px-4 !py-1.5 !text-sm">
              Install
            </button>
          )}
          <button onClick={dismiss} className="font-medium text-muted underline">
            Not now
          </button>
        </span>
      </div>
    </div>
  );
}
