import type { Metadata, Viewport } from "next";
import { GeistSans } from "geist/font/sans";
import { Cinzel, Playfair_Display } from "next/font/google";
import "./globals.css";
import { Header } from "@/components/header";
import { Footer } from "@/components/footer";
import { MobileCta } from "@/components/mobile-cta";
import { AppUpdater } from "@/components/app-updater";
import { company, launch } from "@/lib/site";

// Display fonts used only for the brand mark (logo). Body copy stays on Geist for readability.
const cinzel = Cinzel({ subsets: ["latin"], weight: ["700", "900"], variable: "--font-cinzel" });
const playfair = Playfair_Display({ subsets: ["latin"], weight: ["700"], style: ["italic"], variable: "--font-playfair" });

const title = `${company.short} | Business Administration Support`;
const ogImage = { url: "/og.jpg", width: 1200, height: 630, alt: `${company.brand}: ${company.tagline.toLowerCase()}` };
const description =
  "Administrative support for business formation, filings, EIN assistance, records organization and more. Not legal, tax or accounting advice.";

export const metadata: Metadata = {
  metadataBase: new URL(company.siteUrl),
  applicationName: company.brand,
  title: { default: title, template: `%s | ${company.short}` },
  description,
  openGraph: { type: "website", siteName: company.brand, title, description, locale: "en_US", url: "/", images: [ogImage] },
  twitter: { card: "summary_large_image", title, description, images: [ogImage.url] },
  // Keep the site out of search results until launch approval. Flip to index: true at launch.
  robots: launch.indexable ? { index: true, follow: true } : { index: false, follow: false },
};

export const viewport: Viewport = { themeColor: "#0a1f4d" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${GeistSans.variable} ${cinzel.variable} ${playfair.variable} h-full`}>
      <body className="flex min-h-full flex-col pb-20 sm:pb-0">
        <a href="#main" className="sr-only rounded-full bg-white px-4 py-2 font-semibold text-ink focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50">
          Skip to main content
        </a>
        <Header />
        <main id="main" className="flex-1">{children}</main>
        <Footer />
        <MobileCta />
        <AppUpdater buildId={process.env.VERCEL_GIT_COMMIT_SHA || process.env.VERCEL_DEPLOYMENT_ID || "dev"} />
      </body>
    </html>
  );
}
