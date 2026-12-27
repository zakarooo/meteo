"use client"

import { useMemo } from "react"
import { Panel, PanelHeader, Tag, ViewHeader, type Tone } from "@/components/app/ui"
import { dataQuality, formatValue } from "@/lib/analysis"
import { formatWallDate } from "@/lib/dates"
import { detectAnomalies, type Anomaly, type WeatherData } from "@/lib/weather"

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
