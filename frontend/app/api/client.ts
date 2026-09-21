const configuredApiUrl = process.env.NEXT_PUBLIC_API_URL;
const API_TIMEOUT_MS = 8000;

function getApiUrl(): string {
  if (configuredApiUrl) {
    return configuredApiUrl;
  }

  if (typeof window !== "undefined") {
    return `http://${window.location.hostname}:5217`;
  }

  return "http://localhost:5217";
}

type ApiFetchOptions = RequestInit & { timeoutMs?: number };

/**
 * Wrapper de fetch que envía siempre las cookies HTTP-only al backend.
 * Todas las llamadas al backend deben pasar por aquí.
 */
export async function apiFetch(
  path: string,
  options: ApiFetchOptions = {},
): Promise<Response> {
  const { timeoutMs = API_TIMEOUT_MS, ...init } = options;
  const isFormData = init.body instanceof FormData;
  const controller = new AbortController();
  const timeoutId = setTimeout(
    () => controller.abort(new DOMException("Tiempo de espera agotado.", "TimeoutError")),
    timeoutMs,
  );

  try {
    return await fetch(`${getApiUrl()}${path}`, {
      ...init,
      credentials: "include",
      signal: init.signal ?? controller.signal,
      headers: {
        // FormData define su propio Content-Type (con boundary); dejar que el
        // navegador lo genere en lugar de forzar application/json.
        ...(isFormData ? {} : { "Content-Type": "application/json" }),
        ...init.headers,
      },
    });
  } catch (err) {
    if (err instanceof DOMException && err.name === "AbortError") {
      throw new DOMException("Tiempo de espera agotado. Intenta de nuevo.", "TimeoutError");
    }
    throw err;
  } finally {
    clearTimeout(timeoutId);
  }
}
