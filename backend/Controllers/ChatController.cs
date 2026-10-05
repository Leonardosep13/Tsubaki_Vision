using backend.Models.Dtos.ChatDtos;
using backend.Models.Dtos.User_ProfileDtos;
using backend.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using System.Security.Claims;

namespace backend.Controllers
{
    [ApiController]
    [Route("api/chat")]
    [Authorize]
    public class ChatController : ControllerBase
    {
        private readonly IChatService _chatService;
        private readonly IUserProfileService _userProfileService;
        private readonly ILogger<ChatController> _logger;

        public ChatController(IChatService chatService, IUserProfileService userProfileService, ILogger<ChatController> logger)
        {
            _chatService = chatService;
            _userProfileService = userProfileService;
            _logger = logger;
        }

        /// <summary>
        /// Envía un mensaje al asistente virtual de Tsubaki Vision.
        /// El historial de conversación se mantiene en el cliente y se reenvía en cada petición.
        /// </summary>
        [HttpPost]
        [EnableRateLimiting("chat")]
        public async Task<IActionResult> Chat(
            [FromBody] ChatRequestDto request,
            CancellationToken cancellationToken)
        {
            if (string.IsNullOrWhiteSpace(request.Message))
                return BadRequest(new { message = "El mensaje no puede estar vacío." });

            if (request.Message.Length > 2000)
                return BadRequest(new { message = "El mensaje no puede superar los 2000 caracteres." });

            // Limitar el historial que se reenvía a FastAPI para no exceder el contexto de Gemini.
            if (request.History.Count > 50)
                return BadRequest(new { message = "El historial no puede superar los 50 turnos." });

            // El rol sale de la base de datos (UserProfiles.Role), igual que en los demás endpoints de
            // administración. El claim "role" del JWT de Supabase vale "authenticated", no "admin", así que no
            // sirve. Sin perfil sincronizado se trata como usuario regular.
            var userRole = await GetUserRoleAsync();

            try
            {
                var result = await _chatService.ChatAsync(request, userRole, cancellationToken);
                return Ok(result);
            }
            catch (InvalidOperationException ex)
            {
                _logger.LogWarning(ex, "Error al procesar solicitud de chatbot.");
                return StatusCode(503, new { message = ex.Message });
            }
        }

        /// <summary>"admin" solo si el perfil del usuario autenticado tiene ese rol en la base de datos; si no, "user".</summary>
        private async Task<string> GetUserRoleAsync()
        {
            string? sub = User.FindFirstValue(ClaimTypes.NameIdentifier) ?? User.FindFirstValue("sub");
            if (!Guid.TryParse(sub, out Guid authUserId))
                return "user";

            UserProfileDto? profile = await _userProfileService.GetProfileByAuthUserIdAsync(authUserId);
            return profile?.Role == "admin" ? "admin" : "user";
        }
    }
}
