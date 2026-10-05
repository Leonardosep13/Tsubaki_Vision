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

    /// <summary>Un par sintoma-enfermedad: cuantas predicciones de esa enfermedad reportaron ese sintoma.</summary>
    public class SymptomRowDto
    {
        public string Symptom { get; set; } = string.Empty;
        public string SkinDisease { get; set; } = string.Empty;
        /// <summary>Predicciones de esta enfermedad que reportaron este sintoma.</summary>
        public int Cases { get; set; }
        /// <summary>Predicciones (de cualquier enfermedad) que reportaron este sintoma.</summary>
        public int SymptomCases { get; set; }
        /// <summary>Predicciones de esta enfermedad (con o sin sintomas).</summary>
        public int DiseaseCases { get; set; }
        /// <summary>Todas las predicciones del alcance de la consulta (con o sin sintomas).</summary>
        public int TotalCases { get; set; }
    }

    /// <summary>Calidad del modelo por periodo, enfermedad y rango de confianza de la CNN.</summary>
    public class QualityRowDto
    {
        public DateOnly PeriodStart { get; set; }
        public string SkinDisease { get; set; } = string.Empty;
        /// <summary>0-49, 50-69, 70-89, 90-100 (porcentaje) o N/D si no hay dato de la CNN.</summary>
        public string ConfidenceBin { get; set; } = string.Empty;
        public int Cases { get; set; }
        /// <summary>Casos con la clase de la CNN guardada.</summary>
        public int WithCnn { get; set; }
        /// <summary>Casos en que la clase de la CNN coincide con la enfermedad final.</summary>
        public int CnnAgrees { get; set; }
        public int Reviewed { get; set; }
        public int Confirmed { get; set; }
    }

    /// <summary>Perfil por rango de edad y enfermedad.</summary>
    public class AgeProfileRowDto
    {
        public string AgeGroup { get; set; } = string.Empty;
        public string SkinDisease { get; set; } = string.Empty;
        public int Cases { get; set; }
        public decimal AvgDanger { get; set; }
        /// <summary>Casos con riesgo alto (PercentDangerLevel >= 0.66, igual que frontend/lib/risk-level.ts).</summary>
        public int HighRiskCases { get; set; }
        public int Reviewed { get; set; }
        public int Confirmed { get; set; }
    }
}
