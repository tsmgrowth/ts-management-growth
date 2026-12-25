"use client";

import { useEffect, useRef, useState } from "react";

const CHECK_MS = 45_000;

/** Notices a new deploy and offers a one-tap refresh, on every page, across every portal and the
 * installed PWA alike — "every platform" here just means every place this one web app runs, since
 * there's no separate native app per device. Two independent update paths, because a code push doesn't
 * always touch the service worker file itself:
 *  1. Polls `/api/version`, which reports Vercel's own build id for whatever is live right now — that
 *     changes on every single push to `main`, regardless of which files changed.
 *  2. Asks the service worker registration to re-check `/sw.js` itself, in case that file changed.
 * Deliberately does NOT force a silent reload: this app has forms (invoices, payroll, intake) that a
 * surprise reload could blow away mid-edit, so it shows a small, dismissible-but-persistent banner with
 * an explicit Refresh button instead — the person chooses when it's a safe moment to update. */
export function AppUpdater({ buildId }: { buildId: string }) {
  const [available, setAvailable] = useState(false);
  const checking = useRef(false);

  useEffect(() => {
    if (!buildId || buildId === "dev") return; // nothing meaningful to compare against locally

    const checkVersion = async () => {
      if (checking.current) return;
      checking.current = true;
      try {
        const res = await fetch("/api/version", { cache: "no-store" });
        if (res.ok) {
          const data = (await res.json()) as { build?: string };
          if (data.build && data.build !== buildId) setAvailable(true);
        }
      } catch {
        // offline or the request failed — just try again on the next interval/focus
      } finally {
        checking.current = false;
      }
    };

    const checkServiceWorker = () => {
      if ("serviceWorker" in navigator) {
        navigator.serviceWorker.getRegistration().then((reg) => reg?.update().catch(() => {}));
      }
    };

    checkVersion();
    checkServiceWorker();
    const interval = setInterval(() => {
      checkVersion();
      checkServiceWorker();
    }, CHECK_MS);

    const onVisible = () => {
      if (document.visibilityState === "visible") {
        checkVersion();
        checkServiceWorker();
      }
    };
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("focus", onVisible);

    return () => {
      clearInterval(interval);
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("focus", onVisible);
    };
  }, [buildId]);

  if (!available) return null;

  return (
    <div className="fixed inset-x-0 bottom-0 z-[60] border-t border-line bg-ink text-white sm:bottom-4 sm:left-auto sm:right-4 sm:max-w-sm sm:rounded-2xl sm:border sm:shadow-xl">
      <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-sm">
        <span>A new version of the app is ready.</span>
        <button onClick={() => window.location.reload()} className="rounded-full bg-gold px-4 py-1.5 font-semibold text-ink hover:bg-gold-light">
          Refresh
        </button>
      </div>
    </div>
  );
}
