"use client";

import { describeBytes, TEMPLATE_LABELS, type AnalysisDataset, type PackageFilters } from "../lib/analysis-package";
import { FILTER_LABELS } from "../lib/analysis-compare";
import { formatSkinDisease } from "../../lib/skin-disease";

const REVIEW_LABELS: Record<string, string> = {
  reviewed: "Con revisión profesional",
  unreviewed: "Sin revisión",
  confirmed: "Confirmadas",
  refuted: "Refutadas",
};

const GRANULARITY_LABELS: Record<string, string> = { week: "Por semana", month: "Por mes" };

/** Lista legible de los filtros que se usaron al generar el paquete. */
export function describeFilters(filters: PackageFilters): string[] {
  const items: string[] = [];
  const add = (key: keyof PackageFilters, value: string) => items.push(`${FILTER_LABELS[key]}: ${value}`);

  if (filters.dateFrom) add("dateFrom", filters.dateFrom);
  if (filters.dateTo) add("dateTo", filters.dateTo);
  if (filters.state) add("state", filters.state);
  if (filters.city) add("city", filters.city);
  if (filters.zone) add("zone", filters.zone);
  if (filters.skinDisease) add("skinDisease", formatSkinDisease(filters.skinDisease));
  if (filters.review) add("review", REVIEW_LABELS[filters.review] ?? filters.review);
  if (filters.minCases && filters.minCases > 1) add("minCases", String(filters.minCases));
  if (filters.granularity) add("granularity", GRANULARITY_LABELS[filters.granularity] ?? filters.granularity);
  return items;
}

function formatDateTime(value: string): string {
  return new Date(value).toLocaleString("es-MX", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
}

/** Tarjeta con el archivo cargado, sus avisos, la metadata (plantilla, fecha, origen, filtros) y, opcionalmente, una vista previa. */
export function DatasetInfo({
  dataset,
  onReset,
  tag,
  resetLabel = "Cargar otro archivo",
  showPreview = false,
  actions,
}: {
  dataset: AnalysisDataset;
  onReset: () => void;
  /** Etiqueta del archivo en una comparación ("A" o "B"). */
  tag?: string;
  resetLabel?: string;
  showPreview?: boolean;
  actions?: React.ReactNode;
}) {
  const filterItems = dataset.metadata ? describeFilters(dataset.metadata.filters) : [];

  return (
    <div className="space-y-3">
      <div className="flex flex-col gap-3 rounded-3xl bg-white p-5 shadow-sm sm:flex-row sm:items-center sm:justify-between">
        <div className="flex min-w-0 items-center gap-3">
          {tag && <span className="grid size-9 shrink-0 place-items-center rounded-full bg-[#E36B52] text-sm font-bold text-white">{tag}</span>}
          <div className="min-w-0">
            <p className="truncate font-semibold text-zinc-900" title={dataset.fileName}>
              {dataset.fileName}
            </p>
            <p className="mt-1 text-xs text-zinc-500">
              {dataset.format === "zip" ? "Paquete .zip" : "CSV suelto"} · {describeBytes(dataset.fileBytes)} ·{" "}
              {dataset.rowCount.toLocaleString("es-MX")} {dataset.rowCount === 1 ? "fila" : "filas"}
            </p>
          </div>
        </div>
        <div className="flex shrink-0 flex-wrap gap-2">
          {actions}
          <button
            type="button"
            onClick={onReset}
            className="rounded-2xl bg-[#FBE6EA] px-5 py-2.5 text-sm font-medium text-[#C8503A] transition hover:bg-[#F6D3D3]"
          >
            {resetLabel}
          </button>
        </div>
      </div>

      {dataset.warnings.length > 0 && (
        <ul className="space-y-2 rounded-3xl bg-amber-50 p-5 text-sm text-amber-800 shadow-sm ring-1 ring-amber-200">
          {dataset.warnings.map((warning) => (
            <li key={warning}>⚠️ {warning}</li>
          ))}
        </ul>
      )}

      <div className="grid gap-4 rounded-3xl bg-white p-5 shadow-sm sm:grid-cols-2">
        <div>
          <p className="text-xs font-medium text-[#A24D4D]">Plantilla</p>
          <p className="mt-1 text-sm text-zinc-800">{TEMPLATE_LABELS[dataset.template]}</p>
        </div>
        <div>
          <p className="text-xs font-medium text-[#A24D4D]">Generado</p>
          <p className="mt-1 text-sm text-zinc-800">{dataset.metadata ? formatDateTime(dataset.metadata.generatedAtUtc) : "Desconocido"}</p>
        </div>
        <div>
          <p className="text-xs font-medium text-[#A24D4D]">Origen de los datos</p>
          <p className="mt-1 text-sm text-zinc-800">
            {dataset.metadata ? (dataset.metadata.dataSource === "testing" ? "Prueba (TESTING_)" : "Real") : "Desconocido"}
          </p>
        </div>
        <div className="sm:col-span-2">
          <p className="text-xs font-medium text-[#A24D4D]">Filtros utilizados</p>
          {dataset.metadata ? (
            filterItems.length > 0 ? (
              <div className="mt-2 flex flex-wrap gap-2">
                {filterItems.map((item) => (
                  <span key={item} className="rounded-full bg-[#FBE6EA] px-3 py-1 text-xs text-[#C8503A]">
                    {item}
                  </span>
                ))}
              </div>
            ) : (
              <p className="mt-1 text-sm text-zinc-800">Sin filtros (todos los datos disponibles al generarlo)</p>
            )
          ) : (
            <p className="mt-1 text-sm text-zinc-800">Desconocidos (el archivo no incluye metadatos)</p>
          )}
        </div>
      </div>

      {showPreview && (
        <details className="rounded-3xl bg-white p-5 shadow-sm">
          <summary className="cursor-pointer select-none text-sm font-medium text-zinc-700">
            Vista previa de los datos (primeras {dataset.preview.length} filas)
          </summary>
          <div className="mt-3 overflow-x-auto">
            <table className="w-full min-w-208 text-left text-sm">
              <thead>
                <tr className="border-b border-[#EED1D1] text-xs uppercase tracking-wide text-[#A24D4D]">
                  {dataset.columns.map((column) => (
                    <th key={column} className="px-5 py-4 font-semibold">
                      {column}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {dataset.preview.map((cells, rowIndex) => (
                  <tr key={rowIndex} className="border-b border-[#F6E3E3] last:border-0 hover:bg-[#FFF8F6]">
                    {cells.map((cell, cellIndex) => (
                      <td key={cellIndex} className="px-5 py-3 text-zinc-700">
                        {cell === "" ? "—" : cell}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </details>
      )}
    </div>
  );
}
