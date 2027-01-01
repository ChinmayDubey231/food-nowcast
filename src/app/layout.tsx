import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import { Analytics } from "@vercel/analytics/next";
import { ThemeProvider } from "next-themes";

import "./globals.css";
import { SiteHeader, type DataTag } from "@/components/site/site-header";
import { SiteFooter } from "@/components/site/site-footer";
import { site } from "@/data/site";
import { pipelineData } from "@/lib/pipeline/load";
import { dataMode } from "@/lib/pipeline/mode";

// Work Sans (variable, 100–900), bundled in the repo so builds don't depend on Google Fonts.
const workSans = localFont({
  src: "../fonts/work-sans-latin-wght-normal.woff2",
  variable: "--font-work-sans",
  weight: "100 900",
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL(site.url),
  title: {
    default: "FoodPulse: India's food inflation, nowcast daily",
    template: "%s | FoodPulse",
  },
  description: site.description,
  manifest: "/site.webmanifest",
  icons: { apple: "/apple-touch-icon.png" },
  openGraph: {
    type: "website",
    siteName: site.name,
    title: "FoodPulse: India's food inflation, nowcast daily",
    description: site.description,
    images: [{ url: "/og-image.jpg", width: 1200, height: 630, alt: "FoodPulse" }],
  },
  twitter: { card: "summary_large_image", images: ["/og-image.jpg"] },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#eef1ec" },
    { media: "(prefers-color-scheme: dark)", color: "#0d1511" },
  ],
};

/** The header's tag: Sample with the sample files, Practice with practice nowcasts, none with live data. */
function dataTag(): DataTag {
  if (dataMode() === "sample") return "sample";
  return pipelineData().practice ? "practice" : null;
}

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en-IN" suppressHydrationWarning>
      <body className={`${workSans.variable} antialiased`}>
        <ThemeProvider attribute="class" defaultTheme="system" enableSystem storageKey="fp-theme" disableTransitionOnChange>
          <a
            href="#main"
            className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-50 focus:rounded-full focus:bg-card focus:px-4 focus:py-2"
          >
            Skip to content
          </a>
          <div className="flex min-h-screen w-full flex-col items-center gap-4 bg-default-background px-8 py-5 mobile:gap-3 mobile:px-3 mobile:py-3">
            <SiteHeader tag={dataTag()} />
            <main id="main" className="flex w-full flex-col items-center gap-4 mobile:gap-3">
              {children}
            </main>
            <SiteFooter />
          </div>
        </ThemeProvider>
        <Analytics />
      </body>
    </html>
  );
}
