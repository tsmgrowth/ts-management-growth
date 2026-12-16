import type { MetadataRoute } from "next";
import { company } from "@/lib/site";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: company.brand,
    short_name: company.short,
    description: "Business administration support for Florida businesses. Not legal, tax or accounting advice.",
    start_url: "/",
    display: "standalone",
    background_color: "#050f26",
    theme_color: "#0a1f4d",
    icons: [{ src: "/icon", sizes: "256x256", type: "image/png", purpose: "any" }],
  };
}
