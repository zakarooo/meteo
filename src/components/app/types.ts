import {
  AlertTriangle,
  CloudSun,
  FileText,
  History,
  Layers,
  LayoutDashboard,
  LineChart,
  Map as MapIcon,
  Settings,
  Wind,
  type LucideIcon,
} from "lucide-react"
import type { HistoricalData, TimeRange } from "@/lib/weather"

export type ViewKey =
  | "overview"
  | "analysis"
  | "forecast"
  | "models"
  | "air"
  | "history"
  | "map"
  | "anomalies"
  | "reports"
  | "settings"

export interface NavItem {
  key: ViewKey
  label: string
  shortLabel: string
  icon: LucideIcon
}

export const NAV_ITEMS: NavItem[] = [
  { key: "overview", label: "Vue d'ensemble", shortLabel: "Vue d'ensemble", icon: LayoutDashboard },
  { key: "analysis", label: "Analyse météorologique", shortLabel: "Analyse", icon: LineChart },
  { key: "forecast", label: "Prévisions", shortLabel: "Prévisions", icon: CloudSun },
  { key: "models", label: "Modèles & évaluation", shortLabel: "Modèles", icon: Layers },
  { key: "air", label: "Qualité de l'air", shortLabel: "Air", icon: Wind },
  { key: "history", label: "Historique climatique", shortLabel: "Historique", icon: History },
  { key: "map", label: "Cartographie", shortLabel: "Cartographie", icon: MapIcon },
  { key: "anomalies", label: "Anomalies", shortLabel: "Anomalies", icon: AlertTriangle },
  { key: "reports", label: "Rapports", shortLabel: "Rapports", icon: FileText },
  { key: "settings", label: "Paramètres", shortLabel: "Paramètres", icon: Settings },
]

export interface Preferences {
  defaultRange: TimeRange
  showForecast: boolean
  showTrend: boolean
  showMovingAverage: boolean
  tablesOpen: boolean
}

export const DEFAULT_PREFERENCES: Preferences = {
  defaultRange: "30j",
  showForecast: true,
  showTrend: true,
  showMovingAverage: true,
  tablesOpen: false,
}

export interface ComparisonState {
  enabled: boolean
  loading: boolean
  error: string | null
  historical: HistoricalData | null
  label: string | null
}

export interface SavedEntry {
  city: string
  startDate: string
  endDate: string
}
