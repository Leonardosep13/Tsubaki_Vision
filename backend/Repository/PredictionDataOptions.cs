using System.Text.RegularExpressions;

namespace backend.Repository
{
    /// <summary>
    /// Permite que las consultas de analisis lean una copia de la tabla Predictions con
    /// prefijo (p. ej. TESTING_Predictions) para pruebas de volumen y latencia. Vacio = tabla real.
    /// Solo afecta a las consultas de datos; autenticacion y usuarios siguen usando las tablas reales.
    /// </summary>
    public sealed partial class PredictionDataOptions
    {
        public PredictionDataOptions(string? tablePrefix)
        {
            string prefix = tablePrefix?.Trim() ?? string.Empty;

            // El nombre se concatena en SQL (no se puede parametrizar), asi que se restringe.
            if (!ValidPrefix().IsMatch(prefix))
            {
                throw new InvalidOperationException("PREDICTION_DATA_TABLE_PREFIX solo admite letras, numeros y guion bajo (maximo 40).");
            }

            TablePrefix = prefix;
        }

        public string TablePrefix { get; }

        public bool IsOverridden => TablePrefix.Length > 0;

        public string PredictionsTable => TablePrefix + "Predictions";

        [GeneratedRegex("^[A-Za-z0-9_]{0,40}$")]
        private static partial Regex ValidPrefix();
    }
}
