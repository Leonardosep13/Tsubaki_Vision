namespace backend.Models.Dtos.User_ProfileDtos
{
    public class Create_Profile_Dto
    {
        public string? Email { get; set; }
        public string? Name { get; set; }
        public string? LastName { get; set; }
        public int? Age { get; set; }
        public string? ProfilePicture { get; set; }
        public string? Role { get; set; }
    }
}
