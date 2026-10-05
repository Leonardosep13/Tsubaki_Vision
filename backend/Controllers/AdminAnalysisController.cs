using System.Security.Claims;
using System.Text.Json;
using backend.Models.Dtos.AnalysisDtos;
using backend.Models.Dtos.User_ProfileDtos;
using backend.Services;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;

namespace backend.Controllers
{
    /// <summary>
    /// Explicaciones con Gemini de los analisis cargados en el Dashboard y de las comparaciones entre dos
    /// de ellos (solo administradores).
    /// Solo recibe el resumen agregado calculado en el navegador, nunca filas ni el archivo.
    /// </summary>
    [ApiController]
    [Route("api/admin/analysis")]
    [Authorize(AuthenticationSchemes = JwtBearerDefaults.AuthenticationScheme)]
    public class AdminAnalysisController : ControllerBase
    {
        private readonly IAnalysisService _analysisService;
        private readonly IUserProfileService _userProfileService;
        private readonly ILogger<AdminAnalysisController> _logger;

        public AdminAnalysisController(
            IAnalysisService analysisService,
            IUserProfileService userProfileService,
            ILogger<AdminAnalysisController> logger)
        {
            _analysisService = analysisService;
            _userProfileService = userProfileService;
            _logger = logger;
        }

        [HttpPost("explain")]
        [EnableRateLimiting("explain")]
        [RequestSizeLimit(AnalysisSummaryValidator.MaxBytes + 1024)]
        public Task<IActionResult> Explain([FromBody] ExplainRequestDto request, CancellationToken cancellationToken)
            => RunAsync("explain", request.Summary, _analysisService.ExplainAsync, cancellationToken);

        /// <summary>
        /// Explica las discrepancias entre dos analisis de la misma plantilla. Las diferencias ya vienen
        /// calculadas por el navegador; Gemini solo las interpreta.
        /// </summary>
        [HttpPost("compare")]
        [EnableRateLimiting("explain")]
        [RequestSizeLimit(AnalysisSummaryValidator.MaxBytes + 1024)]
        public Task<IActionResult> Compare([FromBody] CompareRequestDto request, CancellationToken cancellationToken)
            => RunAsync("compare", request.Comparison, _analysisService.CompareAsync, cancellationToken);

        private async Task<IActionResult> RunAsync(
            string kind,
            JsonElement payload,
            Func<JsonElement, CancellationToken, Task<ExplanationDto>> run,
            CancellationToken cancellationToken)
        {
            // El admin se identifica por el JWT y se verifica contra la BD, nunca por el cliente.
            UserProfileDto? admin = await GetCurrentProfileAsync();
            if (admin is null)
                return Unauthorized();
            if (admin.Role != "admin")
                return Forbid();

            try
            {
                ExplanationDto explanation = await run(payload, cancellationToken);

                string template = payload.ValueKind == JsonValueKind.Object && payload.TryGetProperty("template", out JsonElement t)
                    ? t.GetString() ?? "?"
                    : "?";
                _logger.LogInformation(
                    "Analisis ({Kind}): admin {AdminId}, plantilla {Template}, cache {Cached}",
                    kind, admin.UserProfileId, template, explanation.Cached);

                return Ok(explanation);
            }
            catch (ArgumentException ex)
            {
                return BadRequest(new { message = ex.Message });
            }
            catch (InvalidOperationException ex)
            {
                _logger.LogWarning(ex, "No se pudo generar la explicacion del analisis ({Kind}).", kind);
                return StatusCode(StatusCodes.Status503ServiceUnavailable, new { message = ex.Message });
            }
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
