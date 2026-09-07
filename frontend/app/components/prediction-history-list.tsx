"use client";

import Image from "next/image";
import { useEffect, useState } from "react";
import type { PredictionHistoryItem } from "../api/predictions";

type PredictionHistoryListProps = {
  items: PredictionHistoryItem[];
};

function formatDate(value: string): string {
  return new Date(value).toLocaleDateString("es-MX", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function riskColor(percent: number): string {
  if (percent >= 0.66) return "bg-[#E17171]";
  if (percent >= 0.33) return "bg-[#F1B24D]";
  return "bg-emerald-500";
}

type PredictionDetailModalProps = {
  item: PredictionHistoryItem;
  onClose: () => void;
};

function PredictionDetailModal({ item, onClose }: PredictionDetailModalProps) {
  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [onClose]);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Detalle del análisis: ${item.skinDisease}`}
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-900/50 p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-3xl bg-white shadow-xl"
      >
        <div className="relative h-64 w-full bg-[#FFF9F9]">
          {item.imageUrl ? (
            <Image
              src={item.imageUrl}
              alt={`Imagen analizada: ${item.skinDisease}`}
              fill
              unoptimized
              className="object-cover"
            />
          ) : (
            <div className="grid h-full place-items-center text-sm text-zinc-400">
              Sin imagen
            </div>
          )}
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar"
            className="absolute top-3 right-3 grid size-9 place-items-center rounded-full bg-zinc-900/70 text-white backdrop-blur transition hover:bg-zinc-900"
          >
            ✕
          </button>
        </div>

        <div className="p-5 sm:p-6">
          <div className="flex items-start justify-between gap-2">
            <p className="text-xl font-semibold capitalize text-zinc-900">
              {item.skinDisease}
            </p>
            <span className="shrink-0 text-xs text-zinc-500">
              {formatDate(item.createdAt)}
            </span>
          </div>

          <div className="mt-4">
            <div className="flex items-center justify-between text-xs font-medium text-[#A24D4D]">
              <span>Nivel de riesgo</span>
              <span>{(item.percentDangerLevel * 100).toFixed(1)}%</span>
            </div>
            <div className="mt-1 h-2 rounded-full bg-[#FBE1E1]">
              <div
                className={`h-2 rounded-full transition-all ${riskColor(item.percentDangerLevel)}`}
                style={{ width: `${item.percentDangerLevel * 100}%` }}
              />
            </div>
          </div>

          <div className="mt-4 rounded-2xl bg-[#FFF9F9] p-4">
            <p className="text-xs font-medium text-[#A24D4D]">Feedback del modelo</p>
            <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-zinc-700">
              {item.aiFeedback}
            </p>
          </div>

          <dl className="mt-4 grid gap-3 sm:grid-cols-2">
            <div className="rounded-2xl bg-[#FFF9F9] p-4">
              <dt className="text-xs font-medium text-[#A24D4D]">Zona</dt>
              <dd className="mt-1 text-sm text-zinc-700">{item.zone || "No especificada"}</dd>
            </div>
            <div className="rounded-2xl bg-[#FFF9F9] p-4">
              <dt className="text-xs font-medium text-[#A24D4D]">Edad</dt>
              <dd className="mt-1 text-sm text-zinc-700">{item.age || "No especificada"}</dd>
            </div>
            <div className="rounded-2xl bg-[#FFF9F9] p-4 sm:col-span-2">
              <dt className="text-xs font-medium text-[#A24D4D]">Síntomas</dt>
              <dd className="mt-1 whitespace-pre-wrap text-sm text-zinc-700">
                {item.symptoms || "No especificados"}
              </dd>
            </div>
            <div className="rounded-2xl bg-[#FFF9F9] p-4 sm:col-span-2">
              <dt className="text-xs font-medium text-[#A24D4D]">Información adicional</dt>
              <dd className="mt-1 whitespace-pre-wrap text-sm text-zinc-700">
                {item.additionalInfo || "No especificada"}
              </dd>
            </div>
          </dl>
        </div>
      </div>
    </div>
  );
}

export function PredictionHistoryList({ items }: PredictionHistoryListProps) {
  const [selectedItem, setSelectedItem] = useState<PredictionHistoryItem | null>(null);

  if (items.length === 0) {
    return (
      <div className="rounded-3xl bg-white p-8 text-center shadow-sm">
        <p className="text-lg font-semibold text-zinc-800">
          Todavía no tienes análisis
        </p>
        <p className="mt-2 text-sm text-zinc-500">
          Los diagnósticos que generes aparecerán aquí.
        </p>
      </div>
    );
  }

  return (
    <>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {items.map((item) => (
          <article
            key={item.predictionId}
            className="overflow-hidden rounded-3xl bg-white shadow-sm"
          >
            <div className="relative h-48 w-full bg-[#FFF9F9]">
              {item.imageUrl ? (
                <Image
                  src={item.imageUrl}
                  alt={`Imagen analizada: ${item.skinDisease}`}
                  fill
                  unoptimized
                  className="object-cover"
                />
              ) : (
                <div className="grid h-full place-items-center text-sm text-zinc-400">
                  Sin imagen
                </div>
              )}
            </div>

            <div className="p-4">
              <div className="flex items-start justify-between gap-2">
                <p className="text-base font-semibold capitalize text-zinc-900">
                  {item.skinDisease}
                </p>
                <span className="shrink-0 text-xs text-zinc-500">
                  {formatDate(item.createdAt)}
                </span>
              </div>

              <div className="mt-3">
                <div className="flex items-center justify-between text-xs font-medium text-[#A24D4D]">
                  <span>Nivel de riesgo</span>
                  <span>{(item.percentDangerLevel * 100).toFixed(1)}%</span>
                </div>
                <div className="mt-1 h-2 rounded-full bg-[#FBE1E1]">
                  <div
                    className={`h-2 rounded-full transition-all ${riskColor(item.percentDangerLevel)}`}
                    style={{ width: `${item.percentDangerLevel * 100}%` }}
                  />
                </div>
              </div>

              <p className="mt-3 line-clamp-3 text-sm leading-6 text-zinc-600">
                {item.aiFeedback}
              </p>

              {item.zone && (
                <p className="mt-3 text-xs text-zinc-500">
                  <span className="font-medium text-zinc-700">Zona:</span>{" "}
                  {item.zone}
                </p>
              )}

              <button
                type="button"
                onClick={() => setSelectedItem(item)}
                className="mt-4 w-full rounded-full bg-[#FBE1E1] px-4 py-2 text-sm font-medium text-[#A24D4D] transition hover:bg-[#F1C7C7]"
              >
                Ver detalle
              </button>
            </div>
          </article>
        ))}
      </div>

      {selectedItem && (
        <PredictionDetailModal
          item={selectedItem}
          onClose={() => setSelectedItem(null)}
        />
      )}
    </>
  );
}

