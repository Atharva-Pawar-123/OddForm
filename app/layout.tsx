import type { Metadata } from "next";
import { Space_Grotesk, Inter } from "next/font/google";
import { headers } from "next/headers";
import Script from "next/script";
import { BRAND_CONFIG } from "@/config/brand";
import "./globals.css";

const spaceGrotesk = Space_Grotesk({
  subsets: ["latin"],
  variable: "--font-space-grotesk",
  display: "swap",
});

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

export const metadata: Metadata = {
  title: `${BRAND_CONFIG.name} — ${BRAND_CONFIG.tagline}`,
  description: "Single-brand D2C print-on-garment storefront (local development baseline).",
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const nonce = (await headers()).get("x-nonce") ?? undefined;
  const themeInitScript = `(function(){try{var t=localStorage.getItem('theme');var d=window.matchMedia('(prefers-color-scheme: dark)').matches;if(t==='dark'||(!t&&d)){document.documentElement.classList.add('dark');}}catch(e){}})();`;

  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${spaceGrotesk.variable} ${inter.variable}`}
    >
      <body className="min-h-screen font-sans antialiased selection:bg-[var(--accent)] selection:text-[var(--accent-fg)]">
        <Script
          id="theme-init"
          strategy="beforeInteractive"
          nonce={nonce}
        >
          {themeInitScript}
        </Script>
        {children}
      </body>
    </html>
  );
}
