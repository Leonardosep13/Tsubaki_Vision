import { apiFetch } from "./client";

export type DataTemplate = "geographic" | "timeseries" | "associations" | "clustering";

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

export type AssociationRow = {
  caseId: number;
  ageGroup: string | null;
  zone: string;
  skinDisease: string;
  symptoms: string[];
};

export type ClusteringRow = {
  caseId: number;
  age: number | null;
  state: string;
  city: string;
  zone: string;
  skinDisease: string;
  percentDangerLevel: number;
  confidence: number | null;
  isCorrect: boolean | null;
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
};
