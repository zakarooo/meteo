/** URL publique du site (surchargeable via NEXT_PUBLIC_SITE_URL). */
export const SITE_URL = (
  process.env.NEXT_PUBLIC_SITE_URL ?? "https://meteo-orpin.vercel.app"
).replace(/\/$/, "");

export const SITE_NAME = "Data Sense Pro";

export const SITE_DESCRIPTION =
  "Poste d'analyse météorologique : séries historiques Open-Meteo, statistiques descriptives, prévisions à 10 jours, cartographie, anomalies statistiques et rapports exportables.";
