import { describe, expect, it } from "vitest";
import {
  forecastQuerySchema,
  geocodingQuerySchema,
  historicalQuerySchema,
  zodErrorMessage,
} from "@/lib/schemas";

const validHistorical = {
  latitude: "48.85",
  longitude: "2.35",
  start_date: "2020-01-01",
  end_date: "2020-12-31",
};

describe("forecastQuerySchema", () => {
  it("accepte des coordonnées valides et les convertit en nombres", () => {
    const parsed = forecastQuerySchema.safeParse({ latitude: " -18.91 ", longitude: "47.53" });
    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data.latitude).toBeCloseTo(-18.91, 5);
      expect(parsed.data.longitude).toBeCloseTo(47.53, 5);
    }
  });

  it.each([
    ["latitude non numérique", { latitude: "abc", longitude: "2.35" }],
    ["latitude hors bornes", { latitude: "91", longitude: "2.35" }],
    ["longitude hors bornes", { latitude: "48", longitude: "181" }],
    ["injection de paramètre", { latitude: "48.85", longitude: "2.35&hourly=foo" }],
    ["vide", { latitude: "", longitude: "" }],
  ])("rejette : %s", (_label, input) => {
    expect(forecastQuerySchema.safeParse(input).success).toBe(false);
  });
});

describe("historicalQuerySchema", () => {
  it("accepte une période valide", () => {
    expect(historicalQuerySchema.safeParse(validHistorical).success).toBe(true);
  });

  it("rejette une date inexistante", () => {
    expect(
      historicalQuerySchema.safeParse({ ...validHistorical, start_date: "2025-02-30" }).success,
    ).toBe(false);
  });

  it("rejette une date de fin antérieure au début", () => {
    const parsed = historicalQuerySchema.safeParse({
      ...validHistorical,
      start_date: "2025-01-05",
      end_date: "2025-01-01",
    });
    expect(parsed.success).toBe(false);
    if (!parsed.success) expect(zodErrorMessage(parsed.error)).toContain("end_date");
  });

  it("rejette une période de plus de 5 ans", () => {
    const parsed = historicalQuerySchema.safeParse({
      ...validHistorical,
      start_date: "2015-01-01",
      end_date: "2020-06-01",
    });
    expect(parsed.success).toBe(false);
    if (!parsed.success) expect(zodErrorMessage(parsed.error)).toContain("5 ans");
  });

  it("rejette une date antérieure à 1940", () => {
    const parsed = historicalQuerySchema.safeParse({
      ...validHistorical,
      start_date: "1930-01-01",
      end_date: "1930-12-31",
    });
    expect(parsed.success).toBe(false);
    if (!parsed.success) expect(zodErrorMessage(parsed.error)).toContain("1940");
  });

  it("rejette une date de fin dans le futur", () => {
    const parsed = historicalQuerySchema.safeParse({
      ...validHistorical,
      start_date: "2999-01-01",
      end_date: "2999-12-31",
    });
    expect(parsed.success).toBe(false);
    if (!parsed.success) expect(zodErrorMessage(parsed.error)).toContain("futur");
  });
});

describe("geocodingQuerySchema", () => {
  it("nettoie le nom de ville", () => {
    const parsed = geocodingQuerySchema.safeParse({ name: "  Antananarivo  " });
    expect(parsed.success).toBe(true);
    if (parsed.success) expect(parsed.data.name).toBe("Antananarivo");
  });

  it("rejette un nom vide ou trop long", () => {
    expect(geocodingQuerySchema.safeParse({ name: "" }).success).toBe(false);
    expect(geocodingQuerySchema.safeParse({ name: "a".repeat(101) }).success).toBe(false);
  });
});
