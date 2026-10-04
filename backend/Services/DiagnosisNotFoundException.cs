namespace backend.Services
{
    /// <summary>El diagnostico a guardar no existe, expiro o no corresponde a la imagen enviada.</summary>
    public class DiagnosisNotFoundException : Exception
    {
        public DiagnosisNotFoundException(string message) : base(message)
        {
        }
    }
}
