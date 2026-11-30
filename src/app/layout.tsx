import type { Metadata, Viewport } from "next";
import { Inter } from "next/font/google";
import "./globals.css";
import { Toaster } from "@/components/ui/sonner";
import { FloatingWhatsApp } from "@/components/layout/FloatingWhatsApp";

const inter = Inter({ subsets: ["latin"] });

export const viewport: Viewport = {
  themeColor: "#0284C7",
};

export const metadata: Metadata = {
  title: "Amategeko y'Umuhanda",
  description: "Uburyo Bwiza bwo Kwiga Amategeko y'Umuhanda mu Rwanda. Iga amategeko y'umuhanda, kora imyitozo, kandi utsinde ibizamini byo kubona uruhushya rwo gutwara ibinyabiziga (Provisoire).",
  manifest: "/manifest.json",
  icons: {
    icon: [
      { url: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { url: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
    apple: "/icons/apple-touch-icon.png",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="rw">
      <body className={`${inter.className} min-h-screen bg-background antialiased`}>
        {children}
        <FloatingWhatsApp />
        <Toaster />
      </body>
    </html>
  );
}
