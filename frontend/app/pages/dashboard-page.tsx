"use client";

import { ChangeEvent, FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "../hooks/use-auth";
import { useSession } from "../context/session-context";
import { DashboardShell } from "../components/dashboard-shell";
import { ImageUploadCard } from "../components/image-upload-card";
import { AnalysisFormCard } from "../components/analysis-form-card";

export function DashboardPage() {
  const router = useRouter();
  const { user, loading } = useAuth();
  const { logout } = useSession();

  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [fileName, setFileName] = useState("");
  const [formMessage, setFormMessage] = useState("");

  function handleImageChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;

    if (previewUrl) URL.revokeObjectURL(previewUrl);

    setPreviewUrl(URL.createObjectURL(file));
    setFileName(file.name);
    setFormMessage("");
  }

  function handleFormSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!previewUrl) {
      setFormMessage("Primero selecciona una imagen para analizar.");
      return;
    }

    setFormMessage("Imagen y datos validados.");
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
          />
          <AnalysisFormCard
            onSubmit={handleFormSubmit}
            formMessage={formMessage}
          />
        </div>
      </section>
    </DashboardShell>
  );
}
