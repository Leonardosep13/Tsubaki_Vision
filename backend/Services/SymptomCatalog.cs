namespace backend.Services
{
    /// <summary>
    /// Catalogo cerrado de sintomas permitidos. Debe mantenerse sincronizado con
    /// frontend/lib/symptoms.ts. Las etiquetas no pueden contener comas.
    /// </summary>
    public static class SymptomCatalog
    {
        public const string Separator = ", ";

        private static readonly string[] Symptoms =
        {
            // Acne
            "Granos o espinillas",
            "Puntos negros o blancos",
            "Pústulas con pus",
            "Nódulos o quistes dolorosos",
            "Piel grasosa",
            "Cicatrices o marcas de granos",
            // CarcinomasEpidermicos
            "Llaga que no cicatriza",
            "Bulto rojo o firme",
            "Lesión escamosa o con costra",
            "Superficie áspera o verrugosa",
            "Dolor o sensibilidad en la lesión",
            // Lunar
            "Mancha o lunar pigmentado",
            "Lunar elevado o abultado",
            "Lunar de aparición reciente",
            // Melanoma
            "Forma asimétrica",
            "Bordes irregulares",
            "Varios colores en la lesión",
            "Diámetro mayor a 6 mm",
            "Cambio de tamaño o color",
            "Sangrado o ulceración",
            // Sarna
            "Picazón intensa",
            "Picazón que empeora de noche",
            "Erupción de pequeños granitos",
            "Líneas o surcos en la piel",
            "Lesiones entre dedos o muñecas",
            "Contacto con personas con síntomas similares",
        };

        /// <summary>Etiquetas canonicas del catalogo (para consultas y validaciones).</summary>
        public static IReadOnlyList<string> All => Symptoms;

        private static readonly Dictionary<string, string> ByName =
            Symptoms.ToDictionary(s => s, StringComparer.OrdinalIgnoreCase);

        /// <summary>
        /// Valida una lista de sintomas separada por comas. Vacio es valido; si algun
        /// elemento no pertenece al catalogo devuelve false. La salida queda sin
        /// duplicados y con las etiquetas canonicas.
        /// </summary>
        public static bool TryNormalize(string? input, out string normalized)
        {
            normalized = string.Empty;
            if (string.IsNullOrWhiteSpace(input))
            {
                return true;
            }

            List<string> result = new();
            foreach (string part in input.Split(',', StringSplitOptions.TrimEntries | StringSplitOptions.RemoveEmptyEntries))
            {
                if (!ByName.TryGetValue(part, out string? canonical))
                {
                    return false;
                }

                if (!result.Contains(canonical))
                {
                    result.Add(canonical);
                }
            }

            normalized = string.Join(Separator, result);
            return true;
        }
    }
}
