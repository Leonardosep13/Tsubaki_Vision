using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc;

namespace backend.Controllers
{
    public record LoginRequest(string AccessToken);

    /// <summary>
    /// Responsable únicamente de la sesión de autenticación: intercambia el
    /// access_token de Supabase por una cookie HTTP-only y la elimina en logout.
    /// La gestión del perfil de usuario vive en <see cref="ProfileController"/>.
    /// </summary>
    [ApiController]
    [Route("api/[controller]")]
    public class AuthController : ControllerBase
    {
        private readonly IWebHostEnvironment _env;

        public AuthController(IWebHostEnvironment env)
        {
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
    }
}
