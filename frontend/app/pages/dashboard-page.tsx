"use client";

import { ChangeEvent, FormEvent, useCallback, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Swal from "sweetalert2";
import { useAuth } from "../hooks/use-auth";
import { useSession } from "../context/session-context";
import { UserLayout } from "../layouts/user-layout";
import { SYMPTOMS_SEPARATOR } from "../../lib/symptoms";
import { AnalysisFormCard } from "../components/analysis-form-card";
import { ImageCropModal } from "../components/image-crop-modal";
import { isValidMexicoLocation } from "../../lib/mexico-locations";
import { predictionsApi, type PredictionResult } from "../api/predictions";
import { formatSkinDisease } from "../../lib/skin-disease";
import { getRiskLevel, RISK_LEVEL_HEX, RISK_LEVEL_LABEL } from "../../lib/risk-level";

export function DashboardPage() {
  const router = useRouter();
  const { user, loading } = useAuth();
  const { logout } = useSession();

  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [fileName, setFileName] = useState("");
  const [formMessage, setFormMessage] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Imagen pendiente de recortar antes de confirmarla como preview final
  const [pendingImage, setPendingImage] = useState<{
    src: string;
    name: string;
  } | null>(null);

  // Guardamos el File real para poder enviarlo (no solo la preview URL)
  const imageFileRef = useRef<File | null>(null);

  function openCropForFile(file: File, fallbackName: string) {
    setPendingImage({ src: URL.createObjectURL(file), name: file.name || fallbackName });
    setFormMessage("");
  }

  function handleImageChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    openCropForFile(file, "imagen.png");
  }

  const handleImageFile = useCallback((file: File) => {
    openCropForFile(file, "imagen-pegada.png");
  }, []);

  function handleCropCancel() {
    if (pendingImage) URL.revokeObjectURL(pendingImage.src);
    setPendingImage(null);
  }

  function handleCropConfirm(file: File) {
    if (pendingImage) URL.revokeObjectURL(pendingImage.src);
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    imageFileRef.current = file;
    setPreviewUrl(URL.createObjectURL(file));
    setFileName(file.name);
    setPendingImage(null);
  }

  function resetAnalysisForm(formEl: HTMLFormElement) {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    imageFileRef.current = null;
    setPreviewUrl(null);
    setFileName("");
    formEl.reset();
  }

  async function showResultModal(
    formEl: HTMLFormElement,
    file: File,
    result: PredictionResult,
    context: {
      zone: string;
      symptoms: string;
      additionalInfo: string;
      age: number;
      state: string;
      city: string;
    },
  ) {
    const riskPercent = (result.percentDangerLevel * 100).toFixed(1);
    const riskLevel = getRiskLevel(result.percentDangerLevel);
    const riskLabel = RISK_LEVEL_LABEL[riskLevel];
    const riskHex = RISK_LEVEL_HEX[riskLevel];

    const choice = await Swal.fire({
      title: "Resultado del análisis",
      html: `
        <div style="text-align:left">
          <p style="margin:0 0 4px;font-size:12px;font-weight:600;color:#A24D4D;">Enfermedad detectada</p>
          <p style="margin:0 0 12px;font-size:18px;font-weight:600;text-transform:capitalize;">${formatSkinDisease(result.skinDisease)}</p>
          <p style="margin:0 0 4px;font-size:12px;font-weight:600;color:#A24D4D;">Nivel de riesgo</p>
          <p style="margin:0 0 12px;font-size:18px;font-weight:600;">${riskPercent}% · <span style="color:${riskHex}">${riskLabel}</span></p>
          <p style="margin:0 0 4px;font-size:12px;font-weight:600;color:#A24D4D;">Feedback del modelo</p>
          <p style="margin:0;font-size:14px;line-height:1.5;white-space:pre-wrap;">${result.aiFeedback}</p>
        </div>
      `,
      showDenyButton: true,
      confirmButtonText: "Guardar en mi historial",
      denyButtonText: "Descartar",
      confirmButtonColor: "#E36B52",
      denyButtonColor: "#9CA3AF",
      focusConfirm: false,
      width: 560,
    });

    if (!choice.isConfirmed) return;

    try {
      const saveRes = await predictionsApi.save({
        file,
        zone: context.zone,
        symptoms: context.symptoms,
        additionalInfo: context.additionalInfo,
        age: context.age,
        state: context.state,
        city: context.city,
        predictionDraftId: result.predictionDraftId,
      });

      if (!saveRes.ok) {
        const body = await saveRes.json().catch(() => ({}));
        const msg = (body as { message?: string }).message ?? `Error ${saveRes.status}`;
        await Swal.fire({
          icon: "error",
          title: "No se pudo guardar",
          text: msg,
          confirmButtonColor: "#E36B52",
        });
        return;
      }

      await Swal.fire({
        icon: "success",
        title: "Guardado",
        text: "El análisis se guardó en tu historial.",
        confirmButtonColor: "#E36B52",
      });
      resetAnalysisForm(formEl);
    } catch (err) {
      await Swal.fire({
        icon: "error",
        title: "No se pudo guardar",
        text:
          err instanceof Error
            ? err.message
            : "No se pudo conectar con el servidor.",
        confirmButtonColor: "#E36B52",
      });
    }
  }

  async function handleFormSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formEl = event.currentTarget;

    if (!user) return;

    if (!imageFileRef.current) {
      setFormMessage("Primero selecciona una imagen para analizar.");
      return;
    }
    const file = imageFileRef.current;

    const data = new FormData(formEl);
    const zone = (data.get("skinZone") as string) ?? "";
    const symptoms = (data.getAll("symptoms") as string[]).join(SYMPTOMS_SEPARATOR);
    const additionalInfo = (data.get("notes") as string) ?? "";
    const state = (data.get("state") as string) ?? "";
    const city = (data.get("city") as string) ?? "";

    if (!isValidMexicoLocation(state, city)) {
      setFormMessage("Selecciona el estado y la ciudad de México.");
      return;
    }

    setIsSubmitting(true);
    setFormMessage("");

    try {
      const res = await predictionsApi.predict({
        file,
        zone,
        symptoms,
        additionalInfo,
        age: user.age,
        state,
        city,
      });

      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        const msg = (body as { message?: string }).message ?? `Error ${res.status}`;
        setFormMessage(`Error: ${msg}`);
        return;
      }

      const result: PredictionResult = await res.json();
      await showResultModal(formEl, file, result, {
        zone,
        symptoms,
        additionalInfo,
        age: user.age,
        state,
        city,
      });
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
      </section>

      {pendingImage && (
        <ImageCropModal
          imageSrc={pendingImage.src}
          fileName={pendingImage.name}
          aspect={4 / 3}
          cropShape="rect"
          onCancel={handleCropCancel}
          onConfirm={handleCropConfirm}
        />
      )}
    </UserLayout>
  );
}
