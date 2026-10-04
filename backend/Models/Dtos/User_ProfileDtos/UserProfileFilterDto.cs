namespace backend.Models.Dtos.User_ProfileDtos
{
    /// <summary>
    /// Filtros y paginación opcionales para GET /api/auth/all-users.
    /// </summary>
    public class UserProfileFilterDto
    {
        public const int MaxPageSize = 50;

        public string? Search { get; set; }
        public string? Role { get; set; }
        public string? State { get; set; }
        public int Page { get; set; } = 1;
        public int PageSize { get; set; } = 10;
    }
}
