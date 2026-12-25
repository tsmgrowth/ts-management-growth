import { ImageResponse } from "next/og";
import { AppIconMark, geistBlackFont } from "@/lib/app-icon";

// A larger (512x512) version of the same generated mark, used only in the web app manifest — Chrome's
// install prompt and splash screen want a bigger icon than the 256x256 favicon provides.
export async function GET() {
  const black = await geistBlackFont();
  return new ImageResponse(<AppIconMark px={512} radius={112} />, {
    width: 512,
    height: 512,
    fonts: [{ name: "GeistBlack", data: black, weight: 900, style: "normal" }],
  });
}
