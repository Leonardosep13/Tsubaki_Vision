import { describe, expect, it } from "vitest";
import {
  ageName,
  confidenceName,
  diseaseName,
  divergingColor,
  pct,
  pctOrDash,
  pp,
  tone,
  toneClass,
} from "../analysis-format";

describe("analysis-format", () => {
  it("formats percentages and percentage points", () => {
    expect(pct(0.256, 1)).toBe("25.6 %");
    expect(pctOrDash(null)).toBe("N/D");
    expect(pctOrDash(0.5)).toBe("50.0 %");
    expect(pp(0.035)).toBe("+3.5 pp");
    expect(pp(-0.02)).toBe("-2.0 pp");
  });

  it("maps labels and tones correctly", () => {
    expect(diseaseName("Acne")).toBe("Acné");
    expect(diseaseName("Otro")).toBe("Otro (no estándar)");
    expect(ageName("N/D")).toBe("Sin dato");
    expect(confidenceName("70-89")).toBe("70-89 %");

    expect(tone(0.01)).toBe("flat");
    expect(tone(0.05)).toBe("up");
    expect(tone(-0.05)).toBe("down");
    expect(toneClass(null)).toBe("text-zinc-500");
  });

  it("returns neutral color for invalid ratios and rgba for valid ratios", () => {
    expect(divergingColor(0)).toBe("#F5F5F5");
    expect(divergingColor(Number.NaN)).toBe("#F5F5F5");
    expect(divergingColor(2)).toMatch(/^rgba\(227, 107, 82,/);
    expect(divergingColor(0.5)).toMatch(/^rgba\(59, 130, 246,/);
  });
});
