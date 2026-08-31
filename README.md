# Modular

Aplicación full-stack compuesta por tres servicios independientes:

| Servicio | Tecnología | Puerto |
|---|---|---|
| `backend` | .NET 10 / ASP.NET Core | 8080 |
| `frontend` | Next.js 15 / npm | 3000 |
| `models` | Python 3.12 / FastAPI + TensorFlow | 8000 |

---

## Docker (solo Models)

El servicio `models` cuenta con soporte Docker. El backend y el frontend se ejecutan de forma local.

### Requisitos
- [Docker](https://docs.docker.com/get-docker/) con Compose v2

### Levantar el servicio de modelos

```bash
./docker-up.sh up --build
```

En Windows (PowerShell), usa el equivalente:

```powershell
.\docker-up.ps1 up --build
```

Ambos scripts detectan si hay una GPU NVIDIA usable (driver + `nvidia-container-toolkit`
configurado en Docker, o soporte GPU de Docker Desktop en Windows) y en ese caso
agregan automáticamente `docker-compose.gpu.yml` para exponerla al contenedor.
Si no hay GPU o no está configurado el runtime, corren normalmente en CPU.
También puedes usar `docker compose up --build` directamente para forzar CPU, o
`docker compose -f docker-compose.yml -f docker-compose.gpu.yml up --build`
para forzar GPU.

### Comandos útiles

```bash
# Levantar en segundo plano
./docker-up.sh up -d --build          # Windows: .\docker-up.ps1 up -d --build

# Ver logs
docker compose logs -f models

# Parar
docker compose down
```

### URLs

- Models API: http://localhost:8000
- Models health: http://localhost:8000/health

---

## Ejecución local

### Requisitos

- [.NET 10 SDK](https://dotnet.microsoft.com/download)
- [Node.js 20+](https://nodejs.org) y [npm](https://www.npmjs.com/)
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
npm install
npm run dev
# → http://localhost:3000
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
