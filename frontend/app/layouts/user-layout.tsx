"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import tsubakiLogo from "../tsubaki-logo.png";
import type { UserProfile } from "../context/session-context";
import { ChatbotWidget } from "../components/chatbot/chatbot-widget";

type UserLayoutProps = {
  user: UserProfile;
  onLogout: () => void;
  children: ReactNode;
};

function TsubakiLogo() {
  return (
    <div className="flex items-center gap-3">
      <Image
        src={tsubakiLogo}
        alt="Logo de Tsubaki Vision"
        width={44}
        height={44}
        priority
        className="size-11 object-contain"
      />
      <div>
        <p className="text-lg font-semibold tracking-wide text-zinc-900">
          Tsubaki
        </p>
        <p className="text-xs text-zinc-500">Análisis inteligente</p>
      </div>
    </div>
  );
}

const NAV_LINKS = [
  { href: "/dashboard", label: "Predicción" },
  { href: "/history", label: "Historial" },
  { href: "/profile", label: "Perfil" },
] as const;

const ADMIN_NAV_LINKS = [
  { href: "/users", label: "Usuarios" },
  { href: "/data", label: "Consulta de predicciones" },
  { href: "/analysis", label: "Dashboard" },
] as const;

export function UserLayout({ user, onLogout, children }: UserLayoutProps) {
  const pathname = usePathname();
  const navLinks = user.role === "admin" ? [...NAV_LINKS, ...ADMIN_NAV_LINKS] : NAV_LINKS;

  return (
    <main className="app-gradient-bg min-h-screen px-4 py-5 text-zinc-900 sm:px-6 lg:px-10 lg:py-8">
      <div className="mx-auto max-w-7xl">
        <header className="hero-gradient-card flex flex-col gap-5 rounded-3xl border border-white/70 px-5 py-4 shadow-[0_18px_50px_rgba(124,69,69,0.08)] sm:px-7 lg:flex-row lg:items-center lg:justify-between">
          <TsubakiLogo />

          <nav
            aria-label="Navegación principal"
            className="flex w-full rounded-full bg-white/65 p-1 lg:w-auto"
          >
            {navLinks.map((link) => {
              const isActive = pathname === link.href;
              return (
                <Link
                  key={link.href}
                  href={link.href}
                  className={[
                    "nav-droplet flex-1 rounded-full px-5 py-2 text-center text-sm lg:flex-none",
                    isActive
                      ? "bg-white font-semibold text-zinc-900 shadow-sm"
                      : "text-zinc-600",
                  ].join(" ")}
                >
                  {link.label}
                </Link>
              );
            })}
          </nav>

          <div className="flex items-center justify-between gap-3 lg:justify-end">
            <Link
              href="/profile"
              className="flex min-w-0 items-center gap-3 rounded-full bg-white/75 py-1.5 pr-4 pl-1.5 transition hover:bg-white"
            >
              {user.profilePicture ? (
                <Image
                  src={user.profilePicture}
                  alt={`Foto de perfil de ${user.name}`}
                  width={32}
                  height={32}
                  unoptimized
                  className="size-8 shrink-0 rounded-full object-cover"
                />
              ) : (
                <span className="grid size-8 shrink-0 place-items-center rounded-full bg-[#E36B52] text-sm font-bold text-white">
                  {user.email.charAt(0).toUpperCase()}
                </span>
              )}
              <span className="max-w-40 truncate text-sm text-zinc-700">
                {user.name} {user.lastName}
              </span>
            </Link>

            <button
              type="button"
              onClick={onLogout}
              className="rounded-full border border-white/80 bg-white/60 px-4 py-2 text-sm font-medium text-zinc-700 transition hover:bg-white"
            >
              Salir
            </button>
          </div>
        </header>

        {children}
      </div>

      <ChatbotWidget />
    </main>
  );
}

