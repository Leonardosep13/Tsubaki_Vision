using AutoMapper;
using backend.Models;
using backend.Models.Dtos.PredictionsDtos;
using backend.Models.Dtos.User_ProfileDtos;

namespace backend.Mapping
{
    public class PredictionMappingProfile : Profile
    {
        public PredictionMappingProfile()
        {
            CreateMap<Prediction, PredictionDto>();
        }
    }
}
