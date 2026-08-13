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
  const { loading: sessionLoading } = useGuest();

  if (sessionLoading) {
    return (
      <main className="grid min-h-screen place-items-center bg-[#F8EEEE]">
        <span className="size-5 animate-spin rounded-full border-2 border-[#E17171] border-t-transparent" />
      </main>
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
              className="font-semibold text-[#C95F5F] underline-offset-4 hover:underline"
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
            className="font-semibold text-[#C95F5F] underline-offset-4 hover:underline"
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
