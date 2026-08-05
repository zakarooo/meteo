import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { Toaster } from "@/components/ui/toaster";
import { ThemeProvider } from "@/components/theme-provider";
import { LenisProvider } from "@/components/scroll/LenisProvider";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Data Sense Pro — Analyse Météorologique & Data Science",
  description:
    "Plateforme d'analyse de données météorologiques : données historiques, prévisions avancées, fan charts de confiance et génération de rapports.",
  keywords: [
    "Météo",
    "Madagascar",
    "Data Science",
    "Analyse météorologique",
    "Prévisions",
    "Open-Meteo",
    "Visualisation de données",
  ],
  authors: [{ name: "Data Sense Pro" }],
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="fr" suppressHydrationWarning>
      <body
        className={`${geistSans.variable} ${geistMono.variable} antialiased bg-background text-foreground`}
      >
        <ThemeProvider
          attribute="class"
          defaultTheme="system"
          enableSystem
          disableTransitionOnChange
        >
          <LenisProvider>{children}</LenisProvider>
        </ThemeProvider>
        <Toaster />
      </body>
    </html>
  );
}
