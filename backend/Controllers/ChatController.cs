using backend.Models.Dtos.ChatDtos;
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
        private readonly ILogger<ChatController> _logger;

        public ChatController(IChatService chatService, ILogger<ChatController> logger)
        {
            _chatService = chatService;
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

            // Leer el rol del usuario desde el JWT (claim "role" añadido por Supabase).
            // Si no existe, se trata como usuario regular.
            var userRole = User.FindFirstValue("role") ?? "user";
            // Normalizar: solo "admin" o "user"
            if (userRole != "admin") userRole = "user";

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
    }
}
