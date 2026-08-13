using System.Text.Json.Serialization;

namespace backend.Models.Dtos.PredictionDtos
{
    public class FastApiPredictionResponseDto
    {
        [JsonPropertyName("opinion")]
        public PredictionDiagnosisDto Opinion { get; set; } = new();
    }
}
