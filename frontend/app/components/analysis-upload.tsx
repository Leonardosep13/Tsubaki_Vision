"use client";

import { useState, type ChangeEvent, type DragEvent } from "react";
import {
  describeBytes,
  loadAnalysisFile,
  MAX_FILE_BYTES,
  PackageError,
  type AnalysisDataset,
} from "../lib/analysis-package";

// Cede el hilo para que el navegador pinte el indicador de carga antes del parseo (que es síncrono).
const nextFrame = () => new Promise<void>((resolve) => setTimeout(resolve, 30));

/** Zona para arrastrar o elegir un paquete .zip / .csv; lo lee y valida en el navegador. */
export function AnalysisUpload({
  inputId,
  title,
  onLoaded,
}: {
  inputId: string;
  title: string;
  onLoaded: (dataset: AnalysisDataset) => void;
}) {
  const [isReading, setIsReading] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  async function readFile(file: File) {
    setIsReading(true);
    setErrorMessage("");
    await nextFrame();

    try {
      onLoaded(await loadAnalysisFile(file));
    } catch (err) {
      setErrorMessage(err instanceof PackageError ? err.message : "No se pudo leer el archivo. Verifica que sea un paquete exportado.");
    } finally {
      setIsReading(false);
    }
  }

  function handleInputChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (file) void readFile(file);
  }

  function handleDrop(event: DragEvent<HTMLLabelElement>) {
    event.preventDefault();
    setIsDragging(false);
    const file = event.dataTransfer.files?.[0];
    if (file) void readFile(file);
  }

  return (
    <div>
      <label
        htmlFor={inputId}
        onDragOver={(e) => {
          e.preventDefault();
          setIsDragging(true);
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={handleDrop}
        className={[
          "flex min-h-52 cursor-pointer flex-col items-center justify-center gap-3 rounded-3xl border border-dashed bg-white p-6 text-center shadow-sm transition",
          isDragging ? "scale-[1.01] border-[#E36B52] bg-[#FBE6EA]" : "border-[#E7B1B1] hover:border-[#E36B52] hover:bg-[#FBE6EA]",
          isReading ? "pointer-events-none opacity-70" : "",
        ].join(" ")}
      >
        {isReading ? (
          <>
            <span className="size-8 animate-spin rounded-full border-2 border-[#E36B52] border-t-transparent" />
            <p className="font-semibold text-zinc-800">Leyendo y validando el archivo...</p>
          </>
        ) : (
          <>
            <span className="grid size-14 place-items-center rounded-full bg-[#FADCE2] text-2xl text-[#E36B52]">+</span>
            <p className="font-semibold text-zinc-800">{title}</p>
            <p className="text-sm text-zinc-500">
              Paquete .zip (o un .csv suelto, sin filtros). Máximo {describeBytes(MAX_FILE_BYTES)}.
            </p>
          </>
        )}
        <input
          id={inputId}
          type="file"
          accept=".zip,.csv,application/zip,text/csv"
          onChange={handleInputChange}
          disabled={isReading}
          className="sr-only"
        />
      </label>

      {errorMessage && (
        <div role="alert" className="mt-3 rounded-3xl bg-white p-5 text-sm text-red-600 shadow-sm">
          {errorMessage}
        </div>
      )}
    </div>
  );
}
