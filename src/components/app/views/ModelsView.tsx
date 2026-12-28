"use client"

import { useCallback, useEffect, useMemo, useState } from "react"
import { AlertCircle, Download, Loader2, RefreshCw } from "lucide-react"
import { ModelsChart, type ModelChartRow } from "@/components/app/charts/ModelsChart"
import { EnsembleChart } from "@/components/app/charts/EnsembleChart"
import { Panel, PanelHeader, Tag, ViewHeader } from "@/components/app/ui"
import {
  MULTI_MODEL_FORECAST_DAYS,
  OPEN_METEO_MODELS,
  getModelInfo,
  type WeatherModelInfo,
} from "@/lib/providers/open-meteo-models"
import {
  COMPARE_VARIABLES,
  buildDailySpread,
  buildMultiModelChartRows,
  type CompareVariable,
} from "@/lib/providers/compare"
import type {
  EnsembleResponse,
  ModelsResponse,
  VerificationMetricRow,
  VerificationResponse,
  VerificationVariable,
} from "@/lib/providers/types"
import { formatSigned, formatValue } from "@/lib/analysis"
import { formatWallDate } from "@/lib/dates"
import type { WeatherData } from "@/lib/weather"
import { cn } from "@/lib/utils"

interface ResourceState<T> {
  /** Clé de requête (coordonnées + compteur d'actualisation) à laquelle la réponse correspond */
  key: string
  status: "success" | "error"
  data: T | null
  error: string | null
}

function formatRetrievedAt(iso: string): string {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return "—"
  return date.toLocaleString("fr-FR", {
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  })
}

function SegmentedTabs<T extends string>({
  options,
  value,
  onChange,
  ariaLabel,
}: {
  options: Array<{ value: T; label: string }>
  value: T
  onChange: (value: T) => void
  ariaLabel: string
}) {
  return (
    <div
      role="group"
      aria-label={ariaLabel}
      className="flex flex-wrap items-center gap-1 rounded-md border border-border bg-background/40 p-1"
    >
      {options.map((option) => {
        const selected = option.value === value
        return (
          <button
            key={option.value}
            type="button"
            aria-pressed={selected}
            onClick={() => onChange(option.value)}
            className={cn(
              "rounded px-2.5 py-1 text-[11px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
              selected
                ? "bg-cyan-500/15 text-cyan-200"
                : "text-muted-foreground hover:bg-accent/60 hover:text-foreground",
            )}
          >
            {option.label}
          </button>
        )
      })}
    </div>
  )
}

function ErrorBlock({
  message,
  onRetry,
  label,
}: {
  message: string
  onRetry: () => void
  label: string
}) {
  return (
    <div
      role="alert"
      className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-rose-500/30 bg-rose-500/5 px-3 py-2.5 text-xs"
    >
      <span className="flex items-start gap-2 text-rose-300">
        <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
        <span>
          <strong className="font-semibold">{label}</strong> {message}
        </span>
      </span>
      <button
        type="button"
        onClick={onRetry}
        className="rounded-md border border-border px-2.5 py-1 text-[11px] font-medium text-foreground transition-colors hover:bg-accent/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        Réessayer
      </button>
    </div>
  )
}

function LoadingBlock({ label }: { label: string }) {
  return (
    <div role="status" className="flex items-center gap-2 px-1 py-6 text-xs text-muted-foreground">
      <Loader2 className="size-4 animate-spin text-cyan-300" aria-hidden="true" />
      {label}
    </div>
  )
}

function csvCell(value: unknown): string {
  const text = String(value ?? "")
  return /[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text
}

function downloadCsv(filename: string, content: string) {
  const blob = new Blob([content], { type: "text/csv;charset=utf-8" })
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement("a")
  anchor.href = url
  anchor.download = filename
  document.body.appendChild(anchor)
  anchor.click()
  anchor.remove()
  URL.revokeObjectURL(url)
}

const METRIC_UNITS: Record<VerificationVariable, { label: string; unit: string }> = {
  temperature_2m: { label: "Température", unit: "°C" },
  precipitation: { label: "Précipitations", unit: "mm" },
  wind_speed_10m: { label: "Vent", unit: "km/h" },
}

const VERIFICATION_TABS: Array<{ value: VerificationVariable; label: string; unit: string; decimals: number }> = [
  { value: "temperature_2m", label: "Température", unit: "°C", decimals: 2 },
  { value: "precipitation", label: "Précipitations", unit: "mm", decimals: 2 },
  { value: "wind_speed_10m", label: "Vent", unit: "km/h", decimals: 1 },
]

const COMPARE_TABS: Array<{ value: CompareVariable; label: string }> = [
  { value: "temperature", label: "Température" },
  { value: "precipitation", label: "Précipitations" },
  { value: "wind", label: "Vent" },
]

export function ModelsView({ data }: { data: WeatherData }) {
  const [variable, setVariable] = useState<CompareVariable>("temperature")
  const [verificationVariable, setVerificationVariable] =
    useState<VerificationVariable>("temperature_2m")
  const [refreshKey, setRefreshKey] = useState(0)
  const [modelsState, setModelsState] = useState<ResourceState<ModelsResponse> | null>(null)
  const [verificationState, setVerificationState] = useState<ResourceState<VerificationResponse> | null>(null)
  const [ensembleState, setEnsembleState] = useState<ResourceState<EnsembleResponse> | null>(null)

  const requestKey = `${data.latitude.toFixed(4)},${data.longitude.toFixed(4)},${refreshKey}`

  useEffect(() => {
    const latitude = data.latitude.toFixed(4)
    const longitude = data.longitude.toFixed(4)
    const controller = new AbortController()
    const key = `${latitude},${longitude},${refreshKey}`
    const query = new URLSearchParams({
      latitude,
      longitude,
      forecast_days: String(MULTI_MODEL_FORECAST_DAYS),
    })

    void (async () => {
      try {
        const response = await fetch(`/api/weather/models?${query.toString()}`, {
          signal: controller.signal,
        })
        const json = (await response.json().catch(() => null)) as
          | (ModelsResponse & { error?: string })
          | null
        if (!response.ok || !json || typeof json.error === "string") {
          throw new Error(json?.error ?? `Erreur ${response.status}`)
        }
        if (!controller.signal.aborted) {
          setModelsState({ key, status: "success", data: json, error: null })
        }
      } catch (err) {
        if (controller.signal.aborted) return
        setModelsState((prev) => ({
          key,
          status: "error",
          data: prev?.key === key ? prev.data : null,
          error: err instanceof Error ? err.message : "Comparaison indisponible.",
        }))
      }
    })()

    void (async () => {
      const verificationQuery = new URLSearchParams({ latitude, longitude })
      try {
        const response = await fetch(`/api/weather/verification?${verificationQuery.toString()}`, {
          signal: controller.signal,
        })
        const json = (await response.json().catch(() => null)) as
          | (VerificationResponse & { error?: string })
          | null
        if (!response.ok || !json || typeof json.error === "string") {
          throw new Error(json?.error ?? `Erreur ${response.status}`)
        }
        if (!controller.signal.aborted) {
          setVerificationState({ key, status: "success", data: json, error: null })
        }
      } catch (err) {
        if (controller.signal.aborted) return
        setVerificationState((prev) => ({
          key,
          status: "error",
          data: prev?.key === key ? prev.data : null,
          error: err instanceof Error ? err.message : "Évaluation indisponible.",
        }))
      }
    })()

    void (async () => {
      const ensembleQuery = new URLSearchParams({ latitude, longitude })
      try {
        const response = await fetch(`/api/weather/ensemble?${ensembleQuery.toString()}`, {
          signal: controller.signal,
        })
        const json = (await response.json().catch(() => null)) as
          | (EnsembleResponse & { error?: string })
          | null
        if (!response.ok || !json || typeof json.error === "string") {
          throw new Error(json?.error ?? `Erreur ${response.status}`)
        }
        if (!controller.signal.aborted) {
          setEnsembleState({ key, status: "success", data: json, error: null })
        }
      } catch (err) {
        if (controller.signal.aborted) return
        setEnsembleState((prev) => ({
          key,
          status: "error",
          data: prev?.key === key ? prev.data : null,
          error: err instanceof Error ? err.message : "Dispersion d'ensemble indisponible.",
        }))
      }
    })()

    return () => controller.abort()
  }, [data.latitude, data.longitude, refreshKey])

  const modelsLoading = modelsState?.key !== requestKey
  const verificationLoading = verificationState?.key !== requestKey
  const ensembleLoading = ensembleState?.key !== requestKey
  const ensembleData =
    ensembleState?.key === requestKey && ensembleState.status === "success"
      ? ensembleState.data
      : null
  const ensembleError =
    ensembleState?.key === requestKey && ensembleState.status === "error"
      ? ensembleState.error
      : null
  const modelsData = modelsState?.key === requestKey && modelsState.status === "success" ? modelsState.data : null
  const modelsError = modelsState?.key === requestKey && modelsState.status === "error" ? modelsState.error : null
  const verificationData =
    verificationState?.key === requestKey && verificationState.status === "success"
      ? verificationState.data
      : null
  const verificationError =
    verificationState?.key === requestKey && verificationState.status === "error"
      ? verificationState.error
      : null

  const activeModels = useMemo(() => modelsData?.models ?? [], [modelsData])
  const modelsInfo = useMemo<WeatherModelInfo[]>(() => {
    const present = new Set(activeModels.map((model) => model.modelId))
    return OPEN_METEO_MODELS.filter((model) => present.has(model.id))
  }, [activeModels])

  const meta = COMPARE_VARIABLES[variable]
  const hourly = useMemo(
    () => buildMultiModelChartRows(activeModels, variable, "hourly"),
    [activeModels, variable],
  )
  const spread = useMemo(() => buildDailySpread(activeModels, variable), [activeModels, variable])

  const chartRows: ModelChartRow[] = hourly.rows as ModelChartRow[]
  const refresh = useCallback(() => setRefreshKey((value) => value + 1), [])
  const loading = modelsLoading || verificationLoading

  const verificationTable = useMemo(() => {
    if (!verificationData) return []
    const modelOrder = verificationData.catalogue
      .map((model) => model.id)
      .filter((id) => verificationData.models.some((item) => item.modelId === id))
    return modelOrder.map((modelId) => {
      const item = verificationData.models.find((model) => model.modelId === modelId)
      return {
        modelId,
        info: getModelInfo(modelId),
        rows: verificationData.leadDays.map((leadDay) => ({
          leadDay,
          metric: item?.metrics.find(
            (metric) => metric.leadDay === leadDay && metric.variable === verificationVariable,
          ) as VerificationMetricRow | undefined,
        })),
      }
    })
  }, [verificationData, verificationVariable])

  const activeVerificationMeta =
    VERIFICATION_TABS.find((tab) => tab.value === verificationVariable) ?? VERIFICATION_TABS[0]

  const exportMetricsCsv = () => {
    if (!verificationData) return
    const header = [
      "modele",
      "fournisseur",
      "echeance_jours",
      "variable",
      "unite",
      "n",
      "biais",
      "mae",
      "rmse",
      "periode_debut",
      "periode_fin",
      "reference",
    ]
    const lines = [header.join(",")]
    for (const model of verificationData.models) {
      const info = getModelInfo(model.modelId)
      for (const metric of model.metrics) {
        const variableInfo = METRIC_UNITS[metric.variable]
        lines.push(
          [
            model.modelId,
            info?.provider ?? "",
            metric.leadDay,
            variableInfo.label,
            variableInfo.unit,
            metric.n,
            metric.bias,
            metric.mae,
            metric.rmse,
            verificationData.period?.start ?? "",
            verificationData.period?.end ?? "",
            verificationData.reference.id,
          ]
            .map(csvCell)
            .join(","),
        )
      }
    }
    downloadCsv(
      `metriques_previsions_${verificationData.period?.start ?? "debut"}_${verificationData.period?.end ?? "fin"}.csv`,
      lines.join("\n"),
    )
  }

  return (
    <div>
      <ViewHeader
        title="Modèles & évaluation"
        description="Comparez les prévisions de quatre modèles météorologiques sur la même localisation, puis mesurez l'écart des prévisions passées à la réanalyse ERA5. Aucun modèle n'est produit par Météo Orpin : les sorties sont celles d'Open-Meteo."
        meta={
          <>
            <Tag tone="violet">Source : Open-Meteo</Tag>
            <button
              type="button"
              onClick={refresh}
              className="inline-flex h-7 items-center gap-1.5 rounded-md border border-border px-2.5 text-[11px] font-medium text-muted-foreground transition-colors hover:bg-accent/60 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <RefreshCw className={cn("size-3", loading && "animate-spin")} aria-hidden="true" />
              Actualiser
            </button>
          </>
        }
      />

      <Panel className="mb-4">
        <PanelHeader
          title="Comparaison multi-modèles — prévisions horaires"
          subtitle="Open-Meteo Forecast API · ECMWF IFS, DWD ICON, NOAA GFS, Météo-France ARPEGE/AROME · horizon 4 jours · heures locales, °C, mm, km/h"
          right={
            <SegmentedTabs
              options={COMPARE_TABS}
              value={variable}
              onChange={setVariable}
              ariaLabel="Variable à comparer entre modèles"
            />
          }
        />
        <div className="px-4 py-3">
          {modelsError ? (
            <ErrorBlock label="Comparaison indisponible." message={modelsError} onRetry={refresh} />
          ) : null}
          {modelsLoading && !modelsData ? (
            <LoadingBlock label="Chargement des prévisions multi-modèles (Open-Meteo)…" />
          ) : null}
          {modelsData ? (
            <>
              <div className="mb-3 flex flex-wrap items-center gap-2 text-[11px] text-muted-foreground">
                <span>Récupéré le {formatRetrievedAt(modelsData.retrievedAt)}</span>
                {modelsData.timezone ? <span>· Fuseau : {modelsData.timezone}</span> : null}
                {modelsData.elevation != null ? (
                  <span>· Élévation : {Math.round(modelsData.elevation)} m</span>
                ) : null}
                {modelsData.missing.length ? (
                  <Tag tone="warn">
                    Absents : {modelsData.missing.map((id) => getModelInfo(id)?.label ?? id).join(", ")}
                  </Tag>
                ) : (
                  <Tag tone="ok">{modelsData.models.length} modèles disponibles</Tag>
                )}
              </div>

              <ModelsChart
                rows={chartRows}
                models={modelsInfo}
                unit={meta.unit}
                decimals={meta.decimals}
                variableLabel={meta.label}
                mode="hourly"
                domain={variable === "precipitation" || variable === "wind" ? [0, "auto"] : ["auto", "auto"]}
                ariaLabel={`Prévisions horaires de ${meta.label} (${meta.unit}) comparées sur ${modelsInfo.length} modèles, horizon ${MULTI_MODEL_FORECAST_DAYS} jours`}
              />
              <p className="mt-2 text-[11px] leading-relaxed text-muted-foreground">
                Chaque ligne est la sortie brute d&apos;un modèle pour la même variable, sans correction
                ni agrégation locale. Les valeurs manquantes ne sont pas interpolées. Survolez le
                graphique pour lire les valeurs et l&apos;écart entre modèles.
              </p>
            </>
          ) : null}
        </div>
      </Panel>

      <Panel className="mb-4">
        <PanelHeader
          title="Divergence inter-modèles par jour"
          subtitle={`${meta.label} — ${meta.dailyDescription} : valeurs de chaque modèle, minimum, maximum et écart maximal. Une divergence n'est pas une erreur avérée.`}
        />
        {spread.length ? (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-border text-[10px] uppercase tracking-wider text-muted-foreground">
                  <th scope="col" className="px-4 py-2 font-medium">Jour</th>
                  {modelsInfo.map((model) => (
                    <th key={model.id} scope="col" className="px-3 py-2 text-right font-medium">
                      <span className="inline-flex items-center gap-1.5">
                        <span
                          className="inline-block h-0.5 w-3 rounded"
                          style={{ backgroundColor: model.color }}
                          aria-hidden="true"
                        />
                        {model.label}
                      </span>
                    </th>
                  ))}
                  <th scope="col" className="px-3 py-2 text-right font-medium">Min</th>
                  <th scope="col" className="px-3 py-2 text-right font-medium">Max</th>
                  <th scope="col" className="px-4 py-2 text-right font-medium">Écart</th>
                </tr>
              </thead>
              <tbody>
                {spread.map((row) => (
                  <tr key={row.date} className="border-b border-border/40 last:border-0 hover:bg-accent/30">
                    <td className="whitespace-nowrap px-4 py-2 font-mono text-foreground">
                      {formatWallDate(row.date, { weekday: "short", day: "2-digit", month: "short" })}
                    </td>
                    {modelsInfo.map((model) => (
                      <td key={model.id} className="px-3 py-2 text-right font-mono text-foreground">
                        {row.values[model.id] != null
                          ? formatValue(row.values[model.id], meta.decimals)
                          : "—"}
                      </td>
                    ))}
                    <td className="px-3 py-2 text-right font-mono text-muted-foreground">
                      {row.min != null ? formatValue(row.min, meta.decimals) : "—"}
                    </td>
                    <td className="px-3 py-2 text-right font-mono text-muted-foreground">
                      {row.max != null ? formatValue(row.max, meta.decimals) : "—"}
                    </td>
                    <td className="px-4 py-2 text-right font-mono text-foreground">
                      {row.range != null ? `${formatValue(row.range, meta.decimals)} ${meta.unit}` : "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="px-4 py-3 text-xs text-muted-foreground">
            Aucune donnée journalière disponible pour cette comparaison.
          </p>
        )}
      </Panel>

      <Panel className="mb-4">
        <PanelHeader
          title="Dispersion d'ensemble — membres ECMWF IFS (Open-Meteo)"
          subtitle="Température à 2 m · 4 jours · bande p10–p90 et médiane p50 calculées à partir des membres fournis par Open-Meteo (quantiles empiriques ; ce n'est pas une probabilité calibrée ni un modèle Météo Orpin)."
        />
        <div className="px-4 py-3">
          {ensembleError ? (
            <ErrorBlock label="Dispersion d'ensemble indisponible." message={ensembleError} onRetry={refresh} />
          ) : null}
          {ensembleLoading && !ensembleData ? (
            <LoadingBlock label="Chargement des membres d'ensemble (ECMWF IFS / Open-Meteo)…" />
          ) : null}
          {ensembleData ? (
            <>
              <div className="mb-3 flex flex-wrap items-center gap-2 text-[11px] text-muted-foreground">
                <Tag tone="ok">{ensembleData.model.members} membres</Tag>
                <span>
                  Modèle : {ensembleData.model.label} ({ensembleData.model.id})
                </span>
                <span>· Récupéré le {formatRetrievedAt(ensembleData.retrievedAt)}</span>
                {ensembleData.timezone ? <span>· Fuseau : {ensembleData.timezone}</span> : null}
              </div>
              <EnsembleChart rows={ensembleData.rows} />
              <ul className="mt-3 space-y-1 text-[11px] leading-relaxed text-muted-foreground">
                {ensembleData.notes.map((note) => (
                  <li key={note} className="flex gap-2">
                    <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-amber-400" aria-hidden="true" />
                    {note}
                  </li>
                ))}
              </ul>
            </>
          ) : null}
        </div>
      </Panel>

      <Panel className="mb-4">
        <PanelHeader
          title="Modèles comparés"
          subtitle="Métadonnées déclarées par Open-Meteo (documentation du 28/12/2026). Résolution et horizon varient selon le modèle et la zone."
        />
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-border text-[10px] uppercase tracking-wider text-muted-foreground">
                <th scope="col" className="px-4 py-2 font-medium">Modèle</th>
                <th scope="col" className="px-4 py-2 font-medium">Fournisseur</th>
                <th scope="col" className="px-4 py-2 font-medium">Résolution</th>
                <th scope="col" className="px-4 py-2 font-medium">Horizon</th>
                <th scope="col" className="px-4 py-2 font-medium">Mise à jour</th>
                <th scope="col" className="px-4 py-2 font-medium">Statut</th>
              </tr>
            </thead>
            <tbody>
              {(modelsData?.catalogue ?? OPEN_METEO_MODELS).map((model) => {
                const present = activeModels.some((item) => item.modelId === model.id)
                return (
                  <tr key={model.id} className="border-b border-border/40 last:border-0 hover:bg-accent/30">
                    <td className="whitespace-nowrap px-4 py-2 font-medium text-foreground">
                      <span className="inline-flex items-center gap-2">
                        <span
                          className="inline-block size-2 rounded-full"
                          style={{ backgroundColor: model.color }}
                          aria-hidden="true"
                        />
                        {model.label}
                      </span>
                    </td>
                    <td className="px-4 py-2 text-muted-foreground">{model.provider}</td>
                    <td className="whitespace-nowrap px-4 py-2 font-mono text-muted-foreground">{model.resolutionKm}</td>
                    <td className="whitespace-nowrap px-4 py-2 font-mono text-muted-foreground">{model.horizon}</td>
                    <td className="whitespace-nowrap px-4 py-2 text-muted-foreground">{model.updateFrequency}</td>
                    <td className="px-4 py-2">
                      {modelsData ? (
                        present ? (
                          <Tag tone="ok">Disponible</Tag>
                        ) : (
                          <Tag tone="warn">Absent</Tag>
                        )
                      ) : (
                        <span className="text-muted-foreground">—</span>
                      )}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </Panel>

      <Panel>
        <PanelHeader
          title="Évaluation des prévisions passées — 7 derniers jours"
          subtitle="Previous Runs API d'Open-Meteo (valeurs prédites à J+1, J+2 et J+3) comparées à la réanalyse ERA5 de l'archive. La référence est une réanalyse, pas une observation de station."
          right={
            <>
              <SegmentedTabs
                options={VERIFICATION_TABS.map((tab) => ({ value: tab.value, label: tab.label }))}
                value={verificationVariable}
                onChange={setVerificationVariable}
                ariaLabel="Variable évaluée"
              />
              <button
                type="button"
                onClick={exportMetricsCsv}
                disabled={!verificationData}
                className="inline-flex h-7 items-center gap-1.5 rounded-md border border-border px-2.5 text-[11px] font-medium text-muted-foreground transition-colors hover:bg-accent/60 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50"
              >
                <Download className="size-3" aria-hidden="true" />
                CSV
              </button>
            </>
          }
        />
        <div className="px-4 py-3">
          {verificationError ? (
            <ErrorBlock label="Évaluation indisponible." message={verificationError} onRetry={refresh} />
          ) : null}
          {verificationLoading && !verificationData ? (
            <LoadingBlock label="Chargement de l'évaluation (prévisions passées et réanalyse ERA5)…" />
          ) : null}
          {verificationData ? (
            <>
              <div className="mb-3 flex flex-wrap items-center gap-2 text-[11px] text-muted-foreground">
                {verificationData.period ? (
                  <Tag tone="info">
                    Période {verificationData.period.start} → {verificationData.period.end}
                  </Tag>
                ) : null}
                <span>Référence : {verificationData.reference.label}</span>
                <span>· Récupéré le {formatRetrievedAt(verificationData.retrievedAt)}</span>
                {verificationData.missing.length ? (
                  <Tag tone="warn">
                    Absents : {verificationData.missing.map((id) => getModelInfo(id)?.label ?? id).join(", ")}
                  </Tag>
                ) : null}
              </div>

              <p className="mb-3 max-w-4xl text-[11px] leading-relaxed text-muted-foreground">
                {verificationData.reference.description}
              </p>

              {verificationTable.length ? (
                <div className="overflow-x-auto">
                  <table className="w-full border-collapse text-left text-xs">
                    <thead>
                      <tr className="border-b border-border text-[10px] uppercase tracking-wider text-muted-foreground">
                        <th scope="col" className="px-4 py-2 font-medium">Modèle</th>
                        <th scope="col" className="px-3 py-2 font-medium">Échéance</th>
                        <th scope="col" className="px-3 py-2 text-right font-medium">n</th>
                        <th scope="col" className="px-3 py-2 text-right font-medium">
                          Biais ({activeVerificationMeta.unit})
                        </th>
                        <th scope="col" className="px-3 py-2 text-right font-medium">
                          MAE ({activeVerificationMeta.unit})
                        </th>
                        <th scope="col" className="px-4 py-2 text-right font-medium">
                          RMSE ({activeVerificationMeta.unit})
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {verificationTable.map((model) =>
                        model.rows.map((row, index) => (
                          <tr
                            key={`${model.modelId}-${row.leadDay}`}
                            className={cn(
                              "border-b border-border/40 hover:bg-accent/30",
                              index === model.rows.length - 1 && "border-border",
                            )}
                          >
                            {index === 0 ? (
                              <th
                                scope="rowgroup"
                                rowSpan={model.rows.length}
                                className="whitespace-nowrap px-4 py-2 text-left align-top font-medium text-foreground"
                              >
                                <span className="inline-flex items-center gap-2">
                                  <span
                                    className="inline-block h-0.5 w-3 rounded"
                                    style={{ backgroundColor: model.info?.color ?? "#94a3b8" }}
                                    aria-hidden="true"
                                  />
                                  {model.info?.label ?? model.modelId}
                                </span>
                              </th>
                            ) : null}
                            <td className="whitespace-nowrap px-3 py-2 font-mono text-muted-foreground">
                              J+{row.leadDay}
                            </td>
                            {row.metric ? (
                              <>
                                <td className="px-3 py-2 text-right font-mono text-muted-foreground">{row.metric.n}</td>
                                <td className="px-3 py-2 text-right font-mono text-foreground">
                                  {formatSigned(row.metric.bias, activeVerificationMeta.decimals)}
                                </td>
                                <td className="px-3 py-2 text-right font-mono text-foreground">
                                  {formatValue(row.metric.mae, activeVerificationMeta.decimals)}
                                </td>
                                <td className="px-4 py-2 text-right font-mono text-foreground">
                                  {formatValue(row.metric.rmse, activeVerificationMeta.decimals)}
                                </td>
                              </>
                            ) : (
                              <td colSpan={4} className="px-3 py-2 text-right text-muted-foreground">
                                Aucune paire prévision / référence disponible pour cette échéance
                              </td>
                            )}
                          </tr>
                        )),
                      )}
                    </tbody>
                  </table>
                </div>
              ) : (
                <p className="text-xs text-muted-foreground">
                  Aucune métrique disponible pour cette localisation sur la période.
                </p>
              )}

              <ul className="mt-3 space-y-1 text-[11px] leading-relaxed text-muted-foreground">
                {verificationData.notes.map((note) => (
                  <li key={note} className="flex gap-2">
                    <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-amber-400" aria-hidden="true" />
                    {note}
                  </li>
                ))}
              </ul>
            </>
          ) : null}
        </div>
      </Panel>
    </div>
  )
}
