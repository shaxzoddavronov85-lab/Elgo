import type { Metadata, Viewport } from "next";
import { Manrope } from "next/font/google";
import "./globals.css";

const manrope = Manrope({ subsets: ["latin", "cyrillic"], variable: "--font-manrope" });

export const metadata: Metadata = {
  title: "ELGO — Har doim yoningizda",
  description: "Restoranlardan ovqat buyurtma qilish va taksi.",
  manifest: "/manifest.json",
  icons: { icon: "/icon.svg", apple: "/icons/icon-192.png" },
  appleWebApp: { capable: true, title: "ELGO", statusBarStyle: "black-translucent" },
};
export const viewport: Viewport = { themeColor: "#030816", width: "device-width", initialScale: 1, viewportFit: "cover" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="uz" className={manrope.variable}>
      <body className="font-sans antialiased">{children}</body>
    </html>
  );
}
