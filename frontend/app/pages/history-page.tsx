"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "../hooks/use-auth";
import { useSession } from "../context/session-context";
import { UserLayout } from "../layouts/user-layout";
import { PredictionHistoryList } from "../components/prediction-history-list";
import { CustomSelect } from "../components/custom-select";
import { SKIN_ZONE_OPTIONS } from "../components/analysis-form-card";
import { predictionsApi, type PredictionHistoryItem } from "../api/predictions";
import { RISK_LEVEL_LABEL, type RiskLevel } from "../../lib/risk-level";

const ZONE_FILTER_OPTIONS = [{ value: "", label: "Todas las zonas" }, ...SKIN_ZONE_OPTIONS];

const RISK_FILTER_OPTIONS = [
  { value: "", label: "Todos los niveles" },
  ...(Object.keys(RISK_LEVEL_LABEL) as RiskLevel[]).map((level) => ({
    value: level,
    label: RISK_LEVEL_LABEL[level],
  })),
];

type HistoryFilters = {
  zone: string;
  riskLevel: string;
  dateFrom: string;
  dateTo: string;
};

const EMPTY_FILTERS: HistoryFilters = { zone: "", riskLevel: "", dateFrom: "", dateTo: "" };

export function HistoryPage() {
  const router = useRouter();
  const { user, loading } = useAuth();
  const { logout } = useSession();

  const [items, setItems] = useState<PredictionHistoryItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState("");
  const [filters, setFilters] = useState<HistoryFilters>(EMPTY_FILTERS);

  useEffect(() => {
    if (!user) return;

    let cancelled = false;

    async function loadHistory() {
      setIsLoading(true);
      setErrorMessage("");

      try {
        const res = await predictionsApi.getHistory({
          zone: filters.zone || undefined,
          riskLevel: (filters.riskLevel || undefined) as "low" | "medium" | "high" | undefined,
          dateFrom: filters.dateFrom || undefined,
          dateTo: filters.dateTo || undefined,
        });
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
  }, [user, filters]);

  const hasActiveFilters =
    filters.zone !== "" || filters.riskLevel !== "" || filters.dateFrom !== "" || filters.dateTo !== "";

  async function handleDeletePrediction(predictionId: number) {
    const res = await predictionsApi.delete(predictionId);
    if (!res.ok) {
      const body = await res.json().catch(() => ({}));
      const msg = (body as { message?: string }).message ?? `Error ${res.status}`;
      throw new Error(msg);
    }
    setItems((current) => current.filter((item) => item.predictionId !== predictionId));
  }

  async function handleReviewPrediction(predictionId: number, isCorrect: boolean | null) {
    const res = await predictionsApi.updateReview(predictionId, isCorrect);
    if (!res.ok) {
      const body = await res.json().catch(() => ({}));
      const msg = (body as { message?: string }).message ?? `Error ${res.status}`;
      throw new Error(msg);
    }
    setItems((current) =>
      current.map((item) => (item.predictionId === predictionId ? { ...item, isCorrect } : item)),
    );
  }

  async function handleLogout() {
    await logout();
    router.replace("/auth");
    router.refresh();
  }

  if (loading) {
    return (
      <main className="app-gradient-bg grid min-h-screen place-items-center">
        <div className="flex items-center gap-3 text-zinc-600">
          <span className="size-5 animate-spin rounded-full border-2 border-[#E36B52] border-t-transparent" />
          Cargando tu espacio...
        </div>
      </main>
    );
  }

  if (!user) return null;

  return (
    <UserLayout user={user} onLogout={handleLogout}>
      <section className="hero-gradient-card mt-5 rounded-3xl p-4 shadow-[0_18px_50px_rgba(124,69,69,0.08)] sm:p-6">
        <div className="mb-5">
          <p className="text-sm font-medium text-[#A24D4D]">
            Evaluación dermatológica
          </p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight sm:text-3xl">
            Historial de análisis
          </h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-zinc-600">
            Consulta las predicciones generadas a partir de tus fotografías.
          </p>
        </div>

        <div className="mb-4 grid gap-3 rounded-3xl bg-white p-4 shadow-sm sm:grid-cols-2 lg:grid-cols-5">
          <CustomSelect
            options={ZONE_FILTER_OPTIONS}
            value={filters.zone}
            onChange={(zone) => setFilters((current) => ({ ...current, zone }))}
            placeholder="Todas las zonas"
          />
          <CustomSelect
            options={RISK_FILTER_OPTIONS}
            value={filters.riskLevel}
            onChange={(riskLevel) => setFilters((current) => ({ ...current, riskLevel }))}
            placeholder="Todos los niveles"
          />
          <input
            type="date"
            value={filters.dateFrom}
            onChange={(e) =>
              setFilters((current) => ({ ...current, dateFrom: e.target.value }))
            }
            className="rounded-2xl border border-[#EED1D1] bg-white px-4 py-3 text-sm text-zinc-700 outline-none transition focus:border-[#E36B52] focus:ring-3 focus:ring-[#E36B52]/15"
          />
          <input
            type="date"
            value={filters.dateTo}
            onChange={(e) =>
              setFilters((current) => ({ ...current, dateTo: e.target.value }))
            }
            className="rounded-2xl border border-[#EED1D1] bg-white px-4 py-3 text-sm text-zinc-700 outline-none transition focus:border-[#E36B52] focus:ring-3 focus:ring-[#E36B52]/15"
          />
          <button
            type="button"
            onClick={() => setFilters(EMPTY_FILTERS)}
            disabled={!hasActiveFilters}
            className="rounded-2xl bg-[#FBE6EA] px-4 py-3 text-sm font-medium text-[#C8503A] transition hover:bg-[#F6D3D3] disabled:cursor-not-allowed disabled:opacity-50"
          >
            Limpiar filtros
          </button>
        </div>

        {isLoading ? (
          <div className="flex items-center gap-3 rounded-3xl bg-white p-6 text-zinc-600 shadow-sm">
            <span className="size-5 animate-spin rounded-full border-2 border-[#E36B52] border-t-transparent" />
            Cargando historial...
          </div>
        ) : errorMessage ? (
          <div className="rounded-3xl bg-white p-6 text-sm text-red-600 shadow-sm">
            {errorMessage}
          </div>
        ) : (
          <PredictionHistoryList
            items={items}
            onDelete={handleDeletePrediction}
            onReview={handleReviewPrediction}
          />
        )}
      </section>
    </UserLayout>
  );
}
