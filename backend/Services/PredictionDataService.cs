using System.IO.Compression;
using System.Text;
using System.Text.Json;
using backend.Models.Dtos;
using backend.Models.Dtos.PredictionDataDtos;
using backend.Repository;

namespace backend.Services
{
    public class PredictionDataService : IPredictionDataService
    {
        public const int MaxExportRows = 500_000;

        public static readonly string[] Templates = { "geographic", "timeseries", "symptoms", "quality", "ageprofile" };

        private static readonly string[] GeographicHeaders = { "state", "city", "zone", "skin_disease", "cases", "reviewed", "confirmed", "avg_danger", "max_danger" };
        private static readonly string[] TimeSeriesHeaders = { "period_start", "state", "skin_disease", "cases", "reviewed", "confirmed", "avg_danger", "max_danger", "p95_danger" };
        private static readonly string[] SymptomHeaders = { "symptom", "skin_disease", "cases", "symptom_cases", "disease_cases", "total_cases" };
        private static readonly string[] QualityHeaders = { "period_start", "skin_disease", "confidence_bin", "cases", "with_cnn", "cnn_agrees", "reviewed", "confirmed" };
        private static readonly string[] AgeProfileHeaders = { "age_group", "skin_disease", "cases", "avg_danger", "high_risk_cases", "reviewed", "confirmed" };

        public const string PackageCsvEntry = "datos.csv";
        public const string PackageMetadataEntry = "metadata.json";

        private static readonly JsonSerializerOptions MetadataJson = new(JsonSerializerDefaults.Web) { WriteIndented = true };

        private readonly IPredictionDataRepository _repository;
        private readonly PredictionDataOptions _options;

        public PredictionDataService(IPredictionDataRepository repository, PredictionDataOptions options)
        {
            _repository = repository;
            _options = options;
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

        public async Task<PagedResultDto<SymptomRowDto>> GetSymptomsAsync(PredictionDataFilterDto filter)
        {
            (int page, int pageSize) = Paging(filter);
            (List<SymptomRowDto> items, int total) = await _repository.GetSymptomsAsync(Sanitize(filter), page, pageSize);
            return ToPage(items, page, pageSize, total);
        }

        public async Task<PagedResultDto<QualityRowDto>> GetQualityAsync(PredictionDataFilterDto filter)
        {
            (int page, int pageSize) = Paging(filter);
            string granularity = string.IsNullOrWhiteSpace(filter.Granularity) ? "month" : filter.Granularity;
            (List<QualityRowDto> items, int total) = await _repository.GetQualityAsync(Sanitize(filter), granularity, page, pageSize);
            return ToPage(items, page, pageSize, total);
        }

        public async Task<PagedResultDto<AgeProfileRowDto>> GetAgeProfileAsync(PredictionDataFilterDto filter)
        {
            (int page, int pageSize) = Paging(filter);
            (List<AgeProfileRowDto> items, int total) = await _repository.GetAgeProfileAsync(Sanitize(filter), page, pageSize);
            foreach (AgeProfileRowDto item in items)
                item.AvgDanger = Math.Round(item.AvgDanger, 4);

            return ToPage(items, page, pageSize, total);
        }

        public async Task<int> CountAsync(string template, PredictionDataFilterDto filter)
        {
            PredictionDataFilterDto probe = filter.WithPaging(1, 1);
            return template switch
            {
                "geographic" => (await GetGeographicAsync(probe)).TotalCount,
                "timeseries" => (await GetTimeSeriesAsync(probe)).TotalCount,
                "symptoms" => (await GetSymptomsAsync(probe)).TotalCount,
                "quality" => (await GetQualityAsync(probe)).TotalCount,
                "ageprofile" => (await GetAgeProfileAsync(probe)).TotalCount,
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

                case "symptoms":
                    return WriteAsync(output, SymptomHeaders,
                        _repository.StreamSymptomsAsync(f, cancellationToken),
                        r => new[]
                        {
                            r.Symptom, r.SkinDisease, CsvFormat.Num(r.Cases), CsvFormat.Num(r.SymptomCases),
                            CsvFormat.Num(r.DiseaseCases), CsvFormat.Num(r.TotalCases),
                        }, cancellationToken);

                case "quality":
                    string qualityGranularity = string.IsNullOrWhiteSpace(f.Granularity) ? "month" : f.Granularity;
                    return WriteAsync(output, QualityHeaders,
                        _repository.StreamQualityAsync(f, qualityGranularity, cancellationToken),
                        r => new[]
                        {
                            r.PeriodStart.ToString("yyyy-MM-dd", System.Globalization.CultureInfo.InvariantCulture), r.SkinDisease, r.ConfidenceBin,
                            CsvFormat.Num(r.Cases), CsvFormat.Num(r.WithCnn), CsvFormat.Num(r.CnnAgrees),
                            CsvFormat.Num(r.Reviewed), CsvFormat.Num(r.Confirmed),
                        }, cancellationToken);

                case "ageprofile":
                    return WriteAsync(output, AgeProfileHeaders,
                        Map(_repository.StreamAgeProfileAsync(f, cancellationToken), r => { r.AvgDanger = Math.Round(r.AvgDanger, 4); return r; }),
                        r => new[]
                        {
                            r.AgeGroup, r.SkinDisease, CsvFormat.Num(r.Cases), CsvFormat.Num(r.AvgDanger),
                            CsvFormat.Num(r.HighRiskCases), CsvFormat.Num(r.Reviewed), CsvFormat.Num(r.Confirmed),
                        }, cancellationToken);

                default:
                    throw new ArgumentOutOfRangeException(nameof(template));
            }
        }

        public async Task<int> WriteExportPackageAsync(string template, PredictionDataFilterDto filter, Stream output, CancellationToken cancellationToken)
        {
            // El ZIP se arma en memoria (comprimido pesa unos MB aun con el tope de filas) porque cerrar cada
            // entrada de ZipArchive escribe de forma sincrona sobre el destino, y Kestrel lo rechaza en la
            // respuesta HTTP. Despues se copia a la respuesta con E/S asincrona.
            using MemoryStream buffer = new();
            int rows;

            await using (ZipArchive zip = await ZipArchive.CreateAsync(buffer, ZipArchiveMode.Create, leaveOpen: true, entryNameEncoding: null, cancellationToken))
            {
                ZipArchiveEntry csvEntry = zip.CreateEntry(PackageCsvEntry, CompressionLevel.Fastest);
                await using (Stream csvStream = await csvEntry.OpenAsync(cancellationToken))
                {
                    rows = await WriteCsvAsync(template, filter, csvStream, cancellationToken);
                }

                // Se escribe al final para registrar el numero real de filas exportadas.
                ZipArchiveEntry metadataEntry = zip.CreateEntry(PackageMetadataEntry, CompressionLevel.Optimal);
                await using (Stream metadataStream = await metadataEntry.OpenAsync(cancellationToken))
                {
                    await JsonSerializer.SerializeAsync(metadataStream, BuildMetadata(template, filter, rows), MetadataJson, cancellationToken);
                }
            }

            buffer.Position = 0;
            await buffer.CopyToAsync(output, cancellationToken);
            return rows;
        }

        private ExportMetadataDto BuildMetadata(string template, PredictionDataFilterDto filter, int rows)
        {
            bool aggregate = template is "geographic" or "timeseries" or "symptoms" or "quality" or "ageprofile";

            return new ExportMetadataDto
            {
                Template = template,
                GeneratedAtUtc = DateTime.UtcNow,
                RowCount = rows,
                DataSource = _options.IsOverridden ? "testing" : "real",
                CsvFile = PackageCsvEntry,
                Columns = HeadersFor(template),
                Filters = new ExportFiltersDto
                {
                    DateFrom = filter.DateFrom?.ToString("yyyy-MM-dd", System.Globalization.CultureInfo.InvariantCulture),
                    DateTo = filter.DateTo?.ToString("yyyy-MM-dd", System.Globalization.CultureInfo.InvariantCulture),
                    State = NullIfBlank(filter.State),
                    City = NullIfBlank(filter.City),
                    Zone = NullIfBlank(filter.Zone),
                    SkinDisease = NullIfBlank(filter.SkinDisease),
                    Review = NullIfBlank(filter.Review),
                    MinCases = aggregate ? Math.Max(filter.MinCases, 1) : null,
                    Granularity = template is "timeseries" or "quality" ? (NullIfBlank(filter.Granularity) ?? "month") : null,
                },
            };
        }

        private static string? NullIfBlank(string? value) => string.IsNullOrWhiteSpace(value) ? null : value.Trim();

        private static string[] HeadersFor(string template) => template switch
        {
            "geographic" => GeographicHeaders,
            "timeseries" => TimeSeriesHeaders,
            "symptoms" => SymptomHeaders,
            "quality" => QualityHeaders,
            "ageprofile" => AgeProfileHeaders,
            _ => throw new ArgumentOutOfRangeException(nameof(template)),
        };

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
