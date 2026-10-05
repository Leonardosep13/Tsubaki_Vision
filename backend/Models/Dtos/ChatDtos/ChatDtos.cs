namespace backend.Models.Dtos.ChatDtos
{
    public class ChatTurnDto
    {
        public required string Role { get; set; }  // "user" | "model"
        public required string Text { get; set; }
    }

    public class ChatRequestDto
    {
        public required string Message { get; set; }
        public List<ChatTurnDto> History { get; set; } = [];
    }

    public class ChatResponseDto
    {
        public required string Reply { get; set; }
    }
}
