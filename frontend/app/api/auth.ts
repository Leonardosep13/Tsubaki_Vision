import { apiFetch } from "./client";

/**
 * Peticiones al módulo de autenticación del backend.
 * El token vive exclusivamente en una cookie HTTP-only;
 * el frontend nunca lo almacena ni lo envía manualmente.
 */
export const authApi = {
  /** Envía el access_token al backend para que lo guarde en una cookie HTTP-only. */
  login: (accessToken: string) =>
    apiFetch("/api/auth/login", {
      method: "POST",
      body: JSON.stringify({ accessToken }),
    }),

  /** Borra la cookie HTTP-only del backend. */
  logout: () => apiFetch("/api/auth/logout", { method: "POST" }),

  /** Sincroniza/crea el perfil del usuario en la BD. La cookie viaja sola. */
  sync: () =>
    apiFetch("/api/auth/sync", {
      method: "POST",
      body: JSON.stringify({}),
    }),

  /** Obtiene el perfil del usuario autenticado. La cookie viaja sola. */
  me: () => apiFetch("/api/auth/me"),
};
