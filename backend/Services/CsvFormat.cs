using System.Globalization;

namespace backend.Services
{
    public static class CsvFormat
    {
        private static readonly char[] SpecialChars = { ',', '"', '\r', '\n' };

        public static string Line(IEnumerable<string?> cells) => string.Join(',', cells.Select(Escape));

        /// <summary>
        /// Escapa segun RFC 4180 y neutraliza la inyeccion de formulas: una celda de texto que
        /// empiece por = + - @ se interpretaria como formula al abrirla en Excel o Sheets.
        /// </summary>
        public static string Escape(string? value)
        {
            if (string.IsNullOrEmpty(value))
            {
                return string.Empty;
            }

            if (value[0] is '=' or '+' or '-' or '@' or '\t' or '\r')
            {
                value = "'" + value;
            }

            return value.IndexOfAny(SpecialChars) >= 0
                ? "\"" + value.Replace("\"", "\"\"") + "\""
                : value;
        }

        // Cultura invariante: el separador decimal siempre es punto, sin importar el servidor.
        public static string Num(decimal value) => value.ToString(CultureInfo.InvariantCulture);

        public static string Num(int value) => value.ToString(CultureInfo.InvariantCulture);

        public static string? Num(decimal? value) => value?.ToString(CultureInfo.InvariantCulture);

        public static string? Num(int? value) => value?.ToString(CultureInfo.InvariantCulture);

        public static string? Bool(bool? value) => value is null ? null : value.Value ? "true" : "false";
    }
}
