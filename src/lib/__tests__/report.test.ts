import { describe, expect, it } from "vitest";
import { generateReportHtml } from "@/lib/report";
import { makeWeatherData } from "../../../tests/fixtures";

describe("generateReportHtml", () => {
  it("retourne une chaîne vide si l'historique ou les prévisions manquent", () => {
    expect(generateReportHtml(makeWeatherData({ forecast: null }))).toBe("");
    expect(generateReportHtml(makeWeatherData({ historical: null }))).toBe("");
  });

  it("échappe les données externes (ville, pays)", () => {
    const html = generateReportHtml(
      makeWeatherData({
        city: '<script>alert(1)</script>Paris',
        country: 'Fr"ance & <b>co</b>',
      }),
    );
    expect(html).not.toContain("<script>alert(1)</script>");
    expect(html).toContain("&lt;script&gt;alert(1)&lt;/script&gt;Paris");
    expect(html).toContain("Fr&quot;ance &amp; &lt;b&gt;co&lt;/b&gt;");
  });

  it("ne présente aucune méthode fictive comme appliquée", () => {
    const html = generateReportHtml(makeWeatherData());
    expect(html.toLowerCase()).not.toContain("inférence bayésienne");
    expect(html.toLowerCase()).not.toContain("corrélation spatiale");
    expect(html.toLowerCase()).not.toContain("notre modèle prédit");
    expect(html.toLowerCase()).not.toContain("notre algorithme");
    expect(html.toLowerCase()).not.toContain("indice de confiance");
    expect(html).not.toContain("% de certitude");
  });

  it("décrit explicitement ce qui n'est pas fait et les limites", () => {
    const html = generateReportHtml(makeWeatherData());
    expect(html).toContain("Ce que Data Sense Pro ne fait pas");
    expect(html).toContain("ne produit aucun modèle prédictif");
    expect(html).toContain("Limites d'utilisation");
    expect(html).toContain("Traçabilité");
    expect(html).toContain("Open-Meteo");
    expect(html).toContain("Coordonnées");
    expect(html).toContain("σ =");
    expect(html).not.toContain("Cadre Institutionnel");
  });

  it("inclut les prévisions, les écarts et la période", () => {
    const html = generateReportHtml(makeWeatherData());
    expect(html).toContain("2026-12-20");
    expect(html).toContain("29 déc.");
    expect(html).toContain("Écarts Statistiques Détectés");
    expect(html).toContain("Prévisions sur 10 jours");
    expect(html).toContain("48.8500");
  });
});
