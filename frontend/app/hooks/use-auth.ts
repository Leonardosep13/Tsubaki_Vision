"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useSession } from "../context/session-context";
import type { UserProfile } from "../context/session-context";

/**
 * Hook-guarda para páginas protegidas.
 * Redirige a /login si no hay usuario autenticado.
 */
export function useAuth(): { user: UserProfile | null; loading: boolean } {
  const { user, loading } = useSession();
  const router = useRouter();

  useEffect(() => {
    if (!loading && !user) {
      router.replace("/auth");
    }
  }, [loading, user, router]);

  return { user, loading };
}

/**
 * Hook-guarda para páginas públicas (login, register).
 * Redirige a /dashboard si ya hay una sesión activa.
 */
export function useGuest(): {
  loading: boolean;
  sessionError: string | null;
  retrySession: () => void;
} {
  const { user, loading, sessionError, retrySession } = useSession();
  const router = useRouter();

  useEffect(() => {
    if (!loading && user) {
      router.replace("/dashboard");
    }
  }, [loading, user, router]);

  return { loading, sessionError, retrySession };
}
