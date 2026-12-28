"use client"

import dynamic from "next/dynamic"
import { Panel, PanelHeader, Tag, KeyValue, ViewHeader } from "@/components/app/ui"
import { formatValue } from "@/lib/analysis"
import { formatWallDate, formatWallTime } from "@/lib/dates"
import { getWeatherLabel, windDirectionLabel, type WeatherData } from "@/lib/weather"

const LocationMap = dynamic(
  () => import("@/components/weather/LocationMap").then((m) => m.LocationMap),
  {
    ssr: false,
    loading: () => (
      <div className="h-[440px] w-full animate-pulse rounded-lg border border-border bg-card" />
    ),
  },
)

export function MapView({ data }: { data: WeatherData }) {
  const current = data.forecast?.current
  const windDir = current?.wind_direction_10m

  return (
    <div>
      <ViewHeader
        title="Cartographie"
        description="Position de la localisation analysée, coordonnées et conditions courantes. La carte utilise un fond sombre Esri Dark Gray Canvas (données OpenStreetMap) ; la molette et les contrôles permettent le zoom et le déplacement."
        meta={<Tag tone="info">Localisation unique</Tag>}
      />

      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_320px]">
        <Panel className="overflow-hidden">
          <PanelHeader
            title={`Carte — ${data.city}`}
            subtitle="Projection Web Mercator · fond de carte tuilé Esri Dark Gray Canvas (base + libellés, données OpenStreetMap)"
          />
          <div className="p-3">
            <LocationMap
              key={`${data.latitude}-${data.longitude}`}
              latitude={data.latitude}
              longitude={data.longitude}
              city={data.city}
              height={440}
            />
          </div>
        </Panel>

        <div className="space-y-4">
          <Panel>
            <PanelHeader title="Références géographiques" />
            <dl className="px-4 py-2">
              <KeyValue label="Localisation" value={data.city} />
              <KeyValue label="Pays" value={data.country || "—"} />
              <KeyValue label="Latitude" value={`${data.latitude.toFixed(4)}°`} />
              <KeyValue label="Longitude" value={`${data.longitude.toFixed(4)}°`} />
              <KeyValue label="Fuseau horaire" value={data.timezone ?? "—"} />
              <KeyValue
                label="Élévation (géocodage)"
                value={data.elevation != null ? `${Math.round(data.elevation)} m` : "—"}
              />
              <KeyValue label="Source du géocodage" value="Open-Meteo Geocoding" />
            </dl>
          </Panel>

          <Panel>
            <PanelHeader
              title="Contexte météorologique"
              subtitle="Conditions au point de grille le plus proche de ces coordonnées."
            />
            <dl className="px-4 py-2">
              <KeyValue label="Condition" value={getWeatherLabel(current?.weather_code)} />
              <KeyValue
                label="Température"
                value={formatValue(current?.temperature_2m, 1)}
                sub="°C"
              />
              <KeyValue
                label="Humidité relative"
                value={formatValue(current?.relative_humidity_2m, 0)}
                sub="%"
              />
              <KeyValue
                label="Vent à 10 m"
                value={formatValue(current?.wind_speed_10m, 1)}
                sub="km/h"
              />
              <KeyValue
                label="Direction du vent"
                value={
                  typeof windDir === "number"
                    ? `${windDirectionLabel(windDir)} (${Math.round(windDir)}°)`
                    : "—"
                }
              />
              <KeyValue
                label="Pression (niveau mer)"
                value={formatValue(current?.pressure_msl, 1)}
                sub="hPa"
              />
              <KeyValue
                label="Heure locale"
                value={
                  current?.time
                    ? `${formatWallDate(current.time, { weekday: "short", day: "2-digit", month: "short" })} ${formatWallTime(current.time)}`
                    : "—"
                }
              />
            </dl>
          </Panel>

          <p className="text-[11px] leading-relaxed text-muted-foreground">
            <span className="font-medium text-foreground">Localisations comparables :</span> non
            disponibles dans cette version. Une seule localisation est analysée à la fois ;
            l&apos;application n&apos;affiche pas de villes voisines sans données chargées pour
            celles-ci.
          </p>
        </div>
      </div>
    </div>
  )
}
