using backend.Models.Dtos.PredictionDtos;
using backend.Models.Dtos.User_ProfileDtos;
using backend.Services;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using System.Security.Claims;

namespace backend.Controllers
{
	[ApiController]
	[Route("api/[controller]")]
	[Authorize(AuthenticationSchemes = JwtBearerDefaults.AuthenticationScheme)]
	public class PredictionsController : ControllerBase
	{
		private readonly IPredictionService _predictionService;
		private readonly IUserProfileService _userProfileService;
		private readonly IMexicoLocationService _locationService;
		private readonly ILogger<PredictionsController> _logger;

		public PredictionsController(IPredictionService predictionService, IUserProfileService userProfileService, IMexicoLocationService locationService, ILogger<PredictionsController> logger)
		{
			_predictionService = predictionService;
			_userProfileService = userProfileService;
			_locationService = locationService;
			_logger = logger;
		}

		[HttpPost("predict")]
		[EnableRateLimiting("predict")]
		[RequestSizeLimit(10 * 1024 * 1024)]
		public async Task<IActionResult> Predict([FromForm] PredictionRequestDto request, CancellationToken cancellationToken)
		{
			if (request.File is null || request.File.Length == 0)
			{
				return BadRequest(new { message = "Selecciona una imagen valida." });
			}

			if (!SymptomCatalog.TryNormalize(request.Symptoms, out string symptoms))
			{
				return BadRequest(new { message = "Selecciona sintomas validos de la lista." });
			}

			request.Symptoms = symptoms;

			if (!ZoneCatalog.TryNormalize(request.Zone, out string zone))
			{
				return BadRequest(new { message = "Selecciona una zona de la piel valida." });
			}

			request.Zone = zone;

			UserProfileDto? profile = await GetCurrentProfileAsync();
			if (profile is null)
			{
				return NotFound(new { message = "Perfil no encontrado. Llama a POST /api/auth/sync primero." });
			}

			try
			{
				PredictionResultDto prediction = await _predictionService.PredictAsync(profile.UserProfileId, request, cancellationToken);
				return Ok(prediction);
			}
			catch (HttpRequestException ex)
			{
				_logger.LogError(ex, "Error al comunicarse con el servicio de prediccion.");
				return StatusCode(StatusCodes.Status502BadGateway, new { message = "Error al comunicarse con el servicio de prediccion. Intenta de nuevo mas tarde." });
			}
			catch (InvalidOperationException ex)
			{
				_logger.LogError(ex, "Error al procesar la prediccion.");
				return StatusCode(StatusCodes.Status500InternalServerError, new { message = "No se pudo procesar la imagen. Intenta de nuevo mas tarde." });
			}
		}

		[HttpPost]
		[RequestSizeLimit(10 * 1024 * 1024)]
		public async Task<IActionResult> SavePrediction([FromForm] SavePredictionRequestDto request, CancellationToken cancellationToken)
		{
			if (request.File is null || request.File.Length == 0)
			{
				return BadRequest(new { message = "Selecciona una imagen valida." });
			}

			if (!SymptomCatalog.TryNormalize(request.Symptoms, out string symptoms))
			{
				return BadRequest(new { message = "Selecciona sintomas validos de la lista." });
			}

			request.Symptoms = symptoms;

			if (!ZoneCatalog.TryNormalize(request.Zone, out string zone))
			{
				return BadRequest(new { message = "Selecciona una zona de la piel valida." });
			}

			request.Zone = zone;

			UserProfileDto? profile = await GetCurrentProfileAsync();
			if (profile is null)
			{
				return NotFound(new { message = "Perfil no encontrado. Llama a POST /api/auth/sync primero." });
			}

			// Si no se indica ubicacion se usa la del perfil; si se indica, debe ser valida.
			string? state = request.State;
			string? city = request.City;
			if (string.IsNullOrWhiteSpace(state) && string.IsNullOrWhiteSpace(city))
			{
				state = profile.State;
				city = profile.City;
			}

			if (!string.IsNullOrWhiteSpace(state) || !string.IsNullOrWhiteSpace(city))
			{
				if (!_locationService.TryNormalize(state, city, out string validState, out string validCity))
				{
					return BadRequest(new { message = "Selecciona un estado y una ciudad validos de Mexico." });
				}

				request.State = validState;
				request.City = validCity;
			}

			try
			{
				PredictionHistoryItemDto saved = await _predictionService.SavePredictionAsync(profile.UserProfileId, request, cancellationToken);
				return CreatedAtAction(nameof(GetHistory), new { }, saved);
			}
			catch (PredictionDraftNotFoundException ex)
			{
				return BadRequest(new { message = ex.Message });
			}
		}

		[HttpGet]
		public async Task<IActionResult> GetHistory([FromQuery] PredictionFilterDto filter, CancellationToken cancellationToken)
		{
			UserProfileDto? profile = await GetCurrentProfileAsync();
			if (profile is null)
			{
				return NotFound(new { message = "Perfil no encontrado. Llama a POST /api/auth/sync primero." });
			}

			IEnumerable<PredictionHistoryItemDto> history = await _predictionService.GetHistoryAsync(profile.UserProfileId, filter, cancellationToken);
			return Ok(history);
		}

		[HttpPatch("{id:int}/review")]
		public async Task<IActionResult> UpdateReview(int id, [FromBody] UpdatePredictionReviewDto request, CancellationToken cancellationToken)
		{
			UserProfileDto? profile = await GetCurrentProfileAsync();
			if (profile is null)
			{
				return NotFound(new { message = "Perfil no encontrado. Llama a POST /api/auth/sync primero." });
			}

			try
			{
				await _predictionService.UpdateReviewAsync(profile.UserProfileId, id, request.IsCorrect, cancellationToken);
				return NoContent();
			}
			catch (KeyNotFoundException ex)
			{
				return NotFound(new { message = ex.Message });
			}
			catch (UnauthorizedAccessException)
			{
				return Forbid(JwtBearerDefaults.AuthenticationScheme);
			}
		}

		[HttpDelete("{id:int}")]
		public async Task<IActionResult> DeletePrediction(int id, CancellationToken cancellationToken)
		{
			UserProfileDto? profile = await GetCurrentProfileAsync();
			if (profile is null)
			{
				return NotFound(new { message = "Perfil no encontrado. Llama a POST /api/auth/sync primero." });
			}

			try
			{
				await _predictionService.DeletePredictionAsync(profile.UserProfileId, id, cancellationToken);
				return NoContent();
			}
			catch (KeyNotFoundException ex)
			{
				return NotFound(new { message = ex.Message });
			}
			catch (UnauthorizedAccessException)
			{
				return Forbid(JwtBearerDefaults.AuthenticationScheme);
			}
		}

		private async Task<UserProfileDto?> GetCurrentProfileAsync()
		{
			string? sub = User.FindFirstValue(ClaimTypes.NameIdentifier) ?? User.FindFirstValue("sub");
			if (!Guid.TryParse(sub, out Guid authUserId))
			{
				return null;
			}

			return await _userProfileService.GetProfileByAuthUserIdAsync(authUserId);
		}
	}
}

