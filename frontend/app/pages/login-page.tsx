"use client";

import Link from "next/link";
import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import { AuthLayout } from "../components/auth-layout";
import { supabase } from "../../lib/supabase";
import { useSession } from "../context/session-context";
import { useGuest } from "../hooks/use-auth";

export function LoginPage() {
  const router = useRouter();
  const { login } = useSession();
  const { loading: sessionLoading } = useGuest();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  if (sessionLoading) {
    return (
      <main className="grid min-h-screen place-items-center bg-[#F8EEEE]">
        <span className="size-5 animate-spin rounded-full border-2 border-[#E17171] border-t-transparent" />
      </main>
    );
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setLoading(true);

    try {
      const { data, error: authError } = await supabase.auth.signInWithPassword(
        { email, password },
      );

      if (authError || !data.session) {
        setError("El correo o la contraseña son incorrectos.");
        return;
      }

      await login(data.session.access_token);
      router.push("/dashboard");
      router.refresh();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "No fue posible conectar con el servidor.",
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthLayout
      title="Iniciar sesión"
      description="Espacio de análisis y seguimiento dermatológico."
      footer={
        <>
          ¿Aún no tienes una cuenta?{" "}
          <Link
            href="/register"
            className="font-semibold text-[#C95F5F] underline-offset-4 hover:underline"
          >
            Crear cuenta
          </Link>
        </>
      }
    >
      <form className="space-y-5" onSubmit={handleSubmit}>
        <div>
          <label
            className="mb-2 block text-sm font-medium text-zinc-700"
            htmlFor="email"
          >
            Correo electrónico
          </label>
          <input
            id="email"
            type="email"
            autoComplete="email"
            required
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            className="w-full rounded-xl border border-[#EED1D1] bg-[#FFF9F9] px-4 py-3.5 text-zinc-900 outline-none transition placeholder:text-zinc-400 focus:border-[#E17171] focus:bg-white focus:ring-3 focus:ring-[#E17171]/15"
            placeholder="nombre@correo.com"
          />
        </div>

        <div>
          <label
            className="mb-2 block text-sm font-medium text-zinc-700"
            htmlFor="password"
          >
            Contraseña
          </label>
          <input
            id="password"
            type="password"
            autoComplete="current-password"
            required
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            className="w-full rounded-xl border border-[#EED1D1] bg-[#FFF9F9] px-4 py-3.5 text-zinc-900 outline-none transition placeholder:text-zinc-400 focus:border-[#E17171] focus:bg-white focus:ring-3 focus:ring-[#E17171]/15"
            placeholder="Ingresa tu contraseña"
          />
        </div>

        {error && (
          <p
            role="alert"
            className="rounded-xl border border-red-100 bg-red-50 p-3.5 text-sm text-red-700"
          >
            {error}
          </p>
        )}

        <button
          type="submit"
          disabled={loading}
          className="w-full rounded-xl bg-[#E17171] px-4 py-3.5 font-semibold text-white shadow-[0_10px_24px_rgba(225,113,113,0.25)] transition hover:-translate-y-0.5 hover:bg-[#C95F5F] disabled:cursor-not-allowed disabled:opacity-60"
        >
          {loading ? "Iniciando sesión..." : "Iniciar sesión"}
        </button>
      </form>
    </AuthLayout>
  );
}
