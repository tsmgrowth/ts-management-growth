"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import QRCode from "qrcode";
import { company } from "@/lib/site";
import { Qr, Close } from "./icons";

/** A persistent "Share" tab, the same idea as Cash App's or TikTok's profile QR code: anyone who has
 * the app open (even on the sign-in screen, before logging in at all) can show a scannable code for
 * the public website in two taps, with no need to find a browser share button or read a URL out loud.
 * The code always points at the public marketing site (`company.siteUrl`), never anything account- or
 * session-specific, so it's safe to show before authentication and safe for the viewer to scan with any
 * phone. Rendered client-side onto a canvas rather than fetched from a server, so it needs no network
 * call and no API route. */
export function ShareQr() {
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const url = company.siteUrl;
  const display = url.replace(/^https?:\/\//, "").replace(/\/$/, "");

  useEffect(() => {
    if (!open || !canvasRef.current) return;
    // Error-correction level H (the highest) tolerates up to ~30% of the code being obscured, which is
    // what makes it safe to lay the small "TSM" roundel over the middle without breaking scannability.
    QRCode.toCanvas(canvasRef.current, url, {
      width: 256,
      margin: 2,
      errorCorrectionLevel: "H",
      color: { dark: "#0a1f4d", light: "#ffffff" },
    }).catch(() => {
      // Canvas generation failing (e.g. no canvas support) just means the modal shows no code — the
      // plain-text URL and copy button below still work either way.
    });
  }, [open, url]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  const copyLink = useCallback(() => {
    navigator.clipboard
      .writeText(url)
      .then(() => {
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
      })
      .catch(() => {
        // Clipboard access blocked — the URL is already shown as plain, selectable text below.
      });
  }, [url]);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="flex w-full items-center justify-center gap-2 rounded-full border border-line bg-white px-5 py-2.5 text-sm font-semibold text-brand-700 shadow-sm transition hover:border-brand-600 hover:text-brand-600"
      >
        <Qr className="h-4 w-4" />
        Share this business
      </button>

      {open && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Share TS Management Growth"
          className="fixed inset-0 z-50 flex items-center justify-center bg-ink/60 p-4"
          onClick={() => setOpen(false)}
        >
          <div className="w-full max-w-sm rounded-3xl bg-white p-6 text-center shadow-xl" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between">
              <span className="brandmark text-lg text-ink">
                TS<span className="m">M</span>
              </span>
              <button type="button" onClick={() => setOpen(false)} aria-label="Close" className="rounded-full p-1 text-muted hover:text-ink">
                <Close className="h-5 w-5" />
              </button>
            </div>
            <p className="mt-1 text-sm text-muted">Scan to visit TS Management Growth</p>
            <div className="relative mx-auto mt-5 flex h-[272px] w-[272px] items-center justify-center rounded-2xl border border-line bg-white p-2">
              <canvas ref={canvasRef} width={256} height={256} className="h-full w-full" />
              <span className="pointer-events-none absolute flex h-11 w-11 items-center justify-center rounded-full border-[3px] border-white bg-brand-700 text-[0.6rem] font-bold tracking-wide text-white shadow">
                TSM
              </span>
            </div>
            <p className="mt-4 break-all text-xs text-muted">{display}</p>
            <button type="button" onClick={copyLink} className="btn btn-ghost mt-3 w-full !text-sm">
              {copied ? "Link copied" : "Copy link"}
            </button>
          </div>
        </div>
      )}
    </>
  );
}
