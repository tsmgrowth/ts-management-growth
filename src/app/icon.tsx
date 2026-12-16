import { ImageResponse } from "next/og";
import { readFile } from "node:fs/promises";
import { join } from "node:path";

// Generated favicon: a navy rounded-square badge with the "TSM" monogram, M in gold.
// Code-based (no binary image file) so it always matches the brand mark used on the site.
export const size = { width: 256, height: 256 };
export const contentType = "image/png";

export default async function Icon() {
  const bold = await readFile(join(process.cwd(), "node_modules/geist/dist/fonts/geist-sans/Geist-Bold.ttf"));
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          backgroundImage: "linear-gradient(135deg, #0a1f4d 0%, #050f26 100%)",
          borderRadius: 56,
        }}
      >
        <div style={{ display: "flex", fontFamily: "Geist", fontWeight: 700, fontSize: 112, letterSpacing: -6 }}>
          <span style={{ color: "#ffffff" }}>TS</span>
          <span style={{ color: "#eccd82" }}>M</span>
        </div>
      </div>
    ),
    { ...size, fonts: [{ name: "Geist", data: bold, weight: 700, style: "normal" }] },
  );
}
