using System.Globalization;
using System.Text;
using System.Text.Json;

namespace backend.Services
{
    /// <summary>
    /// Catálogo de estados y municipios de México (INEGI) cargado de Data/mexico-locations.json.
    /// Debe mantenerse sincronizado con frontend/lib/mexico-locations.json.
    /// </summary>
    public class MexicoLocationService : IMexicoLocationService
    {
        private readonly Dictionary<string, (string Name, Dictionary<string, string> Cities)> _states;
        private readonly HashSet<string> _allCities;

        public MexicoLocationService()
        {
            string path = Path.Combine(AppContext.BaseDirectory, "Data", "mexico-locations.json");
            Dictionary<string, string[]> raw = JsonSerializer.Deserialize<Dictionary<string, string[]>>(File.ReadAllText(path))
                ?? throw new InvalidOperationException("No se pudo cargar el catalogo de estados y ciudades.");

            _states = raw.ToDictionary(
                s => Normalize(s.Key),
                s => (s.Key, s.Value.GroupBy(Normalize).ToDictionary(g => g.Key, g => g.First())));

            _allCities = _states.Values.SelectMany(s => s.Cities.Keys).ToHashSet();
        }

        public bool IsKnownState(string value) => _states.ContainsKey(Normalize(value));

        public bool IsKnownCity(string value) => _allCities.Contains(Normalize(value));

        public bool TryNormalize(string? state, string? city, out string normalizedState, out string normalizedCity)
        {
            normalizedState = string.Empty;
            normalizedCity = string.Empty;

            if (string.IsNullOrWhiteSpace(state) || string.IsNullOrWhiteSpace(city))
                return false;

            if (!_states.TryGetValue(Normalize(state), out var entry)
                || !entry.Cities.TryGetValue(Normalize(city), out string? cityName))
                return false;

            normalizedState = entry.Name;
            normalizedCity = cityName;
            return true;
        }

        private static string Normalize(string value)
        {
            string decomposed = value.Trim().ToLowerInvariant().Normalize(NormalizationForm.FormD);
            StringBuilder sb = new(decomposed.Length);
            foreach (char c in decomposed)
            {
                if (CharUnicodeInfo.GetUnicodeCategory(c) != UnicodeCategory.NonSpacingMark)
                    sb.Append(c);
            }
            return string.Join(' ', sb.ToString().Split(' ', StringSplitOptions.RemoveEmptyEntries));
        }
    }
}
