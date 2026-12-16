import Link from "next/link";

// The brand mark: "TSM" set as one engraved monogram (the M picked out in a gold gradient),
// a thin gold rule, then "Growth" in an italic serif. CSS-only — no image file, so it always
// renders crisp, inherits the site's real fonts and colors, and needs no separate logo asset.
export function Logo({ light = false }: { light?: boolean }) {
  return (
    <Link href="/" className="group flex items-center gap-3" aria-label="TS Management Growth, home">
      <span className={`brandmark text-[1.7rem] ${light ? "text-white" : "text-ink"}`}>
        TS<span className="m">M</span>
      </span>
      <span aria-hidden="true" className={`h-7 w-px ${light ? "bg-gold/70" : "bg-gold"}`} />
      <span className="flex flex-col leading-none">
        <span className={`brandword text-[1.2rem] ${light ? "text-white" : "text-ink"}`}>Growth</span>
        <span className={`mt-1.5 text-[0.6rem] font-semibold uppercase tracking-[0.24em] ${light ? "text-gold-light" : "text-brand-700"}`}>
          Business Administrative Support
        </span>
      </span>
    </Link>
  );
}

// A compact version of the mark (no "Growth" word) for tight spaces, e.g. the admin nav.
export function LogoMark({ light = false }: { light?: boolean }) {
  return (
    <span className={`brandmark text-xl ${light ? "text-white" : "text-ink"}`}>
      TS<span className="m">M</span>
    </span>
  );
}
