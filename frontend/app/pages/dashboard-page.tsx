"use client";

import { ChangeEvent, FormEvent, useCallback, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "../hooks/use-auth";
import { useSession } from "../context/session-context";
import { UserLayout } from "../layouts/user-layout";
import { AnalysisFormCard } from "../components/analysis-form-card";
import { predictionsApi, type DiagnosisResult } from "../api/predictions";

export function DashboardPage() {
  const router = useRouter();
  const { user, loading } = useAuth();
  const { logout } = useSession();

  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [fileName, setFileName] = useState("");
  const [formMessage, setFormMessage] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [diagnosis, setDiagnosis] = useState<DiagnosisResult | null>(null);

  // Guardamos el File real para poder enviarlo (no solo la preview URL)
  const imageFileRef = useRef<File | null>(null);

  function handleImageChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    imageFileRef.current = file;
    setPreviewUrl(URL.createObjectURL(file));
    setFileName(file.name);
    setFormMessage("");
    setDiagnosis(null);
  }

  const handleImageFile = useCallback(
    (file: File) => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
      imageFileRef.current = file;
      setPreviewUrl(URL.createObjectURL(file));
      setFileName(file.name || "imagen-pegada.png");
      setFormMessage("");
      setDiagnosis(null);
    },
    [previewUrl],
  );

  async function handleFormSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!imageFileRef.current) {
      setFormMessage("Primero selecciona una imagen para analizar.");
      return;
    }

    const data = new FormData(event.currentTarget);
    const zone = (data.get("skinZone") as string) ?? "";
    const symptoms = (data.get("symptoms") as string) ?? "";
    const additionalInfo = (data.get("notes") as string) ?? "";

    setIsSubmitting(true);
    setFormMessage("");
    setDiagnosis(null);

    try {
      const res = await predictionsApi.diagnose({
        file: imageFileRef.current,
        zone,
        symptoms,
        additionalInfo,
        age: user.age,
      });

      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        const msg = (body as { message?: string }).message ?? `Error ${res.status}`;
        setFormMessage(`Error: ${msg}`);
        return;
      }

      const result: DiagnosisResult = await res.json();
      setDiagnosis(result);
    } catch (err) {
      setFormMessage(
        err instanceof Error
          ? err.message
          : "No se pudo conectar con el servidor.",
      );
    } finally {
      setIsSubmitting(false);
    }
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
          <span className="size-5 animate-spin rounded-full border-2 border-[#E17171] border-t-transparent" />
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
            Nuevo análisis
          </h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-zinc-600">
            Carga una fotografía clara y completa los datos para preparar el
            análisis de la piel.
          </p>
        </div>

        <AnalysisFormCard
          previewUrl={previewUrl}
          fileName={fileName}
          onImageChange={handleImageChange}
          onImageFile={handleImageFile}
          onSubmit={handleFormSubmit}
          formMessage={formMessage}
          isSubmitting={isSubmitting}
        />

        {/* Resultado del diagnóstico */}
        {diagnosis && (
          <div className="mt-6 rounded-3xl bg-white p-5 shadow-sm sm:p-6">
            <h2 className="text-lg font-semibold text-zinc-800">
              Resultado del análisis
            </h2>
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <div className="rounded-2xl bg-[#FFF9F9] p-4">
                <p className="text-xs font-medium text-[#A24D4D]">Enfermedad detectada</p>
                <p className="mt-1 text-lg font-semibold capitalize text-zinc-900">
                  {diagnosis.skinDisease}
                </p>
              </div>
              <div className="rounded-2xl bg-[#FFF9F9] p-4">
                <p className="text-xs font-medium text-[#A24D4D]">Nivel de riesgo</p>
                <p className="mt-1 text-lg font-semibold text-zinc-900">
                  {(diagnosis.percentDangerLevel * 100).toFixed(1)}%
                </p>
                <div className="mt-2 h-2 rounded-full bg-[#FBE1E1]">
                  <div
                    className="h-2 rounded-full bg-[#E17171] transition-all"
                    style={{ width: `${diagnosis.percentDangerLevel * 100}%` }}
                  />
                </div>
              </div>
            </div>
            <div className="mt-4 rounded-2xl bg-[#FFF9F9] p-4">
              <p className="text-xs font-medium text-[#A24D4D]">Feedback del modelo</p>
              <p className="mt-2 text-sm leading-6 text-zinc-700 whitespace-pre-wrap">
                {diagnosis.aiFeedback}
              </p>
            </div>
          </div>
        )}
      </section>
    </UserLayout>
  );
}
