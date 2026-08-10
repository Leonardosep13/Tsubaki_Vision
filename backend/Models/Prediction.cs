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
        [Column(TypeName = "jsonb")]
        public required string AiFeedback { get; set; } = string.Empty;
        [Column(TypeName = "decimal(5, 4)")]
        [Range(0.0, 1.0, ErrorMessage = "El valor debe estar estrictamente entre 0 y 1.")]
        public required decimal PercentDangerLevel { get; set; }
        public required string Age { get; set; } = string.Empty;
        public required string Zone { get; set; } = string.Empty;
        public required string Syntoms { get; set; } = string.Empty;
        public required string AddtionalInfo { get; set; } = string.Empty;
        public required DateTime CreatedAt { get; set; } = DateTime.UtcNow;
        public required DateTime UpdatedAt { get; set; } = DateTime.UtcNow;
        public required int UserProfileId { get; set; }
        [ForeignKey("UserProfileId")]
        public required User_Profile UserProfile { get; set; }
    }
}