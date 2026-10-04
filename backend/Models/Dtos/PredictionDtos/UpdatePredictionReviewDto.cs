namespace backend.Models.Dtos.PredictionDtos
{
    public class UpdatePredictionReviewDto
    {
        // null revierte la prediccion a "sin revisar".
        public bool? IsCorrect { get; set; }
    }
}
