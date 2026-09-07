# Frontend — Tsubaki Vision

UI en Next.js 15 (App Router) para Tsubaki Vision. Consume la API del
[`backend`](../backend/README.md) — nunca llama directamente al servicio de
`models`.

## Objetivo

Ofrecer el flujo de registro/login, gestión de perfil y la pantalla de
diagnóstico (subir imagen + datos clínicos, ver la opinión generada) e
historial de predicciones del usuario autenticado.

## Estructura del proyecto

```text
frontend/
├── app/
│   ├── layout.tsx, globals.css        # Layout raíz y estilos globales
│   ├── <ruta>/page.tsx                # Rutas del App Router: SOLO re-exportan la page real
│   │   # ej. app/dashboard/page.tsx -> export default DashboardPage (definida en app/pages)
│   ├── pages/                         # Implementación real de cada página (componentes "page")
│   │   ├── auth-page.tsx, dashboard-page.tsx, profile-page.tsx, ...
│   ├── components/                    # Componentes UI reutilizables entre páginas
│   ├── layouts/                       # Wrappers de layout (admin-layout, auth-layout, user-layout)
│   ├── providers/                     # Providers de React Context (auth-provider, etc.)
│   ├── context/                       # Definición de los React Context (sin lógica de UI)
│   ├── hooks/                         # Hooks reutilizables (use-auth, use-session-state)
│   └── api/                           # Capa de acceso a la API del backend (client.ts, auth.ts, predictions.ts)
├── lib/supabase.ts                    # Cliente de Supabase (auth directa desde el navegador)
└── public/                            # Assets estáticos
```

## Arquitectura y convenciones

- **Separación ruta / página**: los archivos bajo `app/<ruta>/page.tsx` son
  wrappers delgados que solo importan y re-exportan el componente real desde
  `app/pages/<nombre>-page.tsx`. Toda la lógica e implementación de la
  pantalla vive en `app/pages/`, nunca en el archivo de ruta.
- **Capa `api/`**: cualquier llamada HTTP al `backend` pasa por
  `app/api/*.ts` (usa `client.ts` como base). Los componentes/páginas no
  hacen `fetch` directo.
- **Estado de sesión**: `use-session-state.ts` + `context/session-context.ts`
  + `providers/auth-provider.tsx` son la única fuente de verdad sobre el
  usuario autenticado. No duplicar estado de sesión en componentes locales.
- **Layouts**: cada grupo de páginas usa el layout correspondiente en
  `layouts/` (`auth-layout`, `user-layout`, `admin-layout`) en lugar de
  reimplementar la estructura visual común.
- **Componentes reutilizables** van en `components/`; componentes usados en
  una sola página viven junto a esa página o en la misma carpeta de
  `app/pages/`.
- Este proyecto usa Next.js 15: antes de usar una API o convención que no
  reconozcas, revisa `node_modules/next/dist/docs/` (ver `AGENTS.md`), puede
  haber cambiado respecto a versiones previas.

## Prohibido

- ❌ Poner lógica de negocio o llamadas `fetch`/`axios` directas dentro de
  `app/<ruta>/page.tsx` — ese archivo solo re-exporta.
- ❌ Llamar directamente al servicio `models` (puerto 8000) desde el
  frontend; todo pasa por el `backend`.
- ❌ Hacer `fetch` a la API del backend fuera de `app/api/`.
- ❌ Guardar tokens/secretos de Supabase o del backend hardcodeados en el
  código; deben salir de variables de entorno (`NEXT_PUBLIC_*` / `.env`).
- ❌ Duplicar estado de autenticación fuera de `use-session-state` /
  `session-context`.
- ❌ Commitear `.env*`, `node_modules/` o el build de `.next/`.

