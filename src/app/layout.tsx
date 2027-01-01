import type { Metadata, Viewport } from "next";
import { Fraunces, Oswald, Plus_Jakarta_Sans, Space_Mono } from "next/font/google";
import "./globals.css";

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  variable: "--font-sans",
  display: "swap",
});

const oswald = Oswald({
  subsets: ["latin"],
  weight: ["500", "600", "700"],
  variable: "--font-cond",
  display: "swap",
});

const fraunces = Fraunces({
  subsets: ["latin"],
  variable: "--font-display",
  display: "swap",
});

const spaceMono = Space_Mono({
  subsets: ["latin"],
  weight: ["400", "700"],
  variable: "--font-mono",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Fotobooth LDR — Foto Bareng Walau Berjauhan",
  description:
    "Web fotobooth privat untuk dua orang yang berjauhan. Foto bersamaan langsung dari HP, tanpa akun, tanpa menyimpan foto di server.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#FAF6F0",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="id"
      className={`${plusJakarta.variable} ${oswald.variable} ${fraunces.variable} ${spaceMono.variable}`}
    >
      <body className="antialiased selection:bg-[#f2ded5] selection:text-[#1f1c1a]">
        {children}
      </body>
    </html>
  );
}
