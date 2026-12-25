// Routes that are "the app" rather than the public marketing site: signing in, the installed PWA's
// start_url, and every signed-in portal. These get their own dedicated nav (AdminNav/WorkerNav/PortalNav,
// or just the sign-in form itself) and should never also carry the full marketing header/footer/consult
// CTA on top — that pushed the actual sign-in form below the fold on a phone and overlapped it with a
// floating button, which is what this list exists to fix.
const APP_ROUTE_PREFIXES = ["/login", "/admin", "/workspace", "/portal", "/account", "/activate", "/reset-password", "/forgot-password"];

export function isAppRoute(path: string | null): boolean {
  if (!path) return false;
  return APP_ROUTE_PREFIXES.some((p) => path === p || path.startsWith(`${p}/`));
}
