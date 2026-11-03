"use client";

import { useCallback, useEffect, useState } from "react";
import { authApi, type SyncProfileData } from "../api/auth";
import { supabase } from "../../lib/supabase";
import { ApiError } from "../api/errors";
import type { SessionContextValue, UserProfile } from "../context/session-context";

/**
 * Encapsula todo el estado y la lógica de sesión.
 * Diseñado para ser consumido únicamente por AuthProvider.
 */
export function useSessionState(): SessionContextValue {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [sessionError, setSessionError] = useState<string | null>(null);
  const [retryKey, setRetryKey] = useState(0);

  // Verificar sesión existente al montar (la cookie viaja sola)
  useEffect(() => {
    let cancelled = false;

    async function checkSession() {
      try {
        const res = await authApi.me();

        if (res.ok && !cancelled) {
          const profile: UserProfile = await res.json();
          setUser(profile);
        } else if (res.status === 404) {
          // Cookie válida pero sin perfil en la BD: se descarta para volver al login.
          await authApi.logout().catch(() => undefined);
          if (!cancelled) setUser(null);
        } else if (res.status !== 401 && !cancelled) {
          setSessionError("El backend no respondió correctamente.");
          setUser(null);
        }
      } catch {
        if (!cancelled) {
          setSessionError(
            "No se pudo comprobar tu sesión. Inténtalo de nuevo más tarde.",
          );
          setUser(null);
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    void checkSession();
    return () => {
      cancelled = true;
    };
  }, [retryKey]);

  const retrySession = useCallback(() => {
    setLoading(true);
    setSessionError(null);
    setRetryKey((currentKey) => currentKey + 1);
  }, []);

  const login = useCallback(async (accessToken: string, profileData?: SyncProfileData) => {
    // 1. Backend guarda el token en cookie HTTP-only
    const loginRes = await authApi.login(accessToken);
    if (!loginRes.ok) {
      throw new ApiError("No fue posible establecer la sesión.");
    }

    // 2. Sincronizar/crear perfil (la cookie viaja automáticamente)
    const syncRes = await authApi.sync(profileData);
    if (!syncRes.ok) {
      throw new ApiError("No fue posible sincronizar el perfil.");
    }
    const profile: UserProfile = await syncRes.json();

    // 3. Actualizar estado
    setUser(profile);
  }, []);

  const logout = useCallback(async () => {
    // 1. Borrar la cookie HTTP-only del backend
    await authApi.logout();
    // 2. Limpiar cualquier estado local de Supabase
    await supabase.auth.signOut();
    // 3. Limpiar estado
    setUser(null);
  }, []);

  return {
    user,
    loading,
    sessionError,
    retrySession,
    login,
    logout,
    setUser,
  };
}
