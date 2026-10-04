namespace backend.Models.Dtos.PredictionDtos
{
    public class PredictionHistoryItemDto
    {
        public int PredictionId { get; set; }
        public string SkinDisease { get; set; } = string.Empty;
        public string AiFeedback { get; set; } = string.Empty;
        public decimal PercentDangerLevel { get; set; }
        public string ImageUrl { get; set; } = string.Empty;
        public string Zone { get; set; } = string.Empty;
        public string Symptoms { get; set; } = string.Empty;
        public string State { get; set; } = string.Empty;
        public string City { get; set; } = string.Empty;
        public string AdditionalInfo { get; set; } = string.Empty;
        public int Age { get; set; }
        public bool? IsCorrect { get; set; }
        public DateTime CreatedAt { get; set; }
    }
}
