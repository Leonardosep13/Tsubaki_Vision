namespace backend.Models.Dtos.PredictionsDtos
{
    public class PredictionDto
    {
        public int PredictionId { get; set; }
        public string SkinDisease { get; set; } = string.Empty;
        public string ImageUrl { get; set; } = string.Empty;
        public string AiFeedback { get; set; } = string.Empty;
        public decimal PercentDangerLevel { get; set; }
        public string Age { get; set; } = string.Empty;
        public string Zone { get; set; } = string.Empty;
        public string Syntoms { get; set; } = string.Empty;
        public string AddtionalInfo { get; set; } = string.Empty;
        public DateTime CreatedAt { get; set; }
        public int UserProfileId { get; set; }
    }
}
