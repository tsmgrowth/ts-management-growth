import { NextResponse } from "next/server";

// A tiny, always-fresh endpoint the installed app polls to notice a new deploy. Vercel auto-sets
// VERCEL_GIT_COMMIT_SHA at build time for every deployment on every push — no env var to configure —
// so this value changes on literally every merge to main, whether or not the change touched any of the
// PWA/service-worker files themselves. `no-store` keeps this from ever being cached by the browser,
// a CDN edge, or Vercel's own data cache, so a poll always reflects whatever is live right now.
export async function GET() {
  const build = process.env.VERCEL_GIT_COMMIT_SHA || process.env.VERCEL_DEPLOYMENT_ID || "dev";
  return NextResponse.json({ build }, { headers: { "Cache-Control": "no-store" } });
}
