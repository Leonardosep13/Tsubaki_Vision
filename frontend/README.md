# Frontend — Tsubaki Vision

UI en Next.js 15 (App Router) para Tsubaki Vision. Consume la API del
[`backend`](../docs/backend.md) — nunca llama directamente al servicio de
`models`.

## Objetivo

Ofrecer el flujo de registro/login, gestión de perfil y la pantalla de
predicción (subir imagen + datos clínicos, ver la opinión generada),
historial de predicciones del usuario autenticado (con revisión profesional) y, para administradores, la gestión de
usuarios y la vista **Consulta de predicciones** (consulta y descarga CSV de datos anonimizados).

## Rutas

| Ruta | Página (`app/pages/`) | Acceso |
|---|---|---|
| `/auth`, `/login`, `/register` | `auth-page` | Público |
| `/dashboard` | `dashboard-page` | Usuario: formulario de predicción (síntomas con dropdown, zona, ubicación) y resultado |
| `/history` | `history-page` | Usuario: historial con filtros, detalle, PDF, **revisión profesional** (¿fue correcta?) y borrado |
| `/profile` | `profile-page` | Usuario |
| `/users` | `users-page` | Solo admin: administración de usuarios |
| `/data` | `data-page` | Solo admin: **Consulta de predicciones** (plantillas, filtros, paginación, CSV y paquete .zip) |
| `/analysis` | `analysis-page` | Solo admin: **Dashboard de Análisis** (carga de paquetes .zip / .csv, gráficas, explicación con Gemini y comparación de dos análisis) |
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

## Consulta de predicciones (`/data`, solo admin)

- Pantalla con el mismo patrón que `/users`: los filtros no consultan hasta pulsar **Buscar**; resultados en tabla
  con paginación (`components/pagination.tsx`).
- Plantillas: Geográfico, Series temporales, Síntomas × enfermedad, Calidad del modelo
  y Perfil por edad (cada una con sus columnas). Filtros: fechas, estado, ciudad, zona, enfermedad, revisión; mínimo de
  casos (agregadas) y granularidad (series temporales y calidad).
- **Descargar paquete (.zip)**: igual que el CSV pero incluye `metadata.json` con la plantilla y los filtros usados; es
  el formato que acepta el Dashboard de Análisis.
- **Descargar CSV**: usa la última búsqueda aplicada y descarga todas las filas (no solo la página) con
  `predictionDataApi.exportCsv` (`fetch` + `Blob`, espera hasta 2 minutos). Los errores (límite de 500 000 filas,
  descarga en curso, etc.) se muestran con un aviso.
- API: `app/api/prediction-data.ts`. Detalle de plantillas y formato en
  [analisis-de-datos.md](../docs/analisis-de-datos.md). El nombre visible es "Consulta de predicciones"; la ruta sigue siendo
  `/data`.

## Asistente virtual (chatbot)

`components/chatbot/chatbot-widget.tsx` se monta en `layouts/user-layout.tsx`, así que aparece en todas las pantallas con
sesión. Usa `app/api/chat.ts` (`POST /api/chat`): el **historial se mantiene en el cliente** y se reenvía en cada petición.
Responde con base en el manual de usuario (`docs/user-manual.md`, copia en `models/docs/`): al agregar o cambiar una pantalla
o función, **actualiza el manual** o el chatbot no la conocerá; si es solo para administradores, envuélvela con los
delimitadores `ADMIN` del manual para que no se muestre a usuarios normales (ver [models.md](../docs/models.md#post-chat)).

## Dashboard de Análisis (`/analysis`, solo admin)

- El usuario arrastra o selecciona un **.zip** exportado desde `/data` (o un .csv suelto). `app/lib/analysis-package.ts`
  lo lee y valida **en el navegador** (con `fflate`; el rango `^0.8.1` coincide con el que ya trae jsPDF, así `yarn.lock`
  no cambia): metadata, columnas, tipos y rangos, con errores por línea y columna.
- **El archivo no se sube al servidor** (el proxy limita las subidas a 12 MB y un CSV grande lo supera). Para las fases
  con Gemini se enviará solo un resumen compacto, nunca el CSV crudo.
- Muestra archivo, plantilla, fecha de generación, origen (real o de prueba), filtros usados y una vista previa plegable.
- **Gráficas** (geográfico, series temporales, síntomas, calidad del modelo y perfil por edad):
  `components/analysis-dashboard.tsx` (despacha por plantilla; los tableros de síntomas, calidad y edad están en
  `analysis-dashboard-extra.tsx`) con primitivas SVG/CSS propias en `components/analysis-charts.tsx` y bloques comunes en
  `analysis-widgets.tsx` (sin librería de gráficas). Todas salen de un **resumen agregado** calculado en el navegador
  (`app/lib/analysis-summary.ts` y `analysis-summary-extra.ts`; utilidades en `analysis-utils.ts` y formato en
  `analysis-format.ts`), que es también lo único que se envía a Gemini.
- **Explicar con IA**: `analysisApi.explain` (`POST /api/admin/analysis/explain`) envía solo ese resumen; el texto
  devuelto se muestra como **texto plano** (nunca HTML) con el aviso de interpretación automática, y un desplegable
  muestra el JSON exacto que se envía. Los periodos incompletos se dibujan punteados.
- **Comparar dos análisis** (pestaña "Comparar dos análisis" o botón "Comparar con otro archivo"): se cargan dos paquetes
  de la misma plantilla (A = base, B = comparación). `app/lib/analysis-compare.ts` calcula las diferencias (proporciones,
  cambios en pp, focos nuevos o desaparecidos, banderas de comparabilidad) y `components/analysis-comparison.tsx` (geográfico y series temporales) y
  `analysis-comparison-extra.tsx` (síntomas, calidad y edad) las muestran (barras agrupadas A vs B, series superpuestas por fecha o por número de periodo) con avisos de comparabilidad.
  `analysisApi.compare` (`POST /api/admin/analysis/compare`) envía solo la comparación a Gemini, con el mismo panel
  (`components/analysis-explain-panel.tsx`) que la explicación de un análisis. Los componentes de carga
  (`analysis-upload.tsx`) y de información del archivo (`analysis-dataset-info.tsx`) se comparten entre ambos modos.
- No existen plantillas de un caso por fila: un CSV con esas columnas antiguas se rechaza como formato desconocido.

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
- ❌ Subir al servidor los archivos cargados en el Dashboard de Análisis ni enviar su contenido crudo a Gemini: solo el
  resumen agregado.
- ❌ Renderizar con HTML (`dangerouslySetInnerHTML`, `Swal` con `html`) el texto devuelto por Gemini.
- ❌ Agregar al resumen texto libre (nombres de archivo, etiquetas inventadas): el backend lo rechaza; usa solo etiquetas
  de catálogo y números.
- ❌ Commitear `.env*`, `node_modules/` o el build de `.next/`.

