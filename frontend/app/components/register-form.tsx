"use client";

import Image from "next/image";
import { DragEvent, FormEvent, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "../../lib/supabase";
import { useSession } from "../context/session-context";
import { authApi } from "../api/auth";
import { ImageCropModal } from "./image-crop-modal";
import { LocationSelect } from "./location-select";
import { isValidMexicoLocation } from "../../lib/mexico-locations";

const ACCEPTED_PICTURE_TYPES = ["image/jpeg", "image/png", "image/webp"];
const MAX_PICTURE_SIZE_BYTES = 5 * 1024 * 1024;

export function RegisterForm() {
  const router = useRouter();
  const { login, setUser } = useSession();

  const pictureInputRef = useRef<HTMLInputElement>(null);
  const [isDraggingPicture, setIsDraggingPicture] = useState(false);
  const [pictureError, setPictureError] = useState("");

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [name, setName] = useState("");
  const [lastName, setLastName] = useState("");
  const [pictureFile, setPictureFile] = useState<File | null>(null);
  const [picturePreviewUrl, setPicturePreviewUrl] = useState<string | null>(null);
  const [pendingPicture, setPendingPicture] = useState<{
    src: string;
    name: string;
  } | null>(null);
  const [age, setAge] = useState("");
  const [state, setState] = useState("");
  const [city, setCity] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  function handlePictureSelected(file: File) {
    if (picturePreviewUrl) URL.revokeObjectURL(picturePreviewUrl);
    setPictureFile(file);
    setPicturePreviewUrl(URL.createObjectURL(file));
  }

  function processPictureFile(file: File | undefined | null) {
    if (!file) return;

    if (!ACCEPTED_PICTURE_TYPES.includes(file.type)) {
      setPictureError("Usa una imagen JPG, PNG o WEBP.");
      return;
    }

    if (file.size > MAX_PICTURE_SIZE_BYTES) {
      setPictureError("La imagen no puede superar 5 MB.");
      return;
    }

    setPictureError("");
    setPendingPicture({ src: URL.createObjectURL(file), name: file.name });
  }

  function handleCropCancel() {
    if (pendingPicture) URL.revokeObjectURL(pendingPicture.src);
    setPendingPicture(null);
  }

  function handleCropConfirm(file: File) {
    if (pendingPicture) URL.revokeObjectURL(pendingPicture.src);
    setPendingPicture(null);
    handlePictureSelected(file);
  }

  function handlePictureDrop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    setIsDraggingPicture(false);
    processPictureFile(event.dataTransfer.files?.[0]);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");

    if (password !== confirmPassword) {
      setError("Las contraseñas no coinciden.");
      return;
    }

    if (!isValidMexicoLocation(state, city)) {
      setError("Selecciona un estado y una ciudad de México.");
      return;
    }

    setLoading(true);

    try {
      const { data, error: authError } = await supabase.auth.signUp({
        email,
        password,
      });

      if (authError) {
        setError(
          authError.message ??
            "No fue posible crear la cuenta. Revisa los datos ingresados.",
        );
        return;
      }

      const profileData = {
        name: name || undefined,
        lastName: lastName || undefined,
        age: age ? Number(age) : undefined,
        state,
        city,
      };

      if (data.session) {
        // Confirmación de correo deshabilitada: hay sesión inmediata,
        // así que creamos el perfil ahora mismo con los datos capturados.
        await login(data.session.access_token, profileData);

        if (pictureFile) {
          const uploadRes = await authApi.uploadProfilePicture(pictureFile);
          if (uploadRes.ok) {
            setUser(await uploadRes.json());
          }
        }

        router.push("/dashboard");
        router.refresh();
        return;
      }

      router.push("/auth");
    } catch {
      setError("No fue posible conectar con el servidor.");
    } finally {
      setLoading(false);
    }
  }

  return (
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
          className="w-full rounded-xl border border-[#EED1D1] bg-[#FFF9F9] px-4 py-3.5 text-zinc-900 outline-none transition placeholder:text-zinc-400 focus:border-[#E36B52] focus:bg-white focus:ring-3 focus:ring-[#E36B52]/15"
          placeholder="nombre@correo.com"
        />
      </div>

      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
        <div>
          <label
            className="mb-2 block text-sm font-medium text-zinc-700"
            htmlFor="name"
          >
            Nombre
          </label>
          <input
            id="name"
            type="text"
            autoComplete="given-name"
            required
            value={name}
            onChange={(event) => setName(event.target.value)}
            className="w-full rounded-xl border border-[#EED1D1] bg-[#FFF9F9] px-4 py-3.5 text-zinc-900 outline-none transition placeholder:text-zinc-400 focus:border-[#E36B52] focus:bg-white focus:ring-3 focus:ring-[#E36B52]/15"
            placeholder="Tu nombre"
          />
        </div>

        <div>
          <label
            className="mb-2 block text-sm font-medium text-zinc-700"
            htmlFor="lastName"
          >
            Apellido
          </label>
          <input
            id="lastName"
            type="text"
            autoComplete="family-name"
            required
            value={lastName}
            onChange={(event) => setLastName(event.target.value)}
            className="w-full rounded-xl border border-[#EED1D1] bg-[#FFF9F9] px-4 py-3.5 text-zinc-900 outline-none transition placeholder:text-zinc-400 focus:border-[#E36B52] focus:bg-white focus:ring-3 focus:ring-[#E36B52]/15"
            placeholder="Tu apellido"
          />
        </div>
      </div>

      <div>
        <label
          className="mb-2 block text-sm font-medium text-zinc-700"
          htmlFor="age"
        >
          Edad
        </label>
        <input
          id="age"
          type="number"
          min={0}
          max={120}
          required
          value={age}
          onChange={(event) => setAge(event.target.value)}
          className="w-full rounded-xl border border-[#EED1D1] bg-[#FFF9F9] px-4 py-3.5 text-zinc-900 outline-none transition placeholder:text-zinc-400 focus:border-[#E36B52] focus:bg-white focus:ring-3 focus:ring-[#E36B52]/15"
          placeholder="Tu edad"
        />
      </div>

      <LocationSelect
        state={state}
        city={city}
        onChange={(location) => {
          setState(location.state);
          setCity(location.city);
        }}
      />

      <div>
        <label className="mb-2 block text-sm font-medium text-zinc-700">
          Foto de perfil
        </label>

        <div
          role="button"
          tabIndex={0}
          onClick={() => pictureInputRef.current?.click()}
          onKeyDown={(event) => {
            if (event.key === "Enter" || event.key === " ") {
              pictureInputRef.current?.click();
            }
          }}
          onDragOver={(event) => {
            event.preventDefault();
            setIsDraggingPicture(true);
          }}
          onDragLeave={() => setIsDraggingPicture(false)}
          onDrop={handlePictureDrop}
          className={`flex min-h-40 cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border border-dashed px-4 py-6 text-center transition ${
            isDraggingPicture
              ? "border-[#E36B52] bg-[#FBE6EA]"
              : "border-[#EED1D1] bg-[#FFF9F9] hover:border-[#E36B52] hover:bg-[#FBE6EA]"
          }`}
        >
          {picturePreviewUrl ? (
            <Image
              src={picturePreviewUrl}
              alt="Vista previa de la foto de perfil"
              width={80}
              height={80}
              unoptimized
              className="size-20 rounded-full object-cover"
            />
          ) : (
            <span className="grid size-12 place-items-center rounded-full bg-[#FADCE2] text-xl text-[#E36B52]">
              +
            </span>
          )}

          <p className="text-sm font-medium text-zinc-700">
            Arrastra una imagen aquí o haz clic para seleccionarla
          </p>
          <p className="text-xs text-zinc-400">JPG, PNG o WEBP · máx. 5 MB</p>

          <input
            ref={pictureInputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            onChange={(event) => processPictureFile(event.target.files?.[0])}
            className="sr-only"
          />
        </div>

        {pictureError && (
          <p className="mt-2 text-sm text-red-700">{pictureError}</p>
        )}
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
          className="w-full rounded-xl border border-[#EED1D1] bg-[#FFF9F9] px-4 py-3.5 text-zinc-900 outline-none transition placeholder:text-zinc-400 focus:border-[#E36B52] focus:bg-white focus:ring-3 focus:ring-[#E36B52]/15"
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
          className="w-full rounded-xl border border-[#EED1D1] bg-[#FFF9F9] px-4 py-3.5 text-zinc-900 outline-none transition placeholder:text-zinc-400 focus:border-[#E36B52] focus:bg-white focus:ring-3 focus:ring-[#E36B52]/15"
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
        className="w-full rounded-xl bg-[#E36B52] px-4 py-3.5 font-semibold text-white shadow-[0_10px_24px_rgba(232,103,125,0.25)] transition hover:-translate-y-0.5 hover:bg-[#C8503A] disabled:cursor-not-allowed disabled:opacity-60"
      >
        {loading ? "Creando cuenta..." : "Crear cuenta"}
      </button>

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
    </form>
  );
}
