using System.Text;
using backend.Models.Dtos;
using backend.Models.Dtos.PredictionDataDtos;
using backend.Repository;

namespace backend.Services
{
    public class PredictionDataService : IPredictionDataService
    {
        public const int MaxExportRows = 500_000;

        public static readonly string[] Templates = { "geographic", "timeseries", "associations", "clustering" };

        private static readonly string[] GeographicHeaders = { "state", "city", "zone", "skin_disease", "cases", "reviewed", "confirmed", "avg_danger", "max_danger" };
        private static readonly string[] TimeSeriesHeaders = { "period_start", "state", "skin_disease", "cases", "reviewed", "confirmed", "avg_danger", "max_danger", "p95_danger" };
        private static readonly string[] AssociationHeaders = { "case_id", "age_group", "zone", "skin_disease", "symptoms" };
        private static readonly string[] ClusteringHeaders = { "case_id", "age", "state", "city", "zone", "skin_disease", "percent_danger_level", "confidence", "is_correct" };

        // Los sintomas se unen con "|" para poder separarlos sin ambiguedad (las etiquetas pueden llevar comas).
        private const string SymptomSeparator = "|";

        private readonly IPredictionDataRepository _repository;

        public PredictionDataService(IPredictionDataRepository repository)
        {
            _repository = repository;
        }

        public async Task<PagedResultDto<GeographicRowDto>> GetGeographicAsync(PredictionDataFilterDto filter)
        {
            (int page, int pageSize) = Paging(filter);
            (List<GeographicRowDto> items, int total) = await _repository.GetGeographicAsync(Sanitize(filter), page, pageSize);
            foreach (GeographicRowDto item in items)
                item.AvgDanger = Math.Round(item.AvgDanger, 4);

            return ToPage(items, page, pageSize, total);
        }

        public async Task<PagedResultDto<TimeSeriesRowDto>> GetTimeSeriesAsync(PredictionDataFilterDto filter)
        {
            (int page, int pageSize) = Paging(filter);
            string granularity = string.IsNullOrWhiteSpace(filter.Granularity) ? "month" : filter.Granularity;
            (List<TimeSeriesRowDto> items, int total) = await _repository.GetTimeSeriesAsync(Sanitize(filter), granularity, page, pageSize);
            return ToPage(items, page, pageSize, total);
        }

        public async Task<PagedResultDto<AssociationRowDto>> GetAssociationsAsync(PredictionDataFilterDto filter)
        {
            (int page, int pageSize) = Paging(filter);
            (List<AssociationSourceRow> rows, int total) = await _repository.GetAssociationSourceAsync(Sanitize(filter), page, pageSize);

            List<AssociationRowDto> items = rows.Select(ToDto).ToList();

            return ToPage(items, page, pageSize, total);
        }

        public async Task<PagedResultDto<ClusteringRowDto>> GetClusteringAsync(PredictionDataFilterDto filter)
        {
            (int page, int pageSize) = Paging(filter);
            (List<ClusteringSourceRow> rows, int total) = await _repository.GetClusteringSourceAsync(Sanitize(filter), page, pageSize);

            List<ClusteringRowDto> items = rows.Select(ToDto).ToList();

            return ToPage(items, page, pageSize, total);
        }

        public async Task<int> CountAsync(string template, PredictionDataFilterDto filter)
        {
            PredictionDataFilterDto probe = filter.WithPaging(1, 1);
            return template switch
            {
                "geographic" => (await GetGeographicAsync(probe)).TotalCount,
                "timeseries" => (await GetTimeSeriesAsync(probe)).TotalCount,
                "associations" => (await GetAssociationsAsync(probe)).TotalCount,
                "clustering" => (await GetClusteringAsync(probe)).TotalCount,
                _ => throw new ArgumentOutOfRangeException(nameof(template)),
            };
        }

        public Task<int> WriteCsvAsync(string template, PredictionDataFilterDto filter, Stream output, CancellationToken cancellationToken)
        {
            PredictionDataFilterDto f = Sanitize(filter);

            switch (template)
            {
                case "geographic":
                    return WriteAsync(output, GeographicHeaders,
                        Map(_repository.StreamGeographicAsync(f), r => { r.AvgDanger = Math.Round(r.AvgDanger, 4); return r; }),
                        r => new[]
                        {
                            r.State, r.City, r.Zone, r.SkinDisease, CsvFormat.Num(r.Cases), CsvFormat.Num(r.Reviewed),
                            CsvFormat.Num(r.Confirmed), CsvFormat.Num(r.AvgDanger), CsvFormat.Num(r.MaxDanger),
                        }, cancellationToken);

                case "timeseries":
                    string granularity = string.IsNullOrWhiteSpace(f.Granularity) ? "month" : f.Granularity;
                    return WriteAsync(output, TimeSeriesHeaders,
                        _repository.StreamTimeSeriesAsync(f, granularity, cancellationToken),
                        r => new[]
                        {
                            r.PeriodStart.ToString("yyyy-MM-dd", System.Globalization.CultureInfo.InvariantCulture), r.State, r.SkinDisease,
                            CsvFormat.Num(r.Cases), CsvFormat.Num(r.Reviewed), CsvFormat.Num(r.Confirmed),
                            CsvFormat.Num(r.AvgDanger), CsvFormat.Num(r.MaxDanger), CsvFormat.Num(r.P95Danger),
                        }, cancellationToken);

                case "associations":
                    return WriteAsync(output, AssociationHeaders,
                        Map(_repository.StreamAssociationSourceAsync(f), ToDto),
                        r => new[] { CsvFormat.Num(r.CaseId), r.AgeGroup, r.Zone, r.SkinDisease, string.Join(SymptomSeparator, r.Symptoms) },
                        cancellationToken);

                case "clustering":
                    return WriteAsync(output, ClusteringHeaders,
                        Map(_repository.StreamClusteringSourceAsync(f), ToDto),
                        r => new[]
                        {
                            CsvFormat.Num(r.CaseId), CsvFormat.Num(r.Age), r.State, r.City, r.Zone, r.SkinDisease,
                            CsvFormat.Num(r.PercentDangerLevel), CsvFormat.Num(r.Confidence), CsvFormat.Bool(r.IsCorrect),
                        }, cancellationToken);

                default:
                    throw new ArgumentOutOfRangeException(nameof(template));
            }
        }

        private static async Task<int> WriteAsync<T>(Stream output, string[] headers, IAsyncEnumerable<T> rows, Func<T, string?[]> toCells, CancellationToken cancellationToken)
        {
            // new UTF8Encoding(true) antepone el BOM para que Excel respete los acentos.
            await using StreamWriter writer = new(output, new UTF8Encoding(true), 16 * 1024, leaveOpen: true) { NewLine = "\r\n" };

            await writer.WriteLineAsync(CsvFormat.Line(headers));
            await writer.FlushAsync(cancellationToken);

            int count = 0;
            await foreach (T row in rows.WithCancellation(cancellationToken))
            {
                await writer.WriteLineAsync(CsvFormat.Line(toCells(row)));
                if (++count % 2000 == 0)
                {
                    await writer.FlushAsync(cancellationToken);
                }
            }

            await writer.FlushAsync(cancellationToken);
            return count;
        }

        private static async IAsyncEnumerable<TOut> Map<TIn, TOut>(IAsyncEnumerable<TIn> source, Func<TIn, TOut> map)
        {
            await foreach (TIn item in source)
            {
                yield return map(item);
            }
        }

        private static AssociationRowDto ToDto(AssociationSourceRow r) => new()
        {
            CaseId = r.CaseId,
            AgeGroup = AgeGroup(r.Age),
            Zone = r.Zone,
            SkinDisease = r.SkinDisease,
            // Registros anteriores al catalogo pueden traer texto libre: se separan tal cual.
            Symptoms = r.Symptoms.Split(',', StringSplitOptions.TrimEntries | StringSplitOptions.RemoveEmptyEntries),
        };

        private static ClusteringRowDto ToDto(ClusteringSourceRow r) => new()
        {
            CaseId = r.CaseId,
            Age = r.Age > 0 ? r.Age : null,
            State = r.State,
            City = r.City,
            Zone = r.Zone,
            SkinDisease = r.SkinDisease,
            PercentDangerLevel = r.PercentDangerLevel,
            Confidence = r.Confidence,
            IsCorrect = r.IsCorrect,
        };

        /// <summary>Rangos de edad; 0 significa "no especificada" (ver SavePredictionAsync).</summary>
        private static string? AgeGroup(int age) => age switch
        {
            <= 0 => null,
            < 18 => "0-17",
            < 30 => "18-29",
            < 45 => "30-44",
            < 60 => "45-59",
            _ => "60+",
        };

        private static (int Page, int PageSize) Paging(PredictionDataFilterDto filter)
            => (Math.Max(filter.Page, 1), Math.Clamp(filter.PageSize, 1, PredictionDataFilterDto.MaxPageSize));

        private static PredictionDataFilterDto Sanitize(PredictionDataFilterDto filter)
        {
            filter.MinCases = Math.Max(filter.MinCases, 1);
            return filter;
        }

        private static PagedResultDto<T> ToPage<T>(IReadOnlyList<T> items, int page, int pageSize, int total) => new()
        {
            Items = items,
            Page = page,
            PageSize = pageSize,
            TotalCount = total,
            TotalPages = (int)Math.Ceiling(total / (double)pageSize),
        };
    }
}
