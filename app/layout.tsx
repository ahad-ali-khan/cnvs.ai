import type { Metadata } from "next";
import { Geist, Geist_Mono, Playfair_Display, Inter, VT323 } from "next/font/google";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

const vt323 = VT323({
  variable: "--font-vt323",
  weight: "400",
  subsets: ["latin"],
});

const playfair = Playfair_Display({
  variable: "--font-serif",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
});

const inter = Inter({
  variable: "--font-sans",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "CNVS AI",
  description: "Engineered for luxury.",
};

import { ThemeProvider } from "./theme-provider";
import { ToastProvider } from "@/components/ui/use-toast";
import { Navigation } from "@/components/Navigation";
import { GlobalBackground } from "@/components/GlobalBackground";

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body
        className={`${geistSans.variable} ${geistMono.variable} ${vt323.variable} ${playfair.variable} ${inter.variable} antialiased font-sans`}
        suppressHydrationWarning
      >
        <ThemeProvider defaultTheme="light" storageKey="cnvs-ai-theme">
          <ToastProvider>
            <GlobalBackground />
            <Navigation />
            {children}
          </ToastProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
