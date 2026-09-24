using backend.Models;
using backend.Models.Dtos.PredictionDtos;
using System.Collections.Generic;
using System.Threading.Tasks;
namespace backend.Repository
{
    /// <summary>
    /// CRUD básico se hereda de IGenericRepository. Aquí solo va la consulta
    /// específica del dominio de Prediction.
    /// </summary>
    public interface IPredictionRepository : IGenericRepository<Prediction, int>
    {
        Task<IEnumerable<Prediction>> GetAllByUserProfileIdAsync(int userProfileId);

        Task<IEnumerable<Prediction>> GetFilteredByUserProfileIdAsync(int userProfileId, PredictionFilterDto filter);
    }
}