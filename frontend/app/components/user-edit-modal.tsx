"use client";

import { FormEvent, useEffect, useState } from "react";
import { CustomSelect } from "./custom-select";
import { LocationSelect } from "./location-select";
import { usersApi, type AdminUser } from "../api/users";
import { isValidMexicoLocation } from "../../lib/mexico-locations";

type UserEditModalProps = {
  user: AdminUser;
  /** El admin autenticado no puede quitarse su propio rol. */
  isSelf: boolean;
  onClose: () => void;
  onSaved: (user: AdminUser) => void;
};

const ROLE_OPTIONS = [
  { value: "user", label: "Usuario" },
  { value: "admin", label: "Administrador" },
];

const INPUT_CLASS =
  "w-full rounded-xl border border-[#EED1D1] bg-[#FFF9F9] px-4 py-3.5 text-zinc-900 outline-none transition focus:border-[#E36B52] focus:bg-white focus:ring-3 focus:ring-[#E36B52]/15";

export function UserEditModal({ user, isSelf, onClose, onSaved }: UserEditModalProps) {
  const [name, setName] = useState(user.name);
  const [lastName, setLastName] = useState(user.lastName);
  const [age, setAge] = useState(user.age ? String(user.age) : "");
  const [state, setState] = useState(user.state);
  const [city, setCity] = useState(user.city);
  const [role, setRole] = useState(user.role);
  const [isSaving, setIsSaving] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [onClose]);

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setErrorMessage("");

    if (!name.trim() || !lastName.trim()) {
      setErrorMessage("El nombre y el apellido son obligatorios.");
      return;
    }
    const parsedAge = age === "" ? undefined : Number(age);
    if (parsedAge !== undefined && (!Number.isInteger(parsedAge) || parsedAge < 0 || parsedAge > 120)) {
      setErrorMessage("La edad debe estar entre 0 y 120.");
      return;
    }
    const locationChanged = state !== user.state || city !== user.city;
    if (locationChanged && !isValidMexicoLocation(state, city)) {
      setErrorMessage("Selecciona un estado y una ciudad de México.");
      return;
    }

    setIsSaving(true);
    try {
      const res = await usersApi.update(user.userProfileId, {
        name: name.trim(),
        lastName: lastName.trim(),
        age: parsedAge,
        ...(locationChanged ? { state, city } : {}),
        role,
      });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        setErrorMessage((body as { message?: string }).message ?? `Error ${res.status}`);
        return;
      }
      onSaved((await res.json()) as AdminUser);
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : "No se pudo conectar con el servidor.");
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Editar usuario: ${user.name} ${user.lastName}`}
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-900/50 p-4"
    >
      <form
        onClick={(e) => e.stopPropagation()}
        onSubmit={handleSubmit}
        className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-3xl bg-white p-6 shadow-xl"
      >
        <h2 className="text-xl font-semibold tracking-tight text-zinc-900">Editar usuario</h2>
        <p className="mt-1 text-sm text-zinc-500">{user.email}</p>

        <div className="mt-5 grid gap-5 sm:grid-cols-2">
          <div>
            <label className="mb-2 block text-sm font-medium text-zinc-700" htmlFor="user-name">
              Nombre
            </label>
            <input
              id="user-name"
              type="text"
              value={name}
              maxLength={100}
              onChange={(e) => setName(e.target.value)}
              className={INPUT_CLASS}
            />
          </div>
          <div>
            <label className="mb-2 block text-sm font-medium text-zinc-700" htmlFor="user-lastName">
              Apellido
            </label>
            <input
              id="user-lastName"
              type="text"
              value={lastName}
              maxLength={100}
              onChange={(e) => setLastName(e.target.value)}
              className={INPUT_CLASS}
            />
          </div>
        </div>

        <div className="mt-5 grid gap-5 sm:grid-cols-2">
          <div>
            <label className="mb-2 block text-sm font-medium text-zinc-700" htmlFor="user-age">
              Edad
            </label>
            <input
              id="user-age"
              type="number"
              min={0}
              max={120}
              value={age}
              onChange={(e) => setAge(e.target.value)}
              className={INPUT_CLASS}
            />
          </div>
          <div>
            <label className="mb-2 block text-sm font-medium text-zinc-700">Rol</label>
            <CustomSelect
              options={ROLE_OPTIONS}
              value={role}
              onChange={setRole}
              disabled={isSelf}
            />
            {isSelf && (
              <p className="mt-1 text-xs text-zinc-500">No puedes cambiar tu propio rol.</p>
            )}
          </div>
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

        {errorMessage && <p className="mt-5 text-sm text-red-600">{errorMessage}</p>}

        <div className="mt-6 flex justify-end gap-3">
          <button
            type="button"
            onClick={onClose}
            disabled={isSaving}
            className="rounded-2xl bg-[#FBE6EA] px-5 py-3 text-sm font-medium text-[#C8503A] transition hover:bg-[#F6D3D3] disabled:opacity-50"
          >
            Cancelar
          </button>
          <button
            type="submit"
            disabled={isSaving}
            className="rounded-2xl bg-[#E36B52] px-5 py-3 text-sm font-medium text-white transition hover:bg-[#C8503A] disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isSaving ? "Guardando..." : "Guardar cambios"}
          </button>
        </div>
      </form>
    </div>
  );
}
