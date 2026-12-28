"use client"

import { MapContainer, TileLayer, CircleMarker, Popup, Tooltip } from "react-leaflet"
import { MAP_TILE_ATTRIBUTION, MAP_TILE_URLS } from "@/lib/mapTiles"
import "leaflet/dist/leaflet.css"

export function LocationMap({
  latitude,
  longitude,
  city,
  height = 420,
  zoom = 9,
}: {
  latitude: number
  longitude: number
  city: string
  height?: number
  zoom?: number
}) {
  return (
    <div
      style={{ height }}
      className="w-full overflow-hidden rounded-lg border border-border"
    >
      <MapContainer
        center={[latitude, longitude]}
        zoom={zoom}
        scrollWheelZoom
        style={{ height: "100%", width: "100%", background: "#0b1220" }}
      >
        <TileLayer
          attribution={MAP_TILE_ATTRIBUTION}
          url={MAP_TILE_URLS.base}
          maxZoom={16}
        />
        <TileLayer
          url={MAP_TILE_URLS.labels}
          maxZoom={16}
          opacity={0.9}
        />
        <CircleMarker
          center={[latitude, longitude]}
          radius={10}
          pathOptions={{
            color: "#22d3ee",
            weight: 2,
            fillColor: "#22d3ee",
            fillOpacity: 0.25,
          }}
        >
          <Tooltip direction="top" offset={[0, -8]} opacity={1}>
            {city}
          </Tooltip>
          <Popup>
            {city} · {latitude.toFixed(4)}, {longitude.toFixed(4)}
          </Popup>
        </CircleMarker>
      </MapContainer>
    </div>
  )
}
