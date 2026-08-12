import { apiFetch } from "./client";

const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:5217";

export type PredictionResult = {
  predictionId: number;
  skinDisease: string;
  aiFeedback: string;
  percentDangerLevel: number;
  imageUrl: string;
  age: string;
  zone: string;
  syntoms: string;
  addtionalInfo: string;
  createdAt: string;
  userProfileId: number;
};

export const predictionsApi = {
  /**
   * Envía la imagen y los datos del formulario al backend.
   * Devuelve el resultado del análisis de la IA.
   * La cookie de sesión viaja sola (credentials: include).
   */
  analyze: (
    image: File,
    data: {
      patientName: string;
      age: string;
      zone: string;
      symptoms: string;
      additionalInfo: string;
    }
  ): Promise<Response> => {
    const formData = new FormData();
    formData.append("image", image);
    formData.append("age", data.age);
    formData.append("zone", data.zone);
    formData.append("symptoms", data.symptoms);
    formData.append("additionalInfo", data.additionalInfo);

    return fetch(`${API_URL}/api/predictions`, {
      method: "POST",
      credentials: "include",
      // No establecemos Content-Type — el navegador lo pone automáticamente con el boundary correcto
      body: formData,
    });
  },

  /** Obtiene el historial de predicciones del usuario autenticado. */
  getHistory: (): Promise<Response> =>
    apiFetch("/api/predictions"),
};
