"use client"

import { useMemo } from "react"
import { SeriesChart } from "@/components/app/charts/SeriesChart"
import { Panel, PanelHeader, Tag, ViewHeader, EmptyState } from "@/components/app/ui"
import { formatValue, monthlySummary, type SeriesRow } from "@/lib/analysis"
import type { WeatherData } from "@/lib/weather"

export function HistoryView({ data }: { data: WeatherData }) {
  const monthly = useMemo(() => monthlySummary(data.historical), [data.historical])

  const tempRows: SeriesRow[] = useMemo(
    () =>
      monthly.map((m) => ({
        key: m.month,
        label: m.label,
        fullLabel: m.label,
        hist: m.tempMean,
        forecast: null,
        compare: null,
        isForecast: false,
        value: m.tempMean,
      })),
    [monthly],
  )

  const rainRows: SeriesRow[] = useMemo(
    () =>
      monthly.map((m) => ({
        key: m.month,
        label: m.label,
        fullLabel: m.label,
        hist: m.rainTotal,
        forecast: null,
        compare: null,
        isForecast: false,
        value: m.rainTotal,
      })),
    [monthly],
  )

  const first = monthly[0]
  const last = monthly[monthly.length - 1]
  const partialMonth =
    (first && first.days < 28) || (last && last.days < 28) ? true : false

  return (
    <div>
      <ViewHeader
        title="Historique climatique"
        description="Agrégation mensuelle des données journalières historiques chargées (période définie dans la barre supérieure, 5 ans maximum). Les calculs sont descriptifs : moyenne, minimum, maximum, cumul et complétude."
        meta={
          monthly.length ? (
            <Tag tone="info">{monthly.length} mois agrégés</Tag>
          ) : null
        }
      />

      {!monthly.length ? (
        <EmptyState
          title="Aucun historique disponible"
          description="Lancez une analyse avec une période historique valide pour afficher les agrégats mensuels."
        />
      ) : (
        <>
          <div className="grid gap-4 xl:grid-cols-2">
            <Panel>
              <PanelHeader
                title="Température moyenne mensuelle (°C)"
                subtitle="Moyenne des températures moyennes journalières de chaque mois."
              />
              <div className="px-4 py-3">
                <SeriesChart
                  rows={tempRows}
                  unit="°C"
                  color="#22d3ee"
                  kind="line"
                  decimals={1}
                  tableLabel="Données mensuelles — température"
                  ariaLabel="Graphique de la température moyenne mensuelle en degrés Celsius"
                />
              </div>
            </Panel>
            <Panel>
              <PanelHeader
                title="Précipitations mensuelles (mm)"
                subtitle="Cumul des précipitations journalières de chaque mois."
              />
              <div className="px-4 py-3">
                <SeriesChart
                  rows={rainRows}
                  unit="mm"
                  color="#3b82f6"
                  kind="bar"
                  decimals={1}
                  domain={[0, "auto"]}
                  tableLabel="Données mensuelles — précipitations"
                  ariaLabel="Graphique du cumul mensuel de précipitations en millimètres"
                />
              </div>
            </Panel>
          </div>

          <Panel className="mt-4">
            <PanelHeader
              title="Tableau mensuel"
              subtitle={
                partialMonth
                  ? "Le premier et/ou le dernier mois sont partiels (moins de 28 jours de données) : leurs cumuls ne sont pas comparables à des mois complets."
                  : "Chaque ligne agrège les jours disponibles du mois correspondant."
              }
            />
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-border text-[10px] uppercase tracking-wider text-muted-foreground">
                    <th scope="col" className="px-4 py-2 font-medium">Mois</th>
                    <th scope="col" className="px-4 py-2 text-right font-medium">Jours</th>
                    <th scope="col" className="px-4 py-2 text-right font-medium">T moy. (°C)</th>
                    <th scope="col" className="px-4 py-2 text-right font-medium">T min (°C)</th>
                    <th scope="col" className="px-4 py-2 text-right font-medium">T max (°C)</th>
                    <th scope="col" className="px-4 py-2 text-right font-medium">Pluie (mm)</th>
                    <th scope="col" className="px-4 py-2 text-right font-medium">Humidité moy. (%)</th>
                    <th scope="col" className="px-4 py-2 text-right font-medium">Vent max (km/h)</th>
                  </tr>
                </thead>
                <tbody>
                  {monthly.map((m) => (
                    <tr key={m.month} className="border-b border-border/40 last:border-0 hover:bg-accent/30">
                      <td className="whitespace-nowrap px-4 py-2 font-medium capitalize text-foreground">
                        {m.label}
                        {m.days < 28 ? (
                          <span className="ml-2 font-mono text-[10px] normal-case text-amber-300">
                            partiel
                          </span>
                        ) : null}
                      </td>
                      <td className="px-4 py-2 text-right font-mono text-muted-foreground">{m.days}</td>
                      <td className="px-4 py-2 text-right font-mono text-foreground">{formatValue(m.tempMean, 1)}</td>
                      <td className="px-4 py-2 text-right font-mono text-foreground">{formatValue(m.tempMin, 1)}</td>
                      <td className="px-4 py-2 text-right font-mono text-foreground">{formatValue(m.tempMax, 1)}</td>
                      <td className="px-4 py-2 text-right font-mono text-foreground">{formatValue(m.rainTotal, 1)}</td>
                      <td className="px-4 py-2 text-right font-mono text-foreground">{formatValue(m.humidityMean, 0)}</td>
                      <td className="px-4 py-2 text-right font-mono text-foreground">{formatValue(m.windMax, 1)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Panel>

          <p className="mt-3 text-[11px] leading-relaxed text-muted-foreground">
            Les données historiques proviennent de la réanalyse Open-Meteo (ERA5 / ERA5-Land, grille
            d&apos;environ 9 à 25 km). Elles ne remplacent pas des mesures de station et ne
            constituent pas une normale climatologique de référence.
          </p>
        </>
      )}
    </div>
  )
}
