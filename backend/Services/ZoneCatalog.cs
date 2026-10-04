namespace backend.Services
{
    /// <summary>
    /// Zonas de la piel permitidas. Debe mantenerse sincronizado con
    /// SKIN_ZONE_OPTIONS en frontend/app/components/analysis-form-card.tsx.
    /// </summary>
    public static class ZoneCatalog
    {
        private static readonly string[] Zones = { "rostro", "cuello", "torso", "brazos", "piernas", "otra" };

        /// <summary>Vacio es valido; cualquier otro valor debe pertenecer al catalogo.</summary>
        public static bool TryNormalize(string? input, out string normalized)
        {
            normalized = string.Empty;
            if (string.IsNullOrWhiteSpace(input))
            {
                return true;
            }

            string? match = Zones.FirstOrDefault(z => z.Equals(input.Trim(), StringComparison.OrdinalIgnoreCase));
            if (match is null)
            {
                return false;
            }

            normalized = match;
            return true;
        }
    }
}
