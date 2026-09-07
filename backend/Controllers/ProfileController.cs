using backend.Models.Dtos.User_ProfileDtos;
using backend.Services;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using System.Security.Claims;

namespace backend.Controllers
{
    public record SyncProfileRequest(string? Name, string? LastName, string? ProfilePicture, int? Age);
    public record UpdateProfileRequest(string? Name, string? LastName, int? Age);

    /// <summary>
    /// Responsable de la gestión del perfil del usuario autenticado (creación,
    /// consulta y foto de perfil). Se expone bajo "api/auth" por compatibilidad
    /// con el frontend existente; la autenticación en sí vive en <see cref="AuthController"/>.
    /// </summary>
    [ApiController]
    [Route("api/auth")]
    [Authorize(AuthenticationSchemes = JwtBearerDefaults.AuthenticationScheme)]
    public class ProfileController : ControllerBase
    {
        private readonly IUserProfileService _userProfileService;

        public ProfileController(IUserProfileService userProfileService)
        {
            _userProfileService = userProfileService;
        }

        /// <summary>
        /// Sincroniza el perfil del usuario autenticado con la tabla User_Profile.
        /// Crea el perfil si no existe; devuelve el existente si ya fue registrado.
        /// Lee el JWT de la cookie HTTP-only.
        /// </summary>
        [HttpPost("sync")]
        public async Task<IActionResult> SyncProfile([FromBody] SyncProfileRequest? request)
        {
            Guid? authUserId = GetAuthUserId();
            if (authUserId is null)
                return Unauthorized();

            string? email = User.FindFirstValue(ClaimTypes.Email)
                            ?? User.FindFirstValue("email");
            if (string.IsNullOrEmpty(email))
                return Unauthorized(new { message = "Email no encontrado en el token." });

            UserProfileDto profile = await _userProfileService.GetOrCreateProfileAsync(
                authUserId.Value, email, request?.Name, request?.LastName, request?.ProfilePicture, request?.Age ?? 0);

            return Ok(profile);
        }

        /// <summary>
        /// Devuelve el perfil del usuario actualmente autenticado.
        /// </summary>
        [HttpGet("me")]
        public async Task<IActionResult> GetCurrentProfile()
        {
            Guid? authUserId = GetAuthUserId();
            if (authUserId is null)
                return Unauthorized();

            UserProfileDto? profile = await _userProfileService.GetProfileByAuthUserIdAsync(authUserId.Value);
            if (profile is null)
                return NotFound(new { message = "Perfil no encontrado. Llama a POST /api/auth/sync primero." });

            return Ok(profile);
        }

        /// <summary>
        /// Actualiza nombre, apellido y/o edad del perfil del usuario autenticado.
        /// </summary>
        [HttpPut("me")]
        public async Task<IActionResult> UpdateCurrentProfile([FromBody] UpdateProfileRequest request)
        {
            Guid? authUserId = GetAuthUserId();
            if (authUserId is null)
                return Unauthorized();

            UserProfileDto? profile = await _userProfileService.UpdateProfileAsync(
                authUserId.Value, request.Name, request.LastName, request.Age);
            if (profile is null)
                return NotFound(new { message = "Perfil no encontrado. Llama a POST /api/auth/sync primero." });

            return Ok(profile);
        }

        /// <summary>
        /// Sube (o reemplaza) la foto de perfil del usuario autenticado al bucket privado
        /// "profile-pictures" de Supabase Storage.
        /// </summary>
        [HttpPost("profile-picture")]
        [RequestSizeLimit(5 * 1024 * 1024)]
        public async Task<IActionResult> UploadProfilePicture(IFormFile file)
        {
            Guid? authUserId = GetAuthUserId();
            if (authUserId is null)
                return Unauthorized();

            if (file is null || file.Length == 0)
                return BadRequest(new { message = "Selecciona una imagen." });

            try
            {
                UserProfileDto? profile = await _userProfileService.UpdateProfilePictureAsync(authUserId.Value, file);
                if (profile is null)
                    return NotFound(new { message = "Perfil no encontrado. Llama a POST /api/auth/sync primero." });

                return Ok(profile);
            }
            catch (ArgumentException ex)
            {
                return BadRequest(new { message = ex.Message });
            }
        }

        private Guid? GetAuthUserId()
        {
            string? sub = User.FindFirstValue(ClaimTypes.NameIdentifier) ?? User.FindFirstValue("sub");
            return Guid.TryParse(sub, out Guid guid) ? guid : null;
        }
    }
}
