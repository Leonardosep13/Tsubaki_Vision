using backend.Models.Dtos.ChatDtos;

namespace backend.Services
{
    public interface IChatService
    {
        /// <summary>
        /// Envía el mensaje del usuario al chatbot del servicio models y devuelve la respuesta.
        /// </summary>
        Task<ChatResponseDto> ChatAsync(ChatRequestDto request, string userRole, CancellationToken cancellationToken = default);
    }
}
