import { describe, expect, it } from "vitest";
import {
  continuousPeriods,
  inferGranularity,
  mean,
  normDisease,
  periodLabel,
  ratio,
  round,
  toMs,
  topOfCounts,
} from "../analysis-utils";

describe("analysis-utils", () => {
  it("rounds, computes ratios and means safely", () => {
    expect(round(0.123456, 3)).toBe(0.123);
    expect(ratio(3, 10)).toBe(0.3);
    expect(ratio(5, 0)).toBe(0);
    expect(mean([])).toBe(0);
    expect(mean([10, 20, 30])).toBe(20);
  });

  it("normalizes disease labels and finds top count", () => {
    expect(normDisease("Melanoma")).toBe("Melanoma");
    expect(normDisease("Desconocida")).toBe("Otro");

    const counts = new Map<string, number>([
      ["Acne", 4],
      ["Lunar", 12],
      ["Sarna", 2],
    ]);
    expect(topOfCounts(counts)).toEqual({ key: "Lunar", cases: 12 });
    expect(topOfCounts(new Map())).toEqual({ key: "", cases: -1 });
  });

  it("infers granularity and fills continuous weekly periods", () => {
    const w1 = toMs("2026-01-05");
    const w2 = toMs("2026-01-12");
    const w3 = toMs("2026-01-19");

    expect(inferGranularity([w1, w2])).toBe("week");
    expect(periodLabel(w1, "week")).toBe("2026-01-05");
    expect(periodLabel(w1, "month")).toBe("2026-01");
    expect(continuousPeriods([w1, w3], "week")).toEqual([w1, w2, w3]);
  });
});
