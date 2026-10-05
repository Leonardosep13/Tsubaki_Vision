# Tsubaki Vision — Guía de desarrollo y despliegue

Esta guía cubre:

1. [Arquitectura en una página](#1-arquitectura-en-una-página)
2. [Ambiente de desarrollo](#2-ambiente-de-desarrollo) (local sin Docker, o con Docker)
3. [Despliegue en una VM de Azure](#3-despliegue-en-una-vm-de-azure)
4. [Operación: logs, actualizaciones, backups](#4-operación-del-día-a-día)
5. [Troubleshooting](#5-troubleshooting)
6. [Datos de prueba y medición de latencias](#6-datos-de-prueba-y-medición-de-latencias)

---

## 1. Arquitectura en una página

```
Internet ──443/80──► Caddy ──/api/*──► backend (.NET, :5217) ──► models (FastAPI, :8000) ──► Gemini API
                       │                    │
                       └──── / ───► frontend (Next.js, :3000)
                                            ▼
                                     Supabase (Auth, Storage, Postgres)
```

| Servicio | Tecnología | Expuesto al host | Notas |
|---|---|---|---|
| `caddy` | Caddy 2 | **80 y 443** | Único punto de entrada. TLS automático, headers de seguridad. |
| `frontend` | Next.js 16 / Node 22 | No | El navegador llama a `/api/...` en el **mismo origen** (vía Caddy). |
| `backend` | .NET 10 / ASP.NET Core | No | Valida JWT de Supabase, rate limiting, migraciones EF Core. |
| `models` | FastAPI + Keras + Gemini | No | Sólo accesible desde `backend`, protegido con `X-API-Key`. |

Redes Docker: `frontend-backend` (caddy, frontend, backend) y `backend-models` (backend, models).

### Variables de entorno: quién lee qué

| Archivo | Lo lee | Contenido |
|---|---|---|
| `./.env` (raíz) | `docker compose` (interpolación `${...}`) | `NEXT_PUBLIC_*` (build del frontend), `MODELS_API_KEY`, `SITE_DOMAIN`, `HSTS_MAX_AGE` |
| `backend/.env` | contenedor backend (`env_file`) y `dotnet run` en desarrollo | BD, Supabase URL/JWT/service role, buckets; `PREDICTION_DATA_TABLE_PREFIX` (solo pruebas, vacío en producción) |
| `frontend/.env` | contenedor frontend (`env_file`) | Variables `NEXT_PUBLIC_*` |
| `models/.env` | contenedor models (`env_file`) y `uvicorn` local | `GOOGLE_API_KEY` |

Todos están en `.gitignore`; cada uno tiene su `.env.example` como plantilla.

> ⚠️ Las variables `NEXT_PUBLIC_*` se **incrustan en el build** del frontend. Si las cambias hay que reconstruir
> la imagen: `docker compose up -d --build frontend`.

---

## 2. Ambiente de desarrollo

### 2.1 Requisitos comunes

- Git
- Un proyecto de **Supabase** con: Auth habilitado, un bucket público de fotos de perfil, un bucket de predicciones y
  la base de datos Postgres (los valores se obtienen en *Project Settings → API* y *→ Database*).
- Una API key de **Gemini** (Google AI Studio).
- El modelo `models/model/derma_classifier_best.keras` (no está en git; pídelo al equipo).

### 2.2 Opción A — Local sin Docker (recomendada para programar)

Requisitos: [.NET 10 SDK](https://dotnet.microsoft.com/download), [Node.js 22](https://nodejs.org) + Yarn 1.x
(`corepack enable`), Python 3.12.

#### Paso 1 — Variables de entorno

```bash
cp backend/.env.example  backend/.env
cp frontend/.env.example frontend/.env
cp models/.env.example   models/.env
```

Completa los valores. Deja `NEXT_PUBLIC_API_URL=` **vacío** en `frontend/.env`: el navegador llama a `/api/...`
en el mismo origen y, en desarrollo, [next.config.ts](../frontend/next.config.ts) reenvía `/api/*` al backend
(`http://localhost:5217`, configurable con `DEV_BACKEND_URL`). Así hace el papel de Caddy y la cookie de sesión
funciona sin CORS.

#### Paso 2 — Models (puerto 8000)

```bash
cd models
python3.12 -m venv .venv
source .venv/bin/activate            # Windows: .venv\Scripts\activate
pip install -r requirements.txt      # ~ varios GB (incluye tensorflow[and-cuda])
uvicorn main:app --host 0.0.0.0 --port 8000 --reload
```

Verifica: `curl http://localhost:8000/health` → `{"status":"ok","model_loaded":true}`.
Si devuelve 503, el `.keras` no está en `models/model/`.

> Si `MODELS_API_KEY` no está definida, el servicio acepta peticiones sin autenticar (sólo para desarrollo).

#### Paso 3 — Backend (puerto 5217)

```bash
cd backend
dotnet restore
dotnet run --launch-profile http
```

En `Development`, el backend:

- Lee `backend/.env` del disco.
- Usa `FRONTEND_ORIGINS=http://localhost:3000` y `FASTAPI_BASE_URL=http://localhost:8000` por defecto.
- Expone Swagger en http://localhost:5217/swagger.
- **No** aplica migraciones automáticamente. Aplícalas con:

```bash
dotnet ef database update           # requiere: dotnet tool install --global dotnet-ef
```

Verifica: `curl http://localhost:5217/health` → `Healthy`.

#### Paso 4 — Frontend (puerto 3000)

```bash
cd frontend
yarn install
yarn dev
```

Abre http://localhost:3000.

> `localhost:3000` y `localhost:5217` son el mismo *site* para el navegador, así que la cookie `auth_token`
> (`SameSite=Lax`) funciona sin HTTPS en desarrollo (`Secure` sólo se activa en Production).

#### Probar desde otro dispositivo de la red (p. ej. celular para la cámara)

1. Exporta el origen permitido antes de `dotnet run`:
   `FRONTEND_ORIGINS=http://localhost:3000,http://<IP-LAN>:3000`.
2. Agrega `<IP-LAN>` a `allowedDevOrigins` en [next.config.ts](../frontend/next.config.ts).
3. No cambies `NEXT_PUBLIC_API_URL` (vacío): el rewrite del frontend ya reenvía `/api` al backend.
4. Nota: la cámara (`getUserMedia`) exige HTTPS fuera de `localhost`; para probarla en móvil usa la Opción B.

### 2.3 Opción B — Todo el stack con Docker (réplica de producción)

Requisitos: Docker Engine + Compose v2.

```bash
# 1. Variables
cp .env.example .env
cp backend/.env.example  backend/.env
cp frontend/.env.example frontend/.env
cp models/.env.example   models/.env

# 2. Genera la API key compartida backend → models y pégala en ./.env
openssl rand -base64 32
#   MODELS_API_KEY=<valor generado>
#   SITE_DOMAIN=localhost
#   HSTS_MAX_AGE=0

# 3. Asegúrate de tener el modelo
ls models/model/derma_classifier_best.keras

# 4. Construir y levantar (detecta GPU NVIDIA automáticamente)
./docker-up.sh up --build            # Windows: .\docker-up.ps1 up --build
```

Abre **https://localhost**. Caddy usa su CA interna (`tls internal`), por lo que el navegador mostrará una
advertencia de certificado: acéptala para desarrollo.

Notas de este modo:

- El backend corre con `ASPNETCORE_ENVIRONMENT=Production` y `APPLY_MIGRATIONS=true`: las migraciones se aplican
  solas al arrancar.
- Cualquier cambio de código requiere `./docker-up.sh up -d --build <servicio>`.
- El primer build de `models` tarda varios minutos y la imagen pesa varios GB.

### 2.4 Comandos útiles en desarrollo

```bash
dotnet ef migrations add <Nombre>        # (en backend/) nueva migración tras cambiar modelos
yarn lint                                # (en frontend/)
docker compose ps                        # estado y health de los servicios
docker compose logs -f backend           # logs en vivo
docker compose config -q                 # valida docker-compose.yml
```

---

## 3. Despliegue en una VM de Azure

### 3.1 Dimensionamiento recomendado

| Recurso | Mínimo | Recomendado | Motivo |
|---|---|---|---|
| SO | Ubuntu Server 22.04 / 24.04 LTS | idem | Docker oficial soportado |
| VM | 4 vCPU / 16 GB RAM (`Standard_D4s_v5`) | idem | El límite de `models` en compose es 4 GB + build de Next.js/.NET |
| Disco SO | 64 GB Premium SSD | 64–128 GB | Las imágenes de TensorFlow (+CUDA) pesan varios GB |
| IP pública | **Estática** | Estática + DNS label | Let's Encrypt necesita un dominio estable |
| GPU (opcional) | — | Serie `NC` + drivers NVIDIA | Sin GPU funciona en CPU; `docker-up.sh` detecta GPU solo |

> Con 8 GB de RAM el build puede fallar por OOM. Si no tienes más, agrega swap de 4–8 GB.

### 3.2 Crear la VM (Azure CLI)

Puedes hacerlo desde el portal; este es el equivalente por CLI.

```bash
RG=tsubaki-rg
LOC=eastus2
VM=tsubaki-vm

az group create -n $RG -l $LOC

az vm create \
  -g $RG -n $VM \
  --image Ubuntu2404 \
  --size Standard_D4s_v5 \
  --os-disk-size-gb 64 \
  --admin-username azureuser \
  --generate-ssh-keys \
  --public-ip-sku Standard \
  --public-ip-address-allocation static \
  --public-ip-address-dns-name tsubaki-demo      # → tsubaki-demo.eastus2.cloudapp.azure.com

# Reglas del NSG: sólo 80 y 443 abiertos al mundo
az vm open-port -g $RG -n $VM --port 80  --priority 1010
az vm open-port -g $RG -n $VM --port 443 --priority 1020
```

El puerto 22 (SSH) lo abre `az vm create` por defecto: **restríngelo a tu IP** en el NSG
(*Networking → Inbound port rules → SSH → Source: IP Addresses → tu IP*).

**No abras** 3000, 5217 ni 8000: esos servicios sólo deben ser accesibles a través de Caddy.

#### Dominio

- **Rápido:** usa el FQDN de Azure (`tsubaki-demo.eastus2.cloudapp.azure.com`). Let's Encrypt lo acepta.
- **Dominio propio:** crea un registro **A** apuntando a la IP pública de la VM
  (`az network public-ip show -g $RG -n ${VM}PublicIP --query ipAddress -o tsv`).
  Verifica la propagación con `dig +short tudominio.com` antes de levantar Caddy.

### 3.3 Preparar el servidor

```bash
ssh azureuser@<IP-o-dominio>

# Actualizar el sistema
sudo apt update && sudo apt -y upgrade

# Docker Engine + Compose v2 (repositorio oficial)
sudo apt -y install ca-certificates curl git
sudo install -m 0755 -d /etc/apt/keyrings
sudo curl -fsSL https://download.docker.com/linux/ubuntu/gpg -o /etc/apt/keyrings/docker.asc
echo "deb [arch=$(dpkg --print-architecture) signed-by=/etc/apt/keyrings/docker.asc] \
https://download.docker.com/linux/ubuntu $(. /etc/os-release && echo $VERSION_CODENAME) stable" \
  | sudo tee /etc/apt/sources.list.d/docker.list
sudo apt update
sudo apt -y install docker-ce docker-ce-cli containerd.io docker-buildx-plugin docker-compose-plugin

# Usar docker sin sudo (cierra y reabre la sesión SSH después)
sudo usermod -aG docker $USER

# Arranque automático al reiniciar la VM
sudo systemctl enable --now docker containerd

docker --version && docker compose version
```

> **Firewall:** Docker publica puertos saltándose `ufw`. La protección real es el **NSG de Azure** (sección 3.2).

#### (Opcional) Swap

```bash
sudo fallocate -l 4G /swapfile && sudo chmod 600 /swapfile
sudo mkswap /swapfile && sudo swapon /swapfile
echo '/swapfile none swap sw 0 0' | sudo tee -a /etc/fstab
```

#### (Opcional) GPU NVIDIA — sólo VMs serie `NC`/`ND`

Instala el driver (extensión *NvidiaGpuDriverLinux* de Azure) y `nvidia-container-toolkit`, luego
`sudo nvidia-ctk runtime configure --runtime=docker && sudo systemctl restart docker`.
`docker-up.sh` detectará la GPU y añadirá `docker-compose.gpu.yml`.

### 3.4 Preparar Supabase para producción

En el dashboard de Supabase:

1. **Authentication → URL Configuration:** `Site URL = https://tudominio.com` y agrega
   `https://tudominio.com/**` en *Redirect URLs*.
2. **Conexión a la base de datos — importante en Azure:** la conexión directa de Supabase
   (`db.<ref>.supabase.co`) es **sólo IPv6**, y las VMs de Azure no tienen IPv6 saliente por defecto.
   Usa el **Session pooler** (*Project Settings → Database → Connection pooling*):
   - `DB_HOST=aws-0-<region>.pooler.supabase.com`
   - `DB_PORT=5432`
   - `DB_USER=postgres.<project-ref>`
3. Verifica que los **buckets** existen (perfil: público; predicciones según tu configuración).

### 3.5 Obtener el código y los secretos

```bash
git clone https://github.com/Leonardosep13/Tsubaki_Vision.git
cd Tsubaki_Vision
```

#### Variables de entorno

```bash
cp .env.example .env
cp backend/.env.example  backend/.env
cp frontend/.env.example frontend/.env
cp models/.env.example   models/.env
nano .env backend/.env frontend/.env models/.env
chmod 600 .env backend/.env frontend/.env models/.env
```

**`./.env` (raíz)**

```dotenv
NEXT_PUBLIC_SUPABASE_URL=https://<ref>.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=<anon key>
NEXT_PUBLIC_API_URL=                    # vacío: mismo origen
MODELS_API_KEY=<openssl rand -base64 32>
SITE_DOMAIN=tsubaki-demo.eastus2.cloudapp.azure.com   # o tu dominio
HSTS_MAX_AGE=300                        # sube a 31536000 cuando confirmes que HTTPS funciona
```

**`backend/.env`**: datos de BD (pooler), `SUPABASE_URL`, `SUPABASE_JWT_SECRET`,
`SUPABASE_SERVICE_ROLE_KEY` y nombres de buckets.

**`frontend/.env`**: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `NEXT_PUBLIC_API_URL=` (vacío).

**`models/.env`**: `GOOGLE_API_KEY=<gemini key>`.

> No pongas comillas ni espacios alrededor del `=`. Nunca subas estos archivos a git.

#### El modelo `.keras`

No está en git. Cópialo **desde tu máquina local** antes de construir (se incluye en la imagen):

```bash
# en tu máquina local
ssh azureuser@<IP> "mkdir -p ~/Tsubaki_Vision/models/model"
scp models/model/derma_classifier_best.keras azureuser@<IP>:~/Tsubaki_Vision/models/model/
```

### 3.6 Construir y levantar

```bash
cd ~/Tsubaki_Vision
./docker-up.sh up -d --build
```

El primer build tarda 10–25 min (descarga de TensorFlow). El orden de arranque es automático:
`models` (healthy) → `backend` (healthy, aplica migraciones) → `frontend` (healthy) → `caddy`.

Caddy solicitará el certificado Let's Encrypt la primera vez que reciba tráfico (requiere puertos 80/443
accesibles desde Internet y el DNS ya resolviendo a la VM).

### 3.7 Verificación

```bash
docker compose ps                                  # todos "running" y "healthy"
docker compose logs --tail=50 caddy                # busca "certificate obtained successfully"
curl -I https://tudominio.com                      # 200/307 con HSTS y demás headers
curl -s https://tudominio.com/api/predictions      # 401 (sin sesión) → el backend responde
```

Prueba funcional en el navegador:

1. Abre `https://tudominio.com` → redirige a `/auth`.
2. Regístrate / inicia sesión.
3. Sube una imagen y solicita una predicción.

Cuando todo funcione, sube `HSTS_MAX_AGE=31536000` en `./.env` y ejecuta `./docker-up.sh up -d`.

### 3.8 Checklist de seguridad previa al "go-live"

- [ ] NSG: sólo 80/443 públicos; 22 restringido a tu IP (o usa Azure Bastion / JIT access).
- [ ] `ASPNETCORE_ENVIRONMENT` **no** es `Development` (el compose lo fija en `Production`).
- [ ] `MODELS_API_KEY` generada de forma aleatoria y no reutilizada.
- [ ] Archivos `.env` con `chmod 600` y fuera de git.
- [ ] `SUPABASE_SERVICE_ROLE_KEY` sólo en `backend/.env`, nunca en el frontend.
- [ ] Supabase: Site URL y Redirect URLs apuntan al dominio de producción.
- [ ] `HSTS_MAX_AGE=31536000` tras verificar HTTPS.
- [ ] Backups de BD activados en Supabase.
- [ ] Actualizaciones automáticas de seguridad: `sudo apt -y install unattended-upgrades`.
- [ ] Alerta/monitoreo: Azure Monitor (CPU/memoria/disco) o un health check externo a `https://tudominio.com`.

---

## 4. Operación del día a día

```bash
cd ~/Tsubaki_Vision

# Estado y logs
docker compose ps
docker compose logs -f --tail=100 backend        # backend | models | frontend | caddy
docker stats --no-stream                          # consumo vs. límites de CPU/RAM

# Actualizar a una nueva versión
git pull
./docker-up.sh up -d --build                      # reconstruye sólo lo que cambió
docker image prune -f                             # libera espacio de imágenes antiguas

# Reiniciar un servicio
docker compose restart backend

# Detener todo (conserva certificados)
docker compose down
```

- ⚠️ **No uses `docker compose down -v`**: borra el volumen `caddy_data` con los certificados y puedes toparte
  con los límites de emisión de Let's Encrypt.
- **Cambiar variables:** `backend/.env`/`models/.env`/`SITE_DOMAIN` → `./docker-up.sh up -d`;
  variables `NEXT_PUBLIC_*` → `./docker-up.sh up -d --build frontend`.
- **Migraciones:** se aplican solas en cada arranque del backend (`APPLY_MIGRATIONS=true`). Mantén **una sola
  réplica** del backend. Haz backup de la BD antes de desplegar migraciones destructivas.
- **Logs:** rotan automáticamente (10 MB × 3 por contenedor). Los del backend están en JSON.
- **Rotar la API key de models:** cambia `MODELS_API_KEY` en `./.env` y ejecuta `./docker-up.sh up -d`
  (backend y models se recrean con el nuevo valor).
- **Backups:** la VM no guarda datos de negocio (BD y archivos viven en Supabase). Respalda `./.env`, los
  `.env` de cada servicio y el `.keras` en un lugar seguro (p. ej. Azure Key Vault / Storage privado).
- **Ahorro de costos:** puedes desasignar la VM (`az vm deallocate`) cuando no se use; con IP estática el
  dominio se mantiene. Al encenderla, los contenedores arrancan solos (`restart: unless-stopped`).

---

## 5. Troubleshooting

| Síntoma | Causa probable | Solución |
|---|---|---|
| `docker compose` falla con `Define MODELS_API_KEY...` | Falta la variable en `./.env` | Agrégala (`openssl rand -base64 32`) |
| `models` unhealthy / 503 en `/health` | Falta `models/model/*.keras` o ruta incorrecta | Copia el modelo y `up -d --build models` |
| `models` reiniciándose, `Killed` en logs | OOM (límite 4 GB) | Sube el límite en el compose o usa una VM mayor |
| Build falla con `Killed` | Poca RAM durante el build | VM con más RAM o agrega swap |
| `backend` unhealthy; logs con error de conexión a Postgres | IPv6 / credenciales | Usa el **pooler** de Supabase (§3.4) y revisa `DB_*` |
| `backend` falla con `FRONTEND_ORIGINS es obligatoria` | Ejecutado sin variable fuera de Development | El compose la define a partir de `SITE_DOMAIN`; revisa `./.env` |
| Migración falla por índice único en `AuthUserId` | Hay `AuthUserId` duplicados en `UserProfiles` | Depura los duplicados y reinicia el backend |
| Caddy no obtiene certificado | DNS no resuelve a la VM, o NSG bloquea 80/443 | `dig +short dominio`, revisa NSG; mira `docker compose logs caddy` |
| Navegador: "No es seguro" en local | CA interna de Caddy | Normal con `SITE_DOMAIN=localhost`; acepta la advertencia |
| Desarrollo local: `GET /api/... 404` en la consola de Next | Next.js se arrancó antes del cambio en `next.config.ts`, o el backend no está en `:5217` | Reinicia `yarn dev` y verifica `curl localhost:5217/health` (usa `DEV_BACKEND_URL` si cambiaste el puerto) |
| Login funciona pero las peticiones devuelven 401 | Cookie `Secure` sin HTTPS, o dominio distinto | Accede siempre por `https://<SITE_DOMAIN>` |
| Error CORS en el navegador | `SITE_DOMAIN` no coincide con la URL usada | Usa exactamente el dominio configurado |
| 400 "Invalid Host" | Host no incluido en `AllowedHosts` | Accede por `SITE_DOMAIN` (el compose lo configura) |
| 429 Too Many Requests | Rate limiting (120/min global, 10/min en predicción, 6/min en exportación CSV) | Espera 1 minuto; ajusta límites en `backend/Program.cs` |
| 429 al pulsar "Explicar con IA" (análisis o comparación) | Límite de 5 explicaciones por minuto por usuario (compartido) | Espera 1 minuto; las explicaciones idénticas se reutilizan de la caché |
| "El servicio de analisis..." (503) al explicar | `models` caído, sin `GOOGLE_API_KEY`, o Gemini tardó más de 75 s | Revisa `docker compose logs models` y `GOOGLE_API_KEY` |
| "El resumen contiene un valor que no pertenece a los catalogos" (400) | El archivo cargado tiene filtros o etiquetas fuera de catálogo (p. ej. editado a mano) | Descarga un paquete nuevo desde la vista de consulta |
| 429 "Ya hay una descarga en curso" | Solo se permite una exportación CSV a la vez en el servidor | Espera a que termine la otra descarga |
| CSV: "el máximo por descarga es 500 000" | La consulta devuelve demasiadas filas | Agrega filtros (fechas, estado, enfermedad…) |
| CSV abierto en Excel con acentos rotos | Excel no detectó UTF-8 | El archivo ya incluye BOM; usa Datos → Desde texto/CSV y elige UTF-8 |
| "La predicción expiró o no existe" al guardar | Pasó más de 1 hora o el backend se reinició (los borradores viven en memoria) | Repite la predicción y guárdala |
| Consulta de predicciones devuelve 0 filas o datos de prueba | `PREDICTION_DATA_TABLE_PREFIX` definido (o vacío sin datos reales) | Revisa `backend/.env`; en producción debe estar vacío (§6) |
| 502 en `/api/...` justo tras `up` | Backend aún arrancando | Espera al healthcheck (`docker compose ps`) |
| La predicción tarda y falla | Gemini lento o clave inválida | Revisa `docker compose logs models` y `GOOGLE_API_KEY` |
| Login/registro redirige mal | URLs de Supabase mal configuradas | Revisa Site URL / Redirect URLs (§3.4) |
| Disco lleno | Imágenes/capas antiguas | `docker image prune -af` y `docker builder prune -f` |

---

## 6. Datos de prueba y medición de latencias

Para probar la vista **Consulta de predicciones** con volumen (y medir latencias) sin tocar las tablas reales, usa los
scripts de [`scripts/testing-data/`](../scripts/testing-data), que crean copias con el prefijo `TESTING_`:

1. Ejecuta `01_create_testing_tables.sql` y `02_seed_testing_data.sql` en el SQL Editor de Supabase (o con `psql`).
   El `02` **borra** el contenido de las tablas `TESTING_` y genera 300 usuarios y 200 000 predicciones sintéticas
   (ajustable al inicio del script; si el editor agota el tiempo, baja `v_predictions`).
2. (Opcional) `04_testing_indexes.sql` para comparar latencias con y sin índices.
3. En `backend/.env` define `PREDICTION_DATA_TABLE_PREFIX=TESTING_` y reinicia el backend
   (`./docker-up.sh up -d` o `dotnet run`). El arranque registra un aviso con la tabla que se está leyendo.
4. Entra como administrador a **Consulta de predicciones** (`/data`) y mide cada plantilla; también puedes descargar
   los CSV.
5. Al terminar, **deja `PREDICTION_DATA_TABLE_PREFIX` vacío** y reinicia; opcionalmente ejecuta
   `03_drop_testing_tables.sql`.

Las tablas `TESTING_` se crean con RLS activado (sin políticas) para que la API de datos de Supabase no las exponga.
El prefijo solo afecta a las consultas de `/api/admin/prediction-data`; el login, los usuarios y el historial siguen
usando las tablas reales. Detalle de los patrones plantados y tiempos de referencia en
[analisis-de-datos.md](analisis-de-datos.md#6-datos-de-prueba-y-medición-de-latencias).
