"use client"

import { MapContainer, TileLayer, CircleMarker, Popup, Tooltip } from "react-leaflet"
import "leaflet/dist/leaflet.css"

export function LocationMap({
  latitude,
  longitude,
  city,
}: {
  latitude: number
  longitude: number
  city: string
}) {
  return (
    <div className="h-60 w-full overflow-hidden rounded-2xl border border-border/60">
      <MapContainer
        center={[latitude, longitude]}
        zoom={8}
        scrollWheelZoom={false}
        style={{ height: "100%", width: "100%" }}
      >
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        <CircleMarker
          center={[latitude, longitude]}
          radius={14}
          pathOptions={{
            color: "#2563eb",
            weight: 2,
            fillColor: "#3b82f6",
            fillOpacity: 0.25,
          }}
        >
          <Tooltip direction="top" offset={[0, -8]} opacity={1}>
            {city}
          </Tooltip>
          <Popup>{city} · {latitude.toFixed(4)}, {longitude.toFixed(4)}</Popup>
        </CircleMarker>
      </MapContainer>
    </div>
  )
}
