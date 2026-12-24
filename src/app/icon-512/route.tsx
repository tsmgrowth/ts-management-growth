import { ImageResponse } from "next/og";
import { readFile } from "node:fs/promises";
import { join } from "node:path";

// A larger (512x512) version of the same generated mark, used only in the web app manifest — Chrome's
// install prompt and splash screen want a bigger icon than the 256x256 favicon provides.
export async function GET() {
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
          borderRadius: 112,
        }}
      >
        <div style={{ display: "flex", fontFamily: "Geist", fontWeight: 700, fontSize: 224, letterSpacing: -12 }}>
          <span style={{ color: "#ffffff" }}>TS</span>
          <span style={{ color: "#eccd82" }}>M</span>
        </div>
      </div>
    ),
    { width: 512, height: 512, fonts: [{ name: "Geist", data: bold, weight: 700, style: "normal" }] }
  );
}
