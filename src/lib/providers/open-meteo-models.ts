/**
 * Métadonnées des modèles météorologiques exposés par Open-Meteo (API Forecast
 * `models=`). Sources vérifiées le 28/12/2026 :
 * - https://open-meteo.com/en/docs (tableau « Weather models »)
 * - tests réseau : GET /v1/forecast?models=ecmwf_ifs025,icon_seamless,...
 * Fichier partagé serveur/client : aucune dépendance serveur.
 */
export interface WeatherModelInfo {
  /** Identifiant du modèle dans l'API Open-Meteo (`models=`) */
  id: string
  label: string
  /** Fournisseur national du modèle */
  provider: string
  /** Résolution horizontale indiquée par Open-Meteo */
  resolutionKm: string
  /** Horizon de prévision indiqué par Open-Meteo */
  horizon: string
  /** Fréquence de mise à jour indiquée par Open-Meteo */
  updateFrequency: string
  /** Couleur d'affichage (graphiques) */
  color: string
}

export const OPEN_METEO_MODELS: WeatherModelInfo[] = [
  {
    id: "ecmwf_ifs025",
    label: "ECMWF IFS",
    provider: "ECMWF (Union européenne)",
    resolutionKm: "9–25 km",
    horizon: "15 jours",
    updateFrequency: "Toutes les 6 h",
    color: "#22d3ee",
  },
  {
    id: "icon_seamless",
    label: "DWD ICON",
    provider: "Deutscher Wetterdienst (Allemagne)",
    resolutionKm: "2,1–13 km",
    horizon: "7,5 jours",
    updateFrequency: "Toutes les 1–6 h",
    color: "#f59e0b",
  },
  {
    id: "gfs_seamless",
    label: "NOAA GFS",
    provider: "NOAA (États-Unis)",
    resolutionKm: "3–25 km",
    horizon: "16 jours",
    updateFrequency: "Toutes les heures",
    color: "#a78bfa",
  },
  {
    id: "meteofrance_seamless",
    label: "Météo-France ARPEGE/AROME",
    provider: "Météo-France (France)",
    resolutionKm: "1–25 km",
    horizon: "4 jours",
    updateFrequency: "Toutes les heures",
    color: "#34d399",
  },
]

export const DEFAULT_COMPARE_MODEL_IDS = OPEN_METEO_MODELS.map((model) => model.id)

/** Horizon commun aux 4 modèles (limité par Météo-France ARPEGE/AROME : 4 jours). */
export const MULTI_MODEL_FORECAST_DAYS = 4

export function getModelInfo(id: string): WeatherModelInfo | undefined {
  return OPEN_METEO_MODELS.find((model) => model.id === id)
}

export function isKnownModelId(id: string): boolean {
  return OPEN_METEO_MODELS.some((model) => model.id === id)
}

/** Modèle d'ensemble retenu pour la dispersion probabiliste fournie par Open-Meteo. */
export const OPEN_METEO_ENSEMBLE_MODEL = {
  id: "ecmwf_ifs025",
  label: "ECMWF IFS — ensemble",
  docsUrl: "https://open-meteo.com/en/docs/ensemble-api",
  /** 50 membres (+ 1 contrôle) observés le 28/12/2026 sur ensemble-api.open-meteo.com */
  members: 50,
} as const

/** API Qualité de l'air d'Open-Meteo (CAMS Europe / global). */
export const OPEN_METEO_AIR_QUALITY = {
  id: "open-meteo-air-quality",
  name: "Open-Meteo Air Quality API (CAMS)",
  docsUrl: "https://open-meteo.com/en/docs/air-quality-api",
  licence:
    "Données CAMS / Open-Meteo sous licence CC BY 4.0 — attribution CAMS ENSEMBLE et Open-Meteo requise.",
  attribution:
    "CAMS European / global (Copernicus) via Open-Meteo.com — données indicatives, sans valeur réglementaire.",
} as const

export const OPEN_METEO_PROVIDER = {
  id: "open-meteo",
  name: "Open-Meteo",
  docsUrl: "https://open-meteo.com/en/docs",
  previousRunsDocsUrl: "https://open-meteo.com/en/docs/previous-runs-api",
  pricingUrl: "https://open-meteo.com/en/pricing",
  licence:
    "Données Open-Meteo sous licence CC BY 4.0 (attribution Open-Meteo et fournisseurs de modèles requise) ; code serveur AGPLv3.",
  usage:
    "Offre gratuite : usage non commercial, 10 000 appels/jour, 5 000/heure, 600/minute (open-meteo.com/en/pricing).",
  attribution:
    "Open-Meteo.com — modèles DWD ICON, NOAA GFS, ECMWF IFS, Météo-France ARPEGE/AROME.",
} as const
