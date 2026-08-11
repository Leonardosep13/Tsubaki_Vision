import type { Metadata } from "next";
import { LegalLayout } from "../components/legal-layout";

export const metadata: Metadata = {
  title: "Uso de Cookies | Tsubaki Vision",
  description:
    "Información sobre cómo Tsubaki Vision usa cookies y tecnologías similares para el correcto funcionamiento de la plataforma.",
};

export default function CookiesPage() {
  return (
    <LegalLayout
      eyebrow="Legal"
      title="Uso de Cookies"
      lastUpdated="agosto 2026"
      intro="Tsubaki Vision usa cookies y tecnologías similares de forma limitada: únicamente las estrictamente necesarias para que la plataforma funcione correctamente. No usamos cookies publicitarias ni de seguimiento de terceros."
      sections={[
        {
          title: "¿Qué son las cookies?",
          content: (
            <p>
              Las cookies son pequeños archivos de texto que un sitio web
              almacena en tu dispositivo cuando lo visitas. Sirven para recordar
              información entre visitas y hacer que el servicio funcione
              correctamente. Pueden ser de sesión (se eliminan al cerrar el
              navegador) o persistentes (permanecen durante un tiempo
              determinado).
            </p>
          ),
        },
        {
          title: "Qué cookies usamos",
          content: (
            <>
              <p>
                Tsubaki Vision utiliza exclusivamente cookies técnicas y de
                sesión necesarias para:
              </p>
              <ul className="list-disc list-inside space-y-1 mt-2">
                <li>
                  <strong>Autenticación:</strong> mantener tu sesión activa
                  mientras usas la plataforma sin que tengas que iniciar sesión
                  en cada página.
                </li>
                <li>
                  <strong>Seguridad:</strong> proteger tu cuenta contra accesos
                  no autorizados mediante tokens de sesión.
                </li>
                <li>
                  <strong>Preferencias básicas:</strong> recordar configuraciones
                  mínimas de la interfaz para mejorar tu experiencia.
                </li>
              </ul>
            </>
          ),
        },
        {
          title: "Qué cookies NO usamos",
          content: (
            <>
              <p>
                A diferencia de muchas plataformas, Tsubaki Vision{" "}
                <strong>no utiliza</strong>:
              </p>
              <ul className="list-disc list-inside space-y-1 mt-2">
                <li>Cookies publicitarias o de perfilado.</li>
                <li>
                  Cookies de seguimiento de terceros (Google Analytics, Meta
                  Pixel, etc.).
                </li>
                <li>
                  Cookies de redes sociales para rastrear tu actividad fuera de
                  la plataforma.
                </li>
              </ul>
            </>
          ),
        },
        {
          title: "Cookies de terceros",
          content: (
            <p>
              Tsubaki Vision no incorpora servicios de terceros que coloquen
              cookies en tu dispositivo. No tenemos integraciones con redes
              publicitarias ni plataformas de análisis externas que rastreen tu
              comportamiento.
            </p>
          ),
        },
        {
          title: "Gestión y control de cookies",
          content: (
            <>
              <p>
                Puedes controlar y eliminar las cookies desde la configuración
                de tu navegador. Ten en cuenta que deshabilitar las cookies
                técnicas puede impedir el correcto funcionamiento de la
                plataforma, en particular el inicio de sesión y la navegación
                autenticada.
              </p>
              <p className="mt-3">
                Los principales navegadores permiten gestionar las cookies desde:
              </p>
              <ul className="list-disc list-inside space-y-1 mt-2">
                <li>
                  <strong>Chrome:</strong> Configuración → Privacidad y seguridad
                  → Cookies.
                </li>
                <li>
                  <strong>Firefox:</strong> Preferencias → Privacidad y seguridad.
                </li>
                <li>
                  <strong>Safari:</strong> Preferencias → Privacidad.
                </li>
                <li>
                  <strong>Edge:</strong> Configuración → Privacidad, búsqueda y
                  servicios.
                </li>
              </ul>
            </>
          ),
        },
        {
          title: "Almacenamiento local (localStorage / sessionStorage)",
          content: (
            <p>
              Además de las cookies, podemos usar el almacenamiento local del
              navegador (localStorage o sessionStorage) para guardar tokens de
              sesión y preferencias mínimas de la interfaz. Esta información
              nunca se envía a terceros y se limpia al cerrar sesión o al borrar
              los datos del sitio desde tu navegador.
            </p>
          ),
        },
        {
          title: "Cambios a esta política",
          content: (
            <p>
              Podemos actualizar esta política si incorporamos nuevas
              tecnologías o cambiamos las existentes. Te informaremos de
              cambios relevantes. El uso continuado de la plataforma implica la
              aceptación de la versión vigente.
            </p>
          ),
        },
      ]}
    />
  );
}
