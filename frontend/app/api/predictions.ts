import { apiFetch } from "./client";

export type DiagnosisResult = {
  skinDisease: string;
  aiFeedback: string;
  percentDangerLevel: number;
};

export type DiagnosisRequest = {
  file: File;
  zone: string;
  symptoms: string;
  additionalInfo: string;
  age: number;
  state: string;
  city: string;
};

export type SavePredictionRequest = DiagnosisRequest & DiagnosisResult;

export type PredictionHistoryItem = {
  predictionId: number;
  skinDisease: string;
  aiFeedback: string;
  percentDangerLevel: number;
  imageUrl: string;
  zone: string;
  symptoms: string;
  additionalInfo: string;
  age: number;
  state: string;
  city: string;
  createdAt: string;
};

export type PredictionHistoryFilters = {
  zone?: string;
  skinDisease?: string;
  riskLevel?: "low" | "medium" | "high";
  dateFrom?: string;
  dateTo?: string;
};

export const predictionsApi = {
  /**
   * Envía la imagen y los datos al backend → FastAPI → modelo.
   * Endpoint: POST /api/predictions/diagnosis (multipart/form-data)
   */
  diagnose: (req: DiagnosisRequest): Promise<Response> => {
    const form = new FormData();
    form.append("file", req.file, req.file.name);
    form.append("zone", req.zone);
    form.append("symptoms", req.symptoms);
    form.append("additionalInfo", req.additionalInfo);
    form.append("age", String(req.age));

    return apiFetch("/api/predictions/diagnosis", {
      method: "POST",
      body: form,
      // El modelo de IA puede tardar más que una llamada API normal.
      timeoutMs: 60_000,
    });
  },

  /**
   * Persiste un diagnóstico ya generado (el usuario decidió guardarlo).
   * Endpoint: POST /api/predictions (multipart/form-data)
   */
  save: (req: SavePredictionRequest): Promise<Response> => {
    const form = new FormData();
    form.append("file", req.file, req.file.name);
    form.append("zone", req.zone);
    form.append("symptoms", req.symptoms);
    form.append("additionalInfo", req.additionalInfo);
    form.append("age", String(req.age));
    form.append("state", req.state);
    form.append("city", req.city);
    form.append("skinDisease", req.skinDisease);
    form.append("aiFeedback", req.aiFeedback);
    form.append("percentDangerLevel", String(req.percentDangerLevel));

    return apiFetch("/api/predictions", {
      method: "POST",
      body: form,
      timeoutMs: 30_000,
    });
  },

  /** Historial de predicciones del usuario autenticado (con filtros opcionales). */
  getHistory: (filters?: PredictionHistoryFilters): Promise<Response> => {
    const params = new URLSearchParams();
    if (filters?.zone) params.set("zone", filters.zone);
    if (filters?.skinDisease) params.set("skinDisease", filters.skinDisease);
    if (filters?.riskLevel) params.set("riskLevel", filters.riskLevel);
    if (filters?.dateFrom) params.set("dateFrom", filters.dateFrom);
    if (filters?.dateTo) params.set("dateTo", filters.dateTo);

    const query = params.toString();
    return apiFetch(`/api/predictions${query ? `?${query}` : ""}`);
  },

  /** Elimina una predicción del historial. */
  delete: (predictionId: number): Promise<Response> =>
    apiFetch(`/api/predictions/${predictionId}`, { method: "DELETE" }),
};
