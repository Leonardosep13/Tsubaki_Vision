using System.Security.Cryptography;
using System.Text;

namespace backend.Services
{
    public interface IAnalysisExplanationCache
    {
        /// <summary>La llave incluye el tipo de consulta (explain/compare) para que no se mezclen.</summary>
        static string KeyFor(string kind, string rawJson)
            => Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes($"{kind}\n{rawJson}")));

        bool TryGet(string key, out (string Explanation, string Model) value);

        void Set(string key, string explanation, string model);
    }
}
