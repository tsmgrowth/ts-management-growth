import { ImageResponse } from "next/og";
import { AppIconMark, geistBlackFont } from "@/lib/app-icon";

// Generated favicon: the navy/gold "TSM" glass-orb mark (see src/lib/app-icon.tsx for the full design).
// Code-based (no binary image file) so it always matches the brand mark used on the site.
export const size = { width: 256, height: 256 };
export const contentType = "image/png";

export default async function Icon() {
  const black = await geistBlackFont();
  return new ImageResponse(<AppIconMark px={256} radius={56} />, {
    ...size,
    fonts: [{ name: "GeistBlack", data: black, weight: 900, style: "normal" }],
  });
}
