"use client";

import { useCallback, useEffect, useState } from "react";
import { authApi } from "../api/auth";
import { supabase } from "../../lib/supabase";
import type { SessionContextValue, UserProfile } from "../context/session-context";

/**
 * Encapsula todo el estado y la lógica de sesión.
 * Diseñado para ser consumido únicamente por AuthProvider.
 */
export function useSessionState(): SessionContextValue {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);

  // Verificar sesión existente al montar (la cookie viaja sola)
  useEffect(() => {
    let cancelled = false;

    async function checkSession() {
      try {
        const res = await authApi.me();

        if (res.ok && !cancelled) {
          const profile: UserProfile = await res.json();
          setUser(profile);
        }
      } catch {
        // Sin sesión válida — user se queda null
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
  }, []);

  const login = useCallback(async (accessToken: string) => {
    // 1. Mandar el token al backend Y preparar sync en paralelo.
    //    login primero (la cookie se necesita para sync), pero hacemos signOut sin bloquear.
    const loginRes = await authApi.login(accessToken);
    if (!loginRes.ok) {
      throw new Error("No fue posible establecer la sesión.");
    }

    // 2. Sync y signOut de Supabase local en paralelo (no esperamos signOut)
    const [syncRes] = await Promise.all([
      authApi.sync(),
      supabase.auth.signOut(), // fire-and-forget — no bloquea el login
    ]);

    if (!syncRes.ok) {
      throw new Error("No fue posible sincronizar el perfil.");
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

  return { user, loading, login, logout };
}
