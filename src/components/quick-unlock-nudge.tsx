"use client";

import { useState } from "react";
import { Msg } from "./admin-forms";
import { useQuickUnlockEnroll } from "@/lib/use-quick-unlock-enroll";

/** Shown at most once, right on the page someone lands on after a real password sign-in on a device
 * that's never been trusted before — offers to turn on Face ID/Touch ID/fingerprint right then and
 * there, instead of making them find their way to Account settings separately later. Only rendered when
 * the server has confirmed this is a genuinely fresh "nudge" moment and the account has no quick-unlock
 * device enrolled yet; if this browser doesn't support a platform authenticator at all, it quietly shows
 * nothing rather than nagging about a feature that isn't available here. The 6-digit security PIN needs
 * no separate setup like this — it already works automatically on any device trusted by a real password
 * sign-in. */
export function QuickUnlockNudge() {
  const [dismissed, setDismissed] = useState(false);
  const { supported, checked, status, working, enroll } = useQuickUnlockEnroll();

  if (dismissed || !checked || !supported) return null;

  return (
    <div className="card mb-8 flex flex-wrap items-center justify-between gap-4 border-brand-600/30 bg-mist">
      <div>
        <p className="font-semibold text-ink">{status.ok ? status.ok : "Turn on Face ID/Touch ID for this device?"}</p>
        {!status.ok && (
          <p className="mt-1 text-sm text-muted">Skip typing your password next time you sign in here. Your password still works as a fallback.</p>
        )}
        <Msg text={status.error} />
      </div>
      <div className="flex shrink-0 items-center gap-3">
        {!status.ok && (
          <button onClick={enroll} disabled={working} className="btn btn-primary !px-4 !py-1.5 !text-sm">
            {working ? "Setting up..." : "Enable"}
          </button>
        )}
        <button onClick={() => setDismissed(true)} className="text-sm font-medium text-muted underline">
          {status.ok ? "Close" : "Not now"}
        </button>
      </div>
    </div>
  );
}
