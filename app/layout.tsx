import type { Metadata } from "next";
import { IBM_Plex_Mono, Jersey_20, Press_Start_2P } from "next/font/google";
import { ConvexClientProvider } from "./components/ConvexClientProvider";
import "./globals.css";

const display = Press_Start_2P({
  variable: "--font-press-start",
  weight: "400",
  subsets: ["latin"],
  display: "swap",
});

// All three families are under the SIL Open Font License 1.1 and are
// self-hosted by next/font at build time (no runtime request to Google).
// Jersey 20 ships one weight; globals.css turns off synthetic bold so the
// pixel shapes are never smeared, and evens out its small x-height.
const ui = Jersey_20({
  variable: "--font-ui",
  weight: "400",
  subsets: ["latin"],
  display: "swap",
});

const data = IBM_Plex_Mono({
  variable: "--font-data",
  weight: ["400", "500", "600"],
  subsets: ["latin"],
  display: "swap",
});

const SITE =
  process.env.VERCEL_PROJECT_PRODUCTION_URL != null
    ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
    : "http://localhost:3000";
const DESCRIPTION =
  "One punch through twelve workflow rounds. Find out what it really takes to stop the baddies trying to spoil the holidays.";

export const metadata: Metadata = {
  // Social cards need absolute image URLs.
  metadataBase: new URL(SITE),
  title: "Season's Beatings",
  description: DESCRIPTION,
  openGraph: {
    title: "Season's Beatings: Inngest's Most Difficult Holiday Punch",
    description: DESCRIPTION,
    siteName: "Season's Beatings",
    type: "website",
  },
  twitter: { card: "summary_large_image" },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${display.variable} ${ui.variable} ${data.variable} h-full`}
    >
      <body className="min-h-full flex flex-col text-snow">
        <ConvexClientProvider>{children}</ConvexClientProvider>
      </body>
    </html>
  );
}
