using backend.Models;
using Microsoft.EntityFrameworkCore;
using Npgsql.EntityFrameworkCore.PostgreSQL;

public class AplicationDbContext : DbContext
{
    public AplicationDbContext(DbContextOptions<AplicationDbContext> options) : base(options)
    {
        
    }

    public DbSet<User_Profile> UserProfiles => Set<User_Profile>();
    public DbSet<Prediction> Predictions => Set<Prediction>();

}