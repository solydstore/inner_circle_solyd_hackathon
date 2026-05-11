import type { Metadata } from "next";
import { Geist } from "next/font/google";
import "./globals.css";
import { LangProvider } from "@/i18n";

const geist = Geist({
  subsets: ["latin"],
  variable: "--font-geist",
});

export const metadata: Metadata = {
  title: "SOLYD Inner Circle",
  description: "Claim your on-chain Soulbound collectibles. Sign in with your Shopify account to manage your wallet and mint SBTs.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={geist.variable}>
      <body className="antialiased">
        <script id="ze-snippet" src="https://static.zdassets.com/ekr/snippet.js?key=afbc83fb-7746-4f24-8dd1-c4c52d71cbd6"> </script>
        <LangProvider>
          {children}
        </LangProvider>
      </body>
    </html>
  );
}