"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "../hooks/use-auth";
import { useSession } from "../context/session-context";
import { UserLayout } from "../layouts/user-layout";
import { PredictionHistoryList } from "../components/prediction-history-list";
import { predictionsApi, type PredictionHistoryItem } from "../api/predictions";

export function HistoryPage() {
  const router = useRouter();
  const { user, loading } = useAuth();
  const { logout } = useSession();

  const [items, setItems] = useState<PredictionHistoryItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState("");

  useEffect(() => {
    if (!user) return;

    let cancelled = false;

    async function loadHistory() {
      setIsLoading(true);
      setErrorMessage("");

      try {
        const res = await predictionsApi.getHistory();
        if (!res.ok) {
          const body = await res.json().catch(() => ({}));
          const msg = (body as { message?: string }).message ?? `Error ${res.status}`;
          if (!cancelled) setErrorMessage(msg);
          return;
        }

        const data: PredictionHistoryItem[] = await res.json();
        if (!cancelled) setItems(data);
      } catch (err) {
        if (!cancelled) {
          setErrorMessage(
            err instanceof Error
              ? err.message
              : "No se pudo conectar con el servidor.",
          );
        }
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    }

    loadHistory();
    return () => {
      cancelled = true;
    };
  }, [user]);

  async function handleDeletePrediction(predictionId: number) {
    const res = await predictionsApi.delete(predictionId);
    if (!res.ok) {
      const body = await res.json().catch(() => ({}));
      const msg = (body as { message?: string }).message ?? `Error ${res.status}`;
      throw new Error(msg);
    }
    setItems((current) => current.filter((item) => item.predictionId !== predictionId));
  }

  async function handleLogout() {
    await logout();
    router.replace("/auth");
    router.refresh();
  }

  if (loading) {
    return (
      <main className="grid min-h-screen place-items-center bg-[#F8EEEE]">
        <div className="flex items-center gap-3 text-zinc-600">
          <span className="size-5 animate-spin rounded-full border-2 border-[#3F7D89] border-t-transparent" />
          Cargando tu espacio...
        </div>
      </main>
    );
  }

  if (!user) return null;

  return (
    <UserLayout user={user} onLogout={handleLogout}>
      <section className="mt-5 rounded-3xl bg-[#F1C7C7] p-4 shadow-[0_18px_50px_rgba(124,69,69,0.08)] sm:p-6">
        <div className="mb-5">
          <p className="text-sm font-medium text-[#A24D4D]">
            Evaluación dermatológica
          </p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight sm:text-3xl">
            Historial de análisis
          </h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-zinc-600">
            Consulta los diagnósticos generados a partir de tus fotografías.
          </p>
        </div>

        {isLoading ? (
          <div className="flex items-center gap-3 rounded-3xl bg-white p-6 text-zinc-600 shadow-sm">
            <span className="size-5 animate-spin rounded-full border-2 border-[#3F7D89] border-t-transparent" />
            Cargando historial...
          </div>
        ) : errorMessage ? (
          <div className="rounded-3xl bg-white p-6 text-sm text-red-600 shadow-sm">
            {errorMessage}
          </div>
        ) : (
          <PredictionHistoryList items={items} onDelete={handleDeletePrediction} />
        )}
      </section>
    </UserLayout>
  );
}
