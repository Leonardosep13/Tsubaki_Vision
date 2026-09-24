import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import tsubakiLogo from "../tsubaki-logo.png";

type Section = {
  title: string;
  content: ReactNode;
};

type LegalLayoutProps = {
  title: string;
  eyebrow: string;
  lastUpdated: string;
  intro: string;
  sections: Section[];
};

export function LegalLayout({
  title,
  eyebrow,
  lastUpdated,
  intro,
  sections,
}: LegalLayoutProps) {
  return (
    <main className="app-gradient-bg min-h-screen">
      {/* Header */}
      <header className="sticky top-0 z-10 border-b border-[#EED1D1] bg-white/80 backdrop-blur-md">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-5 py-4">
          <Link href="/login" className="flex items-center gap-2.5 group">
            <span className="grid size-9 place-items-center rounded-xl bg-[#F8EEEE] shadow-sm transition group-hover:bg-[#EED1D1]">
              <Image
                src={tsubakiLogo}
                alt="Tsubaki Vision"
                width={28}
                height={28}
                className="size-7 object-contain"
              />
            </span>
            <span className="text-sm font-semibold text-zinc-800">
              Tsubaki Vision
            </span>
          </Link>
          <Link
            href="/login"
            className="text-xs font-medium text-[#C8503A] hover:underline underline-offset-4"
          >
            ← Volver al inicio
          </Link>
        </div>
      </header>

      {/* Hero banner */}
      <div className="relative overflow-hidden bg-[#E9A8A8] py-12 px-5">
        <div className="absolute -top-28 -right-24 size-80 rounded-full border border-white/20" />
        <div className="absolute -top-10 -right-8 size-48 rounded-full border border-white/25" />
        <div className="absolute -bottom-36 -left-24 size-96 rounded-full bg-[#D76666]/25 blur-3xl" />
        <div className="relative mx-auto max-w-5xl">
          <p className="text-xs font-semibold tracking-[0.18em] text-[#9E3B3B] uppercase">
            {eyebrow}
          </p>
          <h1 className="mt-3 text-4xl font-semibold tracking-tight text-zinc-900 sm:text-5xl">
            {title}
          </h1>
          <p className="mt-3 text-sm text-zinc-700/70">
            Última actualización: {lastUpdated}
          </p>
        </div>
      </div>

      {/* Content */}
      <div className="mx-auto max-w-5xl px-5 py-12 lg:py-16">
        <div className="overflow-hidden rounded-3xl bg-white shadow-[0_12px_48px_rgba(112,56,56,0.10)]">
          <div className="px-7 py-10 sm:px-12 sm:py-12 lg:px-16 lg:py-14">
            {/* Intro */}
            <p className="text-base leading-7 text-zinc-600 border-l-4 border-[#E9A8A8] pl-5">
              {intro}
            </p>

            {/* Sections */}
            <div className="mt-10 space-y-10">
              {sections.map((section, index) => (
                <section key={index}>
                  <div className="flex items-center gap-3 mb-4">
                    <span className="grid size-7 place-items-center rounded-lg bg-[#F8EEEE] text-xs font-bold text-[#C95F5F]">
                      {index + 1}
                    </span>
                    <h2 className="text-lg font-semibold text-zinc-900">
                      {section.title}
                    </h2>
                  </div>
                  <div className="text-sm leading-7 text-zinc-600 space-y-3 pl-10">
                    {section.content}
                  </div>
                  {index < sections.length - 1 && (
                    <hr className="mt-10 border-[#F0E0E0]" />
                  )}
                </section>
              ))}
            </div>

            {/* Footer note */}
            <div className="mt-12 rounded-2xl bg-[#FFF4F4] border border-[#EED1D1] px-6 py-5 text-sm text-zinc-600 leading-6">
              <p className="font-semibold text-zinc-800 mb-1">¿Tienes preguntas?</p>
              <p>
                Si tienes dudas sobre cualquiera de estas políticas, escríbenos
                a{" "}
                <a
                  href="mailto:hola@tsubakivision.com"
                  className="font-medium text-[#C8503A] hover:underline underline-offset-2"
                >
                  hola@tsubakivision.com
                </a>
                . Respondemos a la brevedad.
              </p>
            </div>
          </div>
        </div>

        {/* Navigation between legal pages */}
        <nav className="mt-8 flex flex-wrap justify-center gap-4">
          <Link
            href="/terms"
            className="rounded-full bg-white px-5 py-2 text-xs font-medium text-zinc-600 shadow-sm ring-1 ring-[#EED1D1] transition hover:bg-[#F8EEEE] hover:text-zinc-900"
          >
            Términos de servicio
          </Link>
          <Link
            href="/privacy"
            className="rounded-full bg-white px-5 py-2 text-xs font-medium text-zinc-600 shadow-sm ring-1 ring-[#EED1D1] transition hover:bg-[#F8EEEE] hover:text-zinc-900"
          >
            Política de privacidad
          </Link>
          <Link
            href="/cookies"
            className="rounded-full bg-white px-5 py-2 text-xs font-medium text-zinc-600 shadow-sm ring-1 ring-[#EED1D1] transition hover:bg-[#F8EEEE] hover:text-zinc-900"
          >
            Uso de cookies
          </Link>
        </nav>
      </div>
    </main>
  );
}
