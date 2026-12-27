"use client"

import { RotateCcw, Trash2 } from "lucide-react"
import { Panel, PanelHeader, ViewHeader } from "@/components/app/ui"
import { DEFAULT_PREFERENCES, type Preferences } from "@/components/app/types"
import type { TimeRange } from "@/lib/weather"

const RANGE_CHOICES: Array<{ value: TimeRange; label: string }> = [
  { value: "24h", label: "24 heures" },
  { value: "7j", label: "7 jours" },
  { value: "30j", label: "30 jours" },
  { value: "90j", label: "90 jours" },
  { value: "tout", label: "Période complète" },
]

function ToggleRow({
  id,
  label,
  description,
  checked,
  onChange,
}: {
  id: string
  label: string
  description: string
  checked: boolean
  onChange: (checked: boolean) => void
}) {
  return (
    <div className="flex items-start justify-between gap-4 border-b border-border/50 py-3 last:border-0">
      <div className="min-w-0">
        <label htmlFor={id} className="text-xs font-medium text-foreground">
          {label}
        </label>
        <p className="mt-0.5 text-[11px] leading-relaxed text-muted-foreground">{description}</p>
      </div>
      <input
        id={id}
        type="checkbox"
        checked={checked}
        onChange={(event) => onChange(event.target.checked)}
        className="mt-0.5 size-4 shrink-0 cursor-pointer accent-cyan-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      />
    </div>
  )
}

export interface SettingsViewProps {
  prefs: Preferences
  onPrefsChange: (patch: Partial<Preferences>) => void
  savedCount: number
  onClearSaved: () => void
  onResetPrefs: () => void
}

export function SettingsView({
  prefs,
  onPrefsChange,
  savedCount,
  onClearSaved,
  onResetPrefs,
}: SettingsViewProps) {
  return (
    <div>
      <ViewHeader
        title="Paramètres"
        description="Préférences d'affichage enregistrées localement dans votre navigateur, gestion des données locales et informations sur la source."
      />

      <div className="grid gap-4 xl:grid-cols-2">
        <Panel>
          <PanelHeader
            title="Préférences d'analyse"
            subtitle="Ces réglages sont conservés dans localStorage et s'appliquent aux vues Analyse et Paramètres."
          />
          <div className="px-4 pb-3">
            <div className="border-b border-border/50 py-3">
              <label
                htmlFor="pref-default-range"
                className="text-xs font-medium text-foreground"
              >
                Plage affichée par défaut (vue Analyse)
              </label>
              <p className="mb-2 mt-0.5 text-[11px] leading-relaxed text-muted-foreground">
                La période historique chargée reste celle définie dans la barre supérieure ; cette
                plage choisit la fenêtre affichée sur les graphiques.
              </p>
              <select
                id="pref-default-range"
                value={prefs.defaultRange}
                onChange={(event) =>
                  onPrefsChange({ defaultRange: event.target.value as TimeRange })
                }
                className="h-8 w-48 rounded-md border border-input bg-background/70 px-2 text-xs text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                {RANGE_CHOICES.map((choice) => (
                  <option key={choice.value} value={choice.value}>
                    {choice.label}
                  </option>
                ))}
              </select>
            </div>

            <ToggleRow
              id="pref-show-forecast"
              label="Afficher la série de prévision dans les graphiques d'analyse"
              description="Ajoute la courbe en tirets violets (valeurs Open-Meteo) à droite des observations."
              checked={prefs.showForecast}
              onChange={(checked) => onPrefsChange({ showForecast: checked })}
            />
            <ToggleRow
              id="pref-show-trend"
              label="Afficher la tendance linéaire"
              description="Droite de régression des moindres carrés sur les observations historiques (température)."
              checked={prefs.showTrend}
              onChange={(checked) => onPrefsChange({ showTrend: checked })}
            />
            <ToggleRow
              id="pref-show-ma"
              label="Afficher la moyenne mobile"
              description="Moyenne mobile simple : fenêtre de 6 heures ou de 7 jours selon la granularité."
              checked={prefs.showMovingAverage}
              onChange={(checked) => onPrefsChange({ showMovingAverage: checked })}
            />
            <ToggleRow
              id="pref-tables-open"
              label="Ouvrir les tableaux de données par défaut"
              description="Déplie le tableau accessible sous chaque graphique de la vue Analyse."
              checked={prefs.tablesOpen}
              onChange={(checked) => onPrefsChange({ tablesOpen: checked })}
            />
          </div>
        </Panel>

        <div className="space-y-4">
          <Panel>
            <PanelHeader
              title="Données locales"
              subtitle="Aucun compte n'est nécessaire : les préférences et analyses récentes restent dans ce navigateur."
            />
            <div className="space-y-3 px-4 py-3">
              <p className="text-[11px] leading-relaxed text-muted-foreground">
                Analyses récentes enregistrées :{" "}
                <span className="font-mono text-foreground">{savedCount}</span> (8 maximum,
                clé <span className="font-mono">meteo:saved</span>). Préférences : clé{" "}
                <span className="font-mono">meteo:prefs:v1</span>.
              </p>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={onClearSaved}
                  disabled={savedCount === 0}
                  className="inline-flex h-8 items-center gap-1.5 rounded-md border border-border px-3 text-xs font-medium text-foreground transition-colors hover:bg-accent/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <Trash2 className="size-3.5" aria-hidden="true" />
                  Effacer les analyses récentes
                </button>
                <button
                  type="button"
                  onClick={onResetPrefs}
                  className="inline-flex h-8 items-center gap-1.5 rounded-md border border-border px-3 text-xs font-medium text-foreground transition-colors hover:bg-accent/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <RotateCcw className="size-3.5" aria-hidden="true" />
                  Réinitialiser les préférences
                </button>
              </div>
              <p className="text-[11px] text-muted-foreground">
                Valeurs par défaut : plage {DEFAULT_PREFERENCES.defaultRange}, prévision, tendance et
                moyenne mobile affichées, tableaux repliés.
              </p>
            </div>
          </Panel>

          <Panel>
            <PanelHeader title="Source des données" />
            <dl className="space-y-2 px-4 py-3 text-[11px] leading-relaxed text-muted-foreground">
              <div>
                <dt className="font-medium text-foreground">Fournisseur</dt>
                <dd>
                  Open-Meteo — API publique, gratuite et sans clé.{" "}
                  <a
                    href="https://open-meteo.com/"
                    target="_blank"
                    rel="noreferrer"
                    className="text-cyan-300 underline underline-offset-2 hover:text-cyan-200"
                  >
                    open-meteo.com
                  </a>
                </dd>
              </div>
              <div>
                <dt className="font-medium text-foreground">Historique</dt>
                <dd>Archive Open-Meteo (réanalyse ERA5 / ERA5-Land, grille d&apos;environ 9 à 25 km).</dd>
              </div>
              <div>
                <dt className="font-medium text-foreground">Prévisions</dt>
                <dd>API Forecast Open-Meteo, horizon 10 jours, reproduite telle quelle.</dd>
              </div>
              <div>
                <dt className="font-medium text-foreground">Harmonisation</dt>
                <dd>
                  Les heures sont les heures locales de la ville fournies par l&apos;API
                  (paramètre <span className="font-mono">timezone=auto</span>), sans conversion
                  dans le fuseau de votre navigateur.
                </dd>
              </div>
            </dl>
          </Panel>

          <Panel>
            <PanelHeader title="Interface" />
            <p className="px-4 py-3 text-[11px] leading-relaxed text-muted-foreground">
              Thème sombre unique (bleu nuit / anthracite) conçu pour la lecture de données. Aucune
              animation décorative, aucune illustration, aucun emoji : seuls les indicateurs
              d&apos;état (chargement, erreur) utilisent une animation discrète.
            </p>
          </Panel>
        </div>
      </div>
    </div>
  )
}
