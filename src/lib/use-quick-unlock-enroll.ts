"use client";

import { useEffect, useState } from "react";
import { startRegistration } from "@simplewebauthn/browser";

/** Shared enrollment flow for turning on Face ID/Touch ID/fingerprint quick-unlock on this device —
 * used both by the full panel in /account and the one-time nudge shown right after a new-device
 * password sign-in, so the actual WebAuthn round trip only lives in one place. */
export function useQuickUnlockEnroll(onDone?: () => void) {
  const [supported, setSupported] = useState(false);
  const [checked, setChecked] = useState(false);
  const [status, setStatus] = useState<{ error: string; ok?: string }>({ error: "" });
  const [working, setWorking] = useState(false);

  useEffect(() => {
    const check = async () => {
      const available =
        typeof window !== "undefined" &&
        !!window.PublicKeyCredential &&
        (await window.PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable?.().catch(() => false));
      setSupported(!!available);
      setChecked(true);
    };
    void check();
  }, []);

  const enroll = async () => {
    setWorking(true);
    setStatus({ error: "" });
    try {
      const optionsRes = await fetch("/api/webauthn/register/options", { method: "POST" });
      if (!optionsRes.ok) throw new Error("Could not start setup.");
      const optionsJSON = await optionsRes.json();
      const deviceLabel = /iphone|ipad/i.test(navigator.userAgent) ? "iPhone/iPad" : /android/i.test(navigator.userAgent) ? "Android device" : "This device";
      const response = await startRegistration({ optionsJSON });
      const verifyRes = await fetch("/api/webauthn/register/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ response, deviceLabel }),
      });
      const result = await verifyRes.json();
      if (!verifyRes.ok || result.error) throw new Error(result.error || "Could not finish setup.");
      setStatus({ error: "", ok: "Quick unlock is on for this device." });
      onDone?.();
    } catch (e) {
      setStatus({ error: e instanceof Error ? e.message : "That didn't work. Try again." });
    } finally {
      setWorking(false);
    }
  };

  return { supported, checked, status, working, enroll };
}
