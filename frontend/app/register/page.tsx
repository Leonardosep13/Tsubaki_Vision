"use client";

import Link from "next/link";
import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import { AuthLayout } from "../components/auth-layout";

const apiUrl = process.env.NEXT_PUBLIC_API_URL;

type RegistrationError = {
  errors?: Record<string, string[]>;
};

export default function RegisterPage() {
  const router = useRouter();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");

    if (password !== confirmPassword) {
      setError("Las contraseñas no coinciden.");
      return;
    }

    setLoading(true);

    try {
      const response = await fetch(`${apiUrl}/auth/register`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          email,
          password,
        }),
      });

      if (!response.ok) {
        const data = (await response.json()) as RegistrationError;
        const messages = Object.values(data.errors ?? {}).flat();

        setError(
          messages[0] ??
            "No fue posible crear la cuenta. Revisa los datos ingresados.",
        );
        return;
      }

      router.push("/login");
    } catch {
      setError("No fue posible conectar con el servidor.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthLayout
      eyebrow="Nuevo acceso"
      title="Crear cuenta"
      footer={
        <>
          ¿Ya tienes una cuenta?{" "}
          <Link
            href="/login"
            className="font-semibold text-[#C95F5F] underline-offset-4 hover:underline"
          >
            Iniciar sesión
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
              autoComplete="new-password"
              required
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              className="w-full rounded-xl border border-[#EED1D1] bg-[#FFF9F9] px-4 py-3.5 text-zinc-900 outline-none transition placeholder:text-zinc-400 focus:border-[#E17171] focus:bg-white focus:ring-3 focus:ring-[#E17171]/15"
              placeholder="Crea una contraseña"
            />
          </div>

          <div>
            <label
              className="mb-2 block text-sm font-medium text-zinc-700"
              htmlFor="confirmPassword"
            >
              Confirmar contraseña
            </label>

            <input
              id="confirmPassword"
              type="password"
              autoComplete="new-password"
              required
              value={confirmPassword}
              onChange={(event) => setConfirmPassword(event.target.value)}
              className="w-full rounded-xl border border-[#EED1D1] bg-[#FFF9F9] px-4 py-3.5 text-zinc-900 outline-none transition placeholder:text-zinc-400 focus:border-[#E17171] focus:bg-white focus:ring-3 focus:ring-[#E17171]/15"
              placeholder="Repite la contraseña"
            />
          </div>

          <p className="rounded-xl bg-[#FFF4F4] px-4 py-3 text-sm leading-5 text-zinc-500">
            Usa al menos 6 caracteres, mayúscula, minúscula, número y símbolo.
          </p>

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
            {loading ? "Creando cuenta..." : "Crear cuenta"}
          </button>
      </form>
    </AuthLayout>
  );
}
