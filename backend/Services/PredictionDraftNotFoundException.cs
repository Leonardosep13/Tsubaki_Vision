namespace backend.Services
{
    /// <summary>La prediccion a guardar no existe, expiro o no corresponde a la imagen enviada.</summary>
    public class PredictionDraftNotFoundException : Exception
    {
        public PredictionDraftNotFoundException(string message) : base(message)
        {
        }
    }
}
