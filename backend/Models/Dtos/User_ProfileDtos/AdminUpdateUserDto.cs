namespace backend.Models.Dtos.User_ProfileDtos
{
    /// <summary>
    /// Campos que un admin puede modificar de otro usuario. Los nulos no se modifican.
    /// </summary>
    public record AdminUpdateUserDto(string? Name, string? LastName, int? Age, string? State, string? City, string? Role);
}
