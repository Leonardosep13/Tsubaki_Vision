using Microsoft.AspNetCore.Http;

namespace backend.Models.Dtos.PredictionDtos
{
    public class SavePredictionRequestDto
    {
        public IFormFile? File { get; set; }
        public string? Zone { get; set; }
        public string? Symptoms { get; set; }
        public int? Age { get; set; }
        public string? State { get; set; }
        public string? City { get; set; }
        public string? AdditionalInfo { get; set; }
        public string SkinDisease { get; set; } = string.Empty;
        public string AiFeedback { get; set; } = string.Empty;
        public decimal PercentDangerLevel { get; set; }
    }
}
