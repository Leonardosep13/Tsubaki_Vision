/** Utilidades compartidas por los resúmenes y las comparaciones de análisis. */

export const DISEASES = ["Acne", "CarcinomasEpidermicos", "Lunar", "Melanoma", "Sarna", "FueraDeAlcance"] as const;
const DISEASE_SET = new Set<string>(DISEASES);

export const round = (value: number, digits = 3) => {
  const factor = 10 ** digits;
  return Math.round(value * factor) / factor;
};

export const ratio = (part: number, total: number) => (total > 0 ? part / total : 0);

export const mean = (values: number[]) => (values.length === 0 ? 0 : values.reduce((a, b) => a + b, 0) / values.length);

/** Valores fuera de catálogo (registros antiguos) se agrupan como "Otro" para que el resumen solo lleve etiquetas válidas. */
export const normDisease = (value: string) => (DISEASE_SET.has(value) ? value : "Otro");

/** Etiqueta con la enfermedad con más casos de un conteo; "" si está vacío. */
export function topOfCounts(counts: Map<string, number>): { key: string; cases: number } {
  let best = { key: "", cases: -1 };
  for (const [key, cases] of counts) if (cases > best.cases) best = { key, cases };
  return best;
}

// ── Periodos (semana / mes) ──────────────────────────────────────────────────

export const DAY_MS = 86_400_000;

export type Granularity = "week" | "month";

export const toMs = (iso: string) => Date.parse(`${iso}T00:00:00Z`);
export const toIso = (ms: number) => new Date(ms).toISOString().slice(0, 10);

export function nextPeriod(ms: number, granularity: Granularity): number {
  if (granularity === "week") return ms + 7 * DAY_MS;
  const d = new Date(ms);
  return Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 1);
}

/** "AAAA-MM" para meses y "AAAA-MM-DD" (lunes) para semanas. */
export const periodLabel = (ms: number, granularity: Granularity) => (granularity === "month" ? toIso(ms).slice(0, 7) : toIso(ms));

export function inferGranularity(sortedMs: number[]): Granularity {
  let minGap = Infinity;
  for (let i = 1; i < sortedMs.length; i++) minGap = Math.min(minGap, sortedMs[i] - sortedMs[i - 1]);
  return minGap >= 25 * DAY_MS ? "month" : minGap === Infinity ? "month" : "week";
}

/**
 * Secuencia continua de periodos entre el primero y el último observados (los periodos sin casos cuentan como 0).
 * Si algún periodo observado no cae en la secuencia (archivo editado), devuelve los observados tal cual.
 */
export function continuousPeriods(observed: number[], granularity: Granularity): number[] {
  if (observed.length <= 1) return observed;
  const filled: number[] = [];
  for (let ms = observed[0]; ms <= observed[observed.length - 1] && filled.length < 5000; ms = nextPeriod(ms, granularity)) filled.push(ms);
  const set = new Set(filled);
  return observed.every((ms) => set.has(ms)) ? filled : observed;
}

/** Un periodo está incompleto si lo recortan los filtros de fecha o la fecha en que se generó el archivo. */
export function partialPeriods(
  periods: number[],
  granularity: Granularity,
  filters: { dateFrom: string | null; dateTo: string | null } | null,
  generatedAtUtc: string | null,
): { firstPeriodPartial: boolean; lastPeriodPartial: boolean } {
  const generatedAt = generatedAtUtc ? Date.parse(generatedAtUtc) : Date.now();
  const rangeStart = filters?.dateFrom ? toMs(filters.dateFrom) : -Infinity;
  const rangeEnd = filters?.dateTo ? toMs(filters.dateTo) + DAY_MS : Infinity;
  const effectiveEnd = Math.min(generatedAt, rangeEnd);

  return {
    firstPeriodPartial: periods.length > 1 && rangeStart > periods[0],
    lastPeriodPartial: periods.length > 1 && nextPeriod(periods[periods.length - 1], granularity) > effectiveEnd,
  };
}
