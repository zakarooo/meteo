import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { Toaster } from "@/components/ui/toaster";
import { SITE_DESCRIPTION, SITE_NAME, SITE_URL } from "@/lib/site";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

const DEFAULT_TITLE = "Météo Orpin — Analyse Météorologique";

// Tracker first-party Zak Digital HQ — chargé uniquement si l'URL du cockpit est configurée.
// En local : NEXT_PUBLIC_ZDZHQ_URL=http://localhost:3000 ; en production : URL HTTPS publique du cockpit.
const ZDHQ_URL = process.env.NEXT_PUBLIC_ZDZHQ_URL?.replace(/\/$/, "");
const ZDHQ_TRACKER_KEY = "zdh_ee82c980ebe5d477e76a7124";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: DEFAULT_TITLE,
    template: `%s · ${SITE_NAME}`,
  },
  description: SITE_DESCRIPTION,
  applicationName: SITE_NAME,
  keywords: [
    "Météo",
    "Analyse météorologique",
    "Données historiques",
    "Prévisions",
    "Open-Meteo",
    "Visualisation de données",
    "Data Science",
  ],
  authors: [{ name: SITE_NAME }],
  alternates: { canonical: "/" },
  icons: {
    icon: [{ url: "/favicon.svg", type: "image/svg+xml" }],
    shortcut: ["/favicon.svg"],
  },
  openGraph: {
    type: "website",
    locale: "fr_FR",
    url: "/",
    siteName: SITE_NAME,
    title: DEFAULT_TITLE,
    description: SITE_DESCRIPTION,
  },
  twitter: {
    card: "summary_large_image",
    title: DEFAULT_TITLE,
    description: SITE_DESCRIPTION,
  },
  verification: {
    google: "iP697I0wsaDjEbumvkdY6J00yHqgto-X1fhO6jrzRnA",
  },
};

export const viewport: Viewport = {
  colorScheme: "dark",
  themeColor: "#070b14",
};

const webApplicationJsonLd = {
  "@context": "https://schema.org",
  "@type": "WebApplication",
  name: SITE_NAME,
  url: SITE_URL,
  description: SITE_DESCRIPTION,
  applicationCategory: "WeatherApplication",
  operatingSystem: "Web",
  inLanguage: "fr-FR",
  browserRequirements: "Requires JavaScript. Requires HTML5.",
  publisher: { "@type": "Organization", name: SITE_NAME, url: SITE_URL },
};

const webSiteJsonLd = {
  "@context": "https://schema.org",
  "@type": "WebSite",
  name: SITE_NAME,
  url: SITE_URL,
  description: SITE_DESCRIPTION,
  inLanguage: "fr-FR",
  publisher: { "@type": "Organization", name: SITE_NAME, url: SITE_URL },
};

function serializeJsonLd(data: unknown) {
  return JSON.stringify(data).replace(/</g, "\\u003c");
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="fr" className="dark" suppressHydrationWarning>
      <body className={`${geistSans.variable} ${geistMono.variable} antialiased`}>
        {ZDHQ_URL ? <script defer src={`${ZDHQ_URL}/tracker.js`} data-site={ZDHQ_TRACKER_KEY} /> : null}
        {children}
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: serializeJsonLd(webApplicationJsonLd) }} />
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: serializeJsonLd(webSiteJsonLd) }} />
        <Toaster />
      </body>
    </html>
  );
}
