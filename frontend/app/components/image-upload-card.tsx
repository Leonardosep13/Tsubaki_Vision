"use client";

import Image from "next/image";
import { useState, useEffect, type DragEvent, type ChangeEvent } from "react";

type ImageUploadCardProps = {
  previewUrl: string | null;
  fileName: string;
  onImageChange: (event: ChangeEvent<HTMLInputElement>) => void;
  onFileSelect: (file: File) => void;
};

export function ImageUploadCard({
  previewUrl,
  fileName,
  onImageChange,
  onFileSelect,
}: ImageUploadCardProps) {
  const [isDragging, setIsDragging] = useState(false);

  // Escuchar evento global de Pegar (Ctrl+V / Cmd+V)
  useEffect(() => {
    function handlePaste(event: ClipboardEvent) {
      const items = event.clipboardData?.items;
      if (!items) return;

      for (const item of Array.from(items)) {
        if (item.type.startsWith("image/")) {
          const file = item.getAsFile();
          if (file) {
            onFileSelect(file);
            break;
          }
        }
      }
    }

    window.addEventListener("paste", handlePaste);
    return () => window.removeEventListener("paste", handlePaste);
  }, [onFileSelect]);

  function handleDragOver(e: DragEvent<HTMLLabelElement>) {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(true);
  }

  function handleDragLeave(e: DragEvent<HTMLLabelElement>) {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
  }

  function handleDrop(e: DragEvent<HTMLLabelElement>) {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);

    const files = e.dataTransfer.files;
    if (files && files.length > 0) {
      const file = files[0];
      if (file.type.startsWith("image/")) {
        onFileSelect(file);
      }
    }
  }

  return (
    <section className="overflow-hidden rounded-3xl bg-[#FFF9F9] p-5 sm:p-6">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h2 className="text-lg font-semibold">Carga de imagen</h2>
          <p className="mt-1 text-sm text-zinc-500">Formatos JPG, PNG o WebP</p>
        </div>
        <span className="rounded-full bg-[#FBE1E1] px-3 py-1 text-xs font-medium text-[#A24D4D]">
          Paso 1
        </span>
      </div>

      <label
        htmlFor="skin-image"
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        className={`group relative mt-5 flex min-h-105 cursor-pointer items-center justify-center overflow-hidden rounded-2xl border border-dashed transition-all duration-200 ${
          isDragging
            ? "border-[#E17171] bg-[#FDE8E8] scale-[1.01] shadow-lg"
            : "border-[#E7B1B1] bg-white hover:border-[#E17171] hover:bg-[#FFF7F7]"
        }`}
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
              Cambiar imagen (o pega con Ctrl+V)
            </span>
          </>
        ) : (
          <div className="max-w-xs px-6 text-center">
            <span
              className={`mx-auto grid size-16 place-items-center rounded-full text-3xl transition-transform duration-200 ${
                isDragging
                  ? "bg-[#E17171] text-white scale-110"
                  : "bg-[#FBE1E1] text-[#E17171] group-hover:scale-105"
              }`}
            >
              {isDragging ? "↓" : "+"}
            </span>
            <p className="mt-5 font-semibold text-zinc-800">
              {isDragging ? "Suelta la imagen aquí" : "Selecciona o pega una fotografía"}
            </p>
            <p className="mt-2 text-sm leading-6 text-zinc-500">
              Haz clic para examinar, <strong>arrastra y suelta</strong> una imagen o presiona{" "}
              <kbd className="rounded border border-zinc-300 bg-zinc-100 px-1.5 py-0.5 text-xs font-semibold text-zinc-700 shadow-xs">
                Ctrl+V / Cmd+V
              </kbd>{" "}
              para pegarla.
            </p>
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

      <p className="mt-3 truncate text-xs text-zinc-500">
        {fileName || "Aún no has seleccionado un archivo"}
      </p>
    </section>
  );
}
