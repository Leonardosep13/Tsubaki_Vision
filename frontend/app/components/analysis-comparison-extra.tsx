"use client";

import type { AgeProfileComparison, QualityComparison, SymptomsComparison } from "../lib/analysis-compare";
import { ageName, confidenceName, diseaseName, int, pct, pctOrDash, pp, toneClass, tone } from "../lib/analysis-format";
import { ChartCard, GroupedHBar, type GroupedBarItem } from "./analysis-charts";
import { AbLegend, CompareKpi, Notice, SimpleTable } from "./analysis-widgets";

const FEW_REVIEWS = 30;

// ── Síntomas × enfermedad ────────────────────────────────────────────────────

export function SymptomsComparisonView({ c }: { c: SymptomsComparison }) {
  const strong = c.strongAssociations;
  const line = (x: { symptom: string; disease: string }, extra: string) => (
    <li key={`${x.symptom}-${x.disease}`} className="flex flex-wrap justify-between gap-x-3 text-xs text-zinc-700">
      <span>
        {x.symptom} <span className="text-zinc-400">→</span> {diseaseName(x.disease)}
      </span>
      <span className="tabular-nums text-zinc-500">{extra}</span>
    </li>
  );

  return (
    <>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <CompareKpi
          label="Predicciones"
          a={int(c.a.totals.predictions)}
          b={int(c.b.totals.predictions)}
          hint={c.comparability.volumeRatio !== null ? `B tiene ${c.comparability.volumeRatio}× las de A` : undefined}
        />
        <CompareKpi label="Asociaciones fuertes en común" a={String(strong.persistent.length)} b={String(strong.persistent.length)} hint="Pares con lift alto en ambos" />
        <CompareKpi label="Nuevas / que desaparecen" a={String(strong.goneFromB.length)} b={String(strong.newInB.length)} hint="Desaparecen de A → nuevas en B" />
        <CompareKpi label="Pares con cambio de cobertura" a="—" b={String(c.pairs.filter((p) => Math.abs(p.deltaCoverage) >= 0.02).length)} hint="≥ 2 pp en % de la enfermedad" />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <ChartCard title="Mezcla de enfermedades" subtitle="Proporción de las predicciones de cada archivo.">
          <GroupedHBar
            max={Math.max(...c.byDisease.flatMap((d) => [d.shareA, d.shareB]), 0.0001)}
            items={c.byDisease.map<GroupedBarItem>((d) => ({
              label: diseaseName(d.disease),
              a: d.shareA,
              b: d.shareB,
              aText: pct(d.shareA),
              bText: pct(d.shareB),
              deltaText: pp(d.deltaShare),
              deltaTone: tone(d.deltaShare),
            }))}
          />
          <AbLegend />
        </ChartCard>

        <ChartCard
          title="Síntomas cuya prevalencia cambia"
          subtitle="Proporción de TODAS las predicciones que reportó el síntoma. Un cambio general puede reflejar cambios en cómo se reporta, no en la enfermedad."
        >
          <GroupedHBar
            max={Math.max(...c.bySymptom.flatMap((s) => [s.shareA, s.shareB]), 0.0001)}
            items={c.bySymptom.map<GroupedBarItem>((s) => ({
              label: s.symptom,
              a: s.shareA,
              b: s.shareB,
              aText: pct(s.shareA),
              bText: pct(s.shareB),
              deltaText: pp(s.deltaShare),
              deltaTone: tone(s.deltaShare),
            }))}
          />
          <AbLegend />
        </ChartCard>
      </div>

      <ChartCard
        title="Pares síntoma-enfermedad que más cambian"
        subtitle="Cobertura = % de las predicciones de la enfermedad que reportó el síntoma. Lift = cobertura / prevalencia del síntoma (1.0 = sin relación). Solo pares con ≥ 30 casos aproximados."
      >
        <SimpleTable
          minWidth="min-w-160"
          headers={[
            { label: "Síntoma" },
            { label: "Enfermedad" },
            { label: "Cobertura A → B", right: true },
            { label: "Cambio", right: true },
            { label: "Lift A → B", right: true },
          ]}
          rows={c.pairs.map((p) => [
            p.symptom,
            diseaseName(p.disease),
            `${pct(p.coverageA)} → ${pct(p.coverageB)}`,
            <span key="d" className={toneClass(p.deltaCoverage)}>{pp(p.deltaCoverage)}</span>,
            `${p.liftA === null ? "—" : `×${p.liftA.toFixed(2)}`} → ${p.liftB === null ? "—" : `×${p.liftB.toFixed(2)}`}`,
          ])}
        />
      </ChartCard>

      <ChartCard title="Asociaciones fuertes" subtitle="Pares con lift ≥ 1.5 y ≥ 30 casos (solo las principales de cada archivo).">
        <div className="space-y-4">
          <div>
            <p className="text-xs font-semibold text-[#C8503A]">Nuevas en B ({strong.newInB.length})</p>
            <ul className="mt-1.5 space-y-1">{strong.newInB.length === 0 ? <li className="text-xs text-zinc-500">Ninguna.</li> : strong.newInB.map((x) => line(x, `×${x.lift.toFixed(2)} · ${int(x.cases)} casos`))}</ul>
          </div>
          <div>
            <p className="text-xs font-semibold text-blue-600">Ya no aparecen en B ({strong.goneFromB.length})</p>
            <ul className="mt-1.5 space-y-1">{strong.goneFromB.length === 0 ? <li className="text-xs text-zinc-500">Ninguna.</li> : strong.goneFromB.map((x) => line(x, `eran ×${x.lift.toFixed(2)}`))}</ul>
          </div>
          <div>
            <p className="text-xs font-semibold text-zinc-600">En ambos ({strong.persistent.length})</p>
            <ul className="mt-1.5 space-y-1">{strong.persistent.length === 0 ? <li className="text-xs text-zinc-500">Ninguna.</li> : strong.persistent.map((x) => line(x, `×${x.liftA.toFixed(2)} → ×${x.liftB.toFixed(2)}`))}</ul>
          </div>
        </div>
      </ChartCard>
    </>
  );
}

// ── Calidad del modelo ───────────────────────────────────────────────────────

export function QualityComparisonView({ c }: { c: QualityComparison }) {
  const yesNo = (v: boolean | null) => (v === null ? "N/D" : v ? "Sí" : "No");
  const rateDelta = (a: number | null, b: number | null) => (a !== null && b !== null ? pp(b - a) : undefined);
  const mark = (rate: number | null, reviewed: number) => (rate === null ? "N/D" : `${pct(rate, 0)}${reviewed < FEW_REVIEWS ? "*" : ""}`);

  return (
    <>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <CompareKpi
          label="Confirmadas por profesional"
          a={pctOrDash(c.a.totals.confirmedRate)}
          b={pctOrDash(c.b.totals.confirmedRate)}
          hint={
            <>
              {int(c.a.totals.reviewed)} → {int(c.b.totals.reviewed)} revisadas
              {rateDelta(c.a.totals.confirmedRate, c.b.totals.confirmedRate) && (
                <span className={`ml-1 ${toneClass((c.b.totals.confirmedRate ?? 0) - (c.a.totals.confirmedRate ?? 0))}`}>{rateDelta(c.a.totals.confirmedRate, c.b.totals.confirmedRate)}</span>
              )}
            </>
          }
        />
        <CompareKpi
          label="Concordancia CNN – IA"
          a={pctOrDash(c.a.totals.cnnAgreement)}
          b={pctOrDash(c.b.totals.cnnAgreement)}
          hint={rateDelta(c.a.totals.cnnAgreement, c.b.totals.cnnAgreement)}
        />
        <CompareKpi label="La IA descarta la CNN" a={pctOrDash(c.a.totals.outOfScopeShare)} b={pctOrDash(c.b.totals.outOfScopeShare)} />
        <CompareKpi label="¿La confirmación sube con la confianza?" a={yesNo(c.a.calibrationMonotonic)} b={yesNo(c.b.calibrationMonotonic)} hint="Calibración de la CNN" />
      </div>

      <Notice>
        Las tasas de confirmación se calculan solo con revisiones profesionales (una minoría sesgada hacia casos graves) y no estiman la
        precisión real. «*» = menos de {FEW_REVIEWS} revisadas en alguno de los lados: no interpretes esa diferencia.
      </Notice>

      <div className="grid gap-4 lg:grid-cols-2">
        <ChartCard title="Confirmación por enfermedad" subtitle="% de revisadas confirmadas por el profesional.">
          <GroupedHBar
            max={1}
            items={c.byDisease.map<GroupedBarItem>((d) => {
              const few = d.reviewedA < FEW_REVIEWS || d.reviewedB < FEW_REVIEWS;
              return {
                label: diseaseName(d.disease),
                a: d.confirmedRateA ?? 0,
                b: d.confirmedRateB ?? 0,
                aText: mark(d.confirmedRateA, d.reviewedA),
                bText: mark(d.confirmedRateB, d.reviewedB),
                deltaText: d.deltaConfirmedRate === null ? undefined : `${pp(d.deltaConfirmedRate)}${few ? " *" : ""}`,
                deltaTone: d.deltaConfirmedRate === null || few ? "flat" : tone(d.deltaConfirmedRate),
              };
            })}
          />
          <AbLegend />
        </ChartCard>

        <ChartCard title="Calibración por confianza de la CNN" subtitle="% confirmado por rango de confianza: si la curva cambia, la confianza de la CNN dejó de (o empezó a) ser informativa.">
          <GroupedHBar
            max={1}
            items={c.byConfidence.map<GroupedBarItem>((b) => {
              const few = b.reviewedA < FEW_REVIEWS || b.reviewedB < FEW_REVIEWS;
              return {
                label: confidenceName(b.bin),
                a: b.confirmedRateA ?? 0,
                b: b.confirmedRateB ?? 0,
                aText: mark(b.confirmedRateA, b.reviewedA),
                bText: mark(b.confirmedRateB, b.reviewedB),
                deltaText: b.deltaConfirmedRate === null ? undefined : `${pp(b.deltaConfirmedRate)}${few ? " *" : ""}`,
                deltaTone: b.deltaConfirmedRate === null || few ? "flat" : tone(b.deltaConfirmedRate),
              };
            })}
          />
          <AbLegend />
        </ChartCard>
      </div>

      <ChartCard title="Detalle por enfermedad" subtitle="Concordancia = la clase de la CNN coincide con la enfermedad final (sin Fuera de alcance).">
        <SimpleTable
          minWidth="min-w-160"
          headers={[
            { label: "Enfermedad" },
            { label: "Revisadas A → B", right: true },
            { label: "Confirmación A → B", right: true },
            { label: "Concordancia A → B", right: true },
          ]}
          rows={c.byDisease.map((d) => [
            diseaseName(d.disease),
            `${int(d.reviewedA)} → ${int(d.reviewedB)}`,
            `${pctOrDash(d.confirmedRateA)} → ${pctOrDash(d.confirmedRateB)}`,
            `${d.cnnAgreementA === null ? "—" : pct(d.cnnAgreementA)} → ${d.cnnAgreementB === null ? "—" : pct(d.cnnAgreementB)}`,
          ])}
        />
      </ChartCard>
    </>
  );
}

// ── Perfil de edad ───────────────────────────────────────────────────────────

export function AgeProfileComparisonView({ c }: { c: AgeProfileComparison }) {
  return (
    <>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <CompareKpi label="Casos" a={int(c.a.totals.cases)} b={int(c.b.totals.cases)} hint={c.comparability.volumeRatio !== null ? `B tiene ${c.comparability.volumeRatio}× los casos de A` : undefined} />
        <CompareKpi
          label="Riesgo promedio"
          a={pct(c.a.totals.avgDanger)}
          b={pct(c.b.totals.avgDanger)}
          hint={<span className={toneClass(c.b.totals.avgDanger - c.a.totals.avgDanger)}>{pp(c.b.totals.avgDanger - c.a.totals.avgDanger)}</span>}
        />
        <CompareKpi
          label="Riesgo alto"
          a={pct(c.a.totals.highRiskShare)}
          b={pct(c.b.totals.highRiskShare)}
          hint={<span className={toneClass(c.b.totals.highRiskShare - c.a.totals.highRiskShare)}>{pp(c.b.totals.highRiskShare - c.a.totals.highRiskShare)}</span>}
        />
        <CompareKpi label="Sin edad" a={pct(c.a.unknownAgeShare)} b={pct(c.b.unknownAgeShare)} hint="Fuera de los rangos" />
      </div>

      <Notice>La edad es la del perfil del usuario al predecir. Un cambio en la mezcla de edades puede reflejar cambios en quién usa la app, no en la enfermedad.</Notice>

      <div className="grid gap-4 lg:grid-cols-2">
        <ChartCard title="Distribución por rango de edad" subtitle="Proporción de los casos con edad de cada archivo.">
          <GroupedHBar
            max={Math.max(...c.byAgeGroup.flatMap((g) => [g.shareA, g.shareB]), 0.0001)}
            items={c.byAgeGroup.map<GroupedBarItem>((g) => ({
              label: `${g.ageGroup} años`,
              a: g.shareA,
              b: g.shareB,
              aText: pct(g.shareA),
              bText: pct(g.shareB),
              deltaText: pp(g.deltaShare),
              deltaTone: tone(g.deltaShare),
            }))}
          />
          <AbLegend />
        </ChartCard>

        <ChartCard title="Riesgo promedio por rango de edad" subtitle="Nivel de riesgo estimado (0–100 %). No es una medición clínica.">
          <GroupedHBar
            max={1}
            items={c.byAgeGroup
              .filter((g) => g.riskA !== null && g.riskB !== null)
              .map<GroupedBarItem>((g) => ({
                label: `${g.ageGroup} años`,
                a: g.riskA!,
                b: g.riskB!,
                aText: pct(g.riskA!),
                bText: pct(g.riskB!),
                deltaText: g.deltaRisk === null ? undefined : pp(g.deltaRisk),
                deltaTone: g.deltaRisk === null ? "flat" : tone(g.deltaRisk),
              }))}
          />
          <AbLegend />
        </ChartCard>
      </div>

      <ChartCard title="Por enfermedad" subtitle="Proporción de los casos con edad, riesgo y rango de edad más frecuente en cada archivo.">
        <SimpleTable
          minWidth="min-w-160"
          headers={[
            { label: "Enfermedad" },
            { label: "Proporción A → B", right: true },
            { label: "Cambio", right: true },
            { label: "Riesgo A → B", right: true },
            { label: "Edad más frecuente", right: true },
          ]}
          rows={c.byDisease.map((d) => [
            diseaseName(d.disease),
            `${pct(d.shareA)} → ${pct(d.shareB)}`,
            <span key="d" className={toneClass(d.deltaShare)}>{pp(d.deltaShare)}</span>,
            `${d.riskA === null ? "—" : pct(d.riskA)} → ${d.riskB === null ? "—" : pct(d.riskB)}`,
            `${d.modalAgeGroupA ? ageName(d.modalAgeGroupA) : "—"} → ${d.modalAgeGroupB ? ageName(d.modalAgeGroupB) : "—"}`,
          ])}
        />
      </ChartCard>
    </>
  );
}
