import type { GeographicRow, TimeSeriesRow } from "../api/prediction-data";
import { getCityOptions, MEXICO_STATE_OPTIONS } from "../../lib/mexico-locations";
import type { AnalysisDataset, PackageFilters } from "./analysis-package";

import { DAY_MS, inferGranularity, mean, nextPeriod, normDisease, periodLabel, ratio, round, toMs, topOfCounts, type Granularity } from "./analysis-utils";
import {
  buildAgeProfileSummary,
  buildQualitySummary,
  buildSymptomsSummary,
  type AgeProfileSummary,
  type QualitySummary,
  type SymptomsSummary,
} from "./analysis-summary-extra";

/**
 * Resúmenes agregados de un análisis cargado. Son la ÚNICA fuente de las gráficas y de lo que se envía a
 * Gemini, de modo que la explicación habla de las mismas cifras que el administrador ve.
 *
 * Reglas del resumen (el backend las valida: AnalysisSummaryValidator):
 *  - solo números, booleanos, nulos y etiquetas de catálogo (enfermedades, zonas, estados, ciudades, fechas);
 *  - nunca filas del archivo, nombres de archivo ni texto libre.
 */

const ZONES = new Set(["rostro", "cuello", "torso", "brazos", "piernas", "otra"]);

/** Ciudades mínimas para considerar un foco; evita señalar ciudades con muy pocos casos. */
const HOTSPOT_MIN_CITY_CASES = 30;
const HOTSPOT_MIN_DISEASE_CASES = 10;
const HOTSPOT_MIN_LIFT = 1.5;
const MAX_SERIES_POINTS = 120;

export type SummaryBase = {
  dataSource: "real" | "testing" | "unknown";
  generatedAtUtc: string | null;
  rowCount: number;
  filtersKnown: boolean;
  filters: PackageFilters | null;
};

export type DiseaseStat = {
  disease: string;
  cases: number;
  share: number;
  avgDanger: number;
  reviewed: number;
  confirmed: number;
  /** confirmed / reviewed; null si no hay revisiones. */
  confirmedRate: number | null;
};

export type StateStat = {
  state: string;
  cases: number;
  share: number;
  topDisease: string;
  topDiseaseShare: number;
  avgDanger: number;
  /** Proporción de cada enfermedad dentro del estado. */
  diseaseShares: Record<string, number>;
};

export type GeographicSummary = SummaryBase & {
  template: "geographic";
  totals: {
    cases: number;
    rows: number;
    reviewed: number;
    confirmed: number;
    confirmedRate: number | null;
    avgDanger: number;
    maxDanger: number;
  };
  byDisease: DiseaseStat[];
  byState: StateStat[];
  otherStates: { count: number; cases: number; share: number };
  unlocated: { cases: number; share: number };
  byZone: { zone: string; cases: number; share: number }[];
  topCities: { state: string; city: string; cases: number; share: number; topDisease: string; topDiseaseShare: number }[];
  hotspots: {
    state: string;
    city: string;
    disease: string;
    cases: number;
    cityCases: number;
    shareInCity: number;
    overallShare: number;
    lift: number;
  }[];
  coverage: { states: number; cities: number; smallCells: number; smallCellsShare: number };
};

export type TimeSeriesSummary = SummaryBase & {
  template: "timeseries";
  granularity: "week" | "month";
  periods: {
    count: number;
    first: string;
    last: string;
    /** El primer/último periodo está recortado por los filtros de fecha o por la fecha de generación. */
    firstPeriodPartial: boolean;
    lastPeriodPartial: boolean;
    truncated: boolean;
  };
  totals: { cases: number; reviewed: number; confirmed: number; avgDanger: number; maxDanger: number };
  series: { period: string; cases: number; avgDanger: number | null; maxDanger: number | null; partial?: boolean }[];
  /** Casos por periodo de las enfermedades principales, alineados con `series`. */
  diseaseSeries: { disease: string; cases: number[] }[];
  trend: {
    firstHalfAvgCases: number;
    secondHalfAvgCases: number;
    changePct: number | null;
    peak: { period: string; cases: number };
    trough: { period: string; cases: number };
    anomalies: { period: string; cases: number; zScore: number }[];
  } | null;
  byDisease: {
    disease: string;
    cases: number;
    share: number;
    avgDanger: number;
    firstHalfShare: number | null;
    secondHalfShare: number | null;
    peakPeriod: string | null;
  }[];
  /**
   * Proporción de cada enfermedad en cada mes del calendario respecto a su proporción media (1.0 = promedio).
   * Se calcula sobre proporciones y no sobre casos para no confundir estacionalidad con el crecimiento del uso.
   */
  seasonality: {
    byDisease: { disease: string; shareIndexByMonth: (number | null)[] }[];
  } | null;
};

export type AnalysisSummary = GeographicSummary | TimeSeriesSummary | SymptomsSummary | QualitySummary | AgeProfileSummary;

export type { AgeProfileSummary, QualitySummary, SymptomsSummary };

// ── Utilidades ───────────────────────────────────────────────────────────────



const stateSet = new Set(MEXICO_STATE_OPTIONS.map((option) => option.value));
const citySets = new Map<string, Set<string>>();

/** Valores fuera del catálogo (registros antiguos) se tratan como "sin dato" para que el resumen solo lleve etiquetas válidas. */
function normState(state: string): string {
  return stateSet.has(state) ? state : "";
}

function normCity(state: string, city: string): string {
  if (state === "") return "";
  let cities = citySets.get(state);
  if (!cities) {
    cities = new Set(getCityOptions(state).map((option) => option.value));
    citySets.set(state, cities);
  }
  return cities.has(city) ? city : "";
}

const normZone = (zone: string) => (zone === "" || ZONES.has(zone) ? zone : "otra");

type Agg = { cases: number; danger: number; reviewed: number; confirmed: number };

const newAgg = (): Agg => ({ cases: 0, danger: 0, reviewed: 0, confirmed: 0 });

function addTo(agg: Agg, cases: number, avgDanger: number, reviewed: number, confirmed: number) {
  agg.cases += cases;
  agg.danger += avgDanger * cases;
  agg.reviewed += reviewed;
  agg.confirmed += confirmed;
}

const topOf = topOfCounts;

// ── Geográfico ───────────────────────────────────────────────────────────────

export function buildGeographicSummary(rows: GeographicRow[], base: SummaryBase): GeographicSummary {
  const total = new TotalsAgg();
  const byDisease = new Map<string, Agg>();
  const byState = new Map<string, Agg & { diseases: Map<string, number> }>();
  const byZone = new Map<string, number>();
  const byCity = new Map<string, { state: string; city: string; cases: number; diseases: Map<string, number> }>();
  let smallCells = 0;
  let unlocatedCases = 0;

  for (const row of rows) {
    const state = normState(row.state);
    const city = normCity(state, row.city);
    const disease = normDisease(row.skinDisease);
    const zone = normZone(row.zone);

    total.add(row.cases, row.avgDanger, row.reviewed, row.confirmed, row.maxDanger);
    if (row.cases < 5) smallCells++;

    const d = byDisease.get(disease) ?? newAgg();
    addTo(d, row.cases, row.avgDanger, row.reviewed, row.confirmed);
    byDisease.set(disease, d);

    byZone.set(zone, (byZone.get(zone) ?? 0) + row.cases);

    if (state === "") {
      unlocatedCases += row.cases;
      continue;
    }

    const s = byState.get(state) ?? { ...newAgg(), diseases: new Map<string, number>() };
    addTo(s, row.cases, row.avgDanger, row.reviewed, row.confirmed);
    s.diseases.set(disease, (s.diseases.get(disease) ?? 0) + row.cases);
    byState.set(state, s);

    if (city !== "") {
      const key = `${state}\u0000${city}`;
      const c = byCity.get(key) ?? { state, city, cases: 0, diseases: new Map<string, number>() };
      c.cases += row.cases;
      c.diseases.set(disease, (c.diseases.get(disease) ?? 0) + row.cases);
      byCity.set(key, c);
    }
  }

  const totalCases = total.cases;
  const diseaseStats: DiseaseStat[] = [...byDisease.entries()]
    .map(([disease, agg]) => ({
      disease,
      cases: agg.cases,
      share: round(ratio(agg.cases, totalCases)),
      avgDanger: round(ratio(agg.danger, agg.cases)),
      reviewed: agg.reviewed,
      confirmed: agg.confirmed,
      confirmedRate: agg.reviewed > 0 ? round(agg.confirmed / agg.reviewed) : null,
    }))
    .sort((a, b) => b.cases - a.cases);

  const sortedStates = [...byState.entries()].sort((a, b) => b[1].cases - a[1].cases);
  const topStates = sortedStates.slice(0, 10);
  const otherStateCases = sortedStates.slice(10).reduce((sum, [, agg]) => sum + agg.cases, 0);

  const stateStats: StateStat[] = topStates.map(([state, agg]) => {
    const top = topOf(agg.diseases);
    const diseaseShares: Record<string, number> = {};
    for (const [disease, cases] of [...agg.diseases.entries()].sort((a, b) => b[1] - a[1])) {
      diseaseShares[disease] = round(ratio(cases, agg.cases));
    }
    return {
      state,
      cases: agg.cases,
      share: round(ratio(agg.cases, totalCases)),
      topDisease: top.key,
      topDiseaseShare: round(ratio(top.cases, agg.cases)),
      avgDanger: round(ratio(agg.danger, agg.cases)),
      diseaseShares,
    };
  });

  const overallShare = new Map(diseaseStats.map((stat) => [stat.disease, stat.share]));
  const cities = [...byCity.values()];

  const topCities = [...cities]
    .sort((a, b) => b.cases - a.cases)
    .slice(0, 8)
    .map((c) => {
      const top = topOf(c.diseases);
      return {
        state: c.state,
        city: c.city,
        cases: c.cases,
        share: round(ratio(c.cases, totalCases)),
        topDisease: top.key,
        topDiseaseShare: round(ratio(top.cases, c.cases)),
      };
    });

  const hotspots: GeographicSummary["hotspots"] = [];
  for (const c of cities) {
    if (c.cases < HOTSPOT_MIN_CITY_CASES) continue;
    for (const [disease, cases] of c.diseases) {
      const overall = overallShare.get(disease) ?? 0;
      if (cases < HOTSPOT_MIN_DISEASE_CASES || overall <= 0) continue;
      const shareInCity = cases / c.cases;
      const lift = shareInCity / overall;
      if (lift >= HOTSPOT_MIN_LIFT) {
        hotspots.push({
          state: c.state,
          city: c.city,
          disease,
          cases,
          cityCases: c.cases,
          shareInCity: round(shareInCity),
          overallShare: round(overall),
          lift: round(lift, 2),
        });
      }
    }
  }
  hotspots.sort((a, b) => b.lift - a.lift || b.cases - a.cases);

  return {
    ...base,
    template: "geographic",
    totals: {
      cases: totalCases,
      rows: rows.length,
      reviewed: total.reviewed,
      confirmed: total.confirmed,
      confirmedRate: total.reviewed > 0 ? round(total.confirmed / total.reviewed) : null,
      avgDanger: round(ratio(total.danger, totalCases)),
      maxDanger: round(total.maxDanger),
    },
    byDisease: diseaseStats,
    byState: stateStats,
    otherStates: {
      count: Math.max(sortedStates.length - topStates.length, 0),
      cases: otherStateCases,
      share: round(ratio(otherStateCases, totalCases)),
    },
    unlocated: { cases: unlocatedCases, share: round(ratio(unlocatedCases, totalCases)) },
    byZone: [...byZone.entries()]
      .sort((a, b) => b[1] - a[1])
      .map(([zone, cases]) => ({ zone, cases, share: round(ratio(cases, totalCases)) })),
    topCities,
    hotspots: hotspots.slice(0, 8),
    coverage: {
      states: byState.size,
      cities: byCity.size,
      smallCells,
      smallCellsShare: round(ratio(smallCells, rows.length)),
    },
  };
}

class TotalsAgg {
  cases = 0;
  danger = 0;
  reviewed = 0;
  confirmed = 0;
  maxDanger = 0;

  add(cases: number, avgDanger: number, reviewed: number, confirmed: number, maxDanger: number) {
    this.cases += cases;
    this.danger += avgDanger * cases;
    this.reviewed += reviewed;
    this.confirmed += confirmed;
    if (maxDanger > this.maxDanger) this.maxDanger = maxDanger;
  }
}

// ── Series temporales ────────────────────────────────────────────────────────

type Period = {
  ms: number;
  cases: number;
  danger: number;
  maxDanger: number | null;
  reviewed: number;
  confirmed: number;
  diseases: Map<string, number>;
};


/** Índice por mes del calendario de la proporción de una enfermedad (ponderado por casos de cada periodo). */
function shareIndexByMonth(periods: Period[], disease: string): (number | null)[] {
  const totalCases = periods.reduce((sum, p) => sum + p.cases, 0);
  const diseaseCases = periods.reduce((sum, p) => sum + (p.diseases.get(disease) ?? 0), 0);
  const overall = ratio(diseaseCases, totalCases);

  return Array.from({ length: 12 }, (_, month) => {
    const inMonth = periods.filter((p) => new Date(p.ms).getUTCMonth() === month);
    const cases = inMonth.reduce((sum, p) => sum + p.cases, 0);
    if (overall <= 0 || cases === 0) return null;
    return round(inMonth.reduce((sum, p) => sum + (p.diseases.get(disease) ?? 0), 0) / cases / overall, 2);
  });
}

export function buildTimeSeriesSummary(rows: TimeSeriesRow[], base: SummaryBase): TimeSeriesSummary {
  const granularityFromFile = base.filters?.granularity;
  const periodMap = new Map<number, Period>();
  const totals = { cases: 0, reviewed: 0, confirmed: 0, danger: 0, maxDanger: 0 };
  const diseaseTotals = new Map<string, Agg>();

  for (const row of rows) {
    const ms = toMs(row.periodStart);
    const disease = normDisease(row.skinDisease);
    const period = periodMap.get(ms) ?? { ms, cases: 0, danger: 0, maxDanger: null, reviewed: 0, confirmed: 0, diseases: new Map() };

    period.cases += row.cases;
    period.danger += row.avgDanger * row.cases;
    period.maxDanger = Math.max(period.maxDanger ?? 0, row.maxDanger);
    period.reviewed += row.reviewed;
    period.confirmed += row.confirmed;
    period.diseases.set(disease, (period.diseases.get(disease) ?? 0) + row.cases);
    periodMap.set(ms, period);

    totals.cases += row.cases;
    totals.reviewed += row.reviewed;
    totals.confirmed += row.confirmed;
    totals.danger += row.avgDanger * row.cases;
    totals.maxDanger = Math.max(totals.maxDanger, row.maxDanger);

    const d = diseaseTotals.get(disease) ?? newAgg();
    addTo(d, row.cases, row.avgDanger, row.reviewed, row.confirmed);
    diseaseTotals.set(disease, d);
  }

  const observed = [...periodMap.keys()].sort((a, b) => a - b);
  const granularity: Granularity =
    granularityFromFile === "week" || granularityFromFile === "month" ? granularityFromFile : inferGranularity(observed);

  // Rellena con cero los periodos sin casos para que la serie sea continua (un hueco no es "no hay dato").
  let sequence = observed;
  if (observed.length > 1) {
    const filled: number[] = [];
    for (let ms = observed[0]; ms <= observed[observed.length - 1] && filled.length < 5000; ms = nextPeriod(ms, granularity)) filled.push(ms);
    if (observed.every((ms) => filled.includes(ms))) sequence = filled;
  }

  const periods: Period[] = sequence.map(
    (ms) => periodMap.get(ms) ?? { ms, cases: 0, danger: 0, maxDanger: null, reviewed: 0, confirmed: 0, diseases: new Map() },
  );

  // Un periodo está incompleto si lo recortan los filtros de fecha o la fecha en que se generó el archivo.
  const generatedAt = base.generatedAtUtc ? Date.parse(base.generatedAtUtc) : Date.now();
  const rangeStart = base.filters?.dateFrom ? toMs(base.filters.dateFrom) : -Infinity;
  const rangeEnd = base.filters?.dateTo ? toMs(base.filters.dateTo) + DAY_MS : Infinity;
  const effectiveEnd = Math.min(generatedAt, rangeEnd);

  const firstPeriodPartial = periods.length > 1 && rangeStart > periods[0].ms;
  const lastPeriodPartial = periods.length > 1 && nextPeriod(periods[periods.length - 1].ms, granularity) > effectiveEnd;
  const complete = periods.slice(firstPeriodPartial ? 1 : 0, lastPeriodPartial ? -1 : undefined);

  const visible = periods.slice(-MAX_SERIES_POINTS);
  const isPartial = (p: Period, index: number) =>
    (firstPeriodPartial && p === periods[0]) || (lastPeriodPartial && index === visible.length - 1);
  const label = (p: Period) => periodLabel(p.ms, granularity);

  const diseaseOrder = [...diseaseTotals.entries()].sort((a, b) => b[1].cases - a[1].cases).map(([disease]) => disease);

  // Tendencia: mitad inicial contra mitad final de los periodos completos (se omite el periodo central si son impares).
  let trend: TimeSeriesSummary["trend"] = null;
  let firstHalf: Period[] = [];
  let secondHalf: Period[] = [];
  if (complete.length >= 4) {
    const half = Math.floor(complete.length / 2);
    firstHalf = complete.slice(0, half);
    secondHalf = complete.slice(complete.length - half);

    const firstAvg = mean(firstHalf.map((p) => p.cases));
    const secondAvg = mean(secondHalf.map((p) => p.cases));
    const peak = complete.reduce((best, p) => (p.cases > best.cases ? p : best), complete[0]);
    const trough = complete.reduce((best, p) => (p.cases < best.cases ? p : best), complete[0]);

    const avg = mean(complete.map((p) => p.cases));
    const sd = Math.sqrt(mean(complete.map((p) => (p.cases - avg) ** 2)));
    const anomalies =
      complete.length >= 6 && sd > 0
        ? complete
            .map((p) => ({ period: label(p), cases: p.cases, zScore: round((p.cases - avg) / sd, 2) }))
            .filter((a) => Math.abs(a.zScore) >= 2)
            .sort((a, b) => Math.abs(b.zScore) - Math.abs(a.zScore))
            .slice(0, 5)
        : [];

    trend = {
      firstHalfAvgCases: round(firstAvg, 1),
      secondHalfAvgCases: round(secondAvg, 1),
      changePct: firstAvg > 0 ? round((secondAvg - firstAvg) / firstAvg) : null,
      peak: { period: label(peak), cases: peak.cases },
      trough: { period: label(trough), cases: trough.cases },
      anomalies,
    };
  }

  const halfShare = (half: Period[], disease: string) => {
    const all = half.reduce((sum, p) => sum + p.cases, 0);
    const own = half.reduce((sum, p) => sum + (p.diseases.get(disease) ?? 0), 0);
    return all > 0 ? round(own / all) : null;
  };

  // Estacionalidad: solo si los periodos completos cubren los 12 meses del calendario y hay más de una enfermedad
  // (con una sola, su proporción es siempre 1).
  const monthsCovered = new Set(complete.map((p) => new Date(p.ms).getUTCMonth()));
  const seasonality: TimeSeriesSummary["seasonality"] =
    monthsCovered.size === 12 && diseaseOrder.length > 1
      ? {
          byDisease: diseaseOrder.slice(0, 3).map((disease) => ({ disease, shareIndexByMonth: shareIndexByMonth(complete, disease) })),
        }
      : null;

  return {
    ...base,
    template: "timeseries",
    granularity,
    periods: {
      count: periods.length,
      first: periods.length ? label(periods[0]) : "",
      last: periods.length ? label(periods[periods.length - 1]) : "",
      firstPeriodPartial,
      lastPeriodPartial,
      truncated: periods.length > MAX_SERIES_POINTS,
    },
    totals: {
      cases: totals.cases,
      reviewed: totals.reviewed,
      confirmed: totals.confirmed,
      avgDanger: round(ratio(totals.danger, totals.cases)),
      maxDanger: round(totals.maxDanger),
    },
    series: visible.map((p, i) => ({
      period: label(p),
      cases: p.cases,
      avgDanger: p.cases > 0 ? round(p.danger / p.cases) : null,
      maxDanger: p.maxDanger === null ? null : round(p.maxDanger),
      ...(isPartial(p, i) ? { partial: true } : {}),
    })),
    diseaseSeries: diseaseOrder.slice(0, 4).map((disease) => ({
      disease,
      cases: visible.map((p) => p.diseases.get(disease) ?? 0),
    })),
    trend,
    byDisease: diseaseOrder.map((disease) => {
      const agg = diseaseTotals.get(disease)!;
      const peak = complete.reduce<Period | null>((best, p) => ((p.diseases.get(disease) ?? 0) > (best?.diseases.get(disease) ?? 0) ? p : best), null);
      return {
        disease,
        cases: agg.cases,
        share: round(ratio(agg.cases, totals.cases)),
        avgDanger: round(ratio(agg.danger, agg.cases)),
        firstHalfShare: firstHalf.length ? halfShare(firstHalf, disease) : null,
        secondHalfShare: secondHalf.length ? halfShare(secondHalf, disease) : null,
        peakPeriod: peak && (peak.diseases.get(disease) ?? 0) > 0 ? label(peak) : null,
      };
    }),
    seasonality,
  };
}

// ── API pública ──────────────────────────────────────────────────────────────

export function summaryBaseOf(dataset: AnalysisDataset): SummaryBase {
  return {
    dataSource: dataset.metadata?.dataSource ?? "unknown",
    generatedAtUtc: dataset.metadata?.generatedAtUtc ?? null,
    rowCount: dataset.rowCount,
    filtersKnown: dataset.metadata !== null,
    filters: dataset.metadata?.filters ?? null,
  };
}

export function buildSummary(dataset: AnalysisDataset): AnalysisSummary {
  const base = summaryBaseOf(dataset);
  switch (dataset.template) {
    case "geographic":
      return buildGeographicSummary(dataset.rows, base);
    case "timeseries":
      return buildTimeSeriesSummary(dataset.rows, base);
    case "symptoms":
      return buildSymptomsSummary(dataset.rows, base);
    case "quality":
      return buildQualitySummary(dataset.rows, base);
    case "ageprofile":
      return buildAgeProfileSummary(dataset.rows, base);
  }
}
