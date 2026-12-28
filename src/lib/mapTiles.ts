/**
 * Configuration du fond de carte Leaflet (projection Web Mercator).
 *
 * Les tuiles CARTO historiques (`basemaps.cartocdn.com/...`) ne sont plus
 * utilisables sans clé API depuis le 29/12/2026 : elles répondent HTTP 200 mais
 * affichent le filigrane « API KEY REQUIRED — carto.com/basemaps ». Aucune clé
 * n'étant ajoutée au projet, le fond sombre bascule sur Esri World Dark Gray
 * Canvas (tuiles publiques sans clé, HTTP 200, CORS `*`, cache 24 h), avec la
 * couche de libellés World Dark Gray Reference.
 *
 * Ordre des placeholders Leaflet : `{z}/{y}/{x}` (et non `{z}/{x}/{y}`).
 */
export const MAP_TILE_URLS = {
  base: "https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Base/MapServer/tile/{z}/{y}/{x}",
  labels:
    "https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Reference/MapServer/tile/{z}/{y}/{x}",
} as const

export const MAP_TILE_ATTRIBUTION =
  'Tiles &copy; <a href="https://www.esri.com/">Esri</a> — Esri, HERE, Garmin, &copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors, and the GIS user community'
