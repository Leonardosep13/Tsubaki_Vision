namespace backend.Services
{
    /// <summary>Resultado completo de una prediccion generado por el servidor.</summary>
    public record StoredPredictionDraft(
        int UserProfileId,
        string ImageSha256,
        string SkinDisease,
        string AiFeedback,
        decimal PercentDangerLevel,
        string? PredictedClass,
        decimal? Confidence);

    /// <summary>
    /// Conserva las predicciones pendientes de guardar para que el resultado de la IA
    /// nunca dependa de lo que reenvie el cliente.
    /// </summary>
    public interface IPredictionDraftCache
    {
        Guid Store(StoredPredictionDraft draft);

        StoredPredictionDraft? Get(int userProfileId, Guid draftId);

        void Remove(Guid draftId);
    }
}
