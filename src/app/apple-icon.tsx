import { ImageResponse } from "next/og";
import { readFile } from "node:fs/promises";
import { join } from "node:path";

// Apple touch icon. Same mark as icon.tsx, solid background (iOS applies its own corner mask).
export const size = { width: 180, height: 180 };
export const contentType = "image/png";

export default async function AppleIcon() {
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
        }}
      >
        <div style={{ display: "flex", fontFamily: "Geist", fontWeight: 700, fontSize: 78, letterSpacing: -4 }}>
          <span style={{ color: "#ffffff" }}>TS</span>
          <span style={{ color: "#eccd82" }}>M</span>
        </div>
      </div>
    ),
    { ...size, fonts: [{ name: "Geist", data: bold, weight: 700, style: "normal" }] },
  );
}
