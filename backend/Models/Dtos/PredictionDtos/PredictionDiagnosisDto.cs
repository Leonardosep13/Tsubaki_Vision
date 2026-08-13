namespace backend.Models.Dtos.PredictionDtos
{
    public class PredictionDiagnosisDto
    {
        public string SkinDisease { get; set; } = string.Empty;
        public string AiFeedback { get; set; } = string.Empty;
        public decimal PercentDangerLevel { get; set; }
    }
}
