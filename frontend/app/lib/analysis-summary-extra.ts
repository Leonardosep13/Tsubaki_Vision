import type { AgeProfileRow, QualityRow, SymptomRow } from "../api/prediction-data";
import { SYMPTOM_OPTIONS } from "../../lib/symptoms";
import type { SummaryBase } from "./analysis-summary";
import {
  continuousPeriods,
  inferGranularity,
  normDisease,
  partialPeriods,
  periodLabel,
  ratio,
  round,
  toMs,
  topOfCounts,
  type Granularity,
} from "./analysis-utils";

/**
 * Resúmenes de las plantillas agregadas de síntomas × enfermedad, calidad del modelo y perfil de edad.
 * Mismas reglas que el resto de resúmenes: solo números, booleanos, nulos y etiquetas de catálogo (síntomas,
 * enfermedades, rangos de edad y de confianza, fechas). El backend los valida (AnalysisSummaryValidator).
 */

const SYMPTOM_SET = new Set<string>(SYMPTOM_OPTIONS);

/** Pares síntoma-enfermedad: mínimo de casos y de lift para considerarlos una asociación fuerte. */
export const ASSOC_MIN_CASES = 30;
export const ASSOC_MIN_LIFT = 1.5;
const MAX_ASSOCIATIONS = 12;
const MAX_ASSOCIATIONS_PER_DISEASE = 3;

/** Menos revisiones que esto en un periodo o rango: la tasa de confirmación no se calcula (ruido). */
export const MIN_REVIEWS_FOR_RATE = 20;
/** Mínimo de revisiones por rango de confianza para evaluar la calibración. */
const MIN_REVIEWS_CALIBRATION = 30;
/** Tolerancia (en proporción) para considerar "no decreciente" la tasa de confirmación frente a la confianza. */
const CALIBRATION_TOLERANCE = 0.02;
const MAX_SERIES_POINTS = 120;

export const CONFIDENCE_ORDER = ["0-49", "50-69", "70-89", "90-100", "N/D"] as const;
export const AGE_ORDER = ["0-17", "18-29", "30-44", "45-59", "60+"] as const;

const OUT_OF_SCOPE = "FueraDeAlcance";

// ── Síntomas × enfermedad ────────────────────────────────────────────────────

export type SymptomAssociation = {
  symptom: string;
  disease: string;
  cases: number;
  /** P(enfermedad | síntoma). */
  confidence: number;
  /** P(enfermedad) sin condicionar. */
  baseline: number;
  /** confidence / baseline. */
  lift: number;
  /** P(síntoma | enfermedad). */
  coverage: number;
};

export type SymptomsSummary = SummaryBase & {
  template: "symptoms";
  totals: { predictions: number; diseases: number; symptoms: number };
  byDisease: { disease: string; cases: number; share: number }[];
  matrix: {
    symptom: string;
    /** Predicciones que reportaron el síntoma. */
    cases: number;
    /** cases / predicciones del alcance. */
    share: number;
    topDisease: string;
    topDiseaseConfidence: number;
    /** P(síntoma | enfermedad) por enfermedad. */
    shareByDisease: Record<string, number>;
  }[];
  associations: SymptomAssociation[];
  coverage: { pairs: number; smallPairsShare: number; ignoredPairs: number };
};

export function buildSymptomsSummary(rows: SymptomRow[], base: SummaryBase): SymptomsSummary {
  let total = 0;
  const diseaseCases = new Map<string, number>(); // por enfermedad original (para no sumar dos veces)
  const symptomCases = new Map<string, number>();
  const pairs = new Map<string, number>(); // `${symptom}\0${disease}` -> casos
  let ignoredPairs = 0;
  let smallPairs = 0;

  for (const row of rows) {
    if (!SYMPTOM_SET.has(row.symptom)) {
      ignoredPairs++;
      continue;
    }
    total = Math.max(total, row.totalCases);
    diseaseCases.set(row.skinDisease, row.diseaseCases);
    symptomCases.set(row.symptom, row.symptomCases);
    if (row.cases < 5) smallPairs++;

    const key = `${row.symptom}\u0000${normDisease(row.skinDisease)}`;
    pairs.set(key, (pairs.get(key) ?? 0) + row.cases);
  }

  // "Otro" puede agrupar varias enfermedades antiguas: se suman sus denominadores una sola vez cada una.
  const diseaseTotals = new Map<string, number>();
  for (const [disease, cases] of diseaseCases) {
    const key = normDisease(disease);
    diseaseTotals.set(key, (diseaseTotals.get(key) ?? 0) + cases);
  }

  const diseaseList = [...diseaseTotals.entries()].sort((a, b) => b[1] - a[1]);

  const matrix = [...symptomCases.entries()]
    .map(([symptom, cases]) => {
      const shareByDisease: Record<string, number> = {};
      const counts = new Map<string, number>();
      for (const [disease, dCases] of diseaseList) {
        const pair = pairs.get(`${symptom}\u0000${disease}`) ?? 0;
        shareByDisease[disease] = round(ratio(pair, dCases));
        counts.set(disease, pair);
      }
      const top = topOfCounts(counts);
      return {
        symptom,
        cases,
        share: round(ratio(cases, total)),
        topDisease: top.key,
        topDiseaseConfidence: round(ratio(top.cases, cases)),
        shareByDisease,
      };
    })
    .sort((a, b) => b.cases - a.cases);

  const associations: SymptomAssociation[] = [];
  for (const [key, cases] of pairs) {
    const [symptom, disease] = key.split("\u0000");
    const sCases = symptomCases.get(symptom) ?? 0;
    const dCases = diseaseTotals.get(disease) ?? 0;
    const baseline = ratio(dCases, total);
    if (cases < ASSOC_MIN_CASES || sCases === 0 || baseline <= 0) continue;

    const confidence = cases / sCases;
    const lift = confidence / baseline;
    if (lift >= ASSOC_MIN_LIFT) {
      associations.push({
        symptom,
        disease,
        cases,
        confidence: round(confidence),
        baseline: round(baseline),
        lift: round(lift, 2),
        coverage: round(ratio(cases, dCases)),
      });
    }
  }
  associations.sort((a, b) => b.lift - a.lift || b.cases - a.cases);

  // Máximo por enfermedad: si una sola tiene muchos síntomas con lift alto, no debe desplazar a las demás.
  const perDisease = new Map<string, number>();
  const diverse = associations.filter((assoc) => {
    const count = perDisease.get(assoc.disease) ?? 0;
    perDisease.set(assoc.disease, count + 1);
    return count < MAX_ASSOCIATIONS_PER_DISEASE;
  });

  return {
    ...base,
    template: "symptoms",
    totals: { predictions: total, diseases: diseaseList.length, symptoms: matrix.length },
    byDisease: diseaseList.map(([disease, cases]) => ({ disease, cases, share: round(ratio(cases, total)) })),
    matrix,
    associations: diverse.slice(0, MAX_ASSOCIATIONS),
    coverage: { pairs: pairs.size, smallPairsShare: round(ratio(smallPairs, rows.length)), ignoredPairs },
  };
}

// ── Calidad del modelo ───────────────────────────────────────────────────────

type QualityAgg = { cases: number; reviewed: number; confirmed: number; withCnn: number; agrees: number; scopeWithCnn: number };

const newQualityAgg = (): QualityAgg => ({ cases: 0, reviewed: 0, confirmed: 0, withCnn: 0, agrees: 0, scopeWithCnn: 0 });

function addQuality(agg: QualityAgg, row: QualityRow) {
  agg.cases += row.cases;
  agg.reviewed += row.reviewed;
  agg.confirmed += row.confirmed;
  agg.withCnn += row.withCnn;
  // La concordancia CNN-Gemini no tiene sentido para FueraDeAlcance (Gemini descarta la clasificación).
  if (row.skinDisease !== OUT_OF_SCOPE) {
    agg.agrees += row.cnnAgrees;
    agg.scopeWithCnn += row.withCnn;
  }
}

const rate = (part: number, total: number, min = 1) => (total >= min ? round(part / total) : null);

export type QualityStat = {
  cases: number;
  share: number;
  reviewed: number;
  confirmed: number;
  /** confirmed / reviewed; null con menos de 1 revisión. */
  confirmedRate: number | null;
  /** Concordancia CNN-Gemini (sin FueraDeAlcance); null sin datos. */
  cnnAgreement: number | null;
};

export type QualitySummary = SummaryBase & {
  template: "quality";
  granularity: Granularity;
  periods: { count: number; first: string; last: string; firstPeriodPartial: boolean; lastPeriodPartial: boolean; truncated: boolean };
  totals: {
    cases: number;
    withCnn: number;
    cnnAgreement: number | null;
    /** FueraDeAlcance entre los casos con clase de la CNN: qué tan a menudo Gemini descarta la clasificación. */
    outOfScopeShare: number | null;
    reviewed: number;
    reviewedShare: number;
    confirmed: number;
    confirmedRate: number | null;
  };
  byDisease: ({ disease: string } & QualityStat)[];
  byConfidence: ({ bin: string } & QualityStat)[];
  /** La tasa de confirmación sube (con tolerancia de 2 pp) con la confianza; null con pocas revisiones. */
  calibrationMonotonic: boolean | null;
  series: { period: string; cases: number; reviewed: number; confirmedRate: number | null; cnnAgreement: number | null; partial?: boolean }[];
  trend: {
    confirmedRateFirstHalf: number | null;
    confirmedRateSecondHalf: number | null;
    cnnAgreementFirstHalf: number | null;
    cnnAgreementSecondHalf: number | null;
  } | null;
};

export function buildQualitySummary(rows: QualityRow[], base: SummaryBase): QualitySummary {
  const total = newQualityAgg();
  const byDisease = new Map<string, QualityAgg>();
  const byBin = new Map<string, QualityAgg>();
  const byPeriod = new Map<number, QualityAgg>();
  let outOfScopeWithCnn = 0;

  for (const row of rows) {
    const disease = normDisease(row.skinDisease);
    addQuality(total, row);
    if (disease === OUT_OF_SCOPE) outOfScopeWithCnn += row.withCnn;

    const d = byDisease.get(disease) ?? newQualityAgg();
    addQuality(d, { ...row, skinDisease: disease });
    byDisease.set(disease, d);

    const b = byBin.get(row.confidenceBin) ?? newQualityAgg();
    addQuality(b, row);
    byBin.set(row.confidenceBin, b);

    const ms = toMs(row.periodStart);
    const p = byPeriod.get(ms) ?? newQualityAgg();
    addQuality(p, row);
    byPeriod.set(ms, p);
  }

  const stat = (agg: QualityAgg): QualityStat => ({
    cases: agg.cases,
    share: round(ratio(agg.cases, total.cases)),
    reviewed: agg.reviewed,
    confirmed: agg.confirmed,
    confirmedRate: rate(agg.confirmed, agg.reviewed),
    cnnAgreement: rate(agg.agrees, agg.scopeWithCnn),
  });

  const observed = [...byPeriod.keys()].sort((a, b) => a - b);
  const granularity: Granularity =
    base.filters?.granularity === "week" || base.filters?.granularity === "month" ? base.filters.granularity : inferGranularity(observed);
  const sequence = continuousPeriods(observed, granularity);
  const { firstPeriodPartial, lastPeriodPartial } = partialPeriods(sequence, granularity, base.filters, base.generatedAtUtc);

  const aggs = sequence.map((ms) => ({ ms, agg: byPeriod.get(ms) ?? newQualityAgg() }));
  const complete = aggs.slice(firstPeriodPartial ? 1 : 0, lastPeriodPartial ? -1 : undefined);
  const visible = aggs.slice(-MAX_SERIES_POINTS);

  // Tendencia: tasas agrupadas de la mitad inicial y la final de los periodos completos.
  let trend: QualitySummary["trend"] = null;
  if (complete.length >= 4) {
    const half = Math.floor(complete.length / 2);
    const pool = (items: typeof complete) => items.reduce((acc, { agg }) => {
      acc.reviewed += agg.reviewed;
      acc.confirmed += agg.confirmed;
      acc.agrees += agg.agrees;
      acc.scopeWithCnn += agg.scopeWithCnn;
      return acc;
    }, newQualityAgg());
    const first = pool(complete.slice(0, half));
    const second = pool(complete.slice(complete.length - half));
    trend = {
      confirmedRateFirstHalf: rate(first.confirmed, first.reviewed, MIN_REVIEWS_FOR_RATE),
      confirmedRateSecondHalf: rate(second.confirmed, second.reviewed, MIN_REVIEWS_FOR_RATE),
      cnnAgreementFirstHalf: rate(first.agrees, first.scopeWithCnn, MIN_REVIEWS_FOR_RATE),
      cnnAgreementSecondHalf: rate(second.agrees, second.scopeWithCnn, MIN_REVIEWS_FOR_RATE),
    };
  }

  // Calibración: ¿la tasa de confirmación sube con la confianza de la CNN?
  const calibrationRates = CONFIDENCE_ORDER.filter((bin) => bin !== "N/D")
    .map((bin) => byBin.get(bin))
    .filter((agg): agg is QualityAgg => agg !== undefined && agg.reviewed >= MIN_REVIEWS_CALIBRATION)
    .map((agg) => agg.confirmed / agg.reviewed);
  const calibrationMonotonic =
    calibrationRates.length >= 3 ? calibrationRates.every((value, i) => i === 0 || value >= calibrationRates[i - 1] - CALIBRATION_TOLERANCE) : null;

  return {
    ...base,
    template: "quality",
    granularity,
    periods: {
      count: sequence.length,
      first: sequence.length ? periodLabel(sequence[0], granularity) : "",
      last: sequence.length ? periodLabel(sequence[sequence.length - 1], granularity) : "",
      firstPeriodPartial,
      lastPeriodPartial,
      truncated: sequence.length > MAX_SERIES_POINTS,
    },
    totals: {
      cases: total.cases,
      withCnn: total.withCnn,
      cnnAgreement: rate(total.agrees, total.scopeWithCnn),
      outOfScopeShare: rate(outOfScopeWithCnn, total.withCnn),
      reviewed: total.reviewed,
      reviewedShare: round(ratio(total.reviewed, total.cases)),
      confirmed: total.confirmed,
      confirmedRate: rate(total.confirmed, total.reviewed),
    },
    byDisease: [...byDisease.entries()]
      .sort((a, b) => b[1].cases - a[1].cases)
      .map(([disease, agg]) => ({
        disease,
        ...stat(agg),
        // Para FueraDeAlcance la concordancia es 0 por definición: no se reporta.
        cnnAgreement: disease === OUT_OF_SCOPE ? null : stat(agg).cnnAgreement,
      })),
    byConfidence: CONFIDENCE_ORDER.filter((bin) => byBin.has(bin)).map((bin) => ({ bin, ...stat(byBin.get(bin)!) })),
    calibrationMonotonic,
    series: visible.map(({ ms, agg }, i) => ({
      period: periodLabel(ms, granularity),
      cases: agg.cases,
      reviewed: agg.reviewed,
      // Con pocas revisiones en el periodo, la tasa sería ruido.
      confirmedRate: rate(agg.confirmed, agg.reviewed, MIN_REVIEWS_FOR_RATE),
      cnnAgreement: rate(agg.agrees, agg.scopeWithCnn, MIN_REVIEWS_FOR_RATE),
      ...((firstPeriodPartial && ms === sequence[0]) || (lastPeriodPartial && i === visible.length - 1) ? { partial: true } : {}),
    })),
    trend,
  };
}

// ── Perfil de edad ───────────────────────────────────────────────────────────

export type AgeGroupStat = {
  ageGroup: string;
  cases: number;
  /** Sobre las predicciones con edad conocida. */
  share: number;
  avgDanger: number;
  highRiskShare: number;
  topDisease: string;
  topDiseaseShare: number;
  diseaseShares: Record<string, number>;
};

export type AgeProfileSummary = SummaryBase & {
  template: "ageprofile";
  totals: { cases: number; avgDanger: number; highRiskShare: number; reviewed: number; confirmedRate: number | null };
  unknownAge: { cases: number; share: number };
  byAgeGroup: AgeGroupStat[];
  byDisease: {
    disease: string;
    cases: number;
    share: number;
    avgDanger: number;
    highRiskShare: number;
    /** Distribución por rango de edad (solo edad conocida). Es una lista: los rangos ("0-17") no son nombres de campo válidos. */
    ageShares: { ageGroup: string; share: number }[];
    modalAgeGroup: string;
  }[];
};

type AgeAgg = { cases: number; danger: number; highRisk: number };

export function buildAgeProfileSummary(rows: AgeProfileRow[], base: SummaryBase): AgeProfileSummary {
  let all = 0;
  let allDanger = 0;
  let allHighRisk = 0;
  let reviewed = 0;
  let confirmed = 0;
  let unknown = 0;

  const groups = new Map<string, AgeAgg & { diseases: Map<string, number> }>();
  const diseases = new Map<string, AgeAgg & { ages: Map<string, number> }>();

  for (const row of rows) {
    all += row.cases;
    allDanger += row.avgDanger * row.cases;
    allHighRisk += row.highRiskCases;
    reviewed += row.reviewed;
    confirmed += row.confirmed;

    if (row.ageGroup === "N/D") {
      unknown += row.cases;
      continue;
    }

    const disease = normDisease(row.skinDisease);

    const g = groups.get(row.ageGroup) ?? { cases: 0, danger: 0, highRisk: 0, diseases: new Map<string, number>() };
    g.cases += row.cases;
    g.danger += row.avgDanger * row.cases;
    g.highRisk += row.highRiskCases;
    g.diseases.set(disease, (g.diseases.get(disease) ?? 0) + row.cases);
    groups.set(row.ageGroup, g);

    const d = diseases.get(disease) ?? { cases: 0, danger: 0, highRisk: 0, ages: new Map<string, number>() };
    d.cases += row.cases;
    d.danger += row.avgDanger * row.cases;
    d.highRisk += row.highRiskCases;
    d.ages.set(row.ageGroup, (d.ages.get(row.ageGroup) ?? 0) + row.cases);
    diseases.set(disease, d);
  }

  const known = all - unknown;

  const byAgeGroup: AgeGroupStat[] = AGE_ORDER.filter((group) => groups.has(group)).map((ageGroup) => {
    const g = groups.get(ageGroup)!;
    const top = topOfCounts(g.diseases);
    const diseaseShares: Record<string, number> = {};
    for (const [disease, cases] of [...g.diseases.entries()].sort((a, b) => b[1] - a[1])) diseaseShares[disease] = round(ratio(cases, g.cases));
    return {
      ageGroup,
      cases: g.cases,
      share: round(ratio(g.cases, known)),
      avgDanger: round(ratio(g.danger, g.cases)),
      highRiskShare: round(ratio(g.highRisk, g.cases)),
      topDisease: top.key,
      topDiseaseShare: round(ratio(top.cases, g.cases)),
      diseaseShares,
    };
  });

  return {
    ...base,
    template: "ageprofile",
    totals: {
      cases: all,
      avgDanger: round(ratio(allDanger, all)),
      highRiskShare: round(ratio(allHighRisk, all)),
      reviewed,
      confirmedRate: rate(confirmed, reviewed),
    },
    unknownAge: { cases: unknown, share: round(ratio(unknown, all)) },
    byAgeGroup,
    byDisease: [...diseases.entries()]
      .sort((a, b) => b[1].cases - a[1].cases)
      .map(([disease, d]) => {
        const ageShares = AGE_ORDER.filter((group) => d.ages.has(group)).map((group) => ({ ageGroup: group, share: round(ratio(d.ages.get(group)!, d.cases)) }));
        return {
          disease,
          cases: d.cases,
          share: round(ratio(d.cases, known)),
          avgDanger: round(ratio(d.danger, d.cases)),
          highRiskShare: round(ratio(d.highRisk, d.cases)),
          ageShares,
          modalAgeGroup: topOfCounts(d.ages).key,
        };
      }),
  };
}
