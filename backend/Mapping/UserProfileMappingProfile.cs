using AutoMapper;
using backend.Models;
using backend.Models.Dtos.User_ProfileDtos;

namespace backend.Mapping
{
    public class UserProfileMappingProfile : Profile
    {
        public UserProfileMappingProfile()
        {
            CreateMap<User_Profile, UserProfileDto>();
        }
    }
}
