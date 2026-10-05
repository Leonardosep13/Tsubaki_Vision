import { apiFetch } from "./client";
import type { AnalysisComparison } from "../lib/analysis-compare";
import type { AnalysisSummary } from "../lib/analysis-summary";

export type Explanation = {
  explanation: string;
  model: string;
  /** true si se reutilizó una explicación previa del mismo resumen (no se llamó a Gemini). */
  cached: boolean;
};

export const analysisApi = {
  /**
   * Pide a Gemini que explique los patrones de un resumen agregado (solo admin).
   * Se envía únicamente el resumen, nunca filas ni el archivo cargado.
   * Endpoint: POST /api/admin/analysis/explain
   */
  explain: (summary: AnalysisSummary): Promise<Response> =>
    apiFetch("/api/admin/analysis/explain", {
      method: "POST",
      body: JSON.stringify({ summary }),
      // Gemini puede tardar; el backend corta a los 75 s.
      timeoutMs: 90_000,
    }),

  /**
   * Pide a Gemini que explique las discrepancias entre dos análisis de la misma plantilla (solo admin).
   * Las diferencias ya vienen calculadas; se envían solo agregados.
   * Endpoint: POST /api/admin/analysis/compare
   */
  compare: (comparison: AnalysisComparison): Promise<Response> =>
    apiFetch("/api/admin/analysis/compare", {
      method: "POST",
      body: JSON.stringify({ comparison }),
      timeoutMs: 90_000,
    }),
};
