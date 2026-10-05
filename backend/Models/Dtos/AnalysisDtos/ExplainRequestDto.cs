using System.Text.Json;

namespace backend.Models.Dtos.AnalysisDtos
{
    public class ExplainRequestDto
    {
        /// <summary>Resumen agregado calculado en el navegador (nunca filas ni el archivo).</summary>
        public JsonElement Summary { get; set; }
    }

    public class CompareRequestDto
    {
        /// <summary>Comparacion de dos analisis ya calculada en el navegador (solo agregados).</summary>
        public JsonElement Comparison { get; set; }
    }

    public class ExplanationDto
    {
        public string Explanation { get; set; } = string.Empty;
        public string Model { get; set; } = string.Empty;
        /// <summary>true si se reutilizo una explicacion previa del mismo resumen (no se llamo a Gemini).</summary>
        public bool Cached { get; set; }
    }
}
