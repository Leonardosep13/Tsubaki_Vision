/**
 * Utilidades para mostrar errores del backend sin filtrar detalles internos.
 *
 * - En respuestas 4xx se usa el `message` del backend (son validaciones controladas,
 *   p. ej. "La imagen no puede superar 5 MB.").
 * - En respuestas 5xx (o sin cuerpo) se muestra siempre un mensaje genérico, para
 *   que nunca lleguen al usuario stack traces, nombres de servicios o respuestas crudas.
 */

const GENERIC_SERVER_ERROR = "Ocurrió un error en el servidor. Intenta de nuevo más tarde.";
const GENERIC_REQUEST_ERROR = "No se pudo completar la solicitud.";
const MAX_MESSAGE_LENGTH = 200;

const STATUS_MESSAGES: Record<number, string> = {
  401: "Tu sesión expiró. Vuelve a iniciar sesión.",
  403: "No tienes permiso para realizar esta acción.",
  413: "El archivo es demasiado grande.",
  429: "Demasiadas solicitudes. Espera un momento e inténtalo de nuevo.",
};

export async function getApiErrorMessage(res: Response, fallback?: string): Promise<string> {
  if (res.status >= 500) {
    return fallback ?? GENERIC_SERVER_ERROR;
  }

  const body = (await res.json().catch(() => null)) as { message?: unknown } | null;
  const message = typeof body?.message === "string" ? body.message.trim() : "";

  if (message && message.length <= MAX_MESSAGE_LENGTH) {
    return message;
  }

  return STATUS_MESSAGES[res.status] ?? fallback ?? GENERIC_REQUEST_ERROR;
}

/**
 * Mensaje seguro para errores lanzados en el cliente (red caída, timeout, etc.).
 * Sólo se muestran mensajes propios; cualquier otro error se reemplaza por uno genérico.
 */
export function getClientErrorMessage(err: unknown, fallback = "No se pudo conectar con el servidor."): string {
  if (err instanceof DOMException && err.name === "TimeoutError") {
    return err.message;
  }
  if (err instanceof ApiError) {
    return err.message;
  }
  return fallback;
}

/** Error con un mensaje ya saneado, apto para mostrarse al usuario. */
export class ApiError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ApiError";
  }
}

/** Escapa texto para interpolarlo de forma segura dentro de HTML (p. ej. en SweetAlert `html`). */
export function escapeHtml(value: unknown): string {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}
