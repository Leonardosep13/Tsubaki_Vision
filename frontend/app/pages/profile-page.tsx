"use client";

import Image from "next/image";
import { ChangeEvent, FormEvent, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "../hooks/use-auth";
import { useSession } from "../context/session-context";
import { UserLayout } from "../layouts/user-layout";
import { ImageCropModal } from "../components/image-crop-modal";
import { LocationSelect } from "../components/location-select";
import { authApi } from "../api/auth";
import { isValidMexicoLocation } from "../../lib/mexico-locations";

const ACCEPTED_PICTURE_TYPES = ["image/jpeg", "image/png", "image/webp"];
const MAX_PICTURE_SIZE_BYTES = 5 * 1024 * 1024;

export function ProfilePage() {
  const router = useRouter();
  const { user, loading } = useAuth();
  const { logout, setUser } = useSession();

  const pictureInputRef = useRef<HTMLInputElement>(null);
  const [name, setName] = useState("");
  const [lastName, setLastName] = useState("");
  const [age, setAge] = useState("");
  const [state, setState] = useState("");
  const [city, setCity] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const [isUploadingPicture, setIsUploadingPicture] = useState(false);
  const [message, setMessage] = useState("");
  const [errorMessage, setErrorMessage] = useState("");
  const [pendingPicture, setPendingPicture] = useState<{
    src: string;
    name: string;
  } | null>(null);

  // Precarga los campos editables la primera vez que llega el perfil
  // (patrón "adjusting state during render", sin useEffect).
  const [loadedProfileId, setLoadedProfileId] = useState<number | null>(null);
  if (user && loadedProfileId !== user.userProfileId) {
    setLoadedProfileId(user.userProfileId);
    setName(user.name);
    setLastName(user.lastName);
    setAge(String(user.age));
    setState(user.state);
    setCity(user.city);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMessage("");
    setErrorMessage("");

    if (!isValidMexicoLocation(state, city)) {
      setErrorMessage("Selecciona un estado y una ciudad de México.");
      return;
    }

    setIsSaving(true);

    try {
      const res = await authApi.updateProfile({
        name,
        lastName,
        age: age ? Number(age) : undefined,
        state,
        city,
      });

      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        const msg = (body as { message?: string }).message ?? `Error ${res.status}`;
        setErrorMessage(msg);
        return;
      }

      setUser(await res.json());
      setMessage("Perfil actualizado correctamente.");
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : "No se pudo conectar con el servidor.",
      );
    } finally {
      setIsSaving(false);
    }
  }

  function handlePictureChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;

    if (!ACCEPTED_PICTURE_TYPES.includes(file.type)) {
      setErrorMessage("Usa una imagen JPG, PNG o WEBP.");
      return;
    }
    if (file.size > MAX_PICTURE_SIZE_BYTES) {
      setErrorMessage("La imagen no puede superar 5 MB.");
      return;
    }

    setMessage("");
    setErrorMessage("");
    setPendingPicture({ src: URL.createObjectURL(file), name: file.name });
  }

  function handleCropCancel() {
    if (pendingPicture) URL.revokeObjectURL(pendingPicture.src);
    setPendingPicture(null);
  }

  async function handleCropConfirm(file: File) {
    if (pendingPicture) URL.revokeObjectURL(pendingPicture.src);
    setPendingPicture(null);
    setIsUploadingPicture(true);

    try {
      const res = await authApi.uploadProfilePicture(file);
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        const msg = (body as { message?: string }).message ?? `Error ${res.status}`;
        setErrorMessage(msg);
        return;
      }

      setUser(await res.json());
      setMessage("Foto de perfil actualizada.");
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : "No se pudo conectar con el servidor.",
      );
    } finally {
      setIsUploadingPicture(false);
    }
  }

  async function handleLogout() {
    await logout();
    router.replace("/auth");
    router.refresh();
  }

  if (loading) {
    return (
      <main className="app-gradient-bg grid min-h-screen place-items-center">
        <div className="flex items-center gap-3 text-zinc-600">
          <span className="size-5 animate-spin rounded-full border-2 border-[#E36B52] border-t-transparent" />
          Cargando tu espacio...
        </div>
      </main>
    );
  }

  if (!user) return null;

  return (
    <UserLayout user={user} onLogout={handleLogout}>
      <section className="hero-gradient-card mt-5 rounded-3xl p-4 shadow-[0_18px_50px_rgba(124,69,69,0.08)] sm:p-6">
        <div className="mb-5">
          <p className="text-sm font-medium text-[#A24D4D]">Tu cuenta</p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight sm:text-3xl">
            Perfil de usuario
          </h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-zinc-600">
            Consulta y actualiza tus datos personales.
          </p>
        </div>

        <div className="grid gap-4 lg:grid-cols-[0.9fr_1.1fr]">
          <div className="flex flex-col items-center gap-4 rounded-3xl bg-[#FFF9F9] p-6 text-center">
            {user.profilePicture ? (
              <Image
                src={user.profilePicture}
                alt={`Foto de perfil de ${user.name}`}
                width={128}
                height={128}
                unoptimized
                className="size-32 rounded-full object-cover"
              />
            ) : (
              <span className="grid size-32 place-items-center rounded-full bg-[#E36B52] text-4xl font-bold text-white">
                {user.email.charAt(0).toUpperCase()}
              </span>
            )}

            <div>
              <p className="text-lg font-semibold text-zinc-900">
                {user.name} {user.lastName}
              </p>
              <p className="text-sm text-zinc-500">{user.email}</p>
            </div>

            <button
              type="button"
              onClick={() => pictureInputRef.current?.click()}
              disabled={isUploadingPicture}
              className="rounded-full bg-[#FBE1E1] px-4 py-2 text-sm font-medium text-[#A24D4D] transition hover:bg-[#F1C7C7] disabled:opacity-60"
            >
              {isUploadingPicture ? "Subiendo..." : "Cambiar foto"}
            </button>
            <input
              ref={pictureInputRef}
              type="file"
              accept={ACCEPTED_PICTURE_TYPES.join(",")}
              className="hidden"
              onChange={handlePictureChange}
            />
          </div>

          <form
            onSubmit={handleSubmit}
            className="rounded-3xl bg-white p-5 sm:p-6"
          >
            <div className="grid gap-5 sm:grid-cols-2">
              <div>
                <label
                  className="mb-2 block text-sm font-medium text-zinc-700"
                  htmlFor="profile-name"
                >
                  Nombre
                </label>
                <input
                  id="profile-name"
                  type="text"
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  className="w-full rounded-xl border border-[#EED1D1] bg-[#FFF9F9] px-4 py-3.5 text-zinc-900 outline-none transition focus:border-[#E36B52] focus:bg-white focus:ring-3 focus:ring-[#E36B52]/15"
                />
              </div>

              <div>
                <label
                  className="mb-2 block text-sm font-medium text-zinc-700"
                  htmlFor="profile-lastName"
                >
                  Apellido
                </label>
                <input
                  id="profile-lastName"
                  type="text"
                  value={lastName}
                  onChange={(event) => setLastName(event.target.value)}
                  className="w-full rounded-xl border border-[#EED1D1] bg-[#FFF9F9] px-4 py-3.5 text-zinc-900 outline-none transition focus:border-[#E36B52] focus:bg-white focus:ring-3 focus:ring-[#E36B52]/15"
                />
              </div>
            </div>

            <div className="mt-5">
              <label
                className="mb-2 block text-sm font-medium text-zinc-700"
                htmlFor="profile-age"
              >
                Edad
              </label>
              <input
                id="profile-age"
                type="number"
                min={0}
                max={120}
                value={age}
                onChange={(event) => setAge(event.target.value)}
                className="w-full max-w-40 rounded-xl border border-[#EED1D1] bg-[#FFF9F9] px-4 py-3.5 text-zinc-900 outline-none transition focus:border-[#E36B52] focus:bg-white focus:ring-3 focus:ring-[#E36B52]/15"
              />
            </div>

            <div className="mt-5">
              <LocationSelect
                state={state}
                city={city}
                onChange={(location) => {
                  setState(location.state);
                  setCity(location.city);
                }}
              />
            </div>

            <div className="mt-5">
              <label
                className="mb-2 block text-sm font-medium text-zinc-700"
                htmlFor="profile-email"
              >
                Correo electrónico
              </label>
              <input
                id="profile-email"
                type="email"
                value={user.email}
                disabled
                className="w-full cursor-not-allowed rounded-xl border border-[#EED1D1] bg-zinc-100 px-4 py-3.5 text-zinc-500 outline-none"
              />
            </div>

            {message && (
              <p className="mt-4 text-sm font-medium text-emerald-600">{message}</p>
            )}
            {errorMessage && (
              <p className="mt-4 text-sm font-medium text-red-600">{errorMessage}</p>
            )}

            <button
              type="submit"
              disabled={isSaving}
              className="mt-6 w-full rounded-full bg-[#E36B52] px-6 py-3 text-sm font-semibold text-white transition hover:bg-[#C8503A] disabled:opacity-60 sm:w-auto"
            >
              {isSaving ? "Guardando..." : "Guardar cambios"}
            </button>
          </form>
        </div>
      </section>

      {pendingPicture && (
        <ImageCropModal
          imageSrc={pendingPicture.src}
          fileName={pendingPicture.name}
          aspect={1}
          cropShape="round"
          onCancel={handleCropCancel}
          onConfirm={handleCropConfirm}
        />
      )}
    </UserLayout>
  );
}
