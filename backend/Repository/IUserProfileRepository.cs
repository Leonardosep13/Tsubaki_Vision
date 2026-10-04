using backend.Models;
using System;
using System.Threading.Tasks;
using System.Collections.Generic;
namespace backend.Repository
{
    /// <summary>
    /// CRUD básico se hereda de IGenericRepository. Aquí solo va la consulta
    /// específica del dominio de User_Profile.
    /// </summary>
    public interface IUserProfileRepository : IGenericRepository<User_Profile, int>
    {
        Task<User_Profile?> GetByAuthUserIdAsync(Guid authUserId);
        Task<(List<User_Profile> Items, int TotalCount)> SearchAsync(string? search, string? role, string? state, int page, int pageSize);
    }
}
