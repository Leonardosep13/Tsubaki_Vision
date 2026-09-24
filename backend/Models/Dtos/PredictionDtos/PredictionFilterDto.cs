namespace backend.Models.Dtos.PredictionDtos
{
    /// <summary>
    /// Filtros opcionales para GET /api/predictions. Los umbrales de RiskLevel
    /// replican los de frontend/lib/risk-level.ts (low &lt;0.33, medium 0.33-0.66,
    /// high &gt;=0.66) — deben mantenerse sincronizados si cambian.
    /// </summary>
    public class PredictionFilterDto
    {
        public string? Zone { get; set; }
        public string? SkinDisease { get; set; }
        public string? RiskLevel { get; set; }
        public DateTime? DateFrom { get; set; }
        public DateTime? DateTo { get; set; }
    }
}
