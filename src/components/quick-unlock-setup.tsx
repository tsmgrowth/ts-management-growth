"use client";

import { useEffect, useState } from "react";
import { startRegistration } from "@simplewebauthn/browser";
import { ActionButton, Msg } from "./admin-forms";
import { removeDeviceCredential } from "@/app/account/actions";

type DeviceRow = { id: string; device_label: string | null; created_at: string; last_used_at: string | null };

/** Lets someone turn on Face ID/Touch ID/fingerprint quick-unlock for THIS device, and see/remove devices
 * they've enrolled before. This never replaces the password — it's only ever an optional, faster way to
 * re-enter an account on a device that already proved itself with a real password sign-in. */
export function QuickUnlockSetup({ devices }: { devices: DeviceRow[] }) {
  const [supported, setSupported] = useState(false);
  const [status, setStatus] = useState<{ error: string; ok?: string }>({ error: "" });
  const [working, setWorking] = useState(false);

  useEffect(() => {
    const check = async () => {
      const available =
        typeof window !== "undefined" &&
        !!window.PublicKeyCredential &&
        (await window.PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable?.().catch(() => false));
      setSupported(!!available);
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
      const response = await startRegistration({ optionsJSON });
      const deviceLabel = /iphone|ipad/i.test(navigator.userAgent) ? "iPhone/iPad" : /android/i.test(navigator.userAgent) ? "Android device" : "This device";
      const verifyRes = await fetch("/api/webauthn/register/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ response, deviceLabel }),
      });
      const result = await verifyRes.json();
      if (!verifyRes.ok || result.error) throw new Error(result.error || "Could not finish setup.");
      setStatus({ error: "", ok: "Quick unlock is on for this device." });
      window.location.reload();
    } catch (e) {
      setStatus({ error: e instanceof Error ? e.message : "That didn't work. Try again." });
    } finally {
      setWorking(false);
    }
  };

  return (
    <div className="card space-y-4">
      <h2 className="text-xl font-semibold">Quick unlock</h2>
      <p className="text-sm text-muted">
        Use Face ID, Touch ID or your device&rsquo;s fingerprint sensor to get back in quickly on a device you already signed into with
        your password. Your password is still required the first time, and your 6-digit security PIN still works as a fallback if quick
        unlock isn&rsquo;t available.
      </p>
      <Msg text={status.error} ok={status.ok} />

      {supported ? (
        <button onClick={enroll} disabled={working} className="btn btn-primary">
          {working ? "Setting up..." : "Enable quick unlock on this device"}
        </button>
      ) : (
        <p className="text-sm text-muted">This device/browser doesn&rsquo;t support Face ID, Touch ID or fingerprint unlock.</p>
      )}

      {devices.length > 0 && (
        <div className="border-t border-line pt-4">
          <h3 className="text-sm font-semibold text-ink">Devices with quick unlock on</h3>
          <ul className="mt-2 space-y-2">
            {devices.map((d) => (
              <li key={d.id} className="flex items-center justify-between gap-3 text-sm">
                <span className="text-ink">
                  {d.device_label ?? "A device"}
                  <span className="text-muted"> &middot; added {new Date(d.created_at).toLocaleDateString("en-US", { timeZone: "America/New_York" })}</span>
                </span>
                <ActionButton action={removeDeviceCredential.bind(null, d.id)} label="Remove" className="text-sm text-red-700 underline" />
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
