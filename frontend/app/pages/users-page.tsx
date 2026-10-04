"use client";

import Image from "next/image";
import Swal from "sweetalert2";
import { FormEvent, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "../hooks/use-auth";
import { useSession } from "../context/session-context";
import { UserLayout } from "../layouts/user-layout";
import { CustomSelect } from "../components/custom-select";
import { Pagination } from "../components/pagination";
import { UserEditModal } from "../components/user-edit-modal";
import { usersApi, type AdminUser, type PagedResult } from "../api/users";
import { MEXICO_STATE_OPTIONS } from "../../lib/mexico-locations";

const PAGE_SIZE = 10;

const ROLE_FILTER_OPTIONS = [
  { value: "", label: "Todos los roles" },
  { value: "user", label: "Usuario" },
  { value: "admin", label: "Administrador" },
];

const STATE_FILTER_OPTIONS = [{ value: "", label: "Todos los estados" }, ...MEXICO_STATE_OPTIONS];

const ROLE_LABEL: Record<string, string> = { user: "Usuario", admin: "Administrador" };

type UserFilters = { role: string; state: string };

const EMPTY_FILTERS: UserFilters = { role: "", state: "" };

const INPUT_CLASS =
  "rounded-2xl border border-[#EED1D1] bg-white px-4 py-3 text-sm text-zinc-700 outline-none transition focus:border-[#E36B52] focus:ring-3 focus:ring-[#E36B52]/15";

function formatDate(value: string): string {
  return new Date(value).toLocaleDateString("es-MX", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

function UserAvatar({ user }: { user: AdminUser }) {
  if (user.profilePicture) {
    return (
      <Image
        src={user.profilePicture}
        alt={`Foto de perfil de ${user.name}`}
        width={36}
        height={36}
        unoptimized
        className="size-9 shrink-0 rounded-full object-cover"
      />
    );
  }
  return (
    <span className="grid size-9 shrink-0 place-items-center rounded-full bg-[#E36B52] text-sm font-bold text-white">
      {(user.email || "?").charAt(0).toUpperCase()}
    </span>
  );
}

export function UsersPage() {
  const router = useRouter();
  const { user, loading } = useAuth();
  const { logout } = useSession();

  const isAdmin = user?.role === "admin";

  // Filtros en edición: no disparan ninguna petición hasta pulsar "Buscar".
  const [filters, setFilters] = useState<UserFilters>(EMPTY_FILTERS);
  // Texto de la barra de búsqueda (solo visible tras la primera búsqueda).
  const [searchText, setSearchText] = useState("");
  const [result, setResult] = useState<PagedResult<AdminUser> | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [hasSearched, setHasSearched] = useState(false);
  const [editingUser, setEditingUser] = useState<AdminUser | null>(null);

  // Consulta efectivamente aplicada (la que produjo `result`), usada al paginar.
  const appliedQuery = useRef<{ filters: UserFilters; search: string }>({
    filters: EMPTY_FILTERS,
    search: "",
  });
  const requestId = useRef(0);

  useEffect(() => {
    if (!loading && user && !isAdmin) {
      router.replace("/dashboard");
    }
  }, [loading, user, isAdmin, router]);

  async function runSearch(query: { filters: UserFilters; search: string }, page: number) {
    const currentRequest = ++requestId.current;
    setIsLoading(true);
    setErrorMessage("");

    try {
      const res = await usersApi.search({
        search: query.search || undefined,
        role: query.filters.role || undefined,
        state: query.filters.state || undefined,
        page,
        pageSize: PAGE_SIZE,
      });
      if (currentRequest !== requestId.current) return;

      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        setErrorMessage((body as { message?: string }).message ?? `Error ${res.status}`);
        return;
      }

      appliedQuery.current = query;
      setResult((await res.json()) as PagedResult<AdminUser>);
      setHasSearched(true);
    } catch (err) {
      if (currentRequest !== requestId.current) return;
      setErrorMessage(
        err instanceof Error ? err.message : "No se pudo conectar con el servidor.",
      );
    } finally {
      if (currentRequest === requestId.current) setIsLoading(false);
    }
  }

  function handleFilterSearch() {
    setSearchText("");
    runSearch({ filters, search: "" }, 1);
  }

  function handleTextSearch(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    runSearch({ filters: appliedQuery.current.filters, search: searchText.trim() }, 1);
  }

  function handleUserSaved(updated: AdminUser) {
    setResult((current) =>
      current
        ? {
            ...current,
            items: current.items.map((item) =>
              item.userProfileId === updated.userProfileId ? updated : item,
            ),
          }
        : current,
    );
    setEditingUser(null);
  }

  async function handleDelete(target: AdminUser) {
    const confirmation = await Swal.fire({
      title: "¿Eliminar este usuario?",
      text: `Se eliminará a "${target.name} ${target.lastName}" junto con su cuenta y sus análisis. Esta acción no se puede deshacer.`,
      icon: "warning",
      showCancelButton: true,
      confirmButtonText: "Eliminar",
      cancelButtonText: "Cancelar",
      confirmButtonColor: "#DC2626",
      cancelButtonColor: "#9CA3AF",
    });
    if (!confirmation.isConfirmed) return;

    try {
      const res = await usersApi.delete(target.userProfileId);
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error((body as { message?: string }).message ?? `Error ${res.status}`);
      }
    } catch (err) {
      await Swal.fire({
        icon: "error",
        title: "No se pudo eliminar",
        text: err instanceof Error ? err.message : "No se pudo conectar con el servidor.",
        confirmButtonColor: "#E36B52",
      });
      return;
    }

    // Recarga la página actual (o la anterior si esta quedó vacía).
    const current = result;
    const page =
      current && current.items.length === 1 && current.page > 1 ? current.page - 1 : (current?.page ?? 1);
    await runSearch(appliedQuery.current, page);
  }

  function handleClear() {
    requestId.current++;
    setFilters(EMPTY_FILTERS);
    setSearchText("");
    setResult(null);
    setHasSearched(false);
    setIsLoading(false);
    setErrorMessage("");
    appliedQuery.current = { filters: EMPTY_FILTERS, search: "" };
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

  if (!user || !isAdmin) return null;

  const hasActiveFilters = filters.role !== "" || filters.state !== "" || hasSearched;

  return (
    <UserLayout user={user} onLogout={handleLogout}>
      <section className="hero-gradient-card mt-5 rounded-3xl p-4 shadow-[0_18px_50px_rgba(124,69,69,0.08)] sm:p-6">
        <div className="mb-5">
          <p className="text-sm font-medium text-[#A24D4D]">Administración</p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight sm:text-3xl">Usuarios</h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-zinc-600">
            Selecciona los filtros y pulsa Buscar para consultar los usuarios registrados.
          </p>
        </div>

        <div className="mb-4 grid gap-3 rounded-3xl bg-white p-4 shadow-sm sm:grid-cols-2 lg:grid-cols-4">
          <CustomSelect
            options={ROLE_FILTER_OPTIONS}
            value={filters.role}
            onChange={(role) => setFilters((current) => ({ ...current, role }))}
            placeholder="Todos los roles"
          />
          <CustomSelect
            options={STATE_FILTER_OPTIONS}
            value={filters.state}
            onChange={(state) => setFilters((current) => ({ ...current, state }))}
            placeholder="Todos los estados"
            searchable
          />
          <button
            type="button"
            onClick={handleFilterSearch}
            disabled={isLoading}
            className="rounded-2xl bg-[#E36B52] px-4 py-3 text-sm font-medium text-white transition hover:bg-[#C8503A] disabled:cursor-not-allowed disabled:opacity-60"
          >
            Buscar
          </button>
          <button
            type="button"
            onClick={handleClear}
            disabled={!hasActiveFilters}
            className="rounded-2xl bg-[#FBE6EA] px-4 py-3 text-sm font-medium text-[#C8503A] transition hover:bg-[#F6D3D3] disabled:cursor-not-allowed disabled:opacity-50"
          >
            Limpiar filtros
          </button>
        </div>

        {hasSearched && (
          <form
            onSubmit={handleTextSearch}
            className="mb-4 flex flex-col gap-3 rounded-3xl bg-white p-4 shadow-sm sm:flex-row"
          >
            <input
              type="search"
              value={searchText}
              onChange={(e) => setSearchText(e.target.value)}
              placeholder="Buscar por nombre, apellido o correo"
              maxLength={100}
              className={`${INPUT_CLASS} flex-1`}
            />
            <button
              type="submit"
              disabled={isLoading}
              className="rounded-2xl bg-[#FBE6EA] px-6 py-3 text-sm font-medium text-[#C8503A] transition hover:bg-[#F6D3D3] disabled:cursor-not-allowed disabled:opacity-50"
            >
              Buscar en resultados
            </button>
          </form>
        )}

        {errorMessage ? (
          <div className="rounded-3xl bg-white p-6 text-sm text-red-600 shadow-sm">
            {errorMessage}
          </div>
        ) : isLoading && !result ? (
          <div className="flex items-center gap-3 rounded-3xl bg-white p-6 text-zinc-600 shadow-sm">
            <span className="size-5 animate-spin rounded-full border-2 border-[#E36B52] border-t-transparent" />
            Buscando usuarios...
          </div>
        ) : result ? (
          <div className={isLoading ? "opacity-60 transition" : "transition"}>
            {result.items.length === 0 ? (
              <div className="rounded-3xl bg-white p-6 text-center text-sm text-zinc-600 shadow-sm">
                No se encontraron usuarios con esos criterios.
              </div>
            ) : (
              <div className="overflow-x-auto rounded-3xl bg-white shadow-sm">
                <table className="w-full min-w-208 text-left text-sm">
                  <thead>
                    <tr className="border-b border-[#EED1D1] text-xs uppercase tracking-wide text-[#A24D4D]">
                      <th className="px-5 py-4 font-semibold">Usuario</th>
                      <th className="px-5 py-4 font-semibold">Rol</th>
                      <th className="px-5 py-4 font-semibold">Edad</th>
                      <th className="px-5 py-4 font-semibold">Ubicación</th>
                      <th className="px-5 py-4 font-semibold">Registro</th>
                      <th className="px-5 py-4 text-right font-semibold">Acciones</th>
                    </tr>
                  </thead>
                  <tbody>
                    {result.items.map((item) => (
                      <tr
                        key={item.userProfileId}
                        className="border-b border-[#F6E3E3] last:border-0 hover:bg-[#FFF8F6]"
                      >
                        <td className="px-5 py-3">
                          <div className="flex items-center gap-3">
                            <UserAvatar user={item} />
                            <div className="min-w-0">
                              <p className="truncate font-medium text-zinc-900">
                                {item.name} {item.lastName}
                              </p>
                              <p className="truncate text-xs text-zinc-500">{item.email}</p>
                            </div>
                          </div>
                        </td>
                        <td className="px-5 py-3">
                          <span
                            className={[
                              "rounded-full px-3 py-1 text-xs font-medium",
                              item.role === "admin"
                                ? "bg-[#E36B52]/15 text-[#C8503A]"
                                : "bg-[#FBE6EA] text-zinc-700",
                            ].join(" ")}
                          >
                            {ROLE_LABEL[item.role] ?? item.role}
                          </span>
                        </td>
                        <td className="px-5 py-3 text-zinc-700">{item.age || "—"}</td>
                        <td className="px-5 py-3 text-zinc-700">
                          {item.city && item.state ? `${item.city}, ${item.state}` : "—"}
                        </td>
                        <td className="px-5 py-3 text-zinc-700">{formatDate(item.createdAt)}</td>
                        <td className="px-5 py-3">
                          <div className="flex justify-end gap-2">
                            <button
                              type="button"
                              onClick={() => setEditingUser(item)}
                              className="rounded-full bg-[#FBE6EA] px-4 py-1.5 text-xs font-medium text-[#C8503A] transition hover:bg-[#F6D3D3]"
                            >
                              Editar
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDelete(item)}
                              disabled={item.userProfileId === user.userProfileId}
                              title={
                                item.userProfileId === user.userProfileId
                                  ? "No puedes eliminar tu propia cuenta"
                                  : undefined
                              }
                              className="rounded-full bg-red-50 px-4 py-1.5 text-xs font-medium text-red-600 transition hover:bg-red-100 disabled:cursor-not-allowed disabled:opacity-40"
                            >
                              Eliminar
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            <div className="mt-4 flex flex-col items-center gap-3">
              <p className="text-xs text-zinc-600">
                {result.totalCount} {result.totalCount === 1 ? "usuario" : "usuarios"} · Página{" "}
                {result.page} de {Math.max(result.totalPages, 1)}
              </p>
              <Pagination
                page={result.page}
                totalPages={result.totalPages}
                disabled={isLoading}
                onPageChange={(page) => runSearch(appliedQuery.current, page)}
              />
            </div>
          </div>
        ) : null}
      </section>

      {editingUser && (
        <UserEditModal
          user={editingUser}
          isSelf={editingUser.userProfileId === user.userProfileId}
          onClose={() => setEditingUser(null)}
          onSaved={handleUserSaved}
        />
      )}
    </UserLayout>
  );
}
