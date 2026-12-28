"use client"

import { useCallback, useEffect, useMemo, useState } from "react"
import { Loader2 } from "lucide-react"
import { Panel, PanelHeader, Tag, ViewHeader, type Tone } from "@/components/app/ui"
import { dataQuality, formatValue } from "@/lib/analysis"
import { formatWallDate } from "@/lib/dates"
import type { AlertsResponse } from "@/lib/providers/types"
import { detectAnomalies, type Anomaly, type WeatherData } from "@/lib/weather"

interface AlertsState {
  key: string
  status: "success" | "error"
  data: AlertsResponse | null
  error: string | null
}

function severityTone(severity: string): Tone {
  if (severity === "Extreme" || severity === "Severe") return "critical"
  if (severity === "Moderate") return "warn"
  if (severity === "Minor") return "info"
  return "neutral"
}

/** Horodatages NWS (ISO avec offset, ex. 2026-12-28T18:00:00-05:00) : date et heure telles que publiées. */
function formatAlertTime(value: string | null | undefined): string | null {
  if (!value) return null
  const date = value.slice(0, 10)
  const time = value.slice(11, 16)
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return value
  const label = formatWallDate(date, { weekday: "short", day: "2-digit", month: "short" })
  return time ? `${label} ${time}` : label
}

const PRIORITY_TONE: Record<Anomaly["priority"], Tone> = {
  faible: "info",
  moyenne: "warn",
  élevée: "critical",
}

const TYPE_LABEL: Record<Anomaly["type"], string> = {
  thermal: "Thermique",
  rain: "Précipitations",
  wind: "Vent",
}

export function AnomaliesView({ data }: { data: WeatherData }) {
  const anomalies = useMemo(() => detectAnomalies(data.historical), [data.historical])
  const quality = useMemo(() => dataQuality(data.historical), [data.historical])
  const [alertsState, setAlertsState] = useState<AlertsState | null>(null)
  const [refreshKey, setRefreshKey] = useState(0)

  useEffect(() => {
    const latitude = data.latitude.toFixed(4)
    const longitude = data.longitude.toFixed(4)
    const key = `${latitude},${longitude},${refreshKey}`
    const controller = new AbortController()
    const query = new URLSearchParams({ latitude, longitude })

    void (async () => {
      try {
        const response = await fetch(`/api/weather/alerts?${query.toString()}`, {
          signal: controller.signal,
        })
        const json = (await response.json().catch(() => null)) as
          | (AlertsResponse & { error?: string })
          | null
        if (!response.ok || !json || typeof json.error === "string") {
          throw new Error(json?.error ?? `Erreur ${response.status}`)
        }
        if (!controller.signal.aborted) {
          setAlertsState({ key, status: "success", data: json, error: null })
        }
      } catch (err) {
        if (controller.signal.aborted) return
        setAlertsState({
          key,
          status: "error",
          data: null,
          error: err instanceof Error ? err.message : "Service d'alertes officielles indisponible.",
        })
      }
    })()

    return () => controller.abort()
  }, [data.latitude, data.longitude, refreshKey])

  const alertsKey = `${data.latitude.toFixed(4)},${data.longitude.toFixed(4)},${refreshKey}`
  const alertsLoading = alertsState?.key !== alertsKey
  const alertsData = alertsState?.key === alertsKey && alertsState.status === "success" ? alertsState.data : null
  const alertsError = alertsState?.key === alertsKey && alertsState.status === "error" ? alertsState.error : null
  const refreshAlerts = useCallback(() => setRefreshKey((value) => value + 1), [])

  return (
    <div>
      <ViewHeader
        title="Anomalies & qualité des données"
        description="Écarts statistiques par rapport à la moyenne de la période historique sélectionnée, seuils exprimés en écarts-types (σ), et contrôle de complétude des séries."
        meta={
          <Tag tone={anomalies.length ? "warn" : "ok"}>
            {anomalies.length ? `${anomalies.length} écart(s) détecté(s)` : "Aucun écart détecté"}
          </Tag>
        }
      />

      <Panel className="mb-4">
        <PanelHeader
          title="Alertes météorologiques officielles — NWS (NOAA)"
          subtitle="Couverture États-Unis uniquement. Alertes publiées par le NWS et reproduites telles quelles ; elles sont distinctes des écarts statistiques calculés ci-dessous."
          right={
            alertsLoading ? (
              <Tag tone="info">Chargement…</Tag>
            ) : alertsData ? (
              alertsData.available ? (
                <Tag tone={alertsData.alerts.length ? "warn" : "ok"}>
                  {alertsData.alerts.length
                    ? `${alertsData.alerts.length} alerte(s) active(s)`
                    : "Aucune alerte active"}
                </Tag>
              ) : (
                <Tag tone="neutral">Hors couverture</Tag>
              )
            ) : (
              <button
                type="button"
                onClick={refreshAlerts}
                className="rounded-md border border-border px-2.5 py-1 text-[11px] font-medium text-muted-foreground transition-colors hover:bg-accent/60 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                Réessayer
              </button>
            )
          }
        />
        <div className="space-y-2 px-4 py-3 text-xs">
          {alertsError ? (
            <p role="alert" className="text-rose-300">
              <strong className="font-semibold">Alertes officielles indisponibles.</strong> {alertsError}
            </p>
          ) : null}
          {alertsLoading && !alertsData ? (
            <p className="flex items-center gap-2 text-muted-foreground">
              <Loader2 className="size-3.5 animate-spin" aria-hidden="true" />
              Chargement des alertes officielles (NWS)…
            </p>
          ) : null}
          {alertsData ? (
            alertsData.available ? (
              alertsData.alerts.length ? (
                <ul className="space-y-2">
                  {alertsData.alerts.map((alert) => {
                    const onset = formatAlertTime(alert.onset)
                    const ends = formatAlertTime(alert.ends)
                    return (
                      <li key={alert.id} className="rounded-md border border-border/70 bg-background/40 px-3 py-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <Tag tone={severityTone(alert.severity)}>{alert.severity}</Tag>
                          <span className="font-medium text-foreground">{alert.event}</span>
                          <span className="font-mono text-[10px] text-muted-foreground">
                            {alert.urgency} · {alert.certainty}
                          </span>
                        </div>
                        <p className="mt-1.5 text-[11px] leading-relaxed text-muted-foreground">
                          {alert.headline}
                        </p>
                        <dl className="mt-1.5 grid gap-1 text-[11px] text-muted-foreground sm:grid-cols-2">
                          <div>
                            <dt className="inline">Zone : </dt>
                            <dd className="inline text-foreground">{alert.area}</dd>
                          </div>
                          <div>
                            <dt className="inline">Émetteur : </dt>
                            <dd className="inline text-foreground">{alert.sender}</dd>
                          </div>
                          {onset ? (
                            <div>
                              <dt className="inline">Début : </dt>
                              <dd className="inline text-foreground">{onset}</dd>
                            </div>
                          ) : null}
                          {ends ? (
                            <div>
                              <dt className="inline">Fin : </dt>
                              <dd className="inline text-foreground">{ends}</dd>
                            </div>
                          ) : null}
                        </dl>
                        {alert.description || alert.instruction ? (
                          <details className="mt-1.5 text-[11px]">
                            <summary className="cursor-pointer select-none text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                              Détail de l&apos;alerte
                            </summary>
                            {alert.description ? (
                              <p className="mt-1 whitespace-pre-line leading-relaxed text-muted-foreground">
                                {alert.description}
                              </p>
                            ) : null}
                            {alert.instruction ? (
                              <p className="mt-1 whitespace-pre-line leading-relaxed text-foreground">
                                <span className="font-medium">Consignes : </span>
                                {alert.instruction}
                              </p>
                            ) : null}
                          </details>
                        ) : null}
                      </li>
                    )
                  })}
                </ul>
              ) : (
                <p className="leading-relaxed text-muted-foreground">
                  Aucune alerte officielle active pour cette localisation au moment de la requête (NWS,
                  États-Unis).
                </p>
              )
            ) : (
              <p className="leading-relaxed text-muted-foreground">{alertsData.reason}</p>
            )
          ) : null}
          {alertsData ? (
            <ul className="space-y-1 pt-1 text-[11px] leading-relaxed text-muted-foreground">
              {alertsData.notes.map((note) => (
                <li key={note} className="flex gap-2">
                  <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-amber-400" aria-hidden="true" />
                  {note}
                </li>
              ))}
            </ul>
          ) : null}
        </div>
      </Panel>

      <Panel className="mb-4 border-amber-500/25">
        <div className="flex flex-wrap items-start gap-3 px-4 py-3 text-[11px] leading-relaxed text-muted-foreground">
          <Tag tone="warn">Méthode</Tag>
          <div className="min-w-0 flex-1 space-y-1.5">
            <p>
              <span className="font-medium text-foreground">Température :</span> écart absolu à la
              moyenne de la période supérieur à 1,5 σ.{" "}
              <span className="font-medium text-foreground">Précipitations :</span> cumul supérieur
              à la moyenne + 1,5 σ, avec un minimum absolu de 2 mm.{" "}
              <span className="font-medium text-foreground">Vent :</span> vitesse maximale
              supérieure à la moyenne + 2 σ, avec un minimum absolu de 30 km/h. Les σ sont calculés
              sur l&apos;ensemble des jours de la période chargée ; au maximum 6 écarts sont
              affichés.
            </p>
            <p className="text-amber-200/90">
              Limites : la méthode ne tient pas compte de la saisonnalité (un été normal peut être
              signalé comme chaud si la période inclut l&apos;hiver).{" "}
              <span className="font-medium">
                Une anomalie statistique n&apos;est pas une alerte météorologique officielle.
              </span>
            </p>
          </div>
        </div>
      </Panel>

      <Panel className="mb-4">
        <PanelHeader
          title="Écarts détectés"
          subtitle="Chaque ligne indique la variable, la valeur observée, le seuil utilisé et la priorité."
        />
        {anomalies.length ? (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-border text-[10px] uppercase tracking-wider text-muted-foreground">
                  <th scope="col" className="px-4 py-2 font-medium">Date</th>
                  <th scope="col" className="px-4 py-2 font-medium">Variable</th>
                  <th scope="col" className="px-4 py-2 text-right font-medium">Valeur observée</th>
                  <th scope="col" className="px-4 py-2 text-right font-medium">Moyenne période</th>
                  <th scope="col" className="px-4 py-2 text-right font-medium">Seuil (k·σ)</th>
                  <th scope="col" className="px-4 py-2 text-right font-medium">Écart</th>
                  <th scope="col" className="px-4 py-2 font-medium">Type</th>
                  <th scope="col" className="px-4 py-2 font-medium">Priorité</th>
                </tr>
              </thead>
              <tbody>
                {anomalies.map((a) => (
                  <tr key={`${a.date}-${a.type}`} className="border-b border-border/40 last:border-0 hover:bg-accent/30">
                    <td className="whitespace-nowrap px-4 py-2 font-mono text-foreground">
                      {formatWallDate(a.date, { weekday: "short", day: "2-digit", month: "short", year: "numeric" })}
                    </td>
                    <td className="whitespace-nowrap px-4 py-2 font-medium text-foreground">{a.variable}</td>
                    <td className="px-4 py-2 text-right font-mono text-foreground">
                      {a.observed.toFixed(1)} {a.unit}
                    </td>
                    <td className="px-4 py-2 text-right font-mono text-muted-foreground">
                      {a.mean.toFixed(1)} {a.unit}
                    </td>
                    <td className="px-4 py-2 text-right font-mono text-muted-foreground">
                      {a.threshold.toFixed(1)} {a.unit}
                      <span className="ml-1 text-[10px]">(±{a.sigma} σ)</span>
                    </td>
                    <td className="px-4 py-2 text-right font-mono text-foreground">
                      {a.observed - a.mean > 0 ? "+" : "−"}
                      {Math.abs(a.observed - a.mean).toFixed(1)} {a.unit}
                    </td>
                    <td className="whitespace-nowrap px-4 py-2 text-muted-foreground">{TYPE_LABEL[a.type]}</td>
                    <td className="px-4 py-2">
                      <Tag tone={PRIORITY_TONE[a.priority]}>{a.priority}</Tag>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="px-4 py-5 text-xs leading-relaxed text-muted-foreground">
            Aucun écart statistique ne dépasse les seuils définis sur la période sélectionnée.
            L&apos;absence d&apos;écart ne signifie pas absence de phénomène météorologique
            notable : la méthode est volontairement simple et non saisonnière.
          </p>
        )}
      </Panel>

      <Panel>
        <PanelHeader
          title="Qualité des données historiques"
          subtitle="Contrôle de complétude des trois variables clés (température moyenne, précipitations, vent max) sur les jours chargés."
        />
        {quality ? (
          <div className="grid gap-0 px-4 py-2 md:grid-cols-2">
            <dl className="md:pr-6">
              <div className="flex items-baseline justify-between gap-4 border-b border-border/50 py-2 text-xs">
                <dt className="text-muted-foreground">Jours dans la période</dt>
                <dd className="font-mono text-foreground">{quality.days}</dd>
              </div>
              <div className="flex items-baseline justify-between gap-4 border-b border-border/50 py-2 text-xs">
                <dt className="text-muted-foreground">Complétude (3 variables)</dt>
                <dd className="font-mono text-foreground">{formatValue(quality.completeness, 2)} %</dd>
              </div>
              <div className="flex items-baseline justify-between gap-4 border-b border-border/50 py-2 text-xs">
                <dt className="text-muted-foreground">Valeurs manquantes — température</dt>
                <dd className="font-mono text-foreground">{quality.tempMissing}</dd>
              </div>
            </dl>
            <dl className="md:border-l md:border-border/50 md:pl-6">
              <div className="flex items-baseline justify-between gap-4 border-b border-border/50 py-2 text-xs">
                <dt className="text-muted-foreground">Valeurs manquantes — précipitations</dt>
                <dd className="font-mono text-foreground">{quality.rainMissing}</dd>
              </div>
              <div className="flex items-baseline justify-between gap-4 border-b border-border/50 py-2 text-xs">
                <dt className="text-muted-foreground">Valeurs manquantes — vent</dt>
                <dd className="font-mono text-foreground">{quality.windMissing}</dd>
              </div>
              <div className="py-2 text-[11px] leading-relaxed text-muted-foreground">
                Les valeurs manquantes sont ignorées dans le calcul des moyennes et des σ ; elles
                ne sont jamais remplacées par zéro.
              </div>
            </dl>
          </div>
        ) : (
          <p className="px-4 py-4 text-xs text-muted-foreground">
            Aucune série historique chargée.
          </p>
        )}
      </Panel>
    </div>
  )
}
