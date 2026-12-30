import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Red to Green: Secret Santa for code",
  description: "One bug you wish was gone. A test that was red must turn green. No proof, no gift.",
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
