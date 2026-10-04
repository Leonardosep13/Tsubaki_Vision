namespace backend.Services
{
    /// <summary>Resultado completo de un diagnostico generado por el servidor.</summary>
    public record StoredDiagnosis(
        int UserProfileId,
        string ImageSha256,
        string SkinDisease,
        string AiFeedback,
        decimal PercentDangerLevel,
        string? PredictedClass,
        decimal? Confidence);

    /// <summary>
    /// Conserva los diagnosticos pendientes de guardar para que el resultado de la IA
    /// nunca dependa de lo que reenvie el cliente.
    /// </summary>
    public interface IDiagnosisCache
    {
        Guid Store(StoredDiagnosis diagnosis);

        StoredDiagnosis? Get(int userProfileId, Guid diagnosisId);

        void Remove(Guid diagnosisId);
    }
}
