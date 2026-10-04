namespace backend.Models.Dtos.PredictionDtos
{
    /// <summary>Respuesta de /diagnosis al cliente; DiagnosisId se usa despues para guardar.</summary>
    public class PredictionDiagnosisResultDto
    {
        public Guid DiagnosisId { get; set; }
        public string SkinDisease { get; set; } = string.Empty;
        public string AiFeedback { get; set; } = string.Empty;
        public decimal PercentDangerLevel { get; set; }
    }
}
