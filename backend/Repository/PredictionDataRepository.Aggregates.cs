using System.Runtime.CompilerServices;
using backend.Models.Dtos.PredictionDataDtos;
using backend.Services;
using Microsoft.EntityFrameworkCore;

namespace backend.Repository
{
    // Plantillas agregadas adicionales (sintomas x enfermedad, calidad del modelo, perfil de edad). Se agregan
    // en SQL para que el resultado sea pequeno y el navegador lo grafique sin cargar al servidor.
    public partial class PredictionDataRepository
    {
        // ── Sintomas x enfermedad ────────────────────────────────────────────

        public Task<(List<SymptomRowDto> Items, int TotalCount)> GetSymptomsAsync(PredictionDataFilterDto filter, int page, int pageSize)
        {
            (string grouped, object[] args) = BuildSymptomsSql(filter);
            return PagedAsync<SymptomRowDto>(grouped, args, "\"Symptom\", \"SkinDisease\"", page, pageSize);
        }

        public IAsyncEnumerable<SymptomRowDto> StreamSymptomsAsync(PredictionDataFilterDto filter, CancellationToken cancellationToken = default)
        {
            (string grouped, object[] args) = BuildSymptomsSql(filter);
            return StreamSqlAsync<SymptomRowDto>(grouped, args, "\"Symptom\", \"SkinDisease\"", cancellationToken);
        }

        // Los sintomas se guardan como "a, b, c" (SymptomCatalog.Separator). Solo se cuentan etiquetas del
        // catalogo: el texto libre de registros antiguos no es agrupable y se ignora (sus predicciones si
        // cuentan en los totales, por lo que las proporciones son sobre todo el alcance de la consulta).
        private (string Grouped, object[] Args) BuildSymptomsSql(PredictionDataFilterDto filter)
        {
            List<object> args = new();
            string where = BuildWhere(filter, args);
            string catalog = AddArg(args, SymptomCatalog.All.ToArray());
            string minCases = AddArg(args, filter.MinCases);

            string grouped = $"""
                WITH scoped AS (
                    SELECT "SkinDisease" AS d, "Symptoms" AS sy FROM "{_options.PredictionsTable}" {where}
                ),
                tot AS (SELECT count(*)::int AS n FROM scoped),
                dis AS (SELECT d, count(*)::int AS n FROM scoped GROUP BY d),
                pair AS (
                    SELECT btrim(s) AS symptom, d AS disease, count(*)::int AS cases
                    FROM scoped, LATERAL unnest(string_to_array(sy, '{SymptomCatalog.Separator}')) AS s
                    WHERE sy <> '' AND btrim(s) = ANY({catalog})
                    GROUP BY 1, 2
                ),
                symtot AS (SELECT symptom, sum(cases)::int AS n FROM pair GROUP BY symptom)
                SELECT p.symptom AS "Symptom", p.disease AS "SkinDisease", p.cases AS "Cases",
                       st.n AS "SymptomCases", dis.n AS "DiseaseCases", tot.n AS "TotalCases"
                FROM pair p
                JOIN symtot st ON st.symptom = p.symptom
                JOIN dis ON dis.d = p.disease
                CROSS JOIN tot
                WHERE p.cases >= {minCases}
                """;

            return (grouped, args.ToArray());
        }

        // ── Calidad del modelo ───────────────────────────────────────────────

        public async Task<(List<QualityRowDto> Items, int TotalCount)> GetQualityAsync(PredictionDataFilterDto filter, string granularity, int page, int pageSize)
        {
            (string grouped, object[] args) = BuildQualitySql(filter, granularity);
            (List<QualitySqlRow> rows, int total) = await PagedAsync<QualitySqlRow>(grouped, args, "\"Period\", \"SkinDisease\", \"ConfidenceBin\"", page, pageSize);
            return (rows.Select(ToDto).ToList(), total);
        }

        public async IAsyncEnumerable<QualityRowDto> StreamQualityAsync(
            PredictionDataFilterDto filter,
            string granularity,
            [EnumeratorCancellation] CancellationToken cancellationToken = default)
        {
            (string grouped, object[] args) = BuildQualitySql(filter, granularity);
            await foreach (QualitySqlRow row in StreamSqlAsync<QualitySqlRow>(grouped, args, "\"Period\", \"SkinDisease\", \"ConfidenceBin\"", cancellationToken))
            {
                yield return ToDto(row);
            }
        }

        private static QualityRowDto ToDto(QualitySqlRow r) => new()
        {
            PeriodStart = DateOnly.FromDateTime(r.Period),
            SkinDisease = r.SkinDisease,
            ConfidenceBin = r.ConfidenceBin,
            Cases = r.Cases,
            WithCnn = r.WithCnn,
            CnnAgrees = r.CnnAgrees,
            Reviewed = r.Reviewed,
            Confirmed = r.Confirmed,
        };

        private (string Grouped, object[] Args) BuildQualitySql(PredictionDataFilterDto filter, string granularity)
        {
            string unit = granularity switch
            {
                "week" => "week",
                "month" => "month",
                _ => throw new ArgumentOutOfRangeException(nameof(granularity)),
            };

            List<object> args = new();
            string where = BuildWhere(filter, args);
            string minCases = AddArg(args, filter.MinCases);

            // Los rangos de confianza (en %) deben coincidir con frontend/app/lib/analysis-package.ts.
            string grouped = $"""
                SELECT date_trunc('{unit}', "CreatedAt" AT TIME ZONE 'UTC') AS "Period",
                       "SkinDisease",
                       CASE WHEN "Confidence" IS NULL THEN 'N/D'
                            WHEN "Confidence" < 0.5 THEN '0-49'
                            WHEN "Confidence" < 0.7 THEN '50-69'
                            WHEN "Confidence" < 0.9 THEN '70-89'
                            ELSE '90-100' END AS "ConfidenceBin",
                       count(*)::int AS "Cases",
                       (count(*) FILTER (WHERE "PredictedClass" IS NOT NULL))::int AS "WithCnn",
                       (count(*) FILTER (WHERE "PredictedClass" = "SkinDisease"))::int AS "CnnAgrees",
                       (count(*) FILTER (WHERE "IsCorrect" IS NOT NULL))::int AS "Reviewed",
                       (count(*) FILTER (WHERE "IsCorrect" = TRUE))::int AS "Confirmed"
                FROM "{_options.PredictionsTable}"
                {where}
                GROUP BY 1, 2, 3
                HAVING count(*) >= {minCases}
                """;

            return (grouped, args.ToArray());
        }

        // ── Perfil de edad ───────────────────────────────────────────────────

        public Task<(List<AgeProfileRowDto> Items, int TotalCount)> GetAgeProfileAsync(PredictionDataFilterDto filter, int page, int pageSize)
        {
            (string grouped, object[] args) = BuildAgeProfileSql(filter);
            return PagedAsync<AgeProfileRowDto>(grouped, args, AgeProfileOrder, page, pageSize);
        }

        public IAsyncEnumerable<AgeProfileRowDto> StreamAgeProfileAsync(PredictionDataFilterDto filter, CancellationToken cancellationToken = default)
        {
            (string grouped, object[] args) = BuildAgeProfileSql(filter);
            return StreamSqlAsync<AgeProfileRowDto>(grouped, args, AgeProfileOrder, cancellationToken);
        }

        private const string AgeProfileOrder =
            "CASE \"AgeGroup\" WHEN '0-17' THEN 1 WHEN '18-29' THEN 2 WHEN '30-44' THEN 3 WHEN '45-59' THEN 4 WHEN '60+' THEN 5 ELSE 6 END, \"SkinDisease\"";

        private (string Grouped, object[] Args) BuildAgeProfileSql(PredictionDataFilterDto filter)
        {
            List<object> args = new();
            string where = BuildWhere(filter, args);
            string minCases = AddArg(args, filter.MinCases);

            // Edad 0 = "no especificada". Los rangos coinciden con PredictionDataService.AgeGroup y el umbral de
            // riesgo alto (0.66) con frontend/lib/risk-level.ts.
            string grouped = $"""
                SELECT CASE WHEN "Age" <= 0 THEN 'N/D'
                            WHEN "Age" < 18 THEN '0-17'
                            WHEN "Age" < 30 THEN '18-29'
                            WHEN "Age" < 45 THEN '30-44'
                            WHEN "Age" < 60 THEN '45-59'
                            ELSE '60+' END AS "AgeGroup",
                       "SkinDisease",
                       count(*)::int AS "Cases",
                       avg("PercentDangerLevel")::numeric(5,4) AS "AvgDanger",
                       (count(*) FILTER (WHERE "PercentDangerLevel" >= 0.66))::int AS "HighRiskCases",
                       (count(*) FILTER (WHERE "IsCorrect" IS NOT NULL))::int AS "Reviewed",
                       (count(*) FILTER (WHERE "IsCorrect" = TRUE))::int AS "Confirmed"
                FROM "{_options.PredictionsTable}"
                {where}
                GROUP BY 1, 2
                HAVING count(*) >= {minCases}
                """;

            return (grouped, args.ToArray());
        }

        // ── Utilidades SQL ───────────────────────────────────────────────────

        private async Task<(List<T> Items, int TotalCount)> PagedAsync<T>(string grouped, object[] args, string orderBy, int page, int pageSize)
        {
            int total = await _db.Database
                .SqlQueryRaw<int>($"SELECT count(*)::int AS \"Value\" FROM ({grouped}) AS t", args)
                .SingleAsync();

            List<T> items = await _db.Database
                .SqlQueryRaw<T>($"SELECT * FROM ({grouped}) AS t ORDER BY {orderBy} LIMIT {pageSize} OFFSET {(page - 1) * pageSize}", args)
                .ToListAsync();

            return (items, total);
        }

        private async IAsyncEnumerable<T> StreamSqlAsync<T>(
            string grouped,
            object[] args,
            string orderBy,
            [EnumeratorCancellation] CancellationToken cancellationToken)
        {
            await foreach (T row in _db.Database
                .SqlQueryRaw<T>($"SELECT * FROM ({grouped}) AS t ORDER BY {orderBy}", args)
                .AsAsyncEnumerable()
                .WithCancellation(cancellationToken))
            {
                yield return row;
            }
        }

        private sealed class QualitySqlRow
        {
            public DateTime Period { get; set; }
            public string SkinDisease { get; set; } = string.Empty;
            public string ConfidenceBin { get; set; } = string.Empty;
            public int Cases { get; set; }
            public int WithCnn { get; set; }
            public int CnnAgrees { get; set; }
            public int Reviewed { get; set; }
            public int Confirmed { get; set; }
        }
    }
}
