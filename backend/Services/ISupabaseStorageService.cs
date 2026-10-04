using Microsoft.AspNetCore.Http;

namespace backend.Services
{
    /// <summary>
    /// Encapsula la subida y firma de URLs de objetos en los buckets privados
    /// "profile-pictures" y "predictions" de Supabase Storage.
    /// </summary>
    public interface ISupabaseStorageService
    {
        /// <summary>
        /// Sube una foto de perfil al bucket privado y devuelve la ruta del objeto guardado.
        /// </summary>
        Task<string> UploadProfilePictureAsync(Guid authUserId, IFormFile file);

        /// <summary>
        /// Genera una URL firmada temporal para acceder a una foto de perfil del bucket privado.
        /// </summary>
        Task<string?> GetProfilePictureSignedUrlAsync(string objectPath, int expiresInSeconds = 3600);

        /// <summary>
        /// Sube la imagen analizada de una predicción al bucket privado "predictions"
        /// y devuelve la ruta del objeto guardado.
        /// </summary>
        Task<string> UploadPredictionImageAsync(int userProfileId, IFormFile file);

        /// <summary>
        /// Genera una URL firmada temporal para acceder a la imagen de una predicción.
        /// </summary>
        Task<string?> GetPredictionImageSignedUrlAsync(string objectPath, int expiresInSeconds = 3600);

        /// <summary>
        /// Elimina la imagen de una predicción del bucket privado "predictions".
        /// </summary>
        Task DeletePredictionImageAsync(string objectPath);

        /// <summary>
        /// Elimina una foto de perfil del bucket privado "profile-pictures" (best-effort).
        /// </summary>
        Task DeleteProfilePictureAsync(string objectPath);

        /// <summary>
        /// Elimina la cuenta de Supabase Auth (impide volver a iniciar sesión).
        /// Si la cuenta ya no existe se considera correcto.
        /// </summary>
        Task DeleteAuthUserAsync(Guid authUserId);
    }
}

