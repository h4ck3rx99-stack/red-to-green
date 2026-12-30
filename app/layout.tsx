import type { Metadata, Viewport } from "next";
import { IBM_Plex_Mono, Schibsted_Grotesk, Young_Serif } from "next/font/google";
import "./globals.css";

const serif = Young_Serif({ weight: "400", subsets: ["latin"], variable: "--font-young" });
const sans = Schibsted_Grotesk({ subsets: ["latin"], variable: "--font-schibsted" });
const mono = IBM_Plex_Mono({ weight: ["400", "600"], subsets: ["latin"], variable: "--font-plex" });

export const metadata: Metadata = {
  title: "Red to Green: Secret Santa for code",
  description: "One bug you wish was gone. A test that was red must turn green. No proof, no gift.",
  icons: `data:image/svg+xml,${encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><rect x="2" y="4" width="28" height="25" rx="2" fill="#c19a6b"/><path d="M14 4h4v25h-4zM2 13h28v4H2z" fill="#f6efe0"/><path d="M16 14C10 5 5 8 7 12s6 3 9 2c3 1 7 2 9-2s-3-7-9 2z" fill="#1d1a16"/></svg>',
  )}`,
};

export const viewport: Viewport = { themeColor: "#fbf8f1" };

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${serif.variable} ${sans.variable} ${mono.variable}`}>
      <body>{children}</body>
    </html>
  );
}
