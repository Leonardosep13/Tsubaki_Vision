using System.Collections.Generic;
using System.Threading.Tasks;

namespace backend.Repository
{
    /// <summary>
    /// Operaciones CRUD genéricas reutilizables por cualquier repositorio de entidad.
    /// </summary>
    public interface IGenericRepository<TEntity, TKey> where TEntity : class
    {
        Task<TEntity?> GetByIdAsync(TKey id);
        Task<IEnumerable<TEntity>> GetAllAsync();
        Task<TEntity> CreateAsync(TEntity entity);
        Task<TEntity> UpdateAsync(TEntity entity);
        Task DeleteAsync(TKey id);
    }
}
