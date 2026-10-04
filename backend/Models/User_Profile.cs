using System;
using System.ComponentModel.DataAnnotations;

namespace backend.Models
{
    public class User_Profile : ITimestampedEntity
    {
        [Key]
        public required int UserProfileId { get; set; }
        public required string Email { get; set; } = string.Empty;
        public required string Name { get; set; } = string.Empty;
        public required string LastName { get; set; } = string.Empty;
        public required int Age { get; set; }
        public required string ProfilePicture { get; set; } = string.Empty;
        public required string Role { get; set; } = string.Empty;
        public required string State { get; set; } = string.Empty;
        public required string City { get; set; } = string.Empty;
        public required Guid AuthUserId { get; set; } 
        public required DateTime CreatedAt { get; set; } = DateTime.UtcNow;
        public required DateTime UpdatedAt { get; set; } = DateTime.UtcNow;

    }
}