using AutoMapper;
using backend.Models;
using backend.Models.Dtos.PredictionDtos;
using backend.Models.Dtos.User_ProfileDtos;

namespace backend.Mapping
{
    public class PredictionMappingProfile : Profile
    {
        public PredictionMappingProfile()
        {
            CreateMap<Prediction, PredictionDiagnosisDto>();
            CreateMap<Prediction, PredictionHistoryItemDto>();
        }
    }
}
