using backend.Models.Dtos.User_ProfileDtos;
using backend.Services;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using System.Security.Claims;

namespace backend.Controllers
{
    [ApiController]
    [Route("api/[controller]")]
    public class AuthController : ControllerBase
    {
        private readonly IUserProfileService _userProfileService;

        public AuthController(IUserProfileService userProfileService)
        {
            _userProfileService = userProfileService;
        }

        /// <summary>
        /// Sincroniza el perfil del usuario autenticado con la tabla User_Profile.
        /// Crea el perfil si no existe; devuelve el existente si ya fue registrado.
        /// Debe llamarse justo después del login en Supabase desde el frontend.
        /// </summary>
        [HttpPost("sync")]
        [Authorize(AuthenticationSchemes = JwtBearerDefaults.AuthenticationScheme)]
        public async Task<IActionResult> SyncProfile([FromBody] Create_Profile_Dto? dto)
        {
            var authUserId = GetAuthUserId();
            if (authUserId is null)
                return Unauthorized();

            var email = User.FindFirstValue("email") ?? string.Empty;

            var profile = await _userProfileService.GetOrCreateProfileAsync(
                authUserId.Value,
                email,
                dto?.Name,
                dto?.LastName,
                dto?.ProfilePicture
            );

            return Ok(profile);
        }

        /// <summary>
        /// Devuelve el perfil del usuario actualmente autenticado.
        /// </summary>
        [HttpGet("me")]
        [Authorize(AuthenticationSchemes = JwtBearerDefaults.AuthenticationScheme)]
        public async Task<IActionResult> GetCurrentProfile()
        {
            var authUserId = GetAuthUserId();
            if (authUserId is null)
                return Unauthorized();

            var profile = await _userProfileService.GetProfileByAuthUserIdAsync(authUserId.Value);
            if (profile is null)
                return NotFound(new { message = "Perfil no encontrado. Llama a POST /api/auth/sync primero." });

            return Ok(profile);
        }

        private Guid? GetAuthUserId()
        {
            var sub = User.FindFirstValue(ClaimTypes.NameIdentifier) ?? User.FindFirstValue("sub");
            return Guid.TryParse(sub, out var guid) ? guid : null;
        }
    }
}
