import { apiFetch } from "./client";

export type AdminUser = {
  userProfileId: number;
  email: string;
  name: string;
  lastName: string;
  profilePicture: string;
  age: number;
  state: string;
  city: string;
  role: string;
  createdAt: string;
  updatedAt: string;
};

export type UsersQuery = {
  search?: string;
  role?: string;
  state?: string;
  page: number;
  pageSize: number;
};

export type UpdateUserData = {
  name?: string;
  lastName?: string;
  age?: number;
  state?: string;
  city?: string;
  role?: string;
};

export type PagedResult<T> = {
  items: T[];
  page: number;
  pageSize: number;
  totalCount: number;
  totalPages: number;
};

export const usersApi = {
  /** Lista paginada de usuarios (solo admin). Endpoint: GET /api/auth/all-users */
  search: ({ search, role, state, page, pageSize }: UsersQuery): Promise<Response> => {
    const params = new URLSearchParams({ page: String(page), pageSize: String(pageSize) });
    if (search) params.set("search", search);
    if (role) params.set("role", role);
    if (state) params.set("state", state);
    return apiFetch(`/api/auth/all-users?${params.toString()}`);
  },

  /** Modifica a un usuario (solo admin). Endpoint: PUT /api/auth/users/{id} */
  update: (userProfileId: number, data: UpdateUserData): Promise<Response> =>
    apiFetch(`/api/auth/users/${userProfileId}`, {
      method: "PUT",
      body: JSON.stringify(data),
    }),

  /** Elimina a un usuario (solo admin). Endpoint: DELETE /api/auth/users/{id} */
  delete: (userProfileId: number): Promise<Response> =>
    apiFetch(`/api/auth/users/${userProfileId}`, { method: "DELETE" }),
};
