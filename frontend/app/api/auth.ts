import { apiFetch } from "./client";

/** Datos de perfil opcionales enviados al crear el perfil por primera vez. */
export type SyncProfileData = {
  name?: string;
  lastName?: string;
  profilePicture?: string;
  age?: number;
  state?: string;
  city?: string;
};

/** Datos editables del perfil ya existente. */
export type UpdateProfileData = {
  name?: string;
  lastName?: string;
  age?: number;
  state?: string;
  city?: string;
};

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

  /**
   * Sincroniza/crea el perfil del usuario en la BD. La cookie viaja sola.
   * `profileData` solo se usa la primera vez que se crea el perfil.
   */
  sync: (profileData?: SyncProfileData) =>
    apiFetch("/api/auth/sync", {
      method: "POST",
      body: JSON.stringify(profileData ?? {}),
    }),

  /** Obtiene el perfil del usuario autenticado. La cookie viaja sola. */
  me: () => apiFetch("/api/auth/me"),

  /** Actualiza nombre, apellido, edad y/o ubicación del perfil del usuario autenticado. */
  updateProfile: (data: UpdateProfileData) =>
    apiFetch("/api/auth/me", {
      method: "PUT",
      body: JSON.stringify(data),
    }),

  /** Sube (o reemplaza) la foto de perfil al bucket privado "profile-pictures". */
  uploadProfilePicture: (file: File) => {
    const formData = new FormData();
    formData.append("file", file);
    return apiFetch("/api/auth/profile-picture", {
      method: "POST",
      body: formData,
    });
  },
};
