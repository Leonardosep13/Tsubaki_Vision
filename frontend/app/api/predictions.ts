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
};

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
  createdAt: string;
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
    });
  },

  /** Historial de predicciones del usuario autenticado. */
  getHistory: (): Promise<Response> => apiFetch("/api/predictions"),
};
