using AutoMapper;
using backend.Data;
using backend.Models;
using backend.Models.Dtos.PredictionsDtos;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using System.Security.Claims;
using System.Text.Json;

namespace backend.Controllers
{
    [ApiController]
    [Route("api/[controller]")]
    public class PredictionsController : ControllerBase
    {
        private readonly ApplicationDbContext _db;
        private readonly IMapper _mapper;
        private readonly ILogger<PredictionsController> _logger;
        private readonly IHttpClientFactory _httpClientFactory;
        private readonly string _modelApiUrl;

        public PredictionsController(
            ApplicationDbContext db,
            IMapper mapper,
            ILogger<PredictionsController> logger,
            IHttpClientFactory httpClientFactory,
            IConfiguration configuration)
        {
            _db = db;
            _mapper = mapper;
            _logger = logger;
            _httpClientFactory = httpClientFactory;
            _modelApiUrl = configuration["ModelApiUrl"] ?? "http://localhost:8000";
        }

        /// <summary>
        /// Envía la imagen al modelo de IA, guarda el resultado y lo devuelve.
        /// Requiere cookie de sesión válida.
        /// </summary>
        [HttpPost]
        [Authorize(AuthenticationSchemes = JwtBearerDefaults.AuthenticationScheme)]
        public async Task<IActionResult> Analyze([FromForm] PredictRequest request)
        {
            try
            {
                // 1. Obtener el perfil del usuario desde el JWT
                var authUserIdStr = User.FindFirstValue(ClaimTypes.NameIdentifier)
                                  ?? User.FindFirstValue("sub");
                if (string.IsNullOrEmpty(authUserIdStr) || !Guid.TryParse(authUserIdStr, out var authUserId))
                    return Unauthorized();

                var userProfile = await _db.UserProfiles
                    .FirstOrDefaultAsync(u => u.AuthUserId == authUserId);

                if (userProfile is null)
                    return NotFound(new { message = "Perfil de usuario no encontrado. Sincroniza primero." });

                // 2. Reenviar imagen + datos al modelo Python
                using var client = _httpClientFactory.CreateClient("ModelApi");
                using var formContent = new MultipartFormDataContent();
                using var imageStream = request.Image.OpenReadStream();
                using var imageContent = new StreamContent(imageStream);
                imageContent.Headers.ContentType = new System.Net.Http.Headers.MediaTypeHeaderValue(
                    request.Image.ContentType ?? "image/jpeg");

                formContent.Add(imageContent, "file", request.Image.FileName ?? "imagen.jpg");
                formContent.Add(new StringContent(request.Zone ?? ""), "zone");
                formContent.Add(new StringContent(request.Symptoms ?? ""), "symptoms");
                formContent.Add(new StringContent(request.AdditionalInfo ?? ""), "additionalInfo");

                var modelResponse = await client.PostAsync("/predict", formContent);

                if (!modelResponse.IsSuccessStatusCode)
                {
                    var errorBody = await modelResponse.Content.ReadAsStringAsync();
                    _logger.LogError("Error del modelo IA: {Status} - {Body}", modelResponse.StatusCode, errorBody);
                    return StatusCode(502, new { message = "El modelo de IA no pudo procesar la imagen.", detail = errorBody });
                }

                var responseBody = await modelResponse.Content.ReadAsStringAsync();
                using var doc = JsonDocument.Parse(responseBody);
                var root = doc.RootElement;

                // El modelo devuelve { "opinion": { "SkinDisease": ..., "AiFeedback": ..., "PercentDangerLevel": ... } }
                JsonElement opinion = root.TryGetProperty("opinion", out var op) ? op : root;

                string skinDisease = opinion.TryGetProperty("SkinDisease", out var sd) ? sd.GetString() ?? "" : "";
                string aiFeedback = opinion.TryGetProperty("AiFeedback", out var af) ? af.GetString() ?? "" : "";
                decimal dangerLevel = opinion.TryGetProperty("PercentDangerLevel", out var dl)
                    ? (decimal)dl.GetDouble()
                    : 0m;
                // 3. Guardar predicción en la base de datos
                var prediction = new Prediction
                {
                    PredictionId = 0,
                    SkinDisease = skinDisease,
                    AiFeedback = aiFeedback,
                    PercentDangerLevel = dangerLevel,
                    ImageUrl = request.Image.FileName ?? "imagen.jpg",
                    Age = request.Age ?? "",
                    Zone = request.Zone ?? "",
                    Syntoms = request.Symptoms ?? "",
                    AddtionalInfo = request.AdditionalInfo ?? "",
                    CreatedAt = DateTime.UtcNow,
                    UpdatedAt = DateTime.UtcNow,
                    UserProfileId = userProfile.UserProfileId,
                    UserProfile = userProfile,
                };

                _db.Predictions.Add(prediction);
                await _db.SaveChangesAsync();

                return Ok(_mapper.Map<PredictionDto>(prediction));
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error al procesar el análisis dermatológico.");
                return StatusCode(500, new { message = "Error interno al procesar el análisis.", error = ex.Message });
            }
        }

        /// <summary>
        /// Devuelve el historial de predicciones del usuario autenticado.
        /// </summary>
        [HttpGet]
        [Authorize(AuthenticationSchemes = JwtBearerDefaults.AuthenticationScheme)]
        public async Task<IActionResult> GetHistory()
        {
            var authUserIdStr = User.FindFirstValue(ClaimTypes.NameIdentifier)
                              ?? User.FindFirstValue("sub");
            if (string.IsNullOrEmpty(authUserIdStr) || !Guid.TryParse(authUserIdStr, out var authUserId))
                return Unauthorized();

            var userProfile = await _db.UserProfiles
                .FirstOrDefaultAsync(u => u.AuthUserId == authUserId);

            if (userProfile is null)
                return NotFound();

            var predictions = await _db.Predictions
                .Where(p => p.UserProfileId == userProfile.UserProfileId)
                .OrderByDescending(p => p.CreatedAt)
                .ToListAsync();

            return Ok(_mapper.Map<List<PredictionDto>>(predictions));
        }
    }

    public class PredictRequest
    {
        public IFormFile Image { get; set; } = null!;
        public string? Age { get; set; }
        public string? Zone { get; set; }
        public string? Symptoms { get; set; }
        public string? AdditionalInfo { get; set; }
    }
}
