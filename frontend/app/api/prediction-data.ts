import { apiFetch } from "./client";

export type DataTemplate =
  | "geographic"
  | "timeseries"
  | "symptoms"
  | "quality"
  | "ageprofile";

export type ReviewFilter = "reviewed" | "unreviewed" | "confirmed" | "refuted";

export type PredictionDataQuery = {
  template: DataTemplate;
  dateFrom?: string;
  dateTo?: string;
  state?: string;
  city?: string;
  zone?: string;
  skinDisease?: string;
  review?: ReviewFilter;
  minCases?: number;
  granularity?: "week" | "month";
  page: number;
  pageSize: number;
};

// Ninguna fila incluye datos personales (nombre, correo, foto, ids de usuario ni texto libre).

export type GeographicRow = {
  state: string;
  city: string;
  zone: string;
  skinDisease: string;
  cases: number;
  reviewed: number;
  confirmed: number;
  avgDanger: number;
  maxDanger: number;
};

export type TimeSeriesRow = {
  periodStart: string;
  state: string;
  skinDisease: string;
  cases: number;
  reviewed: number;
  confirmed: number;
  avgDanger: number;
  maxDanger: number;
  p95Danger: number;
};

export type PredictionDataFilters = Omit<PredictionDataQuery, "page" | "pageSize">;

function toParams({ minCases, ...filters }: PredictionDataFilters): URLSearchParams {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(filters)) {
    // La plantilla va en la ruta, no en la query.
    if (key !== "template" && value) params.set(key, value);
  }
  if (minCases && minCases > 1) params.set("minCases", String(minCases));
  return params;
}

export type SymptomRow = {
  symptom: string;
  skinDisease: string;
  /** Predicciones de esta enfermedad que reportaron este síntoma. */
  cases: number;
  /** Predicciones (de cualquier enfermedad) que reportaron este síntoma. */
  symptomCases: number;
  /** Predicciones de esta enfermedad (con o sin síntomas). */
  diseaseCases: number;
  /** Todas las predicciones del alcance de la consulta. */
  totalCases: number;
};

export type QualityRow = {
  periodStart: string;
  skinDisease: string;
  /** Rango de confianza de la CNN en %: 0-49, 50-69, 70-89, 90-100 o N/D. */
  confidenceBin: string;
  cases: number;
  /** Casos con la clase de la CNN guardada. */
  withCnn: number;
  /** Casos en que la clase de la CNN coincide con la enfermedad final. */
  cnnAgrees: number;
  reviewed: number;
  confirmed: number;
};

export type AgeProfileRow = {
  /** 0-17, 18-29, 30-44, 45-59, 60+ o N/D (sin edad). */
  ageGroup: string;
  skinDisease: string;
  cases: number;
  avgDanger: number;
  /** Casos con riesgo alto (>= 0.66). */
  highRiskCases: number;
  reviewed: number;
  confirmed: number;
};

export const predictionDataApi = {
  /** Datos anonimizados de una plantilla (solo admin). Endpoint: GET /api/admin/prediction-data/{template} */
  search: ({ page, pageSize, ...filters }: PredictionDataQuery): Promise<Response> => {
    const params = toParams(filters);
    params.set("page", String(page));
    params.set("pageSize", String(pageSize));
    return apiFetch(`/api/admin/prediction-data/${filters.template}?${params.toString()}`);
  },

  /**
   * CSV con todas las filas que cumplen los filtros (sin paginar).
   * Endpoint: GET /api/admin/prediction-data/{template}/csv
   */
  exportCsv: (filters: PredictionDataFilters): Promise<Response> =>
    apiFetch(`/api/admin/prediction-data/${filters.template}/csv?${toParams(filters).toString()}`, {
      // Generar el archivo puede tardar bastante más que una consulta paginada.
      timeoutMs: 120_000,
    }),

  /**
   * Paquete .zip con el CSV y un metadata.json con los filtros usados (para el Dashboard de Análisis).
   * Endpoint: GET /api/admin/prediction-data/{template}/export
   */
  exportPackage: (filters: PredictionDataFilters): Promise<Response> =>
    apiFetch(`/api/admin/prediction-data/${filters.template}/export?${toParams(filters).toString()}`, {
      timeoutMs: 120_000,
    }),
};
