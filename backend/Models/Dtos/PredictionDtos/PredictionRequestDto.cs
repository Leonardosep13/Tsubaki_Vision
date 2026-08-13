using Microsoft.AspNetCore.Http;

namespace backend.Models.Dtos.PredictionDtos
{
    public class PredictionRequestDto
    {
        public required IFormFile File { get; set; }
        public required string Zone { get; set; } = string.Empty;
        public required string Symptoms { get; set; } = string.Empty;
        public required string AdditionalInfo { get; set; } = string.Empty;
    }
}
