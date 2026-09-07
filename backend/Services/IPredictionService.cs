using backend.Models.Dtos.PredictionDtos;

namespace backend.Services
{
    public interface IPredictionService
    {
        Task<PredictionDiagnosisDto> GetDiagnosisAsync(int userProfileId, PredictionRequestDto request, CancellationToken cancellationToken = default);

        Task<IEnumerable<PredictionHistoryItemDto>> GetHistoryAsync(int userProfileId, CancellationToken cancellationToken = default);
    }
}