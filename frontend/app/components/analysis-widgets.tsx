"use client";

import type { ReactNode } from "react";
import { COMPARE_COLORS, Legend } from "./analysis-charts";

export function Kpi({ label, value, hint }: { label: string; value: string; hint?: ReactNode }) {
  return (
    <div className="rounded-3xl bg-white p-4 shadow-sm">
      <p className="text-xs font-medium text-[#A24D4D]">{label}</p>
      <p className="mt-1 text-xl font-semibold tabular-nums text-zinc-900">{value}</p>
      {hint && <p className="mt-0.5 text-xs text-zinc-500">{hint}</p>}
    </div>
  );
}

export function CompareKpi({ label, a, b, hint }: { label: string; a: string; b: string; hint?: ReactNode }) {
  return (
    <div className="rounded-3xl bg-white p-4 shadow-sm">
      <p className="text-xs font-medium text-[#A24D4D]">{label}</p>
      <p className="mt-1 text-lg font-semibold tabular-nums text-zinc-900">
        <span style={{ color: "#A58F8F" }}>{a}</span> <span className="text-zinc-400">→</span> {b}
      </p>
      {hint && <p className="mt-0.5 text-xs text-zinc-500">{hint}</p>}
    </div>
  );
}

export function Notice({ children }: { children: ReactNode }) {
  return <p className="rounded-2xl bg-amber-50 px-4 py-3 text-xs leading-5 text-amber-800 ring-1 ring-amber-200">{children}</p>;
}

export function AbLegend({ a = "A (base)", b = "B (comparación)" }: { a?: string; b?: string }) {
  return (
    <Legend
      items={[
        { label: a, color: COMPARE_COLORS.a },
        { label: b, color: COMPARE_COLORS.b },
      ]}
    />
  );
}

/** Tabla simple con encabezados en mayúsculas, usada por varias tarjetas. */
export function SimpleTable({ headers, rows, minWidth = "min-w-120" }: { headers: { label: string; right?: boolean }[]; rows: ReactNode[][]; minWidth?: string }) {
  return (
    <div className="overflow-x-auto">
      <table className={`w-full ${minWidth} text-left text-xs`}>
        <thead>
          <tr className="border-b border-[#EED1D1] uppercase tracking-wide text-[#A24D4D]">
            {headers.map((header) => (
              <th key={header.label} className={`py-2 pr-3 font-semibold ${header.right ? "text-right" : ""}`}>
                {header.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((cells, i) => (
            <tr key={i} className="border-b border-[#F6E3E3] last:border-0">
              {cells.map((cell, j) => (
                <td key={j} className={`py-2 pr-3 ${headers[j]?.right ? "text-right tabular-nums" : "text-zinc-800"}`}>
                  {cell}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
