"use client";

import { ChangeEvent, FormEvent, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "../hooks/use-auth";
import { useSession } from "../context/session-context";
import { DashboardShell } from "../components/dashboard-shell";
import { ImageUploadCard } from "../components/image-upload-card";
import { AnalysisFormCard } from "../components/analysis-form-card";
import { predictionsApi, type PredictionResult } from "../api/predictions";

export function DashboardPage() {
  const router = useRouter();
  const { user, loading } = useAuth();
  const { logout } = useSession();

  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [fileName, setFileName] = useState("");
  const [formMessage, setFormMessage] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [result, setResult] = useState<PredictionResult | null>(null);

  // Guardamos el File real para enviarlo al backend
  const selectedFileRef = useRef<File | null>(null);

  function handleFileSelect(file: File) {
    if (!file.type.startsWith("image/")) return;

    if (previewUrl) URL.revokeObjectURL(previewUrl);

    selectedFileRef.current = file;
    setPreviewUrl(URL.createObjectURL(file));
    setFileName(file.name || "imagen_pegada.png");
    setFormMessage("");
    setResult(null);
  }

  function handleImageChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (file) handleFileSelect(file);
  }

  async function handleFormSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!selectedFileRef.current) {
      setFormMessage("Primero selecciona o pega una imagen para analizar.");
      return;
    }

    const form = event.currentTarget;
    const data = new FormData(form);

    setIsSubmitting(true);
    setFormMessage("");
    setResult(null);

    try {
      const res = await predictionsApi.analyze(selectedFileRef.current, {
        patientName: (data.get("patientName") as string) ?? "",
        age: (data.get("patientAge") as string) ?? "",
        zone: (data.get("skinZone") as string) ?? "",
        symptoms: (data.get("symptoms") as string) ?? "",
        additionalInfo: (data.get("notes") as string) ?? "",
      });

      if (!res.ok) {
        const err = await res.json().catch(() => ({ message: "Error desconocido." }));
        setFormMessage(err.message ?? "Error al procesar el diagnóstico.");
        return;
      }

      const prediction: PredictionResult = await res.json();
      setResult(prediction);
      setFormMessage("Análisis completado exitosamente.");
    } catch {
      setFormMessage("No se pudo conectar con el servidor. Intenta de nuevo.");
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleLogout() {
    await logout();
    router.replace("/login");
    router.refresh();
  }

  if (loading) {
    return (
      <main className="grid min-h-screen place-items-center bg-[#F8EEEE]">
        <div className="flex items-center gap-3 text-zinc-600">
          <span className="size-5 animate-spin rounded-full border-2 border-[#E17171] border-t-transparent" />
          Cargando tu espacio...
        </div>
      </main>
    );
  }

  if (!user) return null;

  return (
    <DashboardShell user={user} onLogout={handleLogout}>
      <section className="mt-5 rounded-3xl bg-[#F1C7C7] p-4 shadow-[0_18px_50px_rgba(124,69,69,0.08)] sm:p-6">
        <div className="mb-5">
          <p className="text-sm font-medium text-[#A24D4D]">
            Evaluación dermatológica
          </p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight sm:text-3xl">
            Nuevo análisis
          </h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-zinc-600">
            Carga una fotografía clara y completa los datos para preparar el
            análisis de la piel.
          </p>
        </div>

        <div className="grid gap-4 lg:grid-cols-[1.05fr_0.95fr]">
          <ImageUploadCard
            previewUrl={previewUrl}
            fileName={fileName}
            onImageChange={handleImageChange}
            onFileSelect={handleFileSelect}
          />
          <AnalysisFormCard
            onSubmit={handleFormSubmit}
            formMessage={formMessage}
            isSubmitting={isSubmitting}
          />
        </div>

        {/* Resultado del análisis */}
        {result && (
          <div className="mt-6 rounded-2xl bg-white p-5 shadow-sm ring-1 ring-[#E7B1B1]">
            <h2 className="text-base font-semibold text-zinc-800">Resultado del análisis</h2>
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <div className="rounded-xl bg-[#FBE1E1] p-4">
                <p className="text-xs font-medium text-[#A24D4D] uppercase tracking-wide">Diagnóstico</p>
                <p className="mt-1 text-lg font-semibold text-zinc-900">{result.skinDisease}</p>
              </div>
              <div className="rounded-xl bg-[#FBE1E1] p-4">
                <p className="text-xs font-medium text-[#A24D4D] uppercase tracking-wide">Nivel de riesgo</p>
                <p className="mt-1 text-lg font-semibold text-zinc-900">
                  {(result.percentDangerLevel * 100).toFixed(1)}%
                </p>
              </div>
            </div>
            {result.aiFeedback && (
              <div className="mt-4">
                <p className="text-xs font-medium text-zinc-500 uppercase tracking-wide mb-2">Retroalimentación IA</p>
                <pre className="rounded-xl bg-zinc-50 p-4 text-xs text-zinc-700 whitespace-pre-wrap break-words border border-zinc-200">
                  {(() => {
                    try { return JSON.stringify(JSON.parse(result.aiFeedback), null, 2); }
                    catch { return result.aiFeedback; }
                  })()}
                </pre>
              </div>
            )}
          </div>
        )}
      </section>
    </DashboardShell>
  );
}
