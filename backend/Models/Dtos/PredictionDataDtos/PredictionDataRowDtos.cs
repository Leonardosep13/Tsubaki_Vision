namespace backend.Models.Dtos.PredictionDataDtos
{
    // Ninguna fila incluye datos personales: ni nombre, correo, foto, ids de usuario,
    // texto libre (AdditionalInfo, AiFeedback) ni la URL de la imagen.

    public class GeographicRowDto
    {
        public string State { get; set; } = string.Empty;
        public string City { get; set; } = string.Empty;
        public string Zone { get; set; } = string.Empty;
        public string SkinDisease { get; set; } = string.Empty;
        public int Cases { get; set; }
        public int Reviewed { get; set; }
        public int Confirmed { get; set; }
        public decimal AvgDanger { get; set; }
        public decimal MaxDanger { get; set; }
    }

    public class TimeSeriesRowDto
    {
        public DateOnly PeriodStart { get; set; }
        public string State { get; set; } = string.Empty;
        public string SkinDisease { get; set; } = string.Empty;
        public int Cases { get; set; }
        public int Reviewed { get; set; }
        public int Confirmed { get; set; }
        public decimal AvgDanger { get; set; }
        public decimal MaxDanger { get; set; }
        public decimal P95Danger { get; set; }
    }

    public class AssociationRowDto
    {
        public int CaseId { get; set; }
        public string? AgeGroup { get; set; }
        public string Zone { get; set; } = string.Empty;
        public string SkinDisease { get; set; } = string.Empty;
        public IReadOnlyList<string> Symptoms { get; set; } = Array.Empty<string>();
    }

    public class ClusteringRowDto
    {
        public int CaseId { get; set; }
        public int? Age { get; set; }
        public string State { get; set; } = string.Empty;
        public string City { get; set; } = string.Empty;
        public string Zone { get; set; } = string.Empty;
        public string SkinDisease { get; set; } = string.Empty;
        public decimal PercentDangerLevel { get; set; }
        public decimal? Confidence { get; set; }
        public bool? IsCorrect { get; set; }
    }
}
