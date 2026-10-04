"use client";

import Image from "next/image";
import { useEffect, useState } from "react";
import Swal from "sweetalert2";
import type { PredictionHistoryItem } from "../api/predictions";
import { useSession } from "../context/session-context";
import { generatePredictionPdf } from "../lib/prediction-pdf";
import {
  getRiskLevel,
  RISK_LEVEL_BAR_COLOR,
  RISK_LEVEL_LABEL,
  RISK_LEVEL_TEXT_COLOR,
} from "../../lib/risk-level";

type PredictionHistoryListProps = {
  items: PredictionHistoryItem[];
  onDelete: (predictionId: number) => Promise<void>;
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
  return RISK_LEVEL_BAR_COLOR[getRiskLevel(percent)];
}

async function confirmDelete(item: PredictionHistoryItem): Promise<boolean> {
  const result = await Swal.fire({
    title: "¿Eliminar este análisis?",
    text: `Se eliminará el análisis de "${item.skinDisease}". Esta acción no se puede deshacer.`,
    icon: "warning",
    showCancelButton: true,
    confirmButtonText: "Eliminar",
    cancelButtonText: "Cancelar",
    confirmButtonColor: "#DC2626",
    cancelButtonColor: "#9CA3AF",
  });
  return result.isConfirmed;
}

async function reportDeleteError(err: unknown) {
  await Swal.fire({
    icon: "error",
    title: "No se pudo eliminar",
    text: err instanceof Error ? err.message : "No se pudo conectar con el servidor.",
    confirmButtonColor: "#E36B52",
  });
}

type PredictionDetailModalProps = {
  item: PredictionHistoryItem;
  onClose: () => void;
  onDelete: (predictionId: number) => Promise<void>;
};

function PredictionDetailModal({ item, onClose, onDelete }: PredictionDetailModalProps) {
  const { user } = useSession();
  const [isDeleting, setIsDeleting] = useState(false);
  const [isGeneratingPdf, setIsGeneratingPdf] = useState(false);

  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [onClose]);

  async function handleDeleteClick() {
    if (!(await confirmDelete(item))) return;
    setIsDeleting(true);
    try {
      await onDelete(item.predictionId);
      onClose();
    } catch (err) {
      await reportDeleteError(err);
    } finally {
      setIsDeleting(false);
    }
  }

  async function handleDownloadPdf() {
    if (!user) return;
    setIsGeneratingPdf(true);
    try {
      await generatePredictionPdf(item, {
        name: user.name,
        lastName: user.lastName,
        age: user.age,
      });
    } catch {
      await Swal.fire({
        icon: "error",
        title: "No se pudo generar el PDF",
        text: "Inténtalo de nuevo en unos segundos.",
        confirmButtonColor: "#E36B52",
      });
    } finally {
      setIsGeneratingPdf(false);
    }
  }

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
            <p
              className={`mt-1 text-right text-xs font-semibold ${RISK_LEVEL_TEXT_COLOR[getRiskLevel(item.percentDangerLevel)]}`}
            >
              {RISK_LEVEL_LABEL[getRiskLevel(item.percentDangerLevel)]}
            </p>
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
              <dd className="mt-1 text-sm text-zinc-700 capitalize">{item.zone || "No especificada"}</dd>
            </div>
            <div className="rounded-2xl bg-[#FFF9F9] p-4 sm:col-span-2">
              <dt className="text-xs font-medium text-[#A24D4D]">Ubicación</dt>
              <dd className="mt-1 text-sm text-zinc-700">
                {item.city && item.state ? `${item.city}, ${item.state}` : "No especificada"}
              </dd>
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

          <button
            type="button"
            onClick={handleDownloadPdf}
            disabled={isGeneratingPdf}
            className="mt-5 w-full rounded-full bg-[#FBE6EA] px-4 py-2.5 text-sm font-medium text-[#C8503A] transition hover:bg-[#F6D3D3] disabled:opacity-60"
          >
            {isGeneratingPdf ? "Generando PDF..." : "Descargar PDF"}
          </button>

          <button
            type="button"
            onClick={handleDeleteClick}
            disabled={isDeleting}
            className="mt-2 w-full rounded-full bg-red-50 px-4 py-2.5 text-sm font-medium text-red-600 transition hover:bg-red-100 disabled:opacity-60"
          >
            {isDeleting ? "Eliminando..." : "Eliminar análisis"}
          </button>
        </div>
      </div>
    </div>
  );
}

export function PredictionHistoryList({ items, onDelete }: PredictionHistoryListProps) {
  const [selectedItem, setSelectedItem] = useState<PredictionHistoryItem | null>(null);
  const [deletingId, setDeletingId] = useState<number | null>(null);

  async function handleCardDelete(item: PredictionHistoryItem) {
    if (!(await confirmDelete(item))) return;
    setDeletingId(item.predictionId);
    try {
      await onDelete(item.predictionId);
    } catch (err) {
      await reportDeleteError(err);
    } finally {
      setDeletingId(null);
    }
  }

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
                <p
                  className={`mt-1 text-right text-xs font-semibold ${RISK_LEVEL_TEXT_COLOR[getRiskLevel(item.percentDangerLevel)]}`}
                >
                  {RISK_LEVEL_LABEL[getRiskLevel(item.percentDangerLevel)]}
                </p>
              </div>

              <p className="mt-3 line-clamp-3 text-sm leading-6 text-zinc-600">
                {item.aiFeedback}
              </p>

              {item.zone && (
                <p className="mt-3 text-xs text-zinc-500 capitalize">
                  <span className="font-medium text-zinc-700">Zona:</span>{" "}
                  {item.zone}
                </p>
              )}

              {item.city && item.state && (
                <p className="mt-1 text-xs text-zinc-500">
                  <span className="font-medium text-zinc-700">Ubicación:</span>{" "}
                  {item.city}, {item.state}
                </p>
              )}

              <button
                type="button"
                onClick={() => setSelectedItem(item)}
                className="mt-4 w-full rounded-full bg-[#FBE1E1] px-4 py-2 text-sm font-medium text-[#A24D4D] transition hover:bg-[#F1C7C7]"
              >
                Ver detalle
              </button>
              <button
                type="button"
                onClick={() => handleCardDelete(item)}
                disabled={deletingId === item.predictionId}
                className="mt-2 w-full rounded-full bg-red-50 px-4 py-2 text-sm font-medium text-red-600 transition hover:bg-red-100 disabled:opacity-60"
              >
                {deletingId === item.predictionId ? "Eliminando..." : "Eliminar"}
              </button>
            </div>
          </article>
        ))}
      </div>

      {selectedItem && (
        <PredictionDetailModal
          item={selectedItem}
          onClose={() => setSelectedItem(null)}
          onDelete={onDelete}
        />
      )}
    </>
  );
}

