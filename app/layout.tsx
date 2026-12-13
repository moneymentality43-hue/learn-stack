import type { Metadata, Viewport } from "next";
import {
  Literata,
  Merriweather,
  Inter,
  Atkinson_Hyperlegible,
  Plus_Jakarta_Sans,
} from "next/font/google";
import "./globals.css";

const literata = Literata({
  subsets: ["latin"],
  variable: "--font-literata",
  display: "swap",
});

const merriweather = Merriweather({
  subsets: ["latin"],
  weight: ["400", "700"],
  variable: "--font-merriweather",
  display: "swap",
});

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

const atkinson = Atkinson_Hyperlegible({
  subsets: ["latin"],
  weight: ["400", "700"],
  variable: "--font-atkinson",
  display: "swap",
});

const jakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["600", "700", "800"],
  variable: "--font-heading",
  display: "swap",
});

export const metadata: Metadata = {
  title: "ScrollNovel — Flow Learning",
  description: "Light-novel flow learning powered by DAGs and Web LLMs.",
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "ScrollNovel",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#F6F1E7" },
    { media: "(prefers-color-scheme: dark)", color: "#12141A" },
  ],
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${literata.variable} ${merriweather.variable} ${inter.variable} ${atkinson.variable} ${jakarta.variable} h-full antialiased`}
    >
      <body
        className="min-h-dvh flex flex-col"
        style={{ fontFamily: "var(--font-literata), Georgia, serif" }}
      >
        {children}
      </body>
    </html>
  );
}