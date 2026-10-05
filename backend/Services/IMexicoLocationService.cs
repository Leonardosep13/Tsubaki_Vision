namespace backend.Services
{
    public interface IMexicoLocationService
    {
        /// <summary>
        /// Valida que el estado exista en México y que la ciudad (municipio) pertenezca a él.
        /// Ignora mayúsculas y acentos y devuelve los nombres oficiales.
        /// </summary>
        bool IsKnownState(string value);

        /// <summary>true si el municipio existe en alguno de los estados (ignora mayusculas y acentos).</summary>
        bool IsKnownCity(string value);

        bool TryNormalize(string? state, string? city, out string normalizedState, out string normalizedCity);
    }
}
