using System.Text;
using backend.Data;
using backend.Models;
using backend.Models.Dtos.PredictionDataDtos;
using Microsoft.EntityFrameworkCore;

namespace backend.Repository
{
    public partial class PredictionDataRepository : IPredictionDataRepository
    {
        private readonly ApplicationDbContext _db;
        private readonly PredictionDataOptions _options;

        public PredictionDataRepository(ApplicationDbContext db, PredictionDataOptions options)
        {
            _db = db;
            _options = options;
        }

        public async Task<(List<GeographicRowDto> Items, int TotalCount)> GetGeographicAsync(PredictionDataFilterDto filter, int page, int pageSize)
        {
            IQueryable<GeographicRowDto> query = GeographicQuery(filter);

            int total = await query.CountAsync();
            List<GeographicRowDto> items = await query
                .Skip((page - 1) * pageSize)
                .Take(pageSize)
                .ToListAsync();

            return (items, total);
        }

        public IAsyncEnumerable<GeographicRowDto> StreamGeographicAsync(PredictionDataFilterDto filter)
            => GeographicQuery(filter).AsAsyncEnumerable();

        private IQueryable<GeographicRowDto> GeographicQuery(PredictionDataFilterDto filter)
            => Filter(filter)
                .GroupBy(p => new { p.State, p.City, p.Zone, p.SkinDisease })
                .Select(g => new GeographicRowDto
                {
                    State = g.Key.State,
                    City = g.Key.City,
                    Zone = g.Key.Zone,
                    SkinDisease = g.Key.SkinDisease,
                    Cases = g.Count(),
                    Reviewed = g.Count(p => p.IsCorrect != null),
                    Confirmed = g.Count(p => p.IsCorrect == true),
                    AvgDanger = g.Average(p => p.PercentDangerLevel),
                    MaxDanger = g.Max(p => p.PercentDangerLevel),
                })
                .Where(r => r.Cases >= filter.MinCases)
                .OrderBy(r => r.State).ThenBy(r => r.City).ThenBy(r => r.Zone).ThenBy(r => r.SkinDisease);

        // La plantilla temporal usa SQL porque necesita date_trunc y percentile_cont,
        // que EF no traduce. Solo se concatenan fragmentos fijos; todos los valores
        // del usuario viajan como parametros.
        public async Task<(List<TimeSeriesRowDto> Items, int TotalCount)> GetTimeSeriesAsync(PredictionDataFilterDto filter, string granularity, int page, int pageSize)
        {
            (string grouped, object[] args) = BuildTimeSeriesSql(filter, granularity);

            int total = await _db.Database
                .SqlQueryRaw<int>($"SELECT count(*)::int AS \"Value\" FROM ({grouped}) AS t", args)
                .SingleAsync();

            List<TimeSeriesSqlRow> rows = await _db.Database
                .SqlQueryRaw<TimeSeriesSqlRow>(
                    $"SELECT * FROM ({grouped}) AS t ORDER BY \"Period\", \"State\", \"SkinDisease\" LIMIT {pageSize} OFFSET {(page - 1) * pageSize}",
                    args)
                .ToListAsync();

            return (rows.Select(ToDto).ToList(), total);
        }

        public async IAsyncEnumerable<TimeSeriesRowDto> StreamTimeSeriesAsync(
            PredictionDataFilterDto filter,
            string granularity,
            [System.Runtime.CompilerServices.EnumeratorCancellation] CancellationToken cancellationToken = default)
        {
            (string grouped, object[] args) = BuildTimeSeriesSql(filter, granularity);

            await foreach (TimeSeriesSqlRow row in _db.Database
                .SqlQueryRaw<TimeSeriesSqlRow>($"SELECT * FROM ({grouped}) AS t ORDER BY \"Period\", \"State\", \"SkinDisease\"", args)
                .AsAsyncEnumerable()
                .WithCancellation(cancellationToken))
            {
                yield return ToDto(row);
            }
        }

        private static TimeSeriesRowDto ToDto(TimeSeriesSqlRow r) => new()
        {
            PeriodStart = DateOnly.FromDateTime(r.Period),
            State = r.State,
            SkinDisease = r.SkinDisease,
            Cases = r.Cases,
            Reviewed = r.Reviewed,
            Confirmed = r.Confirmed,
            AvgDanger = r.AvgDanger,
            MaxDanger = r.MaxDanger,
            P95Danger = r.P95Danger,
        };

        private (string Grouped, object[] Args) BuildTimeSeriesSql(PredictionDataFilterDto filter, string granularity)
        {
            string unit = granularity switch
            {
                "week" => "week",
                "month" => "month",
                _ => throw new ArgumentOutOfRangeException(nameof(granularity)),
            };

            List<object> args = new();
            string where = BuildWhere(filter, args);

            string minCasesPlaceholder = AddArg(args, filter.MinCases);

            string grouped = $"""
                SELECT date_trunc('{unit}', "CreatedAt" AT TIME ZONE 'UTC') AS "Period",
                       "State", "SkinDisease",
                       count(*)::int AS "Cases",
                       (count(*) FILTER (WHERE "IsCorrect" IS NOT NULL))::int AS "Reviewed",
                       (count(*) FILTER (WHERE "IsCorrect" = TRUE))::int AS "Confirmed",
                       avg("PercentDangerLevel")::numeric(5,4) AS "AvgDanger",
                       max("PercentDangerLevel") AS "MaxDanger",
                       (percentile_cont(0.95) WITHIN GROUP (ORDER BY "PercentDangerLevel"))::numeric(5,4) AS "P95Danger"
                FROM "{_options.PredictionsTable}"
                {where}
                GROUP BY 1, "State", "SkinDisease"
                HAVING count(*) >= {minCasesPlaceholder}
                """;

            return (grouped, args.ToArray());
        }

        private IQueryable<Prediction> Filter(PredictionDataFilterDto filter)
        {
            IQueryable<Prediction> query = _options.IsOverridden
                ? _db.Predictions.FromSqlRaw($"SELECT * FROM \"{_options.PredictionsTable}\"").AsNoTracking()
                : _db.Predictions.AsNoTracking();

            if (filter.DateFrom is { } from)
            {
                DateTime start = UtcStartOfDay(from);
                query = query.Where(p => p.CreatedAt >= start);
            }

            if (filter.DateTo is { } to)
            {
                DateTime endExclusive = UtcStartOfDay(to).AddDays(1);
                query = query.Where(p => p.CreatedAt < endExclusive);
            }

            if (!string.IsNullOrWhiteSpace(filter.State))
                query = query.Where(p => p.State == filter.State);
            if (!string.IsNullOrWhiteSpace(filter.City))
                query = query.Where(p => p.City == filter.City);
            if (!string.IsNullOrWhiteSpace(filter.Zone))
                query = query.Where(p => p.Zone == filter.Zone);
            if (!string.IsNullOrWhiteSpace(filter.SkinDisease))
                query = query.Where(p => p.SkinDisease == filter.SkinDisease);

            return filter.Review switch
            {
                "reviewed" => query.Where(p => p.IsCorrect != null),
                "unreviewed" => query.Where(p => p.IsCorrect == null),
                "confirmed" => query.Where(p => p.IsCorrect == true),
                "refuted" => query.Where(p => p.IsCorrect == false),
                _ => query,
            };
        }

        /// <summary>Agrega un valor a los parametros y devuelve su marcador "{n}" para la consulta SQL.</summary>
        private static string AddArg(List<object> args, object value)
        {
            args.Add(value);
            return "{" + (args.Count - 1) + "}";
        }

        /// <summary>
        /// Condiciones WHERE de los filtros comunes para las consultas en SQL. Los valores del usuario viajan
        /// como parametros (nunca se concatenan).
        /// </summary>
        private static string BuildWhere(PredictionDataFilterDto filter, List<object> args)
        {
            StringBuilder where = new("WHERE 1 = 1");

            if (filter.DateFrom is { } from)
                where.Append(" AND \"CreatedAt\" >= ").Append(AddArg(args, UtcStartOfDay(from)));
            if (filter.DateTo is { } to)
                where.Append(" AND \"CreatedAt\" < ").Append(AddArg(args, UtcStartOfDay(to).AddDays(1)));
            if (!string.IsNullOrWhiteSpace(filter.State))
                where.Append(" AND \"State\" = ").Append(AddArg(args, filter.State));
            if (!string.IsNullOrWhiteSpace(filter.City))
                where.Append(" AND \"City\" = ").Append(AddArg(args, filter.City));
            if (!string.IsNullOrWhiteSpace(filter.Zone))
                where.Append(" AND \"Zone\" = ").Append(AddArg(args, filter.Zone));
            if (!string.IsNullOrWhiteSpace(filter.SkinDisease))
                where.Append(" AND \"SkinDisease\" = ").Append(AddArg(args, filter.SkinDisease));
            string? reviewSql = ReviewSql(filter.Review);
            if (reviewSql is not null)
                where.Append(" AND ").Append(reviewSql);

            return where.ToString();
        }

        private static string? ReviewSql(string? review) => review switch
        {
            "reviewed" => "\"IsCorrect\" IS NOT NULL",
            "unreviewed" => "\"IsCorrect\" IS NULL",
            "confirmed" => "\"IsCorrect\" = TRUE",
            "refuted" => "\"IsCorrect\" = FALSE",
            _ => null,
        };

        private static DateTime UtcStartOfDay(DateTime value)
            => DateTime.SpecifyKind(value.Date, DateTimeKind.Utc);

        private sealed class TimeSeriesSqlRow
        {
            public DateTime Period { get; set; }
            public string State { get; set; } = string.Empty;
            public string SkinDisease { get; set; } = string.Empty;
            public int Cases { get; set; }
            public int Reviewed { get; set; }
            public int Confirmed { get; set; }
            public decimal AvgDanger { get; set; }
            public decimal MaxDanger { get; set; }
            public decimal P95Danger { get; set; }
        }
    }
}
