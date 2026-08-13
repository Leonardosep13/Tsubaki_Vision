using Microsoft.AspNetCore.Http;

namespace backend.Services
{
    /// <summary>
    /// Encapsula la subida y firma de URLs de objetos en el bucket privado
    /// "profile-pictures" de Supabase Storage. No involucra el bucket "predictions".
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
    }
}
