using backend.Models.Dtos.User_ProfileDtos;
using backend.Services;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using System.Security.Claims;

namespace backend.Controllers
{
    public record SyncProfileRequest(string? Name, string? LastName, string? ProfilePicture, int? Age, string? State, string? City);
    public record UpdateProfileRequest(string? Name, string? LastName, int? Age, string? State, string? City);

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
        private readonly IMexicoLocationService _locationService;
        private readonly ILogger<ProfileController> _logger;

        public ProfileController(IUserProfileService userProfileService, IMexicoLocationService locationService, ILogger<ProfileController> logger)
        {
            _userProfileService = userProfileService;
            _locationService = locationService;
            _logger = logger;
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

            if (!TryResolveLocation(request?.State, request?.City, out string? state, out string? city, out IActionResult? locationError))
                return locationError!;

            UserProfileDto profile = await _userProfileService.GetOrCreateProfileAsync(
                authUserId.Value, email, request?.Name, request?.LastName, request?.ProfilePicture, request?.Age ?? 0, state, city);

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

            if (!TryResolveLocation(request.State, request.City, out string? state, out string? city, out IActionResult? locationError))
                return locationError!;

            UserProfileDto? profile = await _userProfileService.UpdateProfileAsync(
                authUserId.Value, request.Name, request.LastName, request.Age, state, city);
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
                // Mensajes de validación controlados (tamaño/formato).
                return BadRequest(new { message = ex.Message });
            }
            catch (Exception ex) when (ex is InvalidOperationException or HttpRequestException)
            {
                _logger.LogError(ex, "Error al subir la foto de perfil.");
                return StatusCode(StatusCodes.Status502BadGateway, new { message = "No se pudo subir la imagen. Intenta de nuevo más tarde." });
            }
        }

        /// <summary>
        /// Lista paginada de usuarios con filtros opcionales (solo admin). El admin se
        /// identifica por el JWT, nunca por un parámetro del cliente.
        /// </summary>
        [HttpGet("all-users")]
        public async Task<IActionResult> GetAllUsersAdminAsync([FromQuery] UserProfileFilterDto filter)
        {
            (UserProfileDto? admin, IActionResult? error) = await RequireAdminAsync();
            if (admin is null)
                return error!;

            return Ok(await _userProfileService.SearchProfilesAsync(filter));
        }

        /// <summary>
        /// Modifica los datos de otro usuario (solo admin). Un admin no puede cambiar su propio rol.
        /// </summary>
        [HttpPut("users/{userProfileId:int}")]
        public async Task<IActionResult> AdminUpdateUserAsync(int userProfileId, [FromBody] AdminUpdateUserDto request)
        {
            (UserProfileDto? admin, IActionResult? error) = await RequireAdminAsync();
            if (admin is null)
                return error!;

            if (request.Age is < 0 or > 120)
                return BadRequest(new { message = "La edad debe estar entre 0 y 120." });

            string? role = request.Role?.Trim().ToLowerInvariant();
            if (!string.IsNullOrEmpty(role) && role != "user" && role != "admin")
                return BadRequest(new { message = "El rol debe ser 'user' o 'admin'." });

            if (!string.IsNullOrEmpty(role) && role != "admin" && admin.UserProfileId == userProfileId)
                return BadRequest(new { message = "No puedes quitarte tu propio rol de administrador." });

            if (!TryResolveLocation(request.State, request.City, out string? state, out string? city, out IActionResult? locationError))
                return locationError!;

            UserProfileDto? updated = await _userProfileService.AdminUpdateProfileAsync(
                userProfileId, request with { State = state, City = city, Role = role });
            if (updated is null)
                return NotFound(new { message = "Usuario no encontrado." });

            return Ok(updated);
        }

        /// <summary>
        /// Elimina a otro usuario, su cuenta de autenticación y sus datos (solo admin).
        /// </summary>
        [HttpDelete("users/{userProfileId:int}")]
        public async Task<IActionResult> AdminDeleteUserAsync(int userProfileId)
        {
            (UserProfileDto? admin, IActionResult? error) = await RequireAdminAsync();
            if (admin is null)
                return error!;

            if (admin.UserProfileId == userProfileId)
                return BadRequest(new { message = "No puedes eliminar tu propia cuenta." });

            try
            {
                if (!await _userProfileService.DeleteProfileAsync(userProfileId))
                    return NotFound(new { message = "Usuario no encontrado." });
            }
            catch (InvalidOperationException ex)
            {
                _logger.LogError(ex, "Error al eliminar el usuario {UserProfileId}.", userProfileId);
                return StatusCode(StatusCodes.Status502BadGateway, new { message = "No fue posible eliminar la cuenta. Intenta de nuevo más tarde." });
            }

            return NoContent();
        }

        private async Task<(UserProfileDto? Admin, IActionResult? Error)> RequireAdminAsync()
        {
            Guid? authUserId = GetAuthUserId();
            if (authUserId is null)
                return (null, Unauthorized());

            UserProfileDto? profile = await _userProfileService.GetProfileByAuthUserIdAsync(authUserId.Value);
            if (profile is null)
                return (null, Unauthorized());
            if (profile.Role != "admin")
                return (null, Forbid());

            return (profile, null);
        }

        /// <summary>
        /// Sin estado ni ciudad devuelve null en ambos (no se modifica nada); si se envía alguno,
        /// ambos deben existir en México y la ciudad debe pertenecer al estado.
        /// </summary>
        private bool TryResolveLocation(string? state, string? city, out string? normalizedState, out string? normalizedCity, out IActionResult? error)
        {
            normalizedState = null;
            normalizedCity = null;
            error = null;

            if (string.IsNullOrWhiteSpace(state) && string.IsNullOrWhiteSpace(city))
                return true;

            if (!_locationService.TryNormalize(state, city, out string validState, out string validCity))
            {
                error = BadRequest(new { message = "Selecciona un estado y una ciudad validos de Mexico." });
                return false;
            }

            normalizedState = validState;
            normalizedCity = validCity;
            return true;
        }

        private Guid? GetAuthUserId()
        {
            string? sub = User.FindFirstValue(ClaimTypes.NameIdentifier) ?? User.FindFirstValue("sub");
            return Guid.TryParse(sub, out Guid guid) ? guid : null;
        }
    }
}
