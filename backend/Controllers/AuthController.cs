using backend.Models.Dtos.User_ProfileDtos;
using backend.Services;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc;
using System.Security.Claims;

namespace backend.Controllers
{
    public record LoginRequest(string AccessToken);

    public record SyncProfileRequest(string? Name, string? LastName, string? ProfilePicture, int? Age);

    [ApiController]
    [Route("api/[controller]")]
    public class AuthController : ControllerBase
    {
        private readonly IUserProfileService _userProfileService;
        private readonly IWebHostEnvironment _env;

        public AuthController(IUserProfileService userProfileService, IWebHostEnvironment env)
        {
            _userProfileService = userProfileService;
            _env = env;
        }

        /// <summary>
        /// Recibe el token de Supabase y lo almacena en una cookie HTTP-only.
        /// </summary>
        [HttpPost("login")]
        public IActionResult Login([FromBody] LoginRequest request)
        {
            if (string.IsNullOrWhiteSpace(request.AccessToken))
                return BadRequest(new { message = "Token requerido." });

            Response.Cookies.Append("auth_token", request.AccessToken, new CookieOptions
            {
                HttpOnly = true,
                Secure = _env.IsProduction(),
                SameSite = SameSiteMode.Lax,
                Expires = DateTimeOffset.UtcNow.AddHours(1)
            });

            return Ok();
        }

        /// <summary>
        /// Elimina la cookie de autenticación.
        /// </summary>
        [HttpPost("logout")]
        public IActionResult Logout()
        {
            Response.Cookies.Delete("auth_token");
            return Ok();
        }

        /// <summary>
        /// Sincroniza el perfil del usuario autenticado con la tabla User_Profile.
        /// Crea el perfil si no existe; devuelve el existente si ya fue registrado.
        /// Lee el JWT de la cookie HTTP-only.
        /// </summary>
        [HttpPost("sync")]
        [Authorize(AuthenticationSchemes = JwtBearerDefaults.AuthenticationScheme)]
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
        [Authorize(AuthenticationSchemes = JwtBearerDefaults.AuthenticationScheme)]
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
        /// Sube (o reemplaza) la foto de perfil del usuario autenticado al bucket privado
        /// "profile-pictures" de Supabase Storage.
        /// </summary>
        [HttpPost("profile-picture")]
        [Authorize(AuthenticationSchemes = JwtBearerDefaults.AuthenticationScheme)]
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
