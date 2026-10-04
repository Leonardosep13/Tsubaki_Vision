using System.Net.Http.Headers;
using System.Security.Cryptography;
using System.Net.Http.Json;
using AutoMapper;
using backend.Models;
using backend.Models.Dtos.PredictionDtos;
using backend.Repository;

namespace backend.Services
{
	public class PredictionService : IPredictionService
	{
		private readonly HttpClient _httpClient;
		private readonly string _fastApiBaseUrl;
		private readonly IPredictionRepository _predictionRepository;
		private readonly ISupabaseStorageService _storageService;
		private readonly IMapper _mapper;
		private readonly IPredictionDraftCache _predictionDraftCache;

		public PredictionService(
			HttpClient httpClient,
			IConfiguration configuration,
			IPredictionRepository predictionRepository,
			ISupabaseStorageService storageService,
			IMapper mapper,
			IPredictionDraftCache predictionDraftCache)
		{
			_httpClient = httpClient;
			_fastApiBaseUrl = configuration["FastApi:BaseUrl"]
							  ?? Environment.GetEnvironmentVariable("FASTAPI_BASE_URL")
							  ?? "http://localhost:8000";
			_predictionRepository = predictionRepository;
			_storageService = storageService;
			_mapper = mapper;
			_predictionDraftCache = predictionDraftCache;
		}

		public async Task<PredictionResultDto> PredictAsync(int userProfileId, PredictionRequestDto request, CancellationToken cancellationToken = default)
		{
			string imageHash = await ComputeImageHashAsync(request.File!, cancellationToken);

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

			PredictionOpinionDto opinion = fastApiResponse.Opinion;
			Guid draftId = _predictionDraftCache.Store(new StoredPredictionDraft(
				userProfileId,
				imageHash,
				opinion.SkinDisease,
				opinion.AiFeedback,
				opinion.PercentDangerLevel,
				fastApiResponse.PredictedClass,
				fastApiResponse.Confidence));

			return new PredictionResultDto
			{
				PredictionDraftId = draftId,
				SkinDisease = opinion.SkinDisease,
				AiFeedback = opinion.AiFeedback,
				PercentDangerLevel = opinion.PercentDangerLevel
			};
		}

		private static async Task<string> ComputeImageHashAsync(IFormFile file, CancellationToken cancellationToken)
		{
			await using Stream stream = file.OpenReadStream();
			return Convert.ToHexString(await SHA256.HashDataAsync(stream, cancellationToken));
		}

		public async Task<PredictionHistoryItemDto> SavePredictionAsync(int userProfileId, SavePredictionRequestDto request, CancellationToken cancellationToken = default)
		{
			StoredPredictionDraft draft = _predictionDraftCache.Get(userProfileId, request.PredictionDraftId)
				?? throw new PredictionDraftNotFoundException("La prediccion expiro o no existe. Vuelve a analizar la imagen.");

			if (await ComputeImageHashAsync(request.File!, cancellationToken) != draft.ImageSha256)
			{
				throw new PredictionDraftNotFoundException("La imagen no corresponde a la prediccion. Vuelve a analizar la imagen.");
			}

			string objectPath = await _storageService.UploadPredictionImageAsync(userProfileId, request.File!);

			Prediction prediction = new()
			{
				PredictionId = 0,
				SkinDisease = draft.SkinDisease,
				ImageUrl = objectPath,
				AiFeedback = draft.AiFeedback,
				PercentDangerLevel = draft.PercentDangerLevel,
				PredictedClass = draft.PredictedClass,
				Confidence = draft.Confidence,
				Zone = request.Zone ?? string.Empty,
				State = request.State ?? string.Empty,
				City = request.City ?? string.Empty,
				Symptoms = request.Symptoms ?? string.Empty,
				AdditionalInfo = request.AdditionalInfo ?? string.Empty,
				Age = request.Age ?? 0,
				CreatedAt = DateTime.UtcNow,
				UpdatedAt = DateTime.UtcNow,
				UserProfileId = userProfileId,
				UserProfile = null!
			};

			await _predictionRepository.CreateAsync(prediction);
			_predictionDraftCache.Remove(request.PredictionDraftId);

			PredictionHistoryItemDto historyItem = _mapper.Map<PredictionHistoryItemDto>(prediction);
			historyItem.ImageUrl = await _storageService.GetPredictionImageSignedUrlAsync(objectPath) ?? string.Empty;

			return historyItem;
		}

		public async Task<IEnumerable<PredictionHistoryItemDto>> GetHistoryAsync(int userProfileId, PredictionFilterDto? filter = null, CancellationToken cancellationToken = default)
		{
			IEnumerable<Prediction> predictions = await _predictionRepository.GetFilteredByUserProfileIdAsync(userProfileId, filter ?? new PredictionFilterDto());

			List<PredictionHistoryItemDto> history = predictions
				.Select(p => _mapper.Map<PredictionHistoryItemDto>(p))
				.ToList();

			foreach (PredictionHistoryItemDto item in history)
			{
				item.ImageUrl = await _storageService.GetPredictionImageSignedUrlAsync(item.ImageUrl)
								 ?? string.Empty;
			}

			return history;
		}

		public async Task UpdateReviewAsync(int userProfileId, int predictionId, bool? isCorrect, CancellationToken cancellationToken = default)
		{
			Prediction? prediction = await _predictionRepository.GetByIdAsync(predictionId);
			if (prediction is null)
			{
				throw new KeyNotFoundException("La prediccion no existe.");
			}

			if (prediction.UserProfileId != userProfileId)
			{
				throw new UnauthorizedAccessException("No tienes permiso para modificar esta prediccion.");
			}

			prediction.IsCorrect = isCorrect;
			await _predictionRepository.UpdateAsync(prediction);
		}

		public async Task DeletePredictionAsync(int userProfileId, int predictionId, CancellationToken cancellationToken = default)
		{
			Prediction? prediction = await _predictionRepository.GetByIdAsync(predictionId);
			if (prediction is null)
			{
				throw new KeyNotFoundException("La prediccion no existe.");
			}

			if (prediction.UserProfileId != userProfileId)
			{
				throw new UnauthorizedAccessException("No tienes permiso para eliminar esta prediccion.");
			}

			await _storageService.DeletePredictionImageAsync(prediction.ImageUrl);
			await _predictionRepository.DeleteAsync(predictionId);
		}
	}
}

