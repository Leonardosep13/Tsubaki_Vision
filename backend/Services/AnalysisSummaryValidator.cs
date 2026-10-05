using System.Text.Json;
using System.Text.RegularExpressions;

namespace backend.Services
{
    /// <summary>
    /// Valida el resumen agregado que el navegador envia para pedir una explicacion a Gemini.
    /// El resumen se calcula a partir de un archivo que el usuario carga (y que puede editarse), asi que
    /// todo texto que contenga debe pertenecer a catalogos conocidos: de ese modo solo llegan a Gemini
    /// numeros y etiquetas del sistema, y no se puede inyectar texto arbitrario en el prompt.
    /// </summary>
    public sealed partial class AnalysisSummaryValidator
    {
        public const int MaxBytes = 64 * 1024;

        private const int MaxDepth = 8;
        private const int MaxNodes = 5000;
        private const int MaxArrayLength = 500;
        private const int MaxStringLength = 80;

        public static readonly string[] Templates = { "geographic", "timeseries", "symptoms", "quality", "ageprofile" };

        private static readonly HashSet<string> FixedLabels = new(StringComparer.Ordinal)
        {
            "Acne", "CarcinomasEpidermicos", "Lunar", "Melanoma", "Sarna", "FueraDeAlcance", "Otro",
            "real", "testing", "unknown", "week", "month",
            "reviewed", "unreviewed", "confirmed", "refuted",
            "0-17", "18-29", "30-44", "45-59", "60+",
            "geographic", "timeseries", "symptoms", "quality", "ageprofile",
            // Sin dato de edad / de confianza y rangos de confianza de la CNN (en %).
            "N/D", "0-49", "50-69", "70-89", "90-100",
        };

        private static readonly HashSet<string> SymptomLabels = new(SymptomCatalog.All, StringComparer.Ordinal);

        private readonly IMexicoLocationService _locations;

        public AnalysisSummaryValidator(IMexicoLocationService locations)
        {
            _locations = locations;
        }

        /// <summary>Devuelve null si el resumen es valido; si no, un mensaje (sin repetir el valor ofensivo).</summary>
        public string? Validate(JsonElement summary)
        {
            if (summary.ValueKind != JsonValueKind.Object)
                return "El resumen debe ser un objeto JSON.";

            if (summary.GetRawText().Length > MaxBytes)
                return "El resumen supera el tamano maximo permitido.";

            if (!summary.TryGetProperty("template", out JsonElement template)
                || template.ValueKind != JsonValueKind.String
                || !Templates.Contains(template.GetString()))
                return "La plantilla del resumen no es valida.";

            int nodes = 0;
            return Walk(summary, "summary", 0, ref nodes);
        }

        /// <summary>
        /// Valida la comparacion de dos analisis: mismas reglas que el resumen y ademas debe traer los bloques
        /// "a", "b" y "comparability" (objetos).
        /// </summary>
        public string? ValidateComparison(JsonElement comparison)
        {
            string? error = Validate(comparison);
            if (error is not null)
                return error;

            foreach (string block in new[] { "a", "b", "comparability" })
            {
                if (!comparison.TryGetProperty(block, out JsonElement value) || value.ValueKind != JsonValueKind.Object)
                    return $"La comparacion debe incluir el bloque '{block}'.";
            }

            return null;
        }

        private string? Walk(JsonElement element, string path, int depth, ref int nodes)
        {
            if (++nodes > MaxNodes)
                return "El resumen es demasiado grande.";
            if (depth > MaxDepth)
                return "El resumen tiene demasiados niveles de anidacion.";

            switch (element.ValueKind)
            {
                case JsonValueKind.Object:
                    foreach (JsonProperty property in element.EnumerateObject())
                    {
                        if (!KeyPattern().IsMatch(property.Name))
                            return $"El resumen contiene un nombre de campo no permitido en '{path}'.";

                        string? error = Walk(property.Value, $"{path}.{property.Name}", depth + 1, ref nodes);
                        if (error is not null)
                            return error;
                    }
                    return null;

                case JsonValueKind.Array:
                    if (element.GetArrayLength() > MaxArrayLength)
                        return $"El resumen contiene una lista demasiado larga en '{path}'.";

                    int index = 0;
                    foreach (JsonElement item in element.EnumerateArray())
                    {
                        string? error = Walk(item, $"{path}[{index++}]", depth + 1, ref nodes);
                        if (error is not null)
                            return error;
                    }
                    return null;

                case JsonValueKind.String:
                    return IsAllowedLabel(element.GetString()!)
                        ? null
                        : $"El resumen contiene un valor que no pertenece a los catalogos del sistema en '{path}'.";

                case JsonValueKind.Number:
                case JsonValueKind.True:
                case JsonValueKind.False:
                case JsonValueKind.Null:
                    return null;

                default:
                    return $"El resumen contiene un tipo de valor no permitido en '{path}'.";
            }
        }

        private bool IsAllowedLabel(string value)
        {
            // Vacio = sin dato (p. ej. registros sin ubicacion).
            if (value.Length == 0)
                return true;

            if (value.Length > MaxStringLength)
                return false;

            return FixedLabels.Contains(value)
                   || SymptomLabels.Contains(value)
                   || DatePattern().IsMatch(value)
                   || DateTimePattern().IsMatch(value)
                   || ZoneCatalog.TryNormalize(value, out string zone) && zone.Length > 0
                   || _locations.IsKnownState(value)
                   || _locations.IsKnownCity(value);
        }

        [GeneratedRegex("^[A-Za-z][A-Za-z0-9]{0,39}$")]
        private static partial Regex KeyPattern();

        [GeneratedRegex(@"^\d{4}-\d{2}(-\d{2})?$")]
        private static partial Regex DatePattern();

        [GeneratedRegex(@"^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?Z$")]
        private static partial Regex DateTimePattern();
    }
}
