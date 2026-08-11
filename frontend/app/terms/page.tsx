import type { Metadata } from "next";
import { LegalLayout } from "../components/legal-layout";

export const metadata: Metadata = {
  title: "Términos de Servicio | Tsubaki Vision",
  description:
    "Conoce los términos y condiciones que rigen el uso de Tsubaki Vision, la plataforma de apoyo al análisis dermatológico.",
};

export default function TermsPage() {
  return (
    <LegalLayout
      eyebrow="Legal"
      title="Términos de Servicio"
      lastUpdated="agosto 2026"
      intro="Bienvenido a Tsubaki Vision. Al acceder y utilizar esta plataforma, aceptas los siguientes términos. Léelos con atención; si no estás de acuerdo con alguno de ellos, te pedimos no continuar usando el servicio."
      sections={[
        {
          title: "Descripción del servicio",
          content: (
            <p>
              Tsubaki Vision es una plataforma de apoyo al análisis
              dermatológico que utiliza modelos de inteligencia artificial para
              procesar imágenes y datos clínicos cargados por el usuario.{" "}
              <strong>No somos un sustituto de un médico</strong>; los
              resultados que ofrece la plataforma son orientativos y no
              constituyen un diagnóstico clínico. Cualquier decisión médica debe
              ser tomada por un profesional de la salud debidamente calificado.
            </p>
          ),
        },
        {
          title: "Uso permitido",
          content: (
            <>
              <p>
                Puedes usar Tsubaki Vision para registrar evaluaciones, consultar
                resultados y dar seguimiento a análisis dermatológicos dentro del
                contexto para el que fue diseñada la plataforma. Queda
                expresamente prohibido:
              </p>
              <ul className="list-disc list-inside space-y-1 mt-2">
                <li>
                  Utilizar el servicio con fines distintos al análisis
                  dermatológico de apoyo.
                </li>
                <li>
                  Cargar imágenes o datos que no correspondan a evaluaciones
                  dermatológicas.
                </li>
                <li>
                  Intentar vulnerar, escalar privilegios o acceder a datos de
                  otros usuarios.
                </li>
                <li>
                  Usar la plataforma de forma automatizada sin autorización
                  expresa.
                </li>
              </ul>
            </>
          ),
        },
        {
          title: "Cuenta y responsabilidad",
          content: (
            <p>
              Eres responsable de mantener la confidencialidad de tus
              credenciales de acceso. Cualquier acción realizada desde tu cuenta
              es tu responsabilidad. Si sospechas que tu cuenta ha sido
              comprometida, notifícanos de inmediato. Nos reservamos el derecho
              de suspender o eliminar cuentas que violen estos términos.
            </p>
          ),
        },
        {
          title: "Datos e inteligencia artificial",
          content: (
            <p>
              Las imágenes y datos que subas pueden ser utilizados para mejorar
              y entrenar los modelos de inteligencia artificial de Tsubaki
              Vision. Este proceso se realiza de forma interna y los datos
              nunca son compartidos con terceros. Si en algún momento deseas
              que tus datos sean eliminados, puedes solicitarlo y los
              eliminaremos de nuestros sistemas.
            </p>
          ),
        },
        {
          title: "Limitación de responsabilidad",
          content: (
            <p>
              Tsubaki Vision se ofrece "tal cual" y sin garantías de ningún
              tipo, ya sean expresas o implícitas. No somos responsables de
              decisiones clínicas tomadas con base en los resultados de la
              plataforma. No garantizamos disponibilidad continua del servicio
              y podemos realizar mantenimientos o actualizaciones sin previo
              aviso.
            </p>
          ),
        },
        {
          title: "Seguridad e incidentes de seguridad",
          content: (
            <>
              <p>
                Tsubaki Vision implementa medidas técnicas y organizativas
                razonables para proteger la integridad, confidencialidad y
                disponibilidad de los datos almacenados en la plataforma,
                incluyendo cifrado en tránsito (HTTPS/TLS), control de acceso y
                almacenamiento seguro de credenciales. Sin embargo,{" "}
                <strong>
                  ningún sistema informático conectado a Internet puede
                  garantizar seguridad absoluta
                </strong>
                .
              </p>
              <p className="mt-3">
                En consecuencia, <strong>Tsubaki Vision no asume
                responsabilidad alguna</strong> —directa, indirecta, incidental
                o consecuente— derivada de accesos no autorizados,
                vulneraciones de seguridad, ataques informáticos, ransomware,
                phishing u otras amenazas externas que escapen a un control
                razonable, siempre que la plataforma haya adoptado las medidas
                de seguridad habituales en el sector.
              </p>
              <p className="mt-3">
                El usuario reconoce y acepta expresamente que:
              </p>
              <ul className="list-disc list-inside space-y-1 mt-2">
                <li>
                  El uso de la plataforma implica la transmisión de datos a
                  través de redes públicas, lo que conlleva riesgos inherentes.
                </li>
                <li>
                  Es responsabilidad del usuario mantener contraseñas seguras,
                  no compartir sus credenciales y cerrar sesión en dispositivos
                  compartidos.
                </li>
                <li>
                  Tsubaki Vision no será responsable de daños derivados del uso
                  de credenciales comprometidas por negligencia del propio
                  usuario.
                </li>
                <li>
                  En caso de detectar un acceso no autorizado o actividad
                  sospechosa, el usuario debe notificarlo de inmediato a{" "}
                  <a
                    href="mailto:hola@tsubakivision.com"
                    className="font-medium text-[#C95F5F] hover:underline"
                  >
                    hola@tsubakivision.com
                  </a>
                  .
                </li>
              </ul>
              <p className="mt-3">
                En caso de que ocurra un incidente de seguridad que afecte
                datos de usuarios, Tsubaki Vision se compromete a notificar a
                los afectados en un plazo razonable una vez confirmado el
                incidente, y a tomar las medidas correctivas necesarias.
              </p>
            </>
          ),
        },
        {
          title: "Cambios a estos términos",
          content: (
            <p>
              Podemos actualizar estos términos en cualquier momento. Te
              notificaremos de cambios relevantes. El uso continuado de la
              plataforma después de dichas modificaciones implica tu aceptación
              de los nuevos términos.
            </p>
          ),
        },
        {
          title: "Contacto",
          content: (
            <p>
              Para cualquier duda relacionada con estos términos, escríbenos a{" "}
              <a
                href="mailto:hola@tsubakivision.com"
                className="font-medium text-[#C95F5F] hover:underline"
              >
                hola@tsubakivision.com
              </a>
              .
            </p>
          ),
        },
      ]}
    />
  );
}
