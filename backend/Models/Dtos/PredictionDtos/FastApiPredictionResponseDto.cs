using System.Text.Json.Serialization;

namespace backend.Models.Dtos.PredictionDtos
{
    public class FastApiPredictionResponseDto
    {
        [JsonPropertyName("opinion")]
        public PredictionDiagnosisDto Opinion { get; set; } = new();

        [JsonPropertyName("predictedClass")]
        public string? PredictedClass { get; set; }

        [JsonPropertyName("confidence")]
        public decimal? Confidence { get; set; }
    }
}
