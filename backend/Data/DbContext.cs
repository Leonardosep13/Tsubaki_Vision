using backend.Models;
using Microsoft.EntityFrameworkCore;
using Npgsql.EntityFrameworkCore.PostgreSQL;

namespace backend.Data
{
    public class ApplicationDbContext : DbContext
    {
        public ApplicationDbContext(DbContextOptions<ApplicationDbContext> options) : base(options)
        {
        }

        public DbSet<User_Profile> UserProfiles => Set<User_Profile>();
        public DbSet<Prediction> Predictions => Set<Prediction>();

        protected override void OnModelCreating(ModelBuilder modelBuilder)
        {
            base.OnModelCreating(modelBuilder);

            // El índice de Prediction.UserProfileId ya lo crea EF por convención (FK).
            modelBuilder.Entity<User_Profile>()
                .HasIndex(u => u.AuthUserId)
                .IsUnique();
        }
    }
}