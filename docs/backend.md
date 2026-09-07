# Backend — Tsubaki Vision API

ASP.NET Core (.NET 10) API responsable de autenticación, perfiles de usuario,
historial de predicciones y orquestación hacia el servicio de `models` y
Supabase (Auth/Storage/DB).

## Objetivo

Ser la única puerta de entrada con permisos de escritura sobre los datos de
usuario y predicciones. El `frontend` nunca habla directamente con `models`
ni con la base de datos: siempre pasa por esta API.

## Estructura del proyecto

```text
backend/
├── Program.cs                     # Composition root: DI, middleware, pipeline
├── Controllers/                   # Capa HTTP: valida input, delega, mapea códigos de estado
│   ├── AuthController.cs
│   ├── PredictionsController.cs
│   └── ProfileController.cs
├── Services/                      # Reglas de negocio y orquestación (incluye llamadas HTTP a `models`/Supabase)
│   ├── I*.cs                      # Interfaces (para poder mockear en tests y desacoplar de Controllers)
│   └── *.cs                       # Implementaciones
├── Repository/                    # Acceso a datos vía EF Core
│   ├── GenericRepository.cs       # CRUD genérico reutilizable
│   ├── I*.cs                      # Interfaces
│   └── *.cs                       # Repos concretos (solo lógica de consulta que no sea CRUD puro)
├── Models/                        # Entidades EF Core + DTOs
│   ├── *.cs                       # Entidades (mapeadas a tablas)
│   └── Dtos/<Feature>Dtos/        # DTOs de request/response por feature
├── Mapping/                       # Perfiles de AutoMapper (Entidad <-> DTO)
├── Data/DbContext.cs              # ApplicationDbContext (EF Core)
└── Migrations/                    # Migraciones EF Core
```

## Arquitectura y flujo de una request

```
Controller → Service → Repository → DbContext
   (HTTP)     (negocio)   (datos)      (EF Core)
```

- **Controllers**: solo validan el request, invocan al `Service` correspondiente
  y traducen el resultado/excepción a un código HTTP. Sin lógica de negocio.
- **Services**: contienen las reglas de negocio, orquestan uno o más
  repositorios y, cuando aplica, llaman a servicios externos (`models` vía
  `HttpClient`, Supabase Storage). Siempre se consumen a través de su
  interfaz (`IPredictionService`, `IUserProfileService`, etc.), inyectada por
  DI.
- **Repository**: encapsula el acceso a datos con EF Core. `GenericRepository`
  cubre el CRUD estándar; los repos concretos solo agregan queries específicas.
- **DTOs + Mapping**: los Controllers/Services nunca exponen entidades EF Core
  directamente al exterior; se mapean a DTOs con AutoMapper (`Mapping/`).

## Reglas de arquitectura

- Todo endpoint nuevo sigue el flujo `Controller → Service → Repository`; no
  saltarse capas (p. ej. un Controller no debe usar `DbContext` directamente).
- Las interfaces (`I*.cs`) son el contrato real: los Controllers y Services
  dependen de la interfaz, nunca de la clase concreta, y se registran en DI
  en `Program.cs`.
- Cualquier campo nuevo en un request/response se agrega primero al DTO
  correspondiente en `Models/Dtos/`, y se actualiza el `MappingProfile`
  asociado.
- Cambios de esquema van siempre acompañados de una migración EF Core
  (`dotnet ef migrations add ...`), nunca se edita el modelo de datos sin
  generar/actualizar su migración.
- Timestamps (`CreatedAt`/`UpdatedAt`) se gestionan implementando
  `ITimestampedEntity`, no manualmente en cada Service.
- Secretos (Supabase service role key, connection strings) solo en
  `appsettings.Development.json` (no versionado) o variables de entorno;
  `appsettings.json` solo contiene configuración no sensible.

## Prohibido

- ❌ Lógica de negocio dentro de un Controller (validaciones de dominio,
  cálculos, llamadas a `HttpClient`, etc. van en un Service).
- ❌ Acceso a `DbContext`/EF Core fuera de la carpeta `Repository/`.
- ❌ Devolver entidades EF Core directamente desde un Controller (siempre
  DTO mapeado).
- ❌ Instanciar clases concretas de `Services`/`Repository` con `new` fuera de
  configuración de DI; todo se resuelve por constructor injection.
- ❌ Hardcodear URLs de otros servicios (`models`, Supabase) — deben venir de
  configuración (`appsettings.*.json` / variables de entorno).
- ❌ Commitear `appsettings.Development.json` con secretos reales o el
  directorio `bin/`/`obj/`.
