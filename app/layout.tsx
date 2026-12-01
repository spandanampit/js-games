
import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Cyber Ninja | Neon District",
  description:
    "Play Cyber Ninja, a neon-soaked pixel-art platformer built with Next.js and Phaser.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
