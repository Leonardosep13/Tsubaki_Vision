# Frontend — Tsubaki Vision

UI en Next.js 15 (App Router) para Tsubaki Vision. Consume la API del
[`backend`](../backend/README.md) — nunca llama directamente al servicio de
`models`.

## Objetivo

Ofrecer el flujo de registro/login, gestión de perfil y la pantalla de
predicción (subir imagen + datos clínicos, ver la opinión generada),
historial de predicciones del usuario autenticado (con revisión profesional) y, para administradores, la gestión de
usuarios y la vista **Análisis por Predicción** (consulta y descarga CSV de datos anonimizados).

## Rutas

| Ruta | Página (`app/pages/`) | Acceso |
|---|---|---|
| `/auth`, `/login`, `/register` | `auth-page` | Público |
| `/dashboard` | `dashboard-page` | Usuario: formulario de predicción (síntomas con dropdown, zona, ubicación) y resultado |
| `/history` | `history-page` | Usuario: historial con filtros, detalle, PDF, **revisión profesional** (¿fue correcta?) y borrado |
| `/profile` | `profile-page` | Usuario |
| `/users` | `users-page` | Solo admin: administración de usuarios |
| `/data` | `data-page` | Solo admin: **Análisis por Predicción** (plantillas, filtros, paginación y CSV) |
| `/terms`, `/privacy`, `/cookies` | páginas legales | Público |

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
│   │   # p. ej. custom-select, symptoms-select, location-select, pagination, prediction-history-list
│   ├── layouts/                       # Wrappers de layout (admin-layout, auth-layout, user-layout)
│   ├── providers/                     # Providers de React Context (auth-provider, etc.)
│   ├── context/                       # Definición de los React Context (sin lógica de UI)
│   ├── hooks/                         # Hooks reutilizables (use-auth, use-session-state)
│   └── api/                           # Capa de acceso a la API del backend (client.ts, auth.ts, predictions.ts)
├── lib/                               # Utilidades y catálogos compartidos por las páginas
│   ├── supabase.ts                    # Cliente de Supabase (auth directa desde el navegador)
│   ├── symptoms.ts                    # Catálogo cerrado de síntomas (sincronizado con SymptomCatalog.cs)
│   ├── skin-disease.ts                # Nombres legibles de las clases (incluye FueraDeAlcance)
│   ├── mexico-locations.*             # Catálogo INEGI de estados/ciudades
│   └── risk-level.ts                  # Umbrales de nivel de riesgo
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

## Formulario de predicción y catálogos

- **Síntomas**: `components/symptoms-select.tsx` es un dropdown de selección múltiple con buscador; los elegidos se
  muestran como etiquetas y se envían como inputs ocultos `symptoms` (`FormData.getAll`), unidos con `", "`.
  El catálogo es `lib/symptoms.ts` y **debe coincidir** con `backend/Services/SymptomCatalog.cs`: el backend rechaza
  cualquier etiqueta fuera de la lista.
- **Zona y ubicación**: `SKIN_ZONE_OPTIONS` (`analysis-form-card.tsx`) ↔ `ZoneCatalog.cs`; estado/ciudad con
  `location-select.tsx` y el catálogo INEGI.
- **Flujo**: `predictionsApi.predict` (`POST /api/predictions/predict`) devuelve el resultado y un
  `predictionDraftId`; al pulsar "Guardar en mi historial", `predictionsApi.save` reenvía solo ese id (el backend
  conserva el resultado de la IA). Si el borrador expiró, el usuario debe repetir la predicción.
- **Revisión profesional** (`/history`): en el detalle de cada predicción el usuario indica si fue **correcta** o
  **incorrecta** según un profesional (o la quita) con `predictionsApi.updateReview`
  (`PATCH /api/predictions/{id}/review`). Las tarjetas muestran "Sin revisión / Confirmada / Refutada".
- `formatSkinDisease` (`lib/skin-disease.ts`) traduce los valores canónicos (`CarcinomasEpidermicos`) a un nombre
  legible; los registros antiguos se muestran tal cual.

## Análisis por Predicción (`/data`, solo admin)

- Pantalla con el mismo patrón que `/users`: los filtros no consultan hasta pulsar **Buscar**; resultados en tabla
  con paginación (`components/pagination.tsx`).
- Plantillas: Geográfico, Series temporales, Reglas de asociación y Clustering (cada una con sus columnas).
  Filtros: fechas, estado, ciudad, zona, enfermedad, revisión; mínimo de casos (agregadas) y granularidad
  (series temporales).
- **Descargar CSV**: usa la última búsqueda aplicada y descarga todas las filas (no solo la página) con
  `predictionDataApi.exportCsv` (`fetch` + `Blob`, espera hasta 2 minutos). Los errores (límite de 500 000 filas,
  descarga en curso, etc.) se muestran con un aviso.
- API: `app/api/prediction-data.ts`. Detalle de plantillas y formato en
  [analisis-de-datos.md](../docs/analisis-de-datos.md). El nombre visible es "Análisis por Predicción"; la ruta sigue siendo
  `/data`.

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
- ❌ Cambiar el catálogo de síntomas, zonas o ubicaciones en el frontend sin actualizar el backend (y viceversa).
- ❌ Reenviar al backend el resultado de la IA (enfermedad, feedback, riesgo): se guarda solo con `predictionDraftId`.
- ❌ Mostrar o pedir a las plantillas de análisis datos personales: son anónimas por diseño.
- ❌ Commitear `.env*`, `node_modules/` o el build de `.next/`.

