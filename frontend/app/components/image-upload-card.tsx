"use client";

import Image from "next/image";
import type { ChangeEvent } from "react";

type ImageUploadCardProps = {
  previewUrl: string | null;
  fileName: string;
  onImageChange: (event: ChangeEvent<HTMLInputElement>) => void;
};

export function ImageUploadCard({
  previewUrl,
  fileName,
  onImageChange,
}: ImageUploadCardProps) {
  return (
    <section className="overflow-hidden rounded-3xl bg-[#FFF9F9] p-5 sm:p-6">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h2 className="text-lg font-semibold">Carga de imagen</h2>
          <p className="mt-1 text-sm text-zinc-500">Formatos JPG o PNG</p>
        </div>
        <span className="rounded-full bg-[#FBE1E1] px-3 py-1 text-xs font-medium text-[#A24D4D]">
          Paso 1
        </span>
      </div>

      <label
        htmlFor="skin-image"
        className="group relative mt-5 flex min-h-105 cursor-pointer items-center justify-center overflow-hidden rounded-2xl border border-dashed border-[#E7B1B1] bg-white transition hover:border-[#E17171] hover:bg-[#FFF7F7]"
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
            <span className="mx-auto grid size-16 place-items-center rounded-full bg-[#FBE1E1] text-3xl text-[#E17171] transition group-hover:scale-105">
              +
            </span>
            <p className="mt-5 font-semibold text-zinc-800">
              Selecciona una fotografía
            </p>
            <p className="mt-2 text-sm leading-6 text-zinc-500">
              Procura utilizar buena iluminación y evitar filtros o sombras
              intensas.
            </p>
          </div>
        )}

        <input
          id="skin-image"
          type="file"
          accept="image/jpeg,image/png"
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
