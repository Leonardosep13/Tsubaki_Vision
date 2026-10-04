namespace backend.Services
{
    public interface IMexicoLocationService
    {
        /// <summary>
        /// Valida que el estado exista en México y que la ciudad (municipio) pertenezca a él.
        /// Ignora mayúsculas y acentos y devuelve los nombres oficiales.
        /// </summary>
        bool TryNormalize(string? state, string? city, out string normalizedState, out string normalizedCity);
    }
}
