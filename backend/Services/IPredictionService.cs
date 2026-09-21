using backend.Models.Dtos.PredictionDtos;

namespace backend.Services
{
    public interface IPredictionService
    {
        Task<PredictionDiagnosisDto> GetDiagnosisAsync(int userProfileId, PredictionRequestDto request, CancellationToken cancellationToken = default);

        Task<PredictionHistoryItemDto> SavePredictionAsync(int userProfileId, SavePredictionRequestDto request, CancellationToken cancellationToken = default);

        Task<IEnumerable<PredictionHistoryItemDto>> GetHistoryAsync(int userProfileId, CancellationToken cancellationToken = default);

        Task DeletePredictionAsync(int userProfileId, int predictionId, CancellationToken cancellationToken = default);
    }
}