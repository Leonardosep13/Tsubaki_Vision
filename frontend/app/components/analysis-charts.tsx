"use client";

import type { ReactNode } from "react";

/** Colores por enfermedad, consistentes en todas las gráficas del dashboard. */
export const DISEASE_COLORS: Record<string, string> = {
  Acne: "#F59E0B",
  CarcinomasEpidermicos: "#8B5CF6",
  Lunar: "#10B981",
  Melanoma: "#DC2626",
  Sarna: "#3B82F6",
  FueraDeAlcance: "#9CA3AF",
  Otro: "#D1D5DB",
};

export const colorOfDisease = (disease: string) => DISEASE_COLORS[disease] ?? DISEASE_COLORS.Otro;

/** Escala secuencial (claro → oscuro) para rangos de edad. */
export const AGE_COLORS: Record<string, string> = {
  "0-17": "#FDE2D9",
  "18-29": "#F9B8A6",
  "30-44": "#F08A70",
  "45-59": "#D9593F",
  "60+": "#8E2F1E",
};

export const colorOfAge = (ageGroup: string) => AGE_COLORS[ageGroup] ?? "#D1D5DB";

export function ChartCard({ title, subtitle, children }: { title: string; subtitle?: string; children: ReactNode }) {
  return (
    <section className="rounded-3xl bg-white p-5 shadow-sm">
      <h3 className="text-base font-semibold text-zinc-900">{title}</h3>
      {subtitle && <p className="mt-1 text-xs leading-5 text-zinc-500">{subtitle}</p>}
      <div className="mt-4">{children}</div>
    </section>
  );
}

export function Legend({ items }: { items: { label: string; color: string }[] }) {
  return (
    <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-1.5">
      {items.map((item) => (
        <li key={item.label} className="flex items-center gap-1.5 text-xs text-zinc-600">
          <span className="size-2.5 rounded-full" style={{ backgroundColor: item.color }} aria-hidden="true" />
          {item.label}
        </li>
      ))}
    </ul>
  );
}

// ── Barras horizontales ──────────────────────────────────────────────────────

export type BarItem = { label: string; value: number; valueLabel: string; color?: string };

export function HBarChart({ items, max }: { items: BarItem[]; max?: number }) {
  const top = max ?? Math.max(...items.map((item) => item.value), 0);

  return (
    <ul className="space-y-2.5">
      {items.map((item) => (
        <li key={item.label} className="grid grid-cols-[8rem_1fr_6.5rem] items-center gap-3 text-sm sm:grid-cols-[11rem_1fr_7.5rem]">
          <span className="truncate text-zinc-700" title={item.label}>
            {item.label}
          </span>
          <span className="h-3 overflow-hidden rounded-full bg-[#FBE1E1]">
            <span
              className="block h-3 rounded-full"
              style={{ width: `${top > 0 ? Math.max((item.value / top) * 100, item.value > 0 ? 1.5 : 0) : 0}%`, backgroundColor: item.color ?? "#E36B52" }}
            />
          </span>
          <span className="text-right text-xs tabular-nums text-zinc-600">{item.valueLabel}</span>
        </li>
      ))}
    </ul>
  );
}

// ── Barras agrupadas (A vs B) ────────────────────────────────────────────────

export const COMPARE_COLORS = { a: "#C9B3B3", b: "#E36B52" };

export type GroupedBarItem = { label: string; a: number; b: number; aText: string; bText: string; deltaText?: string; deltaTone?: "up" | "down" | "flat" };

const TONE_CLASS = { up: "text-[#C8503A]", down: "text-blue-600", flat: "text-zinc-400" } as const;

/** Dos barras por categoría (A y B) sobre la misma escala. */
export function GroupedHBar({ items, max }: { items: GroupedBarItem[]; max?: number }) {
  const top = max ?? Math.max(...items.flatMap((item) => [item.a, item.b]), 0);
  const width = (value: number) => `${top > 0 ? Math.max((value / top) * 100, value > 0 ? 1.5 : 0) : 0}%`;

  return (
    <ul className="space-y-3">
      {items.map((item) => (
        <li key={item.label} className="grid grid-cols-[8rem_1fr_9.5rem] items-center gap-3 text-sm sm:grid-cols-[11rem_1fr_11rem]">
          <span className="truncate text-zinc-700" title={item.label}>
            {item.label}
          </span>
          <span className="space-y-1">
            <span className="block h-2 overflow-hidden rounded-full bg-[#FBE1E1]">
              <span className="block h-2 rounded-full" style={{ width: width(item.a), backgroundColor: COMPARE_COLORS.a }} />
            </span>
            <span className="block h-2 overflow-hidden rounded-full bg-[#FBE1E1]">
              <span className="block h-2 rounded-full" style={{ width: width(item.b), backgroundColor: COMPARE_COLORS.b }} />
            </span>
          </span>
          <span className="text-right text-xs tabular-nums text-zinc-600">
            {item.aText} → {item.bText}
            {item.deltaText && <span className={`block font-semibold ${TONE_CLASS[item.deltaTone ?? "flat"]}`}>{item.deltaText}</span>}
          </span>
        </li>
      ))}
    </ul>
  );
}

// ── Barras apiladas ──────────────────────────────────────────────────────────

export type StackedRow = { label: string; total: number; totalLabel: string; segments: { key: string; share: number }[] };

/** La longitud de cada barra es proporcional a su total; los segmentos, a la proporción de cada categoría. */
export function StackedBars({ rows, colorFor = colorOfDisease }: { rows: StackedRow[]; colorFor?: (key: string) => string }) {
  const top = Math.max(...rows.map((row) => row.total), 0);

  return (
    <ul className="space-y-2.5">
      {rows.map((row) => (
        <li key={row.label} className="grid grid-cols-[8rem_1fr_6.5rem] items-center gap-3 text-sm sm:grid-cols-[11rem_1fr_7.5rem]">
          <span className="truncate text-zinc-700" title={row.label}>
            {row.label}
          </span>
          <span className="flex h-4 overflow-hidden rounded-full bg-[#FBE1E1]" style={{ width: `${top > 0 ? (row.total / top) * 100 : 0}%` }}>
            {row.segments.map((segment) => (
              <span
                key={segment.key}
                title={`${segment.key}: ${(segment.share * 100).toFixed(1)} %`}
                style={{ width: `${segment.share * 100}%`, backgroundColor: colorFor(segment.key) }}
              />
            ))}
          </span>
          <span className="text-right text-xs tabular-nums text-zinc-600">{row.totalLabel}</span>
        </li>
      ))}
    </ul>
  );
}

// ── Líneas ───────────────────────────────────────────────────────────────────

export type LineSeries = {
  name: string;
  color: string;
  values: (number | null)[];
  /** Periodos incompletos de esta serie; si falta se usa el `partial` general de la gráfica. */
  partial?: boolean[];
};

/** Escala con marcas "redondas" (1, 2, 2.5, 5 × 10^k) en 4 intervalos que cubre el máximo. */
function niceScale(max: number): { top: number; step: number } {
  if (max <= 0) return { top: 1, step: 0.25 };
  const raw = (max * 1.04) / 4;
  const magnitude = 10 ** Math.floor(Math.log10(raw));
  const step = ([1, 2, 2.5, 5, 10].find((m) => m * magnitude >= raw) ?? 10) * magnitude;
  return { top: step * 4, step };
}

const W = 640;
const H = 230;
const M = { left: 46, right: 12, top: 12, bottom: 30 };

/**
 * Gráfica de líneas en SVG. Los segmentos que tocan un periodo incompleto (`partial[i]`) se dibujan
 * punteados: una caída en un periodo recortado no es una caída real.
 */
export function LineChart({
  labels,
  series,
  partial = [],
  formatY = (value) => String(Math.round(value)),
  yMax,
  ariaLabel,
}: {
  labels: string[];
  series: LineSeries[];
  partial?: boolean[];
  formatY?: (value: number) => string;
  yMax?: number;
  ariaLabel: string;
}) {
  const n = labels.length;
  const dataMax = Math.max(...series.flatMap((s) => s.values.filter((v): v is number => v !== null)), 0);
  const scale = yMax !== undefined ? { top: yMax, step: yMax / 4 } : niceScale(dataMax);
  const top = scale.top;
  const plotW = W - M.left - M.right;
  const plotH = H - M.top - M.bottom;

  const x = (i: number) => M.left + (n <= 1 ? plotW / 2 : (i / (n - 1)) * plotW);
  const y = (value: number) => M.top + plotH - (value / top) * plotH;

  const yTicks = Array.from({ length: 5 }, (_, i) => scale.step * i);
  const xTickIndexes = n <= 6 ? labels.map((_, i) => i) : Array.from({ length: 6 }, (_, i) => Math.round((i / 5) * (n - 1)));

  return (
    <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={ariaLabel} className="h-auto w-full">
      {yTicks.map((tick) => (
        <g key={tick}>
          <line x1={M.left} x2={W - M.right} y1={y(tick)} y2={y(tick)} stroke="#F1DADA" strokeWidth="1" />
          <text x={M.left - 6} y={y(tick) + 3.5} textAnchor="end" fontSize="10" fill="#8E7676">
            {formatY(tick)}
          </text>
        </g>
      ))}

      {xTickIndexes.map((i) => (
        <text
          key={i}
          x={x(i)}
          y={H - 10}
          // Los extremos se alinean hacia adentro para que la etiqueta no se corte.
          textAnchor={n > 1 && i === n - 1 ? "end" : n > 1 && i === 0 ? "start" : "middle"}
          fontSize="10"
          fill="#8E7676"
        >
          {labels[i]}
        </text>
      ))}

      {series.map((s) => (
        <g key={s.name}>
          {s.values.map((value, i) => {
            const previous = s.values[i - 1];
            if (i === 0 || value === null || previous === null || previous === undefined) return null;
            const flags = s.partial ?? partial;
            const dashed = flags[i] || flags[i - 1];
            return (
              <line
                key={i}
                x1={x(i - 1)}
                y1={y(previous)}
                x2={x(i)}
                y2={y(value)}
                stroke={s.color}
                strokeWidth="2"
                strokeLinecap="round"
                strokeDasharray={dashed ? "4 4" : undefined}
                opacity={dashed ? 0.7 : 1}
              />
            );
          })}
          {s.values.map((value, i) =>
            value === null ? null : (
              <g key={i}>
                {n <= 60 && <circle cx={x(i)} cy={y(value)} r="2.5" fill={s.color} />}
                <circle cx={x(i)} cy={y(value)} r="7" fill="transparent">
                  <title>{`${s.name} · ${labels[i]}: ${formatY(value)}${(s.partial ?? partial)[i] ? " (periodo incompleto)" : ""}`}</title>
                </circle>
              </g>
            ),
          )}
        </g>
      ))}
    </svg>
  );
}

// ── Mapa de calor ────────────────────────────────────────────────────────────

export type HeatCell = { text: string; background: string; color?: string; title?: string };

export function Heatmap({
  columns,
  rows,
  rowHeader,
}: {
  columns: string[];
  rows: { label: string; cells: HeatCell[] }[];
  rowHeader: string;
}) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-120 border-separate border-spacing-1 text-xs">
        <thead>
          <tr>
            <th className="px-2 py-1 text-left font-medium text-[#A24D4D]">{rowHeader}</th>
            {columns.map((column) => (
              <th key={column} className="px-1 py-1 text-center font-medium text-[#A24D4D]">
                {column}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.label}>
              <th scope="row" className="max-w-36 truncate px-2 py-1.5 text-left font-medium text-zinc-700" title={row.label}>
                {row.label}
              </th>
              {row.cells.map((cell, i) => (
                <td
                  key={i}
                  title={cell.title}
                  className="rounded-md px-1 py-1.5 text-center tabular-nums"
                  style={{ backgroundColor: cell.background, color: cell.color ?? "#3F2A2A" }}
                >
                  {cell.text}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
