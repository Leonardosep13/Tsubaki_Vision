import { apiFetch } from "./client";

export type ChatTurn = {
  role: "user" | "model";
  text: string;
};

export type ChatResponse = {
  reply: string;
};

export const chatApi = {
  /**
   * Envía un mensaje al asistente virtual.
   * El historial se mantiene en el cliente y se envía en cada petición.
   */
  sendMessage(message: string, history: ChatTurn[]): Promise<Response> {
    return apiFetch("/api/chat", {
      method: "POST",
      body: JSON.stringify({ message, history }),
      timeoutMs: 30_000, // Gemini puede tardar más que el timeout por defecto
    });
  },
};
