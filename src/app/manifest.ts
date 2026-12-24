import type { MetadataRoute } from "next";
import { company } from "@/lib/site";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: company.brand,
    short_name: company.short,
    description: "Business administration support for Florida businesses. Not legal, tax or accounting advice.",
    // /login is the one entry point that already knows what to do with whoever opens it: signed-in
    // admin/employee/client accounts are redirected straight to their own portal, and anyone else sees
    // the sign-in form. That makes a single installed app automatically "be" the right portal for
    // whoever's device it's on, with no extra code needed here.
    start_url: "/login",
    display: "standalone",
    background_color: "#050f26",
    theme_color: "#0a1f4d",
    icons: [
      { src: "/icon", sizes: "256x256", type: "image/png", purpose: "any" },
      { src: "/icon-512", sizes: "512x512", type: "image/png", purpose: "any" },
    ],
  };
}
