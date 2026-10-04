"use client";

import Image from "next/image";
import type { ChangeEvent, DragEvent, FormEvent, ReactNode } from "react";
import { useEffect, useRef, useState } from "react";
import { useSession } from "../context/session-context";
import { CustomSelect } from "./custom-select";
import { LocationSelect } from "./location-select";

type AnalysisFormCardProps = {
  previewUrl: string | null;
  fileName: string;
  onImageChange: (event: ChangeEvent<HTMLInputElement>) => void;
  onImageFile?: (file: File) => void;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
  formMessage: string;
  isSubmitting?: boolean;
  children?: ReactNode;
};

const ACCEPTED_TYPES = ["image/jpeg", "image/png", "image/webp"];

export const SKIN_ZONE_OPTIONS = [
  { value: "rostro", label: "Rostro" },
  { value: "cuello", label: "Cuello" },
  { value: "torso", label: "Torso" },
  { value: "brazos", label: "Brazos" },
  { value: "piernas", label: "Piernas" },
  { value: "otra", label: "Otra" },
];

function SkinZoneSelect() {
  const [zone, setZone] = useState("");

  return (
    <div className="relative">
      {/* Select real (oculto visualmente) para que el formulario y la
          validación nativa sigan funcionando con FormData tal cual. */}
      <select
        id="skin-zone"
        name="skinZone"
        required
        value={zone}
        onChange={() => {}}
        className="sr-only"
        tabIndex={-1}
        aria-hidden="true"
      >
        <option value="" disabled>
          Selecciona una zona
        </option>
        {SKIN_ZONE_OPTIONS.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>

      <CustomSelect
        options={SKIN_ZONE_OPTIONS}
        value={zone}
        onChange={setZone}
        placeholder="Selecciona una zona"
      />
    </div>
  );
}

/** Ubicación del análisis: parte de la del perfil, pero puede ajustarse. */
function AnalysisLocationSelect() {
  const { user } = useSession();
  const [location, setLocation] = useState({
    state: user?.state ?? "",
    city: user?.city ?? "",
  });

  return (
    <>
      <input type="hidden" name="state" value={location.state} />
      <input type="hidden" name="city" value={location.city} />
      <LocationSelect
        state={location.state}
        city={location.city}
        onChange={setLocation}
      />
    </>
  );
}

export function AnalysisFormCard({
  previewUrl,
  fileName,
  onImageChange,
  onImageFile,
  onSubmit,
  formMessage,
  isSubmitting = false,
  children,
}: AnalysisFormCardProps) {
  const { user } = useSession();
  const [isDragging, setIsDragging] = useState(false);
  const [pasteHint, setPasteHint] = useState(false);
  const dropRef = useRef<HTMLLabelElement>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);

  // ── Drag & Drop ──────────────────────────────────────────────────────────
  function handleDragOver(e: DragEvent<HTMLLabelElement>) {
    e.preventDefault();
    setIsDragging(true);
  }
  function handleDragLeave() {
    setIsDragging(false);
  }
  function handleDrop(e: DragEvent<HTMLLabelElement>) {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file && ACCEPTED_TYPES.includes(file.type)) {
      onImageFile?.(file);
    }
  }

  // ── Paste (Ctrl+V) ───────────────────────────────────────────────────────
  useEffect(() => {
    function handlePaste(e: ClipboardEvent) {
      const items = e.clipboardData?.items;
      if (!items) return;
      for (const item of items) {
        if (ACCEPTED_TYPES.includes(item.type)) {
          const file = item.getAsFile();
          if (file) {
            onImageFile?.(file);
            setPasteHint(true);
            setTimeout(() => setPasteHint(false), 1500);
          }
          break;
        }
      }
    }
    window.addEventListener("paste", handlePaste);
    return () => window.removeEventListener("paste", handlePaste);
  }, [onImageFile]);

  if (!user) return null;

  return (
    <div className="grid gap-4 lg:grid-cols-[1.05fr_0.95fr]">
      <section className="overflow-hidden rounded-3xl bg-white p-5 shadow-[0_10px_30px_rgba(124,69,69,0.08)] ring-1 ring-white/80 sm:p-6">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 className="text-lg font-semibold">Carga de imagen</h2>
            <p className="mt-1 text-sm text-zinc-500">
              JPG, PNG · arrastra, pega{" "}
              <kbd className="rounded border border-zinc-200 bg-zinc-100 px-1 py-0.5 text-xs font-mono text-zinc-600">
                Ctrl+V
              </kbd>{" "}
              o selecciona
            </p>
          </div>
          <span className="rounded-full bg-[#FBE1E1] px-3 py-1 text-xs font-medium text-[#A24D4D]">
            Paso 1
          </span>
        </div>

        <label
          ref={dropRef}
          htmlFor="skin-image"
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
          className={[
            "group relative mt-5 flex min-h-105 cursor-pointer items-center justify-center overflow-hidden rounded-2xl border border-dashed transition",
            isDragging
              ? "border-[#E36B52] bg-[#FBE6EA] scale-[1.01]"
              : pasteHint
                ? "border-emerald-400 bg-emerald-50"
                : "border-[#E7B1B1] bg-white hover:border-[#E36B52] hover:bg-[#FBE6EA]",
          ].join(" ")}
        >
          {previewUrl ? (
            <>
              <Image
                src={previewUrl}
                alt="Vista previa de la imagen seleccionada"
                fill
                unoptimized
                className="object-cover"
              />
              <span className="absolute right-4 bottom-4 rounded-full bg-zinc-900/75 px-4 py-2 text-xs font-medium text-white backdrop-blur">
                Cambiar imagen
              </span>
            </>
          ) : (
            <div className="max-w-xs px-6 text-center">
              {isDragging ? (
                <>
                  <span className="mx-auto grid size-16 place-items-center rounded-full bg-[#FADCE2] text-3xl text-[#E36B52]">
                    ↓
                  </span>
                  <p className="mt-5 font-semibold text-zinc-800">
                    Suelta la imagen aquí
                  </p>
                </>
              ) : pasteHint ? (
                <>
                  <span className="mx-auto grid size-16 place-items-center rounded-full bg-emerald-100 text-3xl text-emerald-600">
                    ✓
                  </span>
                  <p className="mt-5 font-semibold text-zinc-800">
                    Imagen pegada
                  </p>
                </>
              ) : (
                <>
                  <span className="mx-auto grid size-16 place-items-center rounded-full bg-[#FADCE2] text-3xl text-[#E36B52] transition group-hover:scale-105">
                    +
                  </span>
                  <p className="mt-5 font-semibold text-zinc-800">
                    Selecciona una fotografía
                  </p>
                  <p className="mt-2 text-sm leading-6 text-zinc-500">
                    O arrastra un archivo aquí, o pega con{" "}
                    <kbd className="rounded border border-zinc-200 bg-zinc-100 px-1 py-0.5 text-xs font-mono">
                      Ctrl+V
                    </kbd>
                  </p>
                </>
              )}
            </div>
          )}

          <input
            id="skin-image"
            type="file"
            accept="image/jpeg,image/png,image/webp"
            onChange={onImageChange}
            className="sr-only"
          />
        </label>

        <div className="mt-3 flex items-center justify-between gap-3">
          <p className="truncate text-xs text-zinc-500">
            {fileName || "Aún no has seleccionado un archivo"}
          </p>
          <button
            type="button"
            onClick={() => cameraInputRef.current?.click()}
            className="shrink-0 rounded-full border border-[#E7B1B1] px-3 py-1.5 text-xs font-medium text-[#A24D4D] transition hover:border-[#E36B52] hover:bg-[#FBE6EA]"
          >
            Tomar foto
          </button>
        </div>

        {/* capture="environment" opens the rear camera directly on mobile browsers */}
        <input
          ref={cameraInputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          capture="environment"
          onChange={onImageChange}
          className="sr-only"
        />
      </section>

      <section className="rounded-3xl bg-white p-5 shadow-[0_10px_30px_rgba(124,69,69,0.08)] ring-1 ring-white/80 sm:p-6">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 className="text-lg font-semibold">Información del análisis</h2>
            <p className="mt-1 text-sm text-zinc-500">
              Datos generales para contextualizar el resultado
            </p>
          </div>
          <span className="rounded-full bg-[#FBE1E1] px-3 py-1 text-xs font-medium text-[#A24D4D]">
            Paso 2
          </span>
        </div>

        <form className="mt-6 space-y-5" onSubmit={onSubmit}>
          <div className="grid gap-5 sm:grid-cols-2">
            <div>
              <label
                htmlFor="patient-name"
                className="mb-2 block text-sm font-medium text-zinc-700"
              >
                Nombre del paciente
              </label>
              <input
                id="patient-name"
                name="patientName"
                type="text"
                value={user.name + " " + user.lastName}
                disabled
                required
                className="w-full rounded-xl border border-[#EED1D1] bg-white px-4 py-3 text-sm outline-none transition placeholder:text-zinc-400 focus:border-[#E36B52] focus:ring-3 focus:ring-[#E36B52]/15"
                placeholder="Nombre completo"
              />
            </div>

            <div>
              <label
                htmlFor="patient-age"
                className="mb-2 block text-sm font-medium text-zinc-700"
              >
                Edad
              </label>
              <input
                id="patient-age"
                name="patientAge"
                type="number"
                min="1"
                max="120"
                value={user.age}
                disabled
                className="w-full rounded-xl border border-[#EED1D1] bg-white px-4 py-3 text-sm outline-none transition placeholder:text-zinc-400 focus:border-[#E36B52] focus:ring-3 focus:ring-[#E36B52]/15"
                placeholder="Ej. 28"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="skin-zone"
              className="mb-2 block text-sm font-medium text-zinc-700"
            >
              Zona de la piel
            </label>
            <SkinZoneSelect />
          </div>

          <AnalysisLocationSelect />

          <div>
            <label
              htmlFor="symptoms"
              className="mb-2 block text-sm font-medium text-zinc-700"
            >
              Síntomas observados
            </label>
            <input
              id="symptoms"
              name="symptoms"
              type="text"
              className="w-full rounded-xl border border-[#EED1D1] bg-white px-4 py-3 text-sm outline-none transition placeholder:text-zinc-400 focus:border-[#E36B52] focus:ring-3 focus:ring-[#E36B52]/15"
              placeholder="Ej. irritación, cambio de color, picazón"
            />
          </div>

          <div>
            <label
              htmlFor="notes"
              className="mb-2 block text-sm font-medium text-zinc-700"
            >
              Notas adicionales
            </label>
            <textarea
              id="notes"
              name="notes"
              rows={5}
              className="w-full resize-none rounded-xl border border-[#EED1D1] bg-white px-4 py-3 text-sm outline-none transition placeholder:text-zinc-400 focus:border-[#E36B52] focus:ring-3 focus:ring-[#E36B52]/15"
              placeholder="Agrega información relevante para el análisis..."
            />
          </div>

          {formMessage && (
            <p
              role="status"
              className="rounded-xl bg-[#FBE1E1] px-4 py-3 text-sm text-[#8E4545]"
            >
              {formMessage}
            </p>
          )}

          <button
            type="submit"
            disabled={isSubmitting}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#E36B52] px-5 py-3.5 font-semibold text-white shadow-sm transition hover:bg-[#C8503A] focus:ring-4 focus:ring-[#E36B52]/25 focus:outline-none disabled:opacity-60 disabled:cursor-not-allowed"
          >
            {isSubmitting ? (
              <>
                <span className="size-4 animate-spin rounded-full border-2 border-white border-t-transparent" />
                Analizando...
              </>
            ) : (
              "Preparar análisis"
            )}
          </button>

          {children}

          <p className="text-center text-xs leading-5 text-zinc-500">
            Esta herramienta brinda apoyo informativo y no sustituye la
            evaluación de un profesional de la salud.
          </p>
        </form>
      </section>
    </div>
  );
}
