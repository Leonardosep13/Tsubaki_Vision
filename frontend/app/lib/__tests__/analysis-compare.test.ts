import { describe, expect, it } from "vitest";
import { compareDatasets } from "../analysis-compare";
import type { AnalysisDataset } from "../analysis-package";

function makeGeographicDataset(casesAcne: number, casesMelanoma: number): AnalysisDataset {
  return {
    template: "geographic",
    dataSource: "real",
    generatedAtUtc: "2026-06-01T00:00:00Z",
    rowCount: 2,
    filtersKnown: true,
    filters: {
      dateFrom: null,
      dateTo: null,
      state: null,
      city: null,
      zone: null,
      skinDisease: null,
      review: null,
      minCases: null,
      granularity: null,
    },
    rows: [
      {
        state: "Jalisco",
        city: "Guadalajara",
        zone: "rostro",
        skinDisease: "Acne",
        cases: casesAcne,
        avgDangerLevel: 0.2,
        maxDangerLevel: 0.4,
        reviewedCount: 5,
        confirmedCount: 4,
      },
      {
        state: "Jalisco",
        city: "Guadalajara",
        zone: "torso",
        skinDisease: "Melanoma",
        cases: casesMelanoma,
        avgDangerLevel: 0.8,
        maxDangerLevel: 0.95,
        reviewedCount: 5,
        confirmedCount: 5,
      },
    ],
  };
}

describe("analysis-compare", () => {
  it("rejects datasets with different templates", () => {
    const geo = makeGeographicDataset(10, 5);
    const ts: AnalysisDataset = {
      ...geo,
      template: "timeseries",
      rows: [],
    };
    const result = compareDatasets(geo, ts);
    expect(result.ok).toBe(false);
  });

  it("rejects datasets with zero rows", () => {
    const a = makeGeographicDataset(10, 5);
    const b: AnalysisDataset = { ...makeGeographicDataset(10, 5), rowCount: 0, rows: [] };
    const result = compareDatasets(a, b);
    expect(result.ok).toBe(false);
  });

  it("compares two geographic datasets and computes share deltas", () => {
    const a = makeGeographicDataset(80, 20);
    const b = makeGeographicDataset(50, 50);

    const result = compareDatasets(a, b);
    expect(result.ok).toBe(true);
    if (!result.ok || result.comparison.template !== "geographic") return;

    const melanoma = result.comparison.byDisease.find((d) => d.disease === "Melanoma");
    expect(melanoma).toBeDefined();
    expect(melanoma!.shareA).toBe(0.2);
    expect(melanoma!.shareB).toBe(0.5);
    expect(melanoma!.deltaShare).toBe(0.3);
  });
});
