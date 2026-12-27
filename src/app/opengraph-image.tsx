import { ImageResponse } from "next/og";

export const alt = "Data Sense Pro — Poste d'analyse météorologique";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default async function OpengraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "72px",
          background: "linear-gradient(135deg, #060a12 0%, #0b1220 55%, #0c2a44 100%)",
          color: "#e2e8f0",
          fontFamily: "sans-serif",
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 16,
            fontSize: 24,
            letterSpacing: 6,
            textTransform: "uppercase",
            color: "#67e8f9",
          }}
        >
          Data Sense Pro
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
          <div style={{ fontSize: 74, fontWeight: 700, lineHeight: 1.02, letterSpacing: -1.5 }}>
            Poste d&apos;analyse météorologique
          </div>
          <div style={{ fontSize: 30, color: "#94a3b8" }}>
            Séries historiques · statistiques descriptives · prévisions à 10 jours
          </div>
        </div>

        <div style={{ display: "flex", gap: 28, fontSize: 24, color: "#cbd5e1" }}>
          <span>Vue d&apos;ensemble</span>
          <span style={{ color: "#475569" }}>/</span>
          <span>Analyse</span>
          <span style={{ color: "#475569" }}>/</span>
          <span>Prévisions</span>
          <span style={{ color: "#475569" }}>/</span>
          <span>Cartographie</span>
          <span style={{ color: "#475569" }}>/</span>
          <span>Anomalies</span>
          <span style={{ color: "#475569" }}>/</span>
          <span>Rapports</span>
        </div>
      </div>
    ),
    size,
  );
}
