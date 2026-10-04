import { createContext, useContext } from "react";
import type { SyncProfileData } from "../api/auth";

export type UserProfile = {
  userProfileId: number;
  email: string;
  name: string;
  lastName: string;
  profilePicture: string;
  age: number;
  state: string;
  city: string;
  role: string;
  authUserId: string;
};

export type SessionContextValue = {
  /** Perfil del usuario autenticado, null si no hay sesión. */
  user: UserProfile | null;
  /** true mientras se verifica la sesión inicial contra el backend. */
  loading: boolean;
  /** Mensaje cuando no fue posible comprobar la sesión contra el backend. */
  sessionError: string | null;
  /** Repite la comprobación inicial de sesión. */
  retrySession: () => void;
  /**
   * Establece la cookie HTTP-only, sincroniza el perfil y actualiza el estado.
   * `profileData` solo se usa la primera vez que se crea el perfil (registro).
   */
  login: (accessToken: string, profileData?: SyncProfileData) => Promise<void>;
  /** Borra la cookie, limpia Supabase local y resetea el estado. */
  logout: () => Promise<void>;
  /** Actualiza el perfil en memoria (ej. tras subir una nueva foto de perfil). */
  setUser: (user: UserProfile) => void;
};

export const SessionContext = createContext<SessionContextValue | null>(null);

/**
 * Accede al estado de sesión desde cualquier componente.
 * Debe usarse dentro de <AuthProvider>.
 */
export function useSession(): SessionContextValue {
  const ctx = useContext(SessionContext);
  if (!ctx) {
    throw new Error("useSession debe usarse dentro de <AuthProvider>");
  }
  return ctx;
}
