# Modular

Aplicación full-stack compuesta por tres servicios independientes:

| Servicio | Tecnología | Puerto |
|---|---|---|
| `backend` | .NET 10 / ASP.NET Core | 8080 |
| `frontend` | React 19 + Vite / pnpm | 5173 |
| `models` | Python 3.12 / FastAPI + TensorFlow | 8000 |

---

## Con Docker (recomendado)

### Requisitos
- [Docker](https://docs.docker.com/get-docker/) con Compose v2

### Levantar todos los servicios

```bash
docker compose up --build
```

Primera vez descarga imágenes base y compila; las siguientes usa caché. Los volúmenes
`pnpm-store` y `frontend-modules` persisten las dependencias de Node entre reinicios.

### Comandos útiles

```bash
# Levantar en segundo plano
docker compose up -d --build

# Ver logs de un servicio
docker compose logs -f backend
docker compose logs -f frontend
docker compose logs -f models

# Parar todo
docker compose down

# Parar y borrar volúmenes (reinstala dependencias en el próximo up)
docker compose down -v
```

### URLs

- Frontend: http://localhost:5173
- Backend API: http://localhost:8080
- Models API: http://localhost:8000
- Models health: http://localhost:8000/health

---

## Sin Docker

### Requisitos

- [.NET 10 SDK](https://dotnet.microsoft.com/download)
- [Node.js 20+](https://nodejs.org) y [pnpm](https://pnpm.io/installation)
- [Python 3.12](https://www.python.org/downloads/)

### 1 · Backend

```bash
cd backend
dotnet restore
dotnet run
# → http://localhost:8080
```

### 2 · Frontend

```bash
cd frontend
pnpm install
pnpm dev
# → http://localhost:5173
```

### 3 · Models

```bash
cd models

# Crear y activar entorno virtual
python -m venv .venv
source .venv/bin/activate        # Windows: .venv\Scripts\activate

# Instalar dependencias
pip install -r requirements.txt

# Copiar y configurar variables de entorno
cp .env.example .env             # edita los valores si es necesario

# Arrancar el servidor
uvicorn main:app --host 0.0.0.0 --port 8000 --reload
# → http://localhost:8000
```

> **Nota:** El modelo `.keras` no está incluido en el repositorio (`.gitignore`).
> Colócalo en `models/model/` antes de arrancar el servicio.
