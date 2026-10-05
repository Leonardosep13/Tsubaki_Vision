import type { AnalysisDataset, PackageFilters } from "./analysis-package";
import {
  buildSummary,
  type AgeProfileSummary,
  type AnalysisSummary,
  type GeographicSummary,
  type QualitySummary,
  type SummaryBase,
  type SymptomsSummary,
  type TimeSeriesSummary,
} from "./analysis-summary";
import { AGE_ORDER, CONFIDENCE_ORDER } from "./analysis-summary-extra";
import { mean as meanOf, round as roundTo } from "./analysis-utils";

/**
 * Comparación de dos análisis de la misma plantilla. Las diferencias (proporciones, deltas, focos nuevos o
 * desaparecidos...) las calcula el código; Gemini solo las interpreta. Igual que el resumen de un análisis, el
 * resultado solo lleva números, booleanos y etiquetas de catálogo (el backend lo valida).
 */

const round = (value: number, digits = 3) => {
  const factor = 10 ** digits;
  return Math.round(value * factor) / factor;
};

const MAX_ROWS = 10;
const MAX_HOTSPOTS = 5;

export const FILTER_LABELS: Record<keyof PackageFilters, string> = {
  dateFrom: "Desde",
  dateTo: "Hasta",
  state: "Estado",
  city: "Ciudad",
  zone: "Zona",
  skinDisease: "Enfermedad",
  review: "Revisión",
  minCases: "Mín. casos por fila",
  granularity: "Granularidad",
};

const FILTER_KEYS = Object.keys(FILTER_LABELS) as (keyof PackageFilters)[];

export type Comparability = {
  /** true solo si AMBOS archivos traen metadatos. */
  filtersKnown: boolean;
  /** true en cada filtro que difiere; null si se desconocen los filtros de alguno. */
  filtersDiffer: Record<string, boolean> | null;
  sameDataSource: boolean;
  anyTestData: boolean;
  /** Casos de B / casos de A. */
  volumeRatio: number | null;
  sameGranularity?: boolean;
  periodsOverlap?: boolean;
  periodCountA?: number;
  periodCountB?: number;
};

type Hotspot = GeographicSummary["hotspots"][number];

export type GeographicComparison = {
  template: "geographic";
  a: SummarySide<GeographicSummary>;
  b: SummarySide<GeographicSummary>;
  comparability: Comparability;
  byDisease: {
    disease: string;
    shareA: number;
    shareB: number;
    deltaShare: number;
    casesA: number;
    casesB: number;
    riskA: number | null;
    riskB: number | null;
    deltaRisk: number | null;
  }[];
  /** shareA/shareB son null si el estado no está entre los 10 principales de ese lado. */
  byState: {
    state: string;
    shareA: number | null;
    shareB: number | null;
    deltaShare: number | null;
    topDiseaseA: string | null;
    topDiseaseB: string | null;
  }[];
  byZone: { zone: string; shareA: number; shareB: number; deltaShare: number }[];
  hotspots: {
    persistent: { state: string; city: string; disease: string; liftA: number; liftB: number }[];
    newInB: { state: string; city: string; disease: string; lift: number; cases: number }[];
    goneFromB: { state: string; city: string; disease: string; lift: number; cases: number }[];
  };
};

export type TimeSeriesComparison = {
  template: "timeseries";
  a: SummarySide<TimeSeriesSummary>;
  b: SummarySide<TimeSeriesSummary>;
  comparability: Comparability;
  byDisease: {
    disease: string;
    shareA: number;
    shareB: number;
    deltaShare: number;
    riskA: number | null;
    riskB: number | null;
    deltaRisk: number | null;
    /** Cambio de la proporción entre la 1.ª y la 2.ª mitad dentro de cada archivo. */
    shareShiftA: number | null;
    shareShiftB: number | null;
    /** Mes del calendario (1–12) con mayor proporción; null sin datos de estacionalidad. */
    peakMonthA: number | null;
    peakMonthB: number | null;
  }[];
  anomaliesA: { period: string; cases: number; zScore: number }[];
  anomaliesB: { period: string; cases: number; zScore: number }[];
};

export type AnalysisComparison =
  | GeographicComparison
  | TimeSeriesComparison
  | SymptomsComparison
  | QualityComparison
  | AgeProfileComparison;

type SummarySide<S extends AnalysisSummary> = SummaryBase & {
  totals: S extends GeographicSummary
    ? { cases: number; avgDanger: number; confirmedRate: number | null; reviewed: number }
    : { cases: number; avgDanger: number };
} & (S extends GeographicSummary
    ? { coverage: { states: number; cities: number } }
    : {
        granularity: "week" | "month";
        periods: TimeSeriesSummary["periods"];
        avgCasesPerPeriod: number;
        trendChangePct: number | null;
        peak: { period: string; cases: number } | null;
      });

const baseOf = (s: AnalysisSummary): SummaryBase => ({
  dataSource: s.dataSource,
  generatedAtUtc: s.generatedAtUtc,
  rowCount: s.rowCount,
  filtersKnown: s.filtersKnown,
  filters: s.filters,
});

const mean = meanOf;

// ── Comparabilidad ───────────────────────────────────────────────────────────

const casesOf = (s: AnalysisSummary): number => (s.template === "symptoms" ? s.totals.predictions : s.totals.cases);

function comparabilityOf(a: AnalysisSummary, b: AnalysisSummary): Comparability {
  const known = a.filtersKnown && b.filtersKnown && a.filters !== null && b.filters !== null;
  const filtersDiffer: Record<string, boolean> | null = known
    ? Object.fromEntries(FILTER_KEYS.map((key) => [key, (a.filters![key] ?? null) !== (b.filters![key] ?? null)]))
    : null;

  const casesA = casesOf(a);
  const casesB = casesOf(b);

  return {
    filtersKnown: known,
    filtersDiffer,
    sameDataSource: a.dataSource === b.dataSource,
    anyTestData: a.dataSource === "testing" || b.dataSource === "testing",
    volumeRatio: casesA > 0 ? round(casesB / casesA, 2) : null,
  };
}

/** Avisos legibles sobre qué tan comparables son los dos análisis (derivados de las mismas banderas que recibe Gemini). */
export function describeComparability(comparison: AnalysisComparison): string[] {
  const c = comparison.comparability;
  const notes: string[] = [];

  if (!c.filtersKnown) {
    notes.push("Al menos un archivo no incluye metadatos: no se sabe si se generaron con los mismos filtros.");
  } else if (c.filtersDiffer) {
    const different = FILTER_KEYS.filter((key) => c.filtersDiffer![key]).map((key) => FILTER_LABELS[key]);
    if (different.length > 0) {
      notes.push(`Los filtros difieren (${different.join(", ")}): parte de lo que veas se debe a esa diferencia de población o de periodo, no a un cambio real.`);
    } else {
      notes.push("Ambos archivos se generaron con los mismos filtros.");
    }
  }

  if (!c.sameDataSource) notes.push("Un archivo es de datos de prueba y el otro de datos reales.");
  else if (c.anyTestData) notes.push("Ambos archivos son de datos de prueba.");

  if (c.volumeRatio !== null && (c.volumeRatio < 0.5 || c.volumeRatio > 2)) {
    notes.push(`El volumen es muy distinto (B tiene ${c.volumeRatio}× los casos de A): compara proporciones, no conteos.`);
  }

  if (comparison.template === "quality" && (comparison.a.totals.reviewed < 100 || comparison.b.totals.reviewed < 100)) {
    notes.push("Hay pocas revisiones profesionales en alguno de los archivos (menos de 100): las tasas de confirmación son poco confiables.");
  }

  if (comparison.template === "timeseries" || comparison.template === "quality") {
    if (c.sameGranularity === false) notes.push("Las granularidades son distintas (semana y mes): no se comparan los periodos entre sí.");
    if (c.periodsOverlap === false) notes.push("Los rangos de fechas no se solapan: se alinean por número de periodo, no por fecha.");
    const { periodCountA: pa, periodCountB: pb } = c;
    // Con granularidades distintas el número de periodos no es comparable.
    if (c.sameGranularity !== false && pa && pb && Math.max(pa, pb) / Math.min(pa, pb) > 1.5) {
      notes.push(`Los rangos tienen duraciones distintas (${pa} y ${pb} periodos).`);
    }
  }

  return notes;
}

// ── Geográfico ───────────────────────────────────────────────────────────────

function compareGeographic(a: GeographicSummary, b: GeographicSummary): GeographicComparison {
  const diseases = [...new Set([...a.byDisease, ...b.byDisease].map((d) => d.disease))];
  const dA = new Map(a.byDisease.map((d) => [d.disease, d]));
  const dB = new Map(b.byDisease.map((d) => [d.disease, d]));

  const byDisease = diseases
    .map((disease) => {
      const sa = dA.get(disease);
      const sb = dB.get(disease);
      const shareA = sa?.share ?? 0;
      const shareB = sb?.share ?? 0;
      return {
        disease,
        shareA,
        shareB,
        deltaShare: round(shareB - shareA),
        casesA: sa?.cases ?? 0,
        casesB: sb?.cases ?? 0,
        riskA: sa?.avgDanger ?? null,
        riskB: sb?.avgDanger ?? null,
        deltaRisk: sa && sb ? round(sb.avgDanger - sa.avgDanger) : null,
      };
    })
    .sort((x, y) => Math.abs(y.deltaShare) - Math.abs(x.deltaShare));

  const sA = new Map(a.byState.map((s) => [s.state, s]));
  const sB = new Map(b.byState.map((s) => [s.state, s]));
  const byState = [...new Set([...sA.keys(), ...sB.keys()])]
    .map((state) => {
      const x = sA.get(state);
      const y = sB.get(state);
      return {
        state,
        shareA: x?.share ?? null,
        shareB: y?.share ?? null,
        deltaShare: x && y ? round(y.share - x.share) : null,
        topDiseaseA: x?.topDisease ?? null,
        topDiseaseB: y?.topDisease ?? null,
      };
    })
    // Entrar o salir del top 10 también cuenta como cambio: se pondera con la mitad de la proporción visible.
    .sort((p, q) => magnitude(q) - magnitude(p))
    .slice(0, MAX_ROWS);

  const zones = [...new Set([...a.byZone, ...b.byZone].map((z) => z.zone))];
  const zA = new Map(a.byZone.map((z) => [z.zone, z.share]));
  const zB = new Map(b.byZone.map((z) => [z.zone, z.share]));
  const byZone = zones
    .map((zone) => ({ zone, shareA: zA.get(zone) ?? 0, shareB: zB.get(zone) ?? 0, deltaShare: round((zB.get(zone) ?? 0) - (zA.get(zone) ?? 0)) }))
    .sort((x, y) => Math.abs(y.deltaShare) - Math.abs(x.deltaShare));

  const key = (h: Hotspot) => `${h.state}\u0000${h.city}\u0000${h.disease}`;
  const hA = new Map(a.hotspots.map((h) => [key(h), h]));
  const hB = new Map(b.hotspots.map((h) => [key(h), h]));

  return {
    template: "geographic",
    a: {
      ...baseOf(a),
      totals: { cases: a.totals.cases, avgDanger: a.totals.avgDanger, confirmedRate: a.totals.confirmedRate, reviewed: a.totals.reviewed },
      coverage: { states: a.coverage.states, cities: a.coverage.cities },
    },
    b: {
      ...baseOf(b),
      totals: { cases: b.totals.cases, avgDanger: b.totals.avgDanger, confirmedRate: b.totals.confirmedRate, reviewed: b.totals.reviewed },
      coverage: { states: b.coverage.states, cities: b.coverage.cities },
    },
    comparability: comparabilityOf(a, b),
    byDisease,
    byState,
    byZone,
    hotspots: {
      persistent: [...hB.entries()]
        .filter(([k]) => hA.has(k))
        .map(([k, h]) => ({ state: h.state, city: h.city, disease: h.disease, liftA: hA.get(k)!.lift, liftB: h.lift }))
        .sort((x, y) => y.liftB - x.liftB)
        .slice(0, MAX_HOTSPOTS),
      newInB: b.hotspots
        .filter((h) => !hA.has(key(h)))
        .map((h) => ({ state: h.state, city: h.city, disease: h.disease, lift: h.lift, cases: h.cases }))
        .slice(0, MAX_HOTSPOTS),
      goneFromB: a.hotspots
        .filter((h) => !hB.has(key(h)))
        .map((h) => ({ state: h.state, city: h.city, disease: h.disease, lift: h.lift, cases: h.cases }))
        .slice(0, MAX_HOTSPOTS),
    },
  };
}

function magnitude(row: GeographicComparison["byState"][number]): number {
  if (row.deltaShare !== null) return Math.abs(row.deltaShare);
  return (row.shareA ?? row.shareB ?? 0) * 0.5;
}

// ── Series temporales ────────────────────────────────────────────────────────

function peakMonth(summary: TimeSeriesSummary, disease: string): number | null {
  const index = summary.seasonality?.byDisease.find((d) => d.disease === disease)?.shareIndexByMonth;
  if (!index) return null;
  let best = -1;
  let bestValue = -Infinity;
  index.forEach((value, i) => {
    if (value !== null && value > bestValue) {
      best = i;
      bestValue = value;
    }
  });
  return best === -1 ? null : best + 1;
}

function tsSide(s: TimeSeriesSummary): TimeSeriesComparison["a"] {
  return {
    ...baseOf(s),
    totals: { cases: s.totals.cases, avgDanger: s.totals.avgDanger },
    granularity: s.granularity,
    periods: s.periods,
    avgCasesPerPeriod: round(mean(s.series.filter((p) => !p.partial).map((p) => p.cases)), 1),
    trendChangePct: s.trend?.changePct ?? null,
    peak: s.trend?.peak ?? null,
  } as TimeSeriesComparison["a"];
}

function compareTimeSeries(a: TimeSeriesSummary, b: TimeSeriesSummary): TimeSeriesComparison {
  const diseases = [...new Set([...a.byDisease, ...b.byDisease].map((d) => d.disease))];
  const dA = new Map(a.byDisease.map((d) => [d.disease, d]));
  const dB = new Map(b.byDisease.map((d) => [d.disease, d]));

  const shift = (d: TimeSeriesSummary["byDisease"][number] | undefined) =>
    d && d.firstHalfShare !== null && d.secondHalfShare !== null ? round(d.secondHalfShare - d.firstHalfShare) : null;

  const byDisease = diseases
    .map((disease) => {
      const sa = dA.get(disease);
      const sb = dB.get(disease);
      const shareA = sa?.share ?? 0;
      const shareB = sb?.share ?? 0;
      return {
        disease,
        shareA,
        shareB,
        deltaShare: round(shareB - shareA),
        riskA: sa?.avgDanger ?? null,
        riskB: sb?.avgDanger ?? null,
        deltaRisk: sa && sb ? round(sb.avgDanger - sa.avgDanger) : null,
        shareShiftA: shift(sa),
        shareShiftB: shift(sb),
        peakMonthA: peakMonth(a, disease),
        peakMonthB: peakMonth(b, disease),
      };
    })
    .sort((x, y) => Math.abs(y.deltaShare) - Math.abs(x.deltaShare));

  // Los rangos se solapan si cada uno empieza antes de que termine el otro (se compara por mes si difiere la granularidad).
  const cut = a.granularity === b.granularity ? undefined : 7;
  const periodsOverlap = a.periods.count > 0 && b.periods.count > 0 && a.periods.first.slice(0, cut) <= b.periods.last.slice(0, cut) && b.periods.first.slice(0, cut) <= a.periods.last.slice(0, cut);

  return {
    template: "timeseries",
    a: tsSide(a),
    b: tsSide(b),
    comparability: {
      ...comparabilityOf(a, b),
      sameGranularity: a.granularity === b.granularity,
      periodsOverlap,
      periodCountA: a.periods.count,
      periodCountB: b.periods.count,
    },
    byDisease,
    anomaliesA: a.trend?.anomalies.slice(0, 3) ?? [],
    anomaliesB: b.trend?.anomalies.slice(0, 3) ?? [],
  };
}

// ── Síntomas × enfermedad ────────────────────────────────────────────────────

type Assoc = SymptomsSummary["associations"][number];

export type SymptomsComparison = {
  template: "symptoms";
  a: SummaryBase & { totals: { predictions: number } };
  b: SummaryBase & { totals: { predictions: number } };
  comparability: Comparability;
  byDisease: { disease: string; shareA: number; shareB: number; deltaShare: number }[];
  /** Prevalencia de cada síntoma sobre todas las predicciones de cada archivo. */
  bySymptom: { symptom: string; shareA: number; shareB: number; deltaShare: number }[];
  /** Pares con mayor cambio en P(síntoma | enfermedad) y en lift (null si el síntoma no aparece en ese archivo). */
  pairs: { symptom: string; disease: string; coverageA: number; coverageB: number; deltaCoverage: number; liftA: number | null; liftB: number | null }[];
  strongAssociations: {
    persistent: { symptom: string; disease: string; liftA: number; liftB: number }[];
    newInB: { symptom: string; disease: string; lift: number; cases: number }[];
    goneFromB: { symptom: string; disease: string; lift: number; cases: number }[];
  };
};

function compareSymptoms(a: SymptomsSummary, b: SymptomsSummary): SymptomsComparison {
  const dA = new Map(a.byDisease.map((d) => [d.disease, d]));
  const dB = new Map(b.byDisease.map((d) => [d.disease, d]));
  const diseases = [...new Set([...dA.keys(), ...dB.keys()])];

  const mA = new Map(a.matrix.map((m) => [m.symptom, m]));
  const mB = new Map(b.matrix.map((m) => [m.symptom, m]));
  const symptoms = [...new Set([...mA.keys(), ...mB.keys()])];

  const pairs: SymptomsComparison["pairs"] = [];
  for (const symptom of symptoms) {
    for (const disease of diseases) {
      const ma = mA.get(symptom);
      const mb = mB.get(symptom);
      const coverageA = ma?.shareByDisease[disease] ?? 0;
      const coverageB = mb?.shareByDisease[disease] ?? 0;
      // Casos aproximados del par (cobertura × casos de la enfermedad): se ignoran los pares con muy pocos casos.
      const approx = Math.max(coverageA * (dA.get(disease)?.cases ?? 0), coverageB * (dB.get(disease)?.cases ?? 0));
      if (approx < 30) continue;
      pairs.push({
        symptom,
        disease,
        coverageA,
        coverageB,
        deltaCoverage: roundTo(coverageB - coverageA),
        liftA: ma && ma.share > 0 ? roundTo(coverageA / ma.share, 2) : null,
        liftB: mb && mb.share > 0 ? roundTo(coverageB / mb.share, 2) : null,
      });
    }
  }
  pairs.sort((x, y) => Math.abs(y.deltaCoverage) - Math.abs(x.deltaCoverage));

  const key = (x: Assoc) => `${x.symptom}\u0000${x.disease}`;
  const sa = new Map(a.associations.map((x) => [key(x), x]));
  const sb = new Map(b.associations.map((x) => [key(x), x]));

  return {
    template: "symptoms",
    a: { ...baseOf(a), totals: { predictions: a.totals.predictions } },
    b: { ...baseOf(b), totals: { predictions: b.totals.predictions } },
    comparability: comparabilityOf(a, b),
    byDisease: diseases
      .map((disease) => ({ disease, shareA: dA.get(disease)?.share ?? 0, shareB: dB.get(disease)?.share ?? 0, deltaShare: roundTo((dB.get(disease)?.share ?? 0) - (dA.get(disease)?.share ?? 0)) }))
      .sort((x, y) => Math.abs(y.deltaShare) - Math.abs(x.deltaShare)),
    bySymptom: symptoms
      .map((symptom) => ({ symptom, shareA: mA.get(symptom)?.share ?? 0, shareB: mB.get(symptom)?.share ?? 0, deltaShare: roundTo((mB.get(symptom)?.share ?? 0) - (mA.get(symptom)?.share ?? 0)) }))
      .sort((x, y) => Math.abs(y.deltaShare) - Math.abs(x.deltaShare))
      .slice(0, MAX_ROWS),
    pairs: pairs.slice(0, 12),
    strongAssociations: {
      persistent: [...sb.entries()]
        .filter(([k]) => sa.has(k))
        .map(([k, x]) => ({ symptom: x.symptom, disease: x.disease, liftA: sa.get(k)!.lift, liftB: x.lift }))
        .sort((x, y) => y.liftB - x.liftB)
        .slice(0, MAX_HOTSPOTS),
      newInB: b.associations.filter((x) => !sa.has(key(x))).map((x) => ({ symptom: x.symptom, disease: x.disease, lift: x.lift, cases: x.cases })).slice(0, MAX_HOTSPOTS),
      goneFromB: a.associations.filter((x) => !sb.has(key(x))).map((x) => ({ symptom: x.symptom, disease: x.disease, lift: x.lift, cases: x.cases })).slice(0, MAX_HOTSPOTS),
    },
  };
}

// ── Calidad del modelo ───────────────────────────────────────────────────────

type QualityTotals = Pick<QualitySummary["totals"], "cases" | "reviewed" | "reviewedShare" | "confirmedRate" | "cnnAgreement" | "outOfScopeShare">;

export type QualityComparison = {
  template: "quality";
  a: SummaryBase & { totals: QualityTotals; calibrationMonotonic: boolean | null };
  b: SummaryBase & { totals: QualityTotals; calibrationMonotonic: boolean | null };
  comparability: Comparability;
  byDisease: {
    disease: string;
    shareA: number;
    shareB: number;
    confirmedRateA: number | null;
    confirmedRateB: number | null;
    deltaConfirmedRate: number | null;
    reviewedA: number;
    reviewedB: number;
    cnnAgreementA: number | null;
    cnnAgreementB: number | null;
  }[];
  byConfidence: {
    bin: string;
    shareA: number;
    shareB: number;
    confirmedRateA: number | null;
    confirmedRateB: number | null;
    deltaConfirmedRate: number | null;
    reviewedA: number;
    reviewedB: number;
  }[];
};

function qualitySide(s: QualitySummary): QualityComparison["a"] {
  const { cases, reviewed, reviewedShare, confirmedRate, cnnAgreement, outOfScopeShare } = s.totals;
  return { ...baseOf(s), totals: { cases, reviewed, reviewedShare, confirmedRate, cnnAgreement, outOfScopeShare }, calibrationMonotonic: s.calibrationMonotonic };
}

const delta = (a: number | null, b: number | null) => (a !== null && b !== null ? roundTo(b - a) : null);

function compareQuality(a: QualitySummary, b: QualitySummary): QualityComparison {
  const dA = new Map(a.byDisease.map((d) => [d.disease, d]));
  const dB = new Map(b.byDisease.map((d) => [d.disease, d]));
  const diseases = [...new Set([...dA.keys(), ...dB.keys()])];

  const cA = new Map(a.byConfidence.map((d) => [d.bin, d]));
  const cB = new Map(b.byConfidence.map((d) => [d.bin, d]));

  const cut = a.granularity === b.granularity ? undefined : 7;
  const periodsOverlap = a.periods.count > 0 && b.periods.count > 0 && a.periods.first.slice(0, cut) <= b.periods.last.slice(0, cut) && b.periods.first.slice(0, cut) <= a.periods.last.slice(0, cut);

  return {
    template: "quality",
    a: qualitySide(a),
    b: qualitySide(b),
    comparability: {
      ...comparabilityOf(a, b),
      sameGranularity: a.granularity === b.granularity,
      periodsOverlap,
      periodCountA: a.periods.count,
      periodCountB: b.periods.count,
    },
    byDisease: diseases
      .map((disease) => {
        const x = dA.get(disease);
        const y = dB.get(disease);
        return {
          disease,
          shareA: x?.share ?? 0,
          shareB: y?.share ?? 0,
          confirmedRateA: x?.confirmedRate ?? null,
          confirmedRateB: y?.confirmedRate ?? null,
          deltaConfirmedRate: delta(x?.confirmedRate ?? null, y?.confirmedRate ?? null),
          reviewedA: x?.reviewed ?? 0,
          reviewedB: y?.reviewed ?? 0,
          cnnAgreementA: x?.cnnAgreement ?? null,
          cnnAgreementB: y?.cnnAgreement ?? null,
        };
      })
      .sort((p, q) => (q.shareA + q.shareB) - (p.shareA + p.shareB)),
    byConfidence: CONFIDENCE_ORDER.filter((bin) => cA.has(bin) || cB.has(bin)).map((bin) => {
      const x = cA.get(bin);
      const y = cB.get(bin);
      return {
        bin,
        shareA: x?.share ?? 0,
        shareB: y?.share ?? 0,
        confirmedRateA: x?.confirmedRate ?? null,
        confirmedRateB: y?.confirmedRate ?? null,
        deltaConfirmedRate: delta(x?.confirmedRate ?? null, y?.confirmedRate ?? null),
        reviewedA: x?.reviewed ?? 0,
        reviewedB: y?.reviewed ?? 0,
      };
    }),
  };
}

// ── Perfil de edad ───────────────────────────────────────────────────────────

type AgeTotals = Pick<AgeProfileSummary["totals"], "cases" | "avgDanger" | "highRiskShare">;

export type AgeProfileComparison = {
  template: "ageprofile";
  a: SummaryBase & { totals: AgeTotals; unknownAgeShare: number };
  b: SummaryBase & { totals: AgeTotals; unknownAgeShare: number };
  comparability: Comparability;
  byAgeGroup: {
    ageGroup: string;
    shareA: number;
    shareB: number;
    deltaShare: number;
    riskA: number | null;
    riskB: number | null;
    deltaRisk: number | null;
    highRiskShareA: number | null;
    highRiskShareB: number | null;
  }[];
  byDisease: {
    disease: string;
    shareA: number;
    shareB: number;
    deltaShare: number;
    riskA: number | null;
    riskB: number | null;
    modalAgeGroupA: string | null;
    modalAgeGroupB: string | null;
  }[];
};

function ageSide(s: AgeProfileSummary): AgeProfileComparison["a"] {
  const { cases, avgDanger, highRiskShare } = s.totals;
  return { ...baseOf(s), totals: { cases, avgDanger, highRiskShare }, unknownAgeShare: s.unknownAge.share };
}

function compareAgeProfile(a: AgeProfileSummary, b: AgeProfileSummary): AgeProfileComparison {
  const gA = new Map(a.byAgeGroup.map((g) => [g.ageGroup, g]));
  const gB = new Map(b.byAgeGroup.map((g) => [g.ageGroup, g]));
  const dA = new Map(a.byDisease.map((d) => [d.disease, d]));
  const dB = new Map(b.byDisease.map((d) => [d.disease, d]));
  const diseases = [...new Set([...dA.keys(), ...dB.keys()])];

  return {
    template: "ageprofile",
    a: ageSide(a),
    b: ageSide(b),
    comparability: comparabilityOf(a, b),
    byAgeGroup: AGE_ORDER.filter((g) => gA.has(g) || gB.has(g)).map((ageGroup) => {
      const x = gA.get(ageGroup);
      const y = gB.get(ageGroup);
      return {
        ageGroup,
        shareA: x?.share ?? 0,
        shareB: y?.share ?? 0,
        deltaShare: roundTo((y?.share ?? 0) - (x?.share ?? 0)),
        riskA: x?.avgDanger ?? null,
        riskB: y?.avgDanger ?? null,
        deltaRisk: delta(x?.avgDanger ?? null, y?.avgDanger ?? null),
        highRiskShareA: x?.highRiskShare ?? null,
        highRiskShareB: y?.highRiskShare ?? null,
      };
    }),
    byDisease: diseases
      .map((disease) => {
        const x = dA.get(disease);
        const y = dB.get(disease);
        return {
          disease,
          shareA: x?.share ?? 0,
          shareB: y?.share ?? 0,
          deltaShare: roundTo((y?.share ?? 0) - (x?.share ?? 0)),
          riskA: x?.avgDanger ?? null,
          riskB: y?.avgDanger ?? null,
          modalAgeGroupA: x?.modalAgeGroup ?? null,
          modalAgeGroupB: y?.modalAgeGroup ?? null,
        };
      })
      .sort((p, q) => Math.abs(q.deltaShare) - Math.abs(p.deltaShare)),
  };
}

// ── API pública ──────────────────────────────────────────────────────────────

export type ComparisonResult =
  | { ok: true; comparison: AnalysisComparison; summaryA: AnalysisSummary; summaryB: AnalysisSummary }
  | { ok: false; error: string };

function compareSummaries(a: AnalysisSummary, b: AnalysisSummary): AnalysisComparison | null {
  if (a.template === "geographic" && b.template === "geographic") return compareGeographic(a, b);
  if (a.template === "timeseries" && b.template === "timeseries") return compareTimeSeries(a, b);
  if (a.template === "symptoms" && b.template === "symptoms") return compareSymptoms(a, b);
  if (a.template === "quality" && b.template === "quality") return compareQuality(a, b);
  if (a.template === "ageprofile" && b.template === "ageprofile") return compareAgeProfile(a, b);
  return null;
}

export function compareDatasets(a: AnalysisDataset, b: AnalysisDataset): ComparisonResult {
  if (a.template !== b.template) {
    return { ok: false, error: "Los dos archivos deben ser de la misma plantilla (por ejemplo, calidad del modelo con calidad del modelo)." };
  }
  if (a.rowCount === 0 || b.rowCount === 0) {
    return { ok: false, error: "Alguno de los archivos no contiene filas: no hay nada que comparar." };
  }

  const summaryA = buildSummary(a);
  const summaryB = buildSummary(b);
  const comparison = compareSummaries(summaryA, summaryB);
  if (comparison === null) {
    return { ok: false, error: "Los dos archivos deben ser de la misma plantilla." };
  }

  return { ok: true, comparison, summaryA, summaryB };
}
