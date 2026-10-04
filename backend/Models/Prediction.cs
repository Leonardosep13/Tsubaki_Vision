using System;
using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;

namespace backend.Models
{
    public class Prediction : ITimestampedEntity
    {
        [Key]
        public required int PredictionId { get; set; }
        public required string SkinDisease { get; set; } = string.Empty;
        public required string ImageUrl { get; set; } = string.Empty;
        public required string AiFeedback { get; set; } = string.Empty;
        [Column(TypeName = "decimal(5, 4)")]
        [Range(0.0, 1.0, ErrorMessage = "El valor debe estar estrictamente entre 0 y 1.")]
        public required decimal PercentDangerLevel { get; set; }
        // Salida de la CNN; null en registros anteriores a que se guardara.
        public string? PredictedClass { get; set; }
        [Column(TypeName = "decimal(5, 4)")]
        public decimal? Confidence { get; set; }
        public required string Zone { get; set; } = string.Empty;
        public required string State { get; set; } = string.Empty;
        public required string City { get; set; } = string.Empty;
        public required string Symptoms { get; set; } = string.Empty;
        public required string AdditionalInfo { get; set; } = string.Empty;
        public required int Age { get; set; }
        // null = aun sin revision profesional; true/false = opinion del profesional.
        public bool? IsCorrect { get; set; }
        public required DateTime CreatedAt { get; set; } = DateTime.UtcNow;
        public required DateTime UpdatedAt { get; set; } = DateTime.UtcNow;
        public required int UserProfileId { get; set; }
        [ForeignKey("UserProfileId")]
        public required User_Profile UserProfile { get; set; }
    }
}