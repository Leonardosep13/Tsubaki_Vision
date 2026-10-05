import { formatSkinDisease } from "../../lib/skin-disease";

/** Formato compartido por los dashboards y comparaciones de análisis. */

export const pct = (value: number, digits = 1) => `${(value * 100).toFixed(digits)} %`;
export const pctOrDash = (value: number | null, digits = 1) => (value === null ? "N/D" : pct(value, digits));
export const int = (value: number) => value.toLocaleString("es-MX");
export const diseaseName = (disease: string) => (disease === "Otro" ? "Otro (no estándar)" : formatSkinDisease(disease));
export const ageName = (ageGroup: string) => (ageGroup === "N/D" ? "Sin dato" : ageGroup);
export const confidenceName = (bin: string) => (bin === "N/D" ? "Sin dato" : `${bin} %`);

/** Diferencias menores a 2 puntos porcentuales se consideran ruido y no se resaltan. */
export const NOTABLE = 0.02;

export const pp = (delta: number) => `${delta >= 0 ? "+" : ""}${(delta * 100).toFixed(1)} pp`;
export const tone = (delta: number): "up" | "down" | "flat" => (Math.abs(delta) < NOTABLE ? "flat" : delta > 0 ? "up" : "down");
export const toneClass = (delta: number | null) =>
  delta === null || Math.abs(delta) < NOTABLE ? "text-zinc-500" : delta > 0 ? "font-semibold text-[#C8503A]" : "font-semibold text-blue-600";

/** Color de celda de un mapa de calor divergente: rojo si `ratio` > 1, azul si < 1 (en escala logarítmica). */
export function divergingColor(ratio: number): string {
  if (!Number.isFinite(ratio) || ratio <= 0) return "#F5F5F5";
  const strength = Math.min(Math.abs(Math.log2(ratio)) / 2.5, 1);
  return ratio >= 1 ? `rgba(227, 107, 82, ${(0.05 + 0.75 * strength).toFixed(2)})` : `rgba(59, 130, 246, ${(0.05 + 0.6 * strength).toFixed(2)})`;
}
