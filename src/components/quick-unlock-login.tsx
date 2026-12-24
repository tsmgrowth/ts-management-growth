"use client";

import { useActionState, useEffect, useState } from "react";
import { startAuthentication } from "@simplewebauthn/browser";
import { LoginForm } from "@/app/login/login-form";
import { quickUnlockWithPin, type QuickUnlockPinState } from "@/app/login/actions";
import { inputCls, labelCls } from "./ui";
import { Msg } from "./admin-forms";

const init: QuickUnlockPinState = { error: "" };

/** Shown on /login instead of the normal email-first form whenever this browser is already trusted for
 * a specific email (set the first time that account completed a real full sign-in here). Tries Face
 * ID/Touch ID/fingerprint first and silently falls back to the PIN form if quick unlock isn't set up,
 * isn't available on this device, or is cancelled/fails — with "use my password instead" always one tap
 * away for the real full sign-in. */
export function QuickUnlockLogin({ email }: { email: string }) {
  const [mode, setMode] = useState<"checking" | "biometric" | "pin" | "password">("checking");
  const [pinState, pinAction, pinPending] = useActionState(quickUnlockWithPin, init);

  useEffect(() => {
    let cancelled = false;
    const tryBiometric = async () => {
      try {
        const optionsRes = await fetch("/api/webauthn/login/options", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email }),
        });
        const data = await optionsRes.json();
        if (!data.available) {
          if (!cancelled) setMode("pin");
          return;
        }
        if (!cancelled) setMode("biometric");
        const response = await startAuthentication({ optionsJSON: data.options });
        const verifyRes = await fetch("/api/webauthn/login/verify", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email, response }),
        });
        const result = await verifyRes.json();
        if (!verifyRes.ok || result.error) throw new Error(result.error || "Could not unlock.");
        window.location.href = result.redirect;
      } catch {
        // A cancelled or failed biometric prompt isn't a real error to show — it's just "didn't work,
        // fall back to the PIN," which is exactly the quick/simple behavior asked for.
        if (!cancelled) setMode("pin");
      }
    };
    void tryBiometric();
    return () => {
      cancelled = true;
    };
  }, [email]);

  if (mode === "password") return <LoginForm />;

  return (
    <div className="card space-y-5">
      <p className="text-sm text-muted">
        Welcome back, <strong className="text-ink">{email}</strong>.
      </p>

      {mode === "checking" && <p className="text-sm text-muted">Checking for quick unlock&hellip;</p>}
      {mode === "biometric" && <p className="text-sm text-muted">Confirm with Face ID, Touch ID or your fingerprint&hellip;</p>}

      {mode === "pin" && (
        <form action={pinAction} className="space-y-4" noValidate>
          <input type="hidden" name="email" value={email} />
          <Msg text={pinState.error} />
          <div>
            <label htmlFor="pin" className={labelCls}>6-digit security PIN</label>
            <input id="pin" name="pin" inputMode="numeric" autoComplete="one-time-code" maxLength={6} required className={inputCls} autoFocus />
          </div>
          <button disabled={pinPending} className="btn btn-primary w-full">
            {pinPending ? "Working..." : "Unlock"}
          </button>
        </form>
      )}

      <button type="button" onClick={() => setMode("password")} className="block w-full text-center text-sm font-medium text-muted underline">
        Use my password instead
      </button>
    </div>
  );
}
