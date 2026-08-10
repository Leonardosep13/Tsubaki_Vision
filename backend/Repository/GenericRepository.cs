using backend.Data;
using backend.Models;
using Microsoft.EntityFrameworkCore;

namespace backend.Repository
{
    /// <summary>
    /// Implementación base de CRUD genérico sobre EF Core. Los repositorios concretos
    /// heredan de esta clase y solo agregan la lógica de consulta que no sea CRUD puro.
    /// </summary>
    public class GenericRepository<TEntity, TKey> : IGenericRepository<TEntity, TKey>
        where TEntity : class
    {
        protected readonly ApplicationDbContext db;
        protected readonly DbSet<TEntity> dbSet;

        public GenericRepository(ApplicationDbContext context)
        {
            this.db = context;
            this.dbSet = context.Set<TEntity>();
        }

        public virtual async Task<TEntity?> GetByIdAsync(TKey id)
            => await this.dbSet.FindAsync(id);

        public virtual async Task<IEnumerable<TEntity>> GetAllAsync()
            => await this.dbSet.ToListAsync();

        public virtual async Task<TEntity> CreateAsync(TEntity entity)
        {
            this.dbSet.Add(entity);
            await this.db.SaveChangesAsync();
            return entity;
        }

        public virtual async Task<TEntity> UpdateAsync(TEntity entity)
        {
            if (entity is ITimestampedEntity timestamped)
            {
                timestamped.UpdatedAt = DateTime.UtcNow;
            }

            this.dbSet.Update(entity);
            await this.db.SaveChangesAsync();
            return entity;
        }

        public virtual async Task DeleteAsync(TKey id)
        {
            TEntity? entity = await this.dbSet.FindAsync(id);
            if (entity != null)
            {
                this.dbSet.Remove(entity);
                await this.db.SaveChangesAsync();
            }
        }
    }
}
