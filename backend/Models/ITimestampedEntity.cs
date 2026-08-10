using System;

namespace backend.Models
{
    public interface ITimestampedEntity
    {
        DateTime UpdatedAt { get; set; }
    }
}
