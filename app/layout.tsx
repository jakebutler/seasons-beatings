import type { Metadata } from "next";
import { Press_Start_2P, Source_Sans_3 } from "next/font/google";
import { ConvexClientProvider } from "./components/ConvexClientProvider";
import "./globals.css";

const display = Press_Start_2P({
  variable: "--font-press-start",
  weight: "400",
  subsets: ["latin"],
  display: "swap",
});

const body = Source_Sans_3({
  variable: "--font-body",
  subsets: ["latin"],
  display: "swap",
});

export const metadata: Metadata = {
  title: "Season's Beatings",
  description: "One punch through twelve workflow rounds, delivered as a hug.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${display.variable} ${body.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col text-snow">
        <ConvexClientProvider>{children}</ConvexClientProvider>
      </body>
    </html>
  );
}
