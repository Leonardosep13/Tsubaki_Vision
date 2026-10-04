using Microsoft.AspNetCore.Http;

namespace backend.Models.Dtos.PredictionDtos
{
    public class SavePredictionRequestDto
    {
        public IFormFile? File { get; set; }
        public string? Zone { get; set; }
        public string? Symptoms { get; set; }
        public int? Age { get; set; }
        public string? State { get; set; }
        public string? City { get; set; }
        public string? AdditionalInfo { get; set; }
        // Id devuelto por /predict; el resultado de la IA se toma del servidor, no del cliente.
        public Guid PredictionDraftId { get; set; }
    }
}
