const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000";

/**
 * Wrapper de fetch que envía siempre las cookies HTTP-only al backend.
 * Todas las llamadas al backend deben pasar por aquí.
 */
export async function apiFetch(
  path: string,
  options: RequestInit = {},
): Promise<Response> {
  const isFormData = options.body instanceof FormData;

  return fetch(`${API_URL}${path}`, {
    ...options,
    credentials: "include",
    headers: {
      // FormData define su propio Content-Type (con boundary); dejar que el
      // navegador lo genere en lugar de forzar application/json.
      ...(isFormData ? {} : { "Content-Type": "application/json" }),
      ...options.headers,
    },
  });
}
