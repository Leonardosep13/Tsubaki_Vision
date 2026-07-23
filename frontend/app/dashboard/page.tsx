"use client";

import Image from "next/image";
import { ChangeEvent, FormEvent, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import tsubakiLogo from "../tsubaki-logo.png";

const apiUrl = process.env.NEXT_PUBLIC_API_URL;

type User = {
  email: string;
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

export default function DashboardPage() {
  const router = useRouter();

  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [fileName, setFileName] = useState("");
  const [formMessage, setFormMessage] = useState("");

  useEffect(() => {
    async function loadUser() {
      try {
        const response = await fetch(`${apiUrl}/auth/me`, {
          credentials: "include",
        });

        if (!response.ok) {
          router.replace("/login");
          return;
        }

        const data: User = await response.json();
        setUser(data);
      } catch {
        router.replace("/login");
      } finally {
        setLoading(false);
      }
    }

    void loadUser();
  }, [router]);

  useEffect(() => {
    return () => {
      if (previewUrl) {
        URL.revokeObjectURL(previewUrl);
      }
    };
  }, [previewUrl]);

  function handleImageChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];

    if (!file) {
      return;
    }

    if (previewUrl) {
      URL.revokeObjectURL(previewUrl);
    }

    setPreviewUrl(URL.createObjectURL(file));
    setFileName(file.name);
    setFormMessage("");
  }

  function handleFormSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!previewUrl) {
      setFormMessage("Primero selecciona una imagen para analizar.");
      return;
    }

    setFormMessage("Imagen y datos validados.");
  }

  async function logout() {
    await fetch(`${apiUrl}/auth/logout`, {
      method: "POST",
      credentials: "include",
      headers: {
        "Content-Type": "application/json",
      },
      body: "{}",
    });

    router.replace("/login");
    router.refresh();
  }

  if (loading) {
    return (
      <main className="grid min-h-screen place-items-center bg-[#F8EEEE]">
        <div className="flex items-center gap-3 text-zinc-600">
          <span className="size-5 animate-spin rounded-full border-2 border-[#E17171] border-t-transparent" />
          Cargando tu espacio...
        </div>
      </main>
    );
  }

  if (!user) {
    return null;
  }

  return (
    <main className="min-h-screen bg-[#F8EEEE] px-4 py-5 text-zinc-900 sm:px-6 lg:px-10 lg:py-8">
      <div className="mx-auto max-w-7xl">
        <header className="flex flex-col gap-5 rounded-3xl border border-white/70 bg-[#F1C7C7] px-5 py-4 shadow-[0_18px_50px_rgba(124,69,69,0.08)] sm:px-7 lg:flex-row lg:items-center lg:justify-between">
          <TsubakiLogo />

          <nav
            aria-label="Navegación principal"
            className="flex w-full rounded-full bg-white/65 p-1 lg:w-auto"
          >
            <button
              type="button"
              className="flex-1 rounded-full bg-white px-5 py-2 text-sm font-semibold text-zinc-900 shadow-sm lg:flex-none"
            >
              Análisis
            </button>
            <button
              type="button"
              className="flex-1 rounded-full px-5 py-2 text-sm text-zinc-600 transition hover:bg-white/70 lg:flex-none"
            >
              Historial
            </button>
            <button
              type="button"
              className="flex-1 rounded-full px-5 py-2 text-sm text-zinc-600 transition hover:bg-white/70 lg:flex-none"
            >
              Reporte
            </button>
          </nav>

          <div className="flex items-center justify-between gap-3 lg:justify-end">
            <div className="flex min-w-0 items-center gap-3 rounded-full bg-white/75 py-1.5 pr-4 pl-1.5">
              <span className="grid size-8 shrink-0 place-items-center rounded-full bg-[#E17171] text-sm font-bold text-white">
                {user.email.charAt(0).toUpperCase()}
              </span>
              <span className="max-w-40 truncate text-sm text-zinc-700">
                {user.email}
              </span>
            </div>

            <button
              type="button"
              onClick={logout}
              className="rounded-full border border-white/80 bg-white/60 px-4 py-2 text-sm font-medium text-zinc-700 transition hover:bg-white"
            >
              Salir
            </button>
          </div>
        </header>

        <section className="mt-5 rounded-3xl bg-[#F1C7C7] p-4 shadow-[0_18px_50px_rgba(124,69,69,0.08)] sm:p-6">
          <div className="mb-5">
            <p className="text-sm font-medium text-[#A24D4D]">
              Evaluación dermatológica
            </p>
            <h1 className="mt-1 text-2xl font-semibold tracking-tight sm:text-3xl">
              Nuevo análisis
            </h1>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-zinc-600">
              Carga una fotografía clara y completa los datos para preparar el
              análisis de la piel.
            </p>
          </div>

          <div className="grid gap-4 lg:grid-cols-[1.05fr_0.95fr]">
            <section className="overflow-hidden rounded-3xl bg-[#FFF9F9] p-5 sm:p-6">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <h2 className="text-lg font-semibold">Carga de imagen</h2>
                  <p className="mt-1 text-sm text-zinc-500">
                    Formatos JPG o PNG
                  </p>
                </div>
                <span className="rounded-full bg-[#FBE1E1] px-3 py-1 text-xs font-medium text-[#A24D4D]">
                  Paso 1
                </span>
              </div>

              <label
                htmlFor="skin-image"
                className="group relative mt-5 flex min-h-105 cursor-pointer items-center justify-center overflow-hidden rounded-2xl border border-dashed border-[#E7B1B1] bg-white transition hover:border-[#E17171] hover:bg-[#FFF7F7]"
              >
                {previewUrl ? (
                  <>
                    <Image
                      src={previewUrl}
                      alt="Vista previa de la imagen seleccionada"
                      fill
                      unoptimized
                      className="object-cover"
                    />
                    <span className="absolute right-4 bottom-4 rounded-full bg-zinc-900/75 px-4 py-2 text-xs font-medium text-white backdrop-blur">
                      Cambiar imagen
                    </span>
                  </>
                ) : (
                  <div className="max-w-xs px-6 text-center">
                    <span className="mx-auto grid size-16 place-items-center rounded-full bg-[#FBE1E1] text-3xl text-[#E17171] transition group-hover:scale-105">
                      +
                    </span>
                    <p className="mt-5 font-semibold text-zinc-800">
                      Selecciona una fotografía
                    </p>
                    <p className="mt-2 text-sm leading-6 text-zinc-500">
                      Procura utilizar buena iluminación y evitar filtros o
                      sombras intensas.
                    </p>
                  </div>
                )}

                <input
                  id="skin-image"
                  type="file"
                  accept="image/jpeg,image/png"
                  onChange={handleImageChange}
                  className="sr-only"
                />
              </label>

              <p className="mt-3 truncate text-xs text-zinc-500">
                {fileName || "Aún no has seleccionado un archivo"}
              </p>
            </section>

            <section className="rounded-3xl bg-[#FFF9F9] p-5 sm:p-6">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <h2 className="text-lg font-semibold">
                    Información del análisis
                  </h2>
                  <p className="mt-1 text-sm text-zinc-500">
                    Datos generales para contextualizar el resultado
                  </p>
                </div>
                <span className="rounded-full bg-[#FBE1E1] px-3 py-1 text-xs font-medium text-[#A24D4D]">
                  Paso 2
                </span>
              </div>

              <form className="mt-6 space-y-5" onSubmit={handleFormSubmit}>
                <div className="grid gap-5 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="patient-name"
                      className="mb-2 block text-sm font-medium text-zinc-700"
                    >
                      Nombre del paciente
                    </label>
                    <input
                      id="patient-name"
                      name="patientName"
                      type="text"
                      required
                      className="w-full rounded-xl border border-[#EED1D1] bg-white px-4 py-3 text-sm outline-none transition placeholder:text-zinc-400 focus:border-[#E17171] focus:ring-3 focus:ring-[#E17171]/15"
                      placeholder="Nombre completo"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="patient-age"
                      className="mb-2 block text-sm font-medium text-zinc-700"
                    >
                      Edad
                    </label>
                    <input
                      id="patient-age"
                      name="patientAge"
                      type="number"
                      min="1"
                      max="120"
                      required
                      className="w-full rounded-xl border border-[#EED1D1] bg-white px-4 py-3 text-sm outline-none transition placeholder:text-zinc-400 focus:border-[#E17171] focus:ring-3 focus:ring-[#E17171]/15"
                      placeholder="Ej. 28"
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="skin-zone"
                    className="mb-2 block text-sm font-medium text-zinc-700"
                  >
                    Zona de la piel
                  </label>
                  <select
                    id="skin-zone"
                    name="skinZone"
                    required
                    defaultValue=""
                    className="w-full rounded-xl border border-[#EED1D1] bg-white px-4 py-3 text-sm outline-none transition focus:border-[#E17171] focus:ring-3 focus:ring-[#E17171]/15"
                  >
                    <option value="" disabled>
                      Selecciona una zona
                    </option>
                    <option value="rostro">Rostro</option>
                    <option value="cuello">Cuello</option>
                    <option value="torso">Torso</option>
                    <option value="brazos">Brazos</option>
                    <option value="piernas">Piernas</option>
                    <option value="otra">Otra</option>
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="symptoms"
                    className="mb-2 block text-sm font-medium text-zinc-700"
                  >
                    Síntomas observados
                  </label>
                  <input
                    id="symptoms"
                    name="symptoms"
                    type="text"
                    className="w-full rounded-xl border border-[#EED1D1] bg-white px-4 py-3 text-sm outline-none transition placeholder:text-zinc-400 focus:border-[#E17171] focus:ring-3 focus:ring-[#E17171]/15"
                    placeholder="Ej. irritación, cambio de color, picazón"
                  />
                </div>

                <div>
                  <label
                    htmlFor="notes"
                    className="mb-2 block text-sm font-medium text-zinc-700"
                  >
                    Notas adicionales
                  </label>
                  <textarea
                    id="notes"
                    name="notes"
                    rows={5}
                    className="w-full resize-none rounded-xl border border-[#EED1D1] bg-white px-4 py-3 text-sm outline-none transition placeholder:text-zinc-400 focus:border-[#E17171] focus:ring-3 focus:ring-[#E17171]/15"
                    placeholder="Agrega información relevante para el análisis..."
                  />
                </div>

                {formMessage && (
                  <p
                    role="status"
                    className="rounded-xl bg-[#FBE1E1] px-4 py-3 text-sm text-[#8E4545]"
                  >
                    {formMessage}
                  </p>
                )}

                <button
                  type="submit"
                  className="w-full rounded-xl bg-[#E17171] px-5 py-3.5 font-semibold text-white shadow-sm transition hover:bg-[#C95F5F] focus:ring-4 focus:ring-[#E17171]/25 focus:outline-none"
                >
                  Preparar análisis
                </button>

                <p className="text-center text-xs leading-5 text-zinc-500">
                  Esta herramienta brinda apoyo informativo y no sustituye la
                  evaluación de un profesional de la salud.
                </p>
              </form>
            </section>
          </div>
        </section>
      </div>
    </main>
  );
}
