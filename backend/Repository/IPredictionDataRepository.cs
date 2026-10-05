using backend.Models.Dtos.PredictionDataDtos;

namespace backend.Repository
{
    /// <summary>
    /// Consultas de solo lectura para analisis de datos. Solo lee la tabla Predictions
    /// (nunca UserProfiles), por lo que no puede exponer datos de las personas.
    /// </summary>
    public interface IPredictionDataRepository
    {
        Task<(List<GeographicRowDto> Items, int TotalCount)> GetGeographicAsync(PredictionDataFilterDto filter, int page, int pageSize);

        /// <param name="granularity">"week" o "month" (ya validado).</param>
        Task<(List<TimeSeriesRowDto> Items, int TotalCount)> GetTimeSeriesAsync(PredictionDataFilterDto filter, string granularity, int page, int pageSize);

        Task<(List<SymptomRowDto> Items, int TotalCount)> GetSymptomsAsync(PredictionDataFilterDto filter, int page, int pageSize);

        /// <param name="granularity">"week" o "month" (ya validado).</param>
        Task<(List<QualityRowDto> Items, int TotalCount)> GetQualityAsync(PredictionDataFilterDto filter, string granularity, int page, int pageSize);

        Task<(List<AgeProfileRowDto> Items, int TotalCount)> GetAgeProfileAsync(PredictionDataFilterDto filter, int page, int pageSize);

        // Variantes en streaming (sin paginar) para exportar: las filas se leen conforme se escriben,
        // por lo que la memoria no crece con el tamano del resultado.
        IAsyncEnumerable<GeographicRowDto> StreamGeographicAsync(PredictionDataFilterDto filter);

        IAsyncEnumerable<TimeSeriesRowDto> StreamTimeSeriesAsync(PredictionDataFilterDto filter, string granularity, CancellationToken cancellationToken = default);

        IAsyncEnumerable<SymptomRowDto> StreamSymptomsAsync(PredictionDataFilterDto filter, CancellationToken cancellationToken = default);

        IAsyncEnumerable<QualityRowDto> StreamQualityAsync(PredictionDataFilterDto filter, string granularity, CancellationToken cancellationToken = default);

        IAsyncEnumerable<AgeProfileRowDto> StreamAgeProfileAsync(PredictionDataFilterDto filter, CancellationToken cancellationToken = default);
    }
}
