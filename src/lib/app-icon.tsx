import type { CSSProperties } from "react";

/** The shared "TSM" glass-orb mark used for the favicon, apple touch icon, and 512px PWA icon alike —
 * one source of truth so the three can never drift out of sync with each other. A navy glass orb with
 * a reflective highlight sweep, a gold orbit ring with a lit satellite dot, and an embossed monogram —
 * built entirely from gradients/shadows (the CSS subset `next/og`'s renderer supports), no image file.
 * `radius` is passed separately since the apple touch icon wants 0 (iOS applies its own corner mask)
 * while the favicon and the PWA icon want a rounded squircle. */
export function AppIconMark({ px, radius }: { px: number; radius: number }) {
  const g = (n: number) => Math.round(px * n);
  const abs: CSSProperties = { position: "absolute", display: "flex" };
  const monoStyle: CSSProperties = {
    fontFamily: "GeistBlack",
    fontWeight: 900,
    fontSize: g(0.225),
    letterSpacing: -g(0.012),
  };
  return (
    <div
      style={{
        width: "100%",
        height: "100%",
        position: "relative",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        borderRadius: radius,
        overflow: "hidden",
        backgroundImage: "linear-gradient(150deg, #16397e 0%, #0a1f4d 42%, #040c20 100%)",
        boxShadow: "0 40px 80px -20px rgba(5,15,38,0.65)",
      }}
    >
      {/* deep gold glow, bottom-right — the "lit from inside" depth cue */}
      <div
        style={{
          ...abs,
          width: g(1.0),
          height: g(1.0),
          right: -g(0.38),
          bottom: -g(0.38),
          borderRadius: 9999,
          backgroundImage: "radial-gradient(circle, rgba(201,162,75,0.6) 0%, rgba(201,162,75,0.0) 62%)",
        }}
      />
      {/* cyan rim glow, top-left — cool/warm contrast for depth */}
      <div
        style={{
          ...abs,
          width: g(0.85),
          height: g(0.85),
          left: -g(0.32),
          top: -g(0.32),
          borderRadius: 9999,
          backgroundImage: "radial-gradient(circle, rgba(56,189,248,0.35) 0%, rgba(56,189,248,0) 58%)",
        }}
      />
      {/* diagonal light beam, like a glass dome catching a light source */}
      <div
        style={{
          ...abs,
          width: g(1.8),
          height: g(0.5),
          left: -g(0.4),
          top: g(0.02),
          transform: "rotate(-28deg)",
          backgroundImage: "linear-gradient(180deg, rgba(255,255,255,0.22) 0%, rgba(255,255,255,0) 100%)",
        }}
      />
      {/* orbit ring with a lit satellite dot */}
      <div style={{ ...abs, width: g(0.68), height: g(0.68), right: -g(0.1), bottom: -g(0.22), transform: "rotate(-20deg)" }}>
        <div
          style={{
            ...abs,
            inset: 0,
            borderRadius: 9999,
            border: `${Math.max(1, g(0.012))}px solid rgba(236,205,130,0.65)`,
          }}
        />
        <div
          style={{
            ...abs,
            width: g(0.06),
            height: g(0.06),
            borderRadius: 9999,
            top: g(0.08),
            left: -g(0.03),
            backgroundImage: "linear-gradient(160deg, #fdf3d6 0%, #eccd82 55%, #c9a24b 100%)",
            boxShadow: "0 0 24px 6px rgba(236,205,130,0.9)",
          }}
        />
      </div>
      {/* glass highlight dome across the top */}
      <div
        style={{
          ...abs,
          top: 0,
          left: 0,
          right: 0,
          height: "48%",
          backgroundImage: "linear-gradient(180deg, rgba(255,255,255,0.32) 0%, rgba(255,255,255,0.05) 68%, rgba(255,255,255,0) 100%)",
        }}
      />
      {/* embossed shadow copy of the monogram, offset slightly, for a subtle carved/3D look */}
      <div style={{ ...abs, ...monoStyle, transform: `translate(${g(0.012)}px, ${g(0.02)}px)`, color: "rgba(0,0,0,0.4)" }}>TSM</div>
      {/* main monogram: TS white, M in a gold gradient */}
      <div style={{ ...abs, alignItems: "baseline" }}>
        <span style={{ display: "flex", ...monoStyle, color: "#ffffff" }}>TS</span>
        <span
          style={{
            display: "flex",
            ...monoStyle,
            backgroundImage: "linear-gradient(160deg, #f8e6b8 0%, #c9a24b 45%, #8a6a24 100%)",
            backgroundClip: "text",
            color: "transparent",
          }}
        >
          M
        </span>
      </div>
      {/* thin gold rule beneath the mark */}
      <div
        style={{
          ...abs,
          bottom: g(0.165),
          width: g(0.3),
          height: Math.max(2, g(0.006)),
          backgroundImage: "linear-gradient(90deg, rgba(201,162,75,0) 0%, rgba(236,205,130,0.95) 50%, rgba(201,162,75,0) 100%)",
        }}
      />
      {/* inner bevel border */}
      <div style={{ ...abs, inset: 0, borderRadius: radius, border: "2px solid rgba(255,255,255,0.16)" }} />
    </div>
  );
}

export async function geistBlackFont() {
  const { readFile } = await import("node:fs/promises");
  const { join } = await import("node:path");
  return readFile(join(process.cwd(), "node_modules/geist/dist/fonts/geist-sans/Geist-Black.ttf"));
}
