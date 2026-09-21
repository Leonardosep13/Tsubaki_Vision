"use client";

import Image from "next/image";
import type { ChangeEvent, DragEvent, FormEvent, ReactNode } from "react";
import { useEffect, useRef, useState } from "react";
import { useSession } from "../context/session-context";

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
      <section className="overflow-hidden rounded-3xl bg-[#FFF9F9] p-5 sm:p-6">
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
              ? "border-[#3F7D89] bg-[#E7F3F4] scale-[1.01]"
              : pasteHint
                ? "border-emerald-400 bg-emerald-50"
                : "border-[#E7B1B1] bg-white hover:border-[#3F7D89] hover:bg-[#E7F3F4]",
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
                  <span className="mx-auto grid size-16 place-items-center rounded-full bg-[#D8ECEE] text-3xl text-[#3F7D89]">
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
                  <span className="mx-auto grid size-16 place-items-center rounded-full bg-[#D8ECEE] text-3xl text-[#3F7D89] transition group-hover:scale-105">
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
            className="shrink-0 rounded-full border border-[#E7B1B1] px-3 py-1.5 text-xs font-medium text-[#A24D4D] transition hover:border-[#3F7D89] hover:bg-[#E7F3F4]"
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

      <section className="rounded-3xl bg-[#FFF9F9] p-5 sm:p-6">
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
                className="w-full rounded-xl border border-[#EED1D1] bg-white px-4 py-3 text-sm outline-none transition placeholder:text-zinc-400 focus:border-[#3F7D89] focus:ring-3 focus:ring-[#3F7D89]/15"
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
                className="w-full rounded-xl border border-[#EED1D1] bg-white px-4 py-3 text-sm outline-none transition placeholder:text-zinc-400 focus:border-[#3F7D89] focus:ring-3 focus:ring-[#3F7D89]/15"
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
            <select
              id="skin-zone"
              name="skinZone"
              required
              defaultValue=""
              className="w-full rounded-xl border border-[#EED1D1] bg-white px-4 py-3 text-sm outline-none transition focus:border-[#3F7D89] focus:ring-3 focus:ring-[#3F7D89]/15"
            >
              <option value="" disabled>
                Selecciona una zona
              </option>
              <option value="rostro">Rostro</option>
              <option value="cuello">Cuello</option>
              <option value="torso">Torso</option>
              <option value="brazos">Brazos</option>
              <option value="piernas">Piernas</option>
              <option value="otra">Otra</option>
            </select>
          </div>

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
              className="w-full rounded-xl border border-[#EED1D1] bg-white px-4 py-3 text-sm outline-none transition placeholder:text-zinc-400 focus:border-[#3F7D89] focus:ring-3 focus:ring-[#3F7D89]/15"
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
              className="w-full resize-none rounded-xl border border-[#EED1D1] bg-white px-4 py-3 text-sm outline-none transition placeholder:text-zinc-400 focus:border-[#3F7D89] focus:ring-3 focus:ring-[#3F7D89]/15"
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
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#3F7D89] px-5 py-3.5 font-semibold text-white shadow-sm transition hover:bg-[#2F6169] focus:ring-4 focus:ring-[#3F7D89]/25 focus:outline-none disabled:opacity-60 disabled:cursor-not-allowed"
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
