import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { GET as verificationGET } from "@/app/api/weather/verification/route";
import { archiveVerificationPayload, previousRunsPayload } from "./fixtures";

let ipCounter = 0;
function req(path: string): NextRequest {
  ipCounter += 1;
  return new NextRequest(`http://localhost${path}`, {
    headers: { "x-forwarded-for": `198.51.102.${ipCounter % 250}` },
  });
}

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });
}

const fetchMock = vi.fn<typeof fetch>();

beforeEach(() => {
  fetchMock.mockReset();
  vi.stubGlobal("fetch", fetchMock);
  vi.spyOn(console, "error").mockImplementation(() => {});
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const MODELS = "ecmwf_ifs025,icon_seamless";

describe("GET /api/weather/verification", () => {
  it("400 si coordonnées invalides ou modèle inconnu, sans appel upstream", async () => {
    expect((await verificationGET(req("/api/weather/verification"))).status).toBe(400);
    expect(
      (await verificationGET(req("/api/weather/verification?latitude=abc&longitude=2.35"))).status,
    ).toBe(400);
    expect(
      (
        await verificationGET(
          req(`/api/weather/verification?latitude=48.85&longitude=2.35&models=foo`),
        )
      ).status,
    ).toBe(400);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("200 : interroge Previous Runs puis l'archive ERA5 et calcule MAE / RMSE / biais", async () => {
    const models = MODELS.split(",");
    fetchMock
      .mockResolvedValueOnce(jsonResponse(previousRunsPayload(models, 7)))
      .mockResolvedValueOnce(jsonResponse(archiveVerificationPayload("2026-12-21", 168)));

    const res = await verificationGET(
      req(`/api/weather/verification?latitude=48.85&longitude=2.35&models=${MODELS}`),
    );

    expect(res.status).toBe(200);
    expect(res.headers.get("cache-control")).toContain("s-maxage=10800");
    expect(fetchMock).toHaveBeenCalledTimes(2);

    const body = await res.json();
    expect(body.reference.id).toBe("era5-reanalysis");
    expect(body.period).toEqual({ start: "2026-12-21", end: "2026-12-27", days: 7 });
    expect(body.leadDays).toEqual([1, 2, 3]);
    expect(body.variables).toEqual(["temperature_2m", "precipitation", "wind_speed_10m"]);
    expect(body.missing).toEqual([]);
    expect(body.models.map((m: { modelId: string }) => m.modelId)).toEqual(models);

    const ecmwf = body.models.find((m: { modelId: string }) => m.modelId === "ecmwf_ifs025");
    const tempJ1 = ecmwf.metrics.find(
      (m: { leadDay: number; variable: string }) =>
        m.leadDay === 1 && m.variable === "temperature_2m",
    );
    // Fixture : prévision = référence − 0.5 pour ECMWF à J+1 ; référence = prévision + 1 pour les autres
    expect(tempJ1.n).toBe(168);
    expect(tempJ1.bias).toBeCloseTo(-0.5, 3);
    expect(tempJ1.mae).toBeCloseTo(0.5, 3);
    expect(tempJ1.rmse).toBeCloseTo(0.5, 3);

    const windJ1 = ecmwf.metrics.find(
      (m: { leadDay: number; variable: string }) =>
        m.leadDay === 1 && m.variable === "wind_speed_10m",
    );
    expect(windJ1).toMatchObject({ n: 168, bias: -1, mae: 1, rmse: 1 });

    const icon = body.models.find((m: { modelId: string }) => m.modelId === "icon_seamless");
    const iconTempJ1 = icon.metrics.find(
      (m: { leadDay: number; variable: string }) =>
        m.leadDay === 1 && m.variable === "temperature_2m",
    );
    expect(iconTempJ1.bias).toBeCloseTo(0.5, 3);

    const [previousUrlArg, previousInitArg] = fetchMock.mock.calls[0];
    const previousUrl = previousUrlArg as URL;
    expect(previousUrl.hostname).toBe("previous-runs-api.open-meteo.com");
    expect(previousUrl.searchParams.get("past_days")).toBe("7");
    expect(previousUrl.searchParams.get("forecast_days")).toBe("1");
    expect(previousUrl.searchParams.get("models")).toBe(MODELS);
    expect(previousUrl.searchParams.get("hourly")).toContain("temperature_2m_previous_day3");
    expect((previousInitArg as { next?: { revalidate?: number } }).next?.revalidate).toBe(10800);

    const [archiveUrlArg] = fetchMock.mock.calls[1];
    const archiveUrl = archiveUrlArg as URL;
    expect(archiveUrl.hostname).toBe("archive-api.open-meteo.com");
    expect(archiveUrl.searchParams.get("start_date")).toBe("2026-12-21");
    expect(archiveUrl.searchParams.get("end_date")).toBe("2026-12-27");
    expect(archiveUrl.searchParams.get("timezone")).toBe("auto");
  });

  it("502 si les prévisions passées ou l'archive sont indisponibles", async () => {
    fetchMock.mockResolvedValueOnce(jsonResponse({ error: true, reason: "no data" }));
    const first = await verificationGET(
      req(`/api/weather/verification?latitude=48.85&longitude=2.35&models=${MODELS}`),
    );
    expect(first.status).toBe(502);
    expect(fetchMock).toHaveBeenCalledTimes(1);

    fetchMock.mockReset();
    fetchMock
      .mockResolvedValueOnce(jsonResponse(previousRunsPayload(MODELS.split(","), 7)))
      .mockResolvedValueOnce(jsonResponse({ error: true, reason: "archive down" }));
    const second = await verificationGET(
      req(`/api/weather/verification?latitude=48.85&longitude=2.35&models=${MODELS}`),
    );
    expect(second.status).toBe(502);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
});
