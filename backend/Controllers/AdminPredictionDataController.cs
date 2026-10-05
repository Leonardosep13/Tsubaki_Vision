using System.Security.Claims;
using System.Text.Json;
using backend.Models.Dtos.PredictionDataDtos;
using backend.Models.Dtos.User_ProfileDtos;
using backend.Services;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;

namespace backend.Controllers
{
    /// <summary>
    /// Consulta paginada, solo para administradores, de los datos anonimizados que
    /// alimentan las plantillas de analisis (geographic, timeseries, symptoms, quality, ageprofile).
    /// </summary>
    [ApiController]
    [Route("api/admin/prediction-data")]
    [Authorize(AuthenticationSchemes = JwtBearerDefaults.AuthenticationScheme)]
    public class AdminPredictionDataController : ControllerBase
    {
        private static readonly string[] ReviewValues = { "reviewed", "unreviewed", "confirmed", "refuted" };
        private static readonly string[] GranularityValues = { "week", "month" };

        // Una sola exportacion a la vez en todo el servidor: protege la BD y la memoria del equipo.
        private static readonly SemaphoreSlim ExportLock = new(1, 1);

        private readonly IPredictionDataService _dataService;
        private readonly IUserProfileService _userProfileService;
        private readonly ILogger<AdminPredictionDataController> _logger;

        public AdminPredictionDataController(
            IPredictionDataService dataService,
            IUserProfileService userProfileService,
            ILogger<AdminPredictionDataController> logger)
        {
            _dataService = dataService;
            _userProfileService = userProfileService;
            _logger = logger;
        }

        [HttpGet("{template}")]
        public async Task<IActionResult> Get(string template, [FromQuery] PredictionDataFilterDto filter)
        {
            (UserProfileDto? admin, IActionResult? error) = await ValidateRequestAsync(template, filter);
            if (admin is null)
                return error!;

            switch (template.ToLowerInvariant())
            {
                case "geographic":
                    return Ok(await _dataService.GetGeographicAsync(filter));
                case "timeseries":
                    return Ok(await _dataService.GetTimeSeriesAsync(filter));
                case "symptoms":
                    return Ok(await _dataService.GetSymptomsAsync(filter));
                case "quality":
                    return Ok(await _dataService.GetQualityAsync(filter));
                case "ageprofile":
                    return Ok(await _dataService.GetAgeProfileAsync(filter));
                default:
                    return NotFound();
            }
        }

        /// <summary>
        /// Descarga la plantilla completa (todas las filas que cumplan los filtros, sin paginar) como CSV.
        /// </summary>
        [HttpGet("{template}/csv")]
        [EnableRateLimiting("export")]
        public Task<IActionResult> ExportCsv(string template, [FromQuery] PredictionDataFilterDto filter, CancellationToken cancellationToken)
            => ExportAsync(template, filter, "text/csv; charset=utf-8", "csv", _dataService.WriteCsvAsync, cancellationToken);

        /// <summary>
        /// Descarga un paquete .zip con el CSV y un metadata.json con los filtros usados, listo para
        /// cargarlo en el dashboard de analisis.
        /// </summary>
        [HttpGet("{template}/export")]
        [EnableRateLimiting("export")]
        public Task<IActionResult> ExportPackage(string template, [FromQuery] PredictionDataFilterDto filter, CancellationToken cancellationToken)
            => ExportAsync(template, filter, "application/zip", "zip", _dataService.WriteExportPackageAsync, cancellationToken);

        private async Task<IActionResult> ExportAsync(
            string template,
            PredictionDataFilterDto filter,
            string contentType,
            string extension,
            Func<string, PredictionDataFilterDto, Stream, CancellationToken, Task<int>> write,
            CancellationToken cancellationToken)
        {
            (UserProfileDto? admin, IActionResult? error) = await ValidateRequestAsync(template, filter);
            if (admin is null)
                return error!;

            template = template.ToLowerInvariant();

            if (!await ExportLock.WaitAsync(0, cancellationToken))
                return StatusCode(StatusCodes.Status429TooManyRequests, new { message = "Ya hay una descarga en curso. Intenta de nuevo en unos segundos." });

            try
            {
                // Se valida el tamano antes de enviar encabezados, para poder responder con un error normal.
                int total = await _dataService.CountAsync(template, filter);
                if (total > PredictionDataService.MaxExportRows)
                {
                    return BadRequest(new
                    {
                        message = $"La consulta devuelve {total:N0} filas y el maximo por descarga es {PredictionDataService.MaxExportRows:N0}. Agrega filtros para reducirla.",
                    });
                }

                Response.ContentType = contentType;
                Response.Headers.ContentDisposition = $"attachment; filename=\"prediccion_{template}_{DateTime.UtcNow:yyyyMMdd}.{extension}\"";
                Response.Headers.CacheControl = "no-store";

                // Envia los encabezados ya: armar el archivo puede tardar y el proxy espera la respuesta.
                await Response.StartAsync(cancellationToken);

                int rows = await write(template, filter, Response.Body, cancellationToken);

                _logger.LogInformation(
                    "Exportacion {Format}: admin {AdminId}, plantilla {Template}, {Rows} filas, filtros {Filters}",
                    extension.ToUpperInvariant(), admin.UserProfileId, template, rows, JsonSerializer.Serialize(filter));

                return new EmptyResult();
            }
            catch (OperationCanceledException)
            {
                // El cliente cancelo la descarga; ya no hay a quien responder.
                _logger.LogInformation("Exportacion {Format} cancelada: admin {AdminId}, plantilla {Template}", extension.ToUpperInvariant(), admin.UserProfileId, template);
                return new EmptyResult();
            }
            finally
            {
                ExportLock.Release();
            }
        }

        /// <summary>Verifica admin (contra la BD), plantilla y filtros. Devuelve el admin o la respuesta de error.</summary>
        private async Task<(UserProfileDto? Admin, IActionResult? Error)> ValidateRequestAsync(string template, PredictionDataFilterDto filter)
        {
            // El admin se identifica por el JWT y se verifica contra la BD, nunca por el cliente.
            UserProfileDto? admin = await GetCurrentProfileAsync();
            if (admin is null)
                return (null, Unauthorized());
            if (admin.Role != "admin")
                return (null, Forbid());

            if (!PredictionDataService.Templates.Contains(template.ToLowerInvariant()))
                return (null, NotFound(new { message = "Plantilla no encontrada." }));

            string? error = Validate(filter);
            if (error is not null)
                return (null, BadRequest(new { message = error }));

            return (admin, null);
        }

        private static string? Validate(PredictionDataFilterDto filter)
        {
            if (filter.DateFrom is { } from && filter.DateTo is { } to && from.Date > to.Date)
                return "La fecha inicial no puede ser posterior a la final.";

            if (!string.IsNullOrEmpty(filter.Review) && !ReviewValues.Contains(filter.Review))
                return "Revision invalida.";

            if (!string.IsNullOrEmpty(filter.Granularity) && !GranularityValues.Contains(filter.Granularity))
                return "La granularidad debe ser 'week' o 'month'.";

            string?[] texts = { filter.State, filter.City, filter.Zone, filter.SkinDisease };
            if (texts.Any(t => t is { Length: > PredictionDataFilterDto.MaxTextLength }))
                return "Uno de los filtros es demasiado largo.";

            return null;
        }

        private async Task<UserProfileDto?> GetCurrentProfileAsync()
        {
            string? sub = User.FindFirstValue(ClaimTypes.NameIdentifier) ?? User.FindFirstValue("sub");
            return Guid.TryParse(sub, out Guid authUserId)
                ? await _userProfileService.GetProfileByAuthUserIdAsync(authUserId)
                : null;
        }
    }
}
