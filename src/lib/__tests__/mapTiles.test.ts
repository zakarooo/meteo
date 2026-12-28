import { describe, expect, it } from "vitest";
import { MAP_TILE_ATTRIBUTION, MAP_TILE_URLS } from "@/lib/mapTiles";

describe("fond de carte — tuiles Web Mercator", () => {
  it("utilise Esri World Dark Gray (base + libellés) avec l'ordre {z}/{y}/{x} et les attributions", () => {
    for (const url of [MAP_TILE_URLS.base, MAP_TILE_URLS.labels]) {
      expect(url.startsWith("https://server.arcgisonline.com/")).toBe(true);
      expect(url).toContain("/tile/{z}/{y}/{x}");
      expect(url).not.toContain("cartocdn");
    }
    expect(MAP_TILE_URLS.base).toContain("World_Dark_Gray_Base");
    expect(MAP_TILE_URLS.labels).toContain("World_Dark_Gray_Reference");
    expect(MAP_TILE_ATTRIBUTION).toContain("Esri");
    expect(MAP_TILE_ATTRIBUTION).toContain("OpenStreetMap");
  });
});
