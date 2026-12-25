import { ImageResponse } from "next/og";
import { AppIconMark, geistBlackFont } from "@/lib/app-icon";

// Apple touch icon. Same mark as icon.tsx, radius 0 since iOS applies its own corner mask.
export const size = { width: 180, height: 180 };
export const contentType = "image/png";

export default async function AppleIcon() {
  const black = await geistBlackFont();
  return new ImageResponse(<AppIconMark px={180} radius={0} />, {
    ...size,
    fonts: [{ name: "GeistBlack", data: black, weight: 900, style: "normal" }],
  });
}
