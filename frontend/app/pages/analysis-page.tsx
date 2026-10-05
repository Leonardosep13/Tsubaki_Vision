"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "../hooks/use-auth";
import { useSession } from "../context/session-context";
import { UserLayout } from "../layouts/user-layout";
import type { AnalysisDataset } from "../lib/analysis-package";
import { AnalysisComparisonSection } from "../components/analysis-comparison-section";
import { AnalysisDashboard } from "../components/analysis-dashboard";
import { DatasetInfo } from "../components/analysis-dataset-info";
import { AnalysisUpload } from "../components/analysis-upload";

type Mode = "single" | "compare";

const MODES: { value: Mode; label: string }[] = [
  { value: "single", label: "Analizar un archivo" },
  { value: "compare", label: "Comparar dos análisis" },
];

export function AnalysisPage() {
  const router = useRouter();
  const { user, loading } = useAuth();
  const { logout } = useSession();

  const isAdmin = user?.role === "admin";

  const [mode, setMode] = useState<Mode>("single");
  const [dataset, setDataset] = useState<AnalysisDataset | null>(null);

  useEffect(() => {
    if (!loading && user && !isAdmin) {
      router.replace("/dashboard");
    }
  }, [loading, user, isAdmin, router]);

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

  if (!user || !isAdmin) return null;

  return (
    <UserLayout user={user} onLogout={handleLogout}>
      <section className="hero-gradient-card mt-5 rounded-3xl p-4 shadow-[0_18px_50px_rgba(124,69,69,0.08)] sm:p-6">
        <div className="mb-5">
          <p className="text-sm font-medium text-[#A24D4D]">Administración</p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight sm:text-3xl">Dashboard de Análisis</h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-zinc-600">
            Carga un paquete <strong>.zip</strong> descargado desde <em>Consulta de predicciones</em> (incluye los filtros usados) para ver
            sus gráficas, o carga dos del mismo tipo para compararlos. Los archivos se leen en tu navegador: no se suben a ningún servidor.
          </p>
        </div>

        <div role="tablist" aria-label="Modo" className="mb-4 inline-flex rounded-full bg-white/70 p-1">
          {MODES.map((option) => (
            <button
              key={option.value}
              type="button"
              role="tab"
              aria-selected={mode === option.value}
              onClick={() => setMode(option.value)}
              className={[
                "rounded-full px-5 py-2 text-sm transition",
                mode === option.value ? "bg-white font-semibold text-zinc-900 shadow-sm" : "text-zinc-600 hover:text-zinc-900",
              ].join(" ")}
            >
              {option.label}
            </button>
          ))}
        </div>

        {mode === "single" ? (
          dataset ? (
            <div className="space-y-4">
              <DatasetInfo
                dataset={dataset}
                onReset={() => setDataset(null)}
                showPreview
                actions={
                  <button
                    type="button"
                    onClick={() => setMode("compare")}
                    title="Usa este archivo como A y elige otro para comparar"
                    className="rounded-2xl bg-white px-5 py-2.5 text-sm font-medium text-[#C8503A] shadow-sm ring-1 ring-[#EED1D1] transition hover:bg-[#FBE6EA]"
                  >
                    Comparar con otro archivo
                  </button>
                }
              />
              <AnalysisDashboard dataset={dataset} />
            </div>
          ) : (
            <AnalysisUpload inputId="analysis-file" title="Selecciona o arrastra un paquete .zip" onLoaded={setDataset} />
          )
        ) : (
          <AnalysisComparisonSection initialA={dataset} />
        )}
      </section>
    </UserLayout>
  );
}
