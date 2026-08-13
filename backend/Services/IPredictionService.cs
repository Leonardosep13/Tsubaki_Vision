using backend.Models.Dtos.PredictionDtos;

namespace backend.Services
{
    public interface IPredictionService
    {
        Task<PredictionDiagnosisDto> GetDiagnosisAsync(PredictionRequestDto request, CancellationToken cancellationToken = default);
    }
}