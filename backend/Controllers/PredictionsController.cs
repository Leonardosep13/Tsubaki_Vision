using backend.Models.Dtos.PredictionDtos;
using backend.Services;
using Microsoft.AspNetCore.Mvc;

namespace backend.Controllers
{
	[ApiController]
	[Route("api/[controller]")]
	public class PredictionsController : ControllerBase
	{
		private readonly IPredictionService _predictionService;

		public PredictionsController(IPredictionService predictionService)
		{
			_predictionService = predictionService;
		}

		[HttpPost("diagnosis")]
		[RequestSizeLimit(10 * 1024 * 1024)]
		public async Task<IActionResult> GetDiagnosis([FromForm] PredictionRequestDto request, CancellationToken cancellationToken)
		{
			if (request.File is null || request.File.Length == 0)
			{
				return BadRequest(new { message = "Selecciona una imagen valida." });
			}

			try
			{
				PredictionDiagnosisDto diagnosis = await _predictionService.GetDiagnosisAsync(request, cancellationToken);
				return Ok(diagnosis);
			}
			catch (HttpRequestException ex)
			{
				return StatusCode(StatusCodes.Status502BadGateway, new { message = "Error al comunicarse con el servicio de diagnostico.", detail = ex.Message });
			}
			catch (InvalidOperationException ex)
			{
				return StatusCode(StatusCodes.Status500InternalServerError, new { message = ex.Message });
			}
		}
	}
}
