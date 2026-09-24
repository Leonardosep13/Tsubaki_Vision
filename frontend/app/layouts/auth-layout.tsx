import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import tsubakiLogo from "../tsubaki-logo.png";

type AuthLayoutProps = {
  eyebrow?: string;
  title: string;
  description: string;
  children: ReactNode;
  footer: ReactNode;
  showLegalNotice?: boolean;
};

export function AuthLayout({
  eyebrow,
  title,
  description,
  children,
  footer,
  showLegalNotice = true,
}: AuthLayoutProps) {
  return (
    <main className="app-gradient-bg grid min-h-screen place-items-center p-4 sm:p-6 lg:p-8">
      <section className="grid w-full max-w-6xl overflow-hidden rounded-[2rem] bg-white shadow-[0_24px_80px_rgba(112,56,56,0.14)] lg:grid-cols-[0.9fr_1.1fr]">
        <aside className="relative flex flex-col justify-between overflow-hidden bg-[#E9A8A8] p-6 sm:p-10 lg:min-h-180 lg:p-12">
          <div className="absolute -top-24 -right-20 size-72 rounded-full border border-white/25" />
          <div className="absolute -top-8 -right-4 size-44 rounded-full border border-white/30" />
          <div className="absolute -bottom-32 -left-20 size-80 rounded-full bg-[#D76666]/35 blur-2xl" />

          <div className="relative flex items-center gap-3">
            <span className="grid size-13 place-items-center rounded-2xl bg-white/85 shadow-sm backdrop-blur">
              <Image
                src={tsubakiLogo}
                alt=""
                width={42}
                height={42}
                priority
                className="size-10 object-contain"
              />
            </span>
            <div>
              <p className="text-xl font-semibold tracking-wide text-zinc-900">
                Tsubaki Vision
              </p>
              <p className="text-xs text-zinc-700/70">
                Análisis dermatológico
              </p>
            </div>
          </div>

          <Image
            src={tsubakiLogo}
            alt=""
            width={360}
            height={360}
            className="pointer-events-none absolute top-1/2 left-1/2 hidden w-72 -translate-x-1/2 -translate-y-1/2 opacity-15 lg:block"
          />

          <div className="relative mt-6 hidden max-w-md sm:block lg:mt-0">
            <p className="max-w-sm text-sm leading-6 text-zinc-700/80">
              Registra evaluaciones, consulta resultados y da seguimiento en
              un mismo espacio.
            </p>
          </div>
        </aside>

        <div className="flex items-center px-6 py-8 sm:px-12 lg:px-16 lg:py-14">
          <div className="mx-auto w-full max-w-md">
            {eyebrow && (
              <p className="text-sm font-semibold tracking-[0.16em] text-[#C95F5F] uppercase">
                {eyebrow}
              </p>
            )}
            <h1
              className={`${eyebrow ? "mt-3" : ""} text-3xl font-semibold tracking-tight text-zinc-900 sm:text-4xl`}
            >
              {title}
            </h1>
            <p className="mt-3 leading-6 text-zinc-500">{description}</p>

            <div className="mt-8">{children}</div>

            <div className="mt-7 text-center text-sm text-zinc-500">
              {footer}
            </div>

            {showLegalNotice !== false && (
              <p className="mt-6 text-center text-xs leading-relaxed text-zinc-400">
                Al continuar, aceptas nuestros{" "}
                <Link
                  href="/terms"
                  className="font-semibold text-zinc-600 underline underline-offset-2 hover:text-zinc-800"
                >
                  Términos de servicio
                </Link>
                ,{" "}
                <Link
                  href="/privacy"
                  className="font-semibold text-zinc-600 underline underline-offset-2 hover:text-zinc-800"
                >
                  Política de privacidad
                </Link>{" "}
                y{" "}
                <Link
                  href="/cookies"
                  className="font-semibold text-zinc-600 underline underline-offset-2 hover:text-zinc-800"
                >
                  Uso de cookies
                </Link>
                .
              </p>
            )}
          </div>
        </div>
      </section>
    </main>
  );
}
