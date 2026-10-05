using backend.Models.Dtos;
using backend.Models.Dtos.PredictionDataDtos;

namespace backend.Services
{
    public interface IPredictionDataService
    {
        Task<PagedResultDto<GeographicRowDto>> GetGeographicAsync(PredictionDataFilterDto filter);

        Task<PagedResultDto<TimeSeriesRowDto>> GetTimeSeriesAsync(PredictionDataFilterDto filter);

        Task<PagedResultDto<SymptomRowDto>> GetSymptomsAsync(PredictionDataFilterDto filter);

        Task<PagedResultDto<QualityRowDto>> GetQualityAsync(PredictionDataFilterDto filter);

        Task<PagedResultDto<AgeProfileRowDto>> GetAgeProfileAsync(PredictionDataFilterDto filter);

        /// <summary>Numero total de filas que devolveria la plantilla con esos filtros (sin paginar).</summary>
        Task<int> CountAsync(string template, PredictionDataFilterDto filter);

        /// <summary>
        /// Escribe la plantilla completa como CSV (UTF-8 con BOM) leyendo y escribiendo fila por
        /// fila, sin cargar el resultado en memoria. Devuelve el numero de filas escritas.
        /// </summary>
        Task<int> WriteCsvAsync(string template, PredictionDataFilterDto filter, Stream output, CancellationToken cancellationToken);

        /// <summary>
        /// Escribe un .zip con datos.csv y metadata.json (plantilla, filtros usados, fecha, filas y origen de
        /// los datos) para cargarlo despues en el dashboard de analisis. Devuelve las filas exportadas.
        /// </summary>
        Task<int> WriteExportPackageAsync(string template, PredictionDataFilterDto filter, Stream output, CancellationToken cancellationToken);
    }
}
