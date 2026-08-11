import type { Metadata } from "next";
import { LegalLayout } from "../components/legal-layout";

export const metadata: Metadata = {
  title: "Política de Privacidad | Tsubaki Vision",
  description:
    "Conoce cómo Tsubaki Vision recopila, usa y protege tu información personal y los datos clínicos que subes a la plataforma.",
};

export default function PrivacyPage() {
  return (
    <LegalLayout
      eyebrow="Legal"
      title="Política de Privacidad"
      lastUpdated="agosto 2026"
      intro="Tu privacidad nos importa. Esta política describe qué datos recopilamos, cómo los usamos y cómo los protegemos. Tsubaki Vision no vende ni cede tu información personal a terceros."
      sections={[
        {
          title: "Qué información recopilamos",
          content: (
            <>
              <p>Recopilamos únicamente la información necesaria para operar el servicio:</p>
              <ul className="list-disc list-inside space-y-1 mt-2">
                <li>
                  <strong>Datos de cuenta:</strong> correo electrónico y
                  contraseña (almacenada de forma cifrada).
                </li>
                <li>
                  <strong>Imágenes y datos clínicos:</strong> fotografías e
                  información dermatológica que cargues voluntariamente para el
                  análisis.
                </li>
                <li>
                  <strong>Datos de uso:</strong> registros de actividad técnica
                  (logs) necesarios para mantener la seguridad y el correcto
                  funcionamiento de la plataforma.
                </li>
              </ul>
            </>
          ),
        },
        {
          title: "Cómo usamos tu información",
          content: (
            <>
              <p>Usamos tu información exclusivamente para:</p>
              <ul className="list-disc list-inside space-y-1 mt-2">
                <li>
                  Prestarte el servicio de análisis dermatológico apoyado en
                  inteligencia artificial.
                </li>
                <li>
                  Gestionar tu cuenta y mantener la seguridad de la
                  plataforma.
                </li>
                <li>
                  Mejorar y entrenar nuestros modelos de inteligencia artificial
                  de forma interna, con el fin de ofrecer resultados más
                  precisos.
                </li>
              </ul>
              <p className="mt-3">
                <strong>No usamos tu información con fines publicitarios</strong>{" "}
                ni la compartimos con plataformas de terceros para ningún
                propósito comercial.
              </p>
            </>
          ),
        },
        {
          title: "Uso de datos para entrenamiento de IA",
          content: (
            <p>
              Las imágenes y datos clínicos que subas pueden ser utilizados de
              forma anónima para mejorar los modelos de inteligencia artificial
              de Tsubaki Vision. Este proceso es interno: los datos se
              procesan dentro de nuestra infraestructura y en ningún caso son
              transferidos a organizaciones externas. Si prefieres que tus datos
              no sean usados para este fin, puedes solicitarlo escribiéndonos y
              los excluiremos del entrenamiento.
            </p>
          ),
        },
        {
          title: "Compartición de datos",
          content: (
            <p>
              No vendemos, alquilamos ni compartimos tu información personal con
              terceros. El único supuesto bajo el que podríamos revelar
              información sería por requerimiento legal explícito de una
              autoridad competente, y en ese caso nos limitaríamos a proporcionar
              estrictamente lo que la ley exige.
            </p>
          ),
        },
        {
          title: "Seguridad de los datos e incidentes",
          content: (
            <>
              <p>
                Implementamos medidas técnicas y organizativas razonables para
                proteger tu información: cifrado en tránsito (HTTPS/TLS),
                contraseñas almacenadas como hash, control de acceso basado en
                roles y monitoreo de actividad. Sin embargo,{" "}
                <strong>
                  ningún sistema informático conectado a Internet puede
                  garantizar seguridad absoluta frente a ataques externos
                </strong>
                .
              </p>
              <p className="mt-3">
                <strong>Tsubaki Vision no se hace responsable</strong> de
                pérdidas, daños o perjuicios derivados de accesos no
                autorizados, vulneraciones de seguridad, ataques de terceros
                (hacking, ransomware, phishing u otros) sobre los datos
                almacenados, siempre y cuando la plataforma haya aplicado
                diligencia razonable en materia de seguridad.
              </p>
              <p className="mt-3">
                En caso de producirse un incidente de seguridad confirmado que
                afecte datos personales, nos comprometemos a:
              </p>
              <ul className="list-disc list-inside space-y-1 mt-2">
                <li>
                  Notificar a los usuarios afectados en un plazo razonable
                  desde que tengamos constancia del incidente.
                </li>
                <li>
                  Describir la naturaleza del incidente y los datos afectados
                  en la medida en que sea posible.
                </li>
                <li>
                  Tomar las medidas correctivas necesarias para contener y
                  remediar el incidente.
                </li>
              </ul>
            </>
          ),
        },
        {
          title: "Retención y eliminación de datos",
          content: (
            <p>
              Conservamos tus datos mientras tu cuenta esté activa. Si decides
              eliminar tu cuenta o solicitas la eliminación de tus datos,
              procederemos a borrarlos de nuestros sistemas en un plazo razonable,
              salvo que exista una obligación legal de conservarlos. Escríbenos a{" "}
              <a
                href="mailto:hola@tsubakivision.com"
                className="font-medium text-[#C95F5F] hover:underline"
              >
                hola@tsubakivision.com
              </a>{" "}
              para solicitar la eliminación.
            </p>
          ),
        },
        {
          title: "Tus derechos",
          content: (
            <>
              <p>Tienes derecho a:</p>
              <ul className="list-disc list-inside space-y-1 mt-2">
                <li>Acceder a los datos que tenemos sobre ti.</li>
                <li>Solicitar la corrección de datos incorrectos.</li>
                <li>Solicitar la eliminación de tus datos.</li>
                <li>
                  Oponerte al uso de tus datos para entrenamiento de IA.
                </li>
              </ul>
              <p className="mt-3">
                Para ejercer cualquiera de estos derechos, escríbenos a{" "}
                <a
                  href="mailto:hola@tsubakivision.com"
                  className="font-medium text-[#C95F5F] hover:underline"
                >
                  hola@tsubakivision.com
                </a>
                .
              </p>
            </>
          ),
        },
        {
          title: "Cambios a esta política",
          content: (
            <p>
              Podemos actualizar esta política cuando sea necesario. Te
              notificaremos de cambios importantes. El uso continuado de la
              plataforma implica la aceptación de la versión vigente.
            </p>
          ),
        },
      ]}
    />
  );
}
