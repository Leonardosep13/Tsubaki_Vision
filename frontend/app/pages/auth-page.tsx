"use client";

import Link from "next/link";
import { AuthLayout } from "../layouts/auth-layout";
import { LoginForm } from "../components/login-form";
import { RegisterForm } from "../components/register-form";
import { useGuest } from "../hooks/use-auth";

type AuthPageProps = {
  mode: "login" | "register";
};

export function AuthPage({ mode }: AuthPageProps) {
  const { loading: sessionLoading, sessionError, retrySession } = useGuest();

  if (sessionLoading) {
    return (
      <main className="app-gradient-bg grid min-h-screen place-items-center">
        <span className="size-5 animate-spin rounded-full border-2 border-[#E36B52] border-t-transparent" />
      </main>
    );
  }

  if (sessionError) {
    return (
      <AuthLayout
        eyebrow="Conexión requerida"
        title="No podemos comprobar tu sesión"
        description={sessionError}
        footer="Comprueba la conexión y vuelve a intentarlo."
        showLegalNotice={false}
      >
        <button
          type="button"
          onClick={retrySession}
          className="w-full rounded-xl bg-[#E36B52] px-4 py-3 font-semibold text-white transition hover:bg-[#C8503A] focus:ring-2 focus:ring-[#E36B52]/30 focus:outline-none"
        >
          Reintentar conexión
        </button>
      </AuthLayout>
    );
  }

  if (mode === "register") {
    return (
      <AuthLayout
        eyebrow="Nuevo acceso"
        title="Crear cuenta"
        description="Crea tu cuenta para acceder al análisis dermatológico."
        footer={
          <>
            ¿Ya tienes una cuenta?{" "}
            <Link
              href="/auth"
              className="font-semibold text-[#C8503A] underline-offset-4 hover:underline"
            >
              Iniciar sesión
            </Link>
          </>
        }
      >
        <RegisterForm />
      </AuthLayout>
    );
  }

  return (
    <AuthLayout
      title="Iniciar sesión"
      description="Espacio de análisis y seguimiento dermatológico."
      footer={
        <>
          ¿Aún no tienes una cuenta?{" "}
          <Link
            href="/auth?mode=register"
            className="font-semibold text-[#C8503A] underline-offset-4 hover:underline"
          >
            Crear cuenta
          </Link>
        </>
      }
    >
      <LoginForm />
    </AuthLayout>
  );
}
