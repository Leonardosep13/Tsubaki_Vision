using System.Net.Http.Headers;
using System.Net.Http.Json;
using backend.Models.Dtos.PredictionDtos;

namespace backend.Services
{
	public class PredictionService : IPredictionService
	{
		private readonly HttpClient _httpClient;
		private readonly string _fastApiBaseUrl;

		public PredictionService(HttpClient httpClient, IConfiguration configuration)
		{
			_httpClient = httpClient;
			_fastApiBaseUrl = configuration["FastApi:BaseUrl"]
							  ?? Environment.GetEnvironmentVariable("FASTAPI_BASE_URL")
							  ?? "http://localhost:8000";
		}

		public async Task<PredictionDiagnosisDto> GetDiagnosisAsync(PredictionRequestDto request, CancellationToken cancellationToken = default)
		{
			using MultipartFormDataContent form = new();

			using StreamContent fileContent = new(request.File!.OpenReadStream());
			fileContent.Headers.ContentType = MediaTypeHeaderValue.Parse(request.File.ContentType ?? "application/octet-stream");

			form.Add(fileContent, "file", request.File!.FileName);
			form.Add(new StringContent(request.Zone ?? string.Empty), "zone");
			form.Add(new StringContent(request.Symptoms ?? string.Empty), "symptoms");
			if (request.Age.HasValue)
			{
				form.Add(new StringContent(request.Age.Value.ToString()), "age");
			}
			form.Add(new StringContent(request.AdditionalInfo ?? string.Empty), "additionalInfo");

			string requestUrl = $"{_fastApiBaseUrl.TrimEnd('/')}/predict";
			using HttpResponseMessage response = await _httpClient.PostAsync(requestUrl, form, cancellationToken);

			if (!response.IsSuccessStatusCode)
			{
				string errorBody = await response.Content.ReadAsStringAsync(cancellationToken);
				throw new HttpRequestException($"FastAPI respondio {(int)response.StatusCode}: {errorBody}");
			}

			FastApiPredictionResponseDto? fastApiResponse = await response.Content.ReadFromJsonAsync<FastApiPredictionResponseDto>(cancellationToken: cancellationToken);
			if (fastApiResponse is null)
			{
				throw new InvalidOperationException("La respuesta de FastAPI no se pudo deserializar.");
			}

			return fastApiResponse.Opinion;
		}
	}
}
