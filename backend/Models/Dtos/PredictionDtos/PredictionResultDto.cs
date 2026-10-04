namespace backend.Models.Dtos.PredictionDtos
{
    /// <summary>Respuesta de /predict al cliente; PredictionDraftId se usa despues para guardar.</summary>
    public class PredictionResultDto
    {
        public Guid PredictionDraftId { get; set; }
        public string SkinDisease { get; set; } = string.Empty;
        public string AiFeedback { get; set; } = string.Empty;
        public decimal PercentDangerLevel { get; set; }
    }
}
