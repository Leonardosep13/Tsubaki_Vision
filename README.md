# Tsubaki Vision

Aplicación full-stack de apoyo a la orientación dermatológica: recibe una imagen de lesión cutánea y datos clínicos básicos, genera una clasificación con **EfficientNetB3** enriquecida con explicación en lenguaje natural (**Google Gemini**), gestiona historial con revisión profesional y ofrece plantillas anónimas de análisis de datos. **No sustituye una consulta médica profesional.**

## Contenido

- [Servicios y arquitectura](#servicios-y-arquitectura)
- [Prerrequisitos generales](#prerrequisitos-generales)
- [Despliegue en producción: Azure Kubernetes Service (AKS) + ACR](#despliegue-en-producción-azure-kubernetes-service-aks--acr)
- [Despliegue continuo (CI/CD con GitHub Actions)](#despliegue-continuo-cicd-con-github-actions)
- [Despliegue alternativo con Docker Compose (local o servidor VM)](#despliegue-alternativo-con-docker-compose-local-o-servidor-vm)
- [Ejecución local sin Docker (desarrollo)](#ejecución-local-sin-docker-desarrollo)
- [Documentación adicional](#documentación-adicional)

---

## Servicios y arquitectura

| Componente | Tecnología | Puerto | Rol |
|---|---|---|---|
| `frontend` | Next.js 15 / Yarn | 3000 | Interfaz web, autenticación con Supabase y vistas de predicción/análisis |
| `backend` | .NET 10 / ASP.NET Core | 5217 | API REST, validación de catálogos, historial, Storage y orquestación hacia `models` |
| `models` | Python 3.12 / FastAPI + TensorFlow | 8000 | Inferencia CNN (`.keras`) y explicaciones/chat con Google Gemini |
| `redis` + `migrations` | Redis 7 / EF Core `MigrationRunner` | 6379 | Caché distribuida (`IDistributedCache`) y migraciones atómicas en Postgres |

```mermaid
flowchart LR
    U[Usuario] -->|HTTPS 443| ING[NGINX Ingress + TLS]
    ING -->|/*| FE[frontend :3000]
    ING -->|/api/*| BE[backend :5217]
    BE -->|X-API-Key :8000| ML[models :8000]
    BE -->|IDistributedCache :6379| RD[Redis]
    BE -->|Postgres + Auth + Storage| SB[(Supabase)]
    FE -->|Auth directa| SB
    ML -->|Gemini API| GM[Google Gemini]
```

---

## Prerrequisitos generales

1. **Modelo entrenado (no incluido en Git):** coloca el archivo `derma_classifier_best.keras` en `models/model/derma_classifier_best.keras` antes de construir las imágenes o ejecutar `models`.
2. **Cuenta de Supabase:** proyecto con Postgres, Auth y los buckets de Storage `profile-pictures` y `predictions`.
3. **Google Gemini API Key** (`GOOGLE_API_KEY`).
4. **Herramientas:**
   - Para **AKS**: [Azure CLI (`az`)](https://learn.microsoft.com/es-es/cli/azure/install-azure-cli), [`kubectl`](https://kubernetes.io/docs/tasks/tools/), [`helm`](https://helm.sh/docs/intro/install/) y [Docker](https://docs.docker.com/get-docker/) con soporte `buildx` (o usar `az acr build` desde Azure).
   - Para **Docker Compose**: Docker Engine con Compose v2.

---

## Despliegue en producción: Azure Kubernetes Service (AKS) + ACR

Los manifiestos listos para aplicar están en [`k8s/`](k8s/) y la referencia extendida (incluyendo troubleshooting) en [`docs/despliegue-azure-kubernetes.md`](docs/despliegue-azure-kubernetes.md).

### Paso 1 · Variables de entorno y proveedores en Azure

Inicia sesión y define las variables de tu entorno (ajustado a **Azure for Students** en `chilecentral`):

```bash
az login

export RG="tsubaki-aks-rg"
export LOCATION="chilecentral"
export ACR_NAME="tsubakiacr$RANDOM"    # único globalmente (solo minúsculas y números)
export AKS_NAME="tsubaki-aks"
export DOMAIN="tsubaki.tudominio.com"  # dominio público para HTTPS
export EMAIL="tu-correo@tudominio.com" # correo para certificados Let's Encrypt
export TAG="v1.0.0"
```

Si es la primera vez que usas estos servicios en tu suscripción, registra los proveedores de Azure:

```bash
az provider register --namespace Microsoft.ContainerRegistry --wait
az provider register --namespace Microsoft.ContainerService --wait
az provider register --namespace Microsoft.Network --wait
az provider register --namespace Microsoft.Compute --wait
az provider register --namespace Microsoft.Storage --wait
```

### Paso 2 · Crear Resource Group, ACR y clúster AKS

```bash
az group create --name "$RG" --location "$LOCATION"

az acr create \
  --resource-group "$RG" \
  --name "$ACR_NAME" \
  --sku Basic

az aks create \
  --resource-group "$RG" \
  --name "$AKS_NAME" \
  --location "$LOCATION" \
  --node-count 2 \
  --node-vm-size Standard_B2s_v2 \
  --node-osdisk-size 64 \
  --network-plugin azure \
  --network-policy azure \
  --enable-managed-identity \
  --attach-acr "$ACR_NAME" \
  --generate-ssh-keys

az aks get-credentials --resource-group "$RG" --name "$AKS_NAME" --overwrite-existing
kubectl get nodes
```

> **Nota (Azure for Students):** 2 nodos `Standard_B2s_v2` (2 vCPUs y 8 GiB RAM cada uno) suman 4 vCPUs totales. Si no está disponible en tu región, usa `Standard_B2as_v2` o `Standard_D2s_v5` (evita nodos de 4 GiB como `Standard_B2ls_v2` para que `models` tenga memoria suficiente).

### Paso 3 · Construir y subir las imágenes Docker a ACR

Ejecuta estos comandos desde la raíz del repositorio en tu máquina local (Azure Cloud Shell no incluye daemon de Docker):

```bash
az acr login --name "$ACR_NAME"
export ACR_LOGIN_SERVER=$(az acr show --name "$ACR_NAME" --query loginServer -o tsv)

# Backend y MigrationRunner
docker build -t "$ACR_LOGIN_SERVER/tsubaki-backend:$TAG" ./backend
docker push "$ACR_LOGIN_SERVER/tsubaki-backend:$TAG"

docker build -t "$ACR_LOGIN_SERVER/tsubaki-migrations:$TAG" \
  -f ./backend/MigrationRunner/Dockerfile ./backend
docker push "$ACR_LOGIN_SERVER/tsubaki-migrations:$TAG"

# Models (asegúrate de tener models/model/derma_classifier_best.keras)
docker build -t "$ACR_LOGIN_SERVER/tsubaki-models:$TAG" -f ./models/dockerfile ./models
docker push "$ACR_LOGIN_SERVER/tsubaki-models:$TAG"

# Frontend (las variables NEXT_PUBLIC_* se incrustan en tiempo de build)
docker build -t "$ACR_LOGIN_SERVER/tsubaki-frontend:$TAG" \
  --build-arg NEXT_PUBLIC_SUPABASE_URL="https://xxxx.supabase.co" \
  --build-arg NEXT_PUBLIC_SUPABASE_ANON_KEY="<tu-supabase-anon-key>" \
  --build-arg NEXT_PUBLIC_API_URL="" \
  ./frontend
docker push "$ACR_LOGIN_SERVER/tsubaki-frontend:$TAG"
```

> **Nota para Mac Apple Silicon (`arm64`):** Los nodos de AKS son `linux/amd64`. Usa `docker buildx build --platform linux/amd64 --push ...` en lugar de `docker build` + `docker push`, o compila en Azure con `az acr build`.

### Paso 4 · Instalar NGINX Ingress Controller y cert-manager (HTTPS)

```bash
helm repo add ingress-nginx https://kubernetes.github.io/ingress-nginx
helm repo add jetstack https://charts.jetstack.io
helm repo update

helm upgrade --install ingress-nginx ingress-nginx/ingress-nginx \
  --namespace ingress-nginx --create-namespace \
  --set controller.allowSnippetAnnotations=true \
  --set controller.service.annotations."service\.beta\.kubernetes\.io/azure-load-balancer-health-probe-request-path"=/healthz

helm upgrade --install cert-manager jetstack/cert-manager \
  --namespace cert-manager --create-namespace \
  --set crds.enabled=true
```

Obtén la IP pública del Load Balancer y crea un registro DNS tipo **A** apuntando `$DOMAIN` hacia esa `EXTERNAL-IP`:

```bash
kubectl get svc ingress-nginx-controller -n ingress-nginx -w
```

### Paso 5 · Crear Namespace y Secretos (`tsubaki-secrets`)

```bash
kubectl create namespace tsubaki

export MODELS_API_KEY=$(openssl rand -base64 32)
export REDIS_PASSWORD=$(openssl rand -base64 32)

kubectl create secret generic tsubaki-secrets -n tsubaki \
  --from-literal=DB_HOST="<db-host-supabase>" \
  --from-literal=DB_PORT="5432" \
  --from-literal=DB_NAME="postgres" \
  --from-literal=DB_USER="<db-user>" \
  --from-literal=DB_PASSWORD="<db-password>" \
  --from-literal=SUPABASE_URL="https://xxxx.supabase.co" \
  --from-literal=SUPABASE_SERVICE_ROLE_KEY="<service-role-key>" \
  --from-literal=MODELS_API_KEY="$MODELS_API_KEY" \
  --from-literal=REDIS_PASSWORD="$REDIS_PASSWORD" \
  --from-literal=REDIS_CONNECTION="redis-svc:6379,password=$REDIS_PASSWORD" \
  --from-literal=GOOGLE_API_KEY="<gemini-api-key>"
```

### Paso 6 · Personalizar los manifiestos en `k8s/`

Antes de aplicar los archivos en `k8s/`, actualiza los valores propios de tu entorno:

| Archivo | Qué actualizar |
|---|---|
| [`k8s/cluster-issuer.yaml`](k8s/cluster-issuer.yaml) | `spec.acme.email` con tu correo para Let's Encrypt |
| [`k8s/configmap.yaml`](k8s/configmap.yaml) | `data.FRONTEND_ORIGINS` con `https://<tu-dominio>` |
| [`k8s/ingress.yaml`](k8s/ingress.yaml) | `spec.tls[].hosts` y `spec.rules[].host` con `<tu-dominio>` |
| [`k8s/migrations-job.yaml`](k8s/migrations-job.yaml), [`k8s/models.yaml`](k8s/models.yaml), [`k8s/backend.yaml`](k8s/backend.yaml), [`k8s/frontend.yaml`](k8s/frontend.yaml) | Campo `image` con tu `<ACR_LOGIN_SERVER>` y `<TAG>` |

### Paso 7 · Aplicar manifiestos y ejecutar migraciones

1. Aplica la configuración base, Redis y el `Job` de migraciones EF Core hasta que complete:

   ```bash
   kubectl apply -f k8s/cluster-issuer.yaml
   kubectl apply -f k8s/configmap.yaml
   kubectl apply -f k8s/redis.yaml
   kubectl apply -f k8s/migrations-job.yaml
   kubectl wait --for=condition=complete --timeout=180s job/ef-migrations-v1 -n tsubaki
   ```

2. Despliega los servicios, políticas de red (incluye permiso para el solver ACME HTTP-01), `PodDisruptionBudget` e `Ingress`:

   ```bash
   kubectl apply -f k8s/models.yaml
   kubectl apply -f k8s/backend.yaml
   kubectl apply -f k8s/frontend.yaml
   kubectl apply -f k8s/network-policies.yaml
   kubectl apply -f k8s/pdb.yaml
   kubectl apply -f k8s/ingress.yaml
   ```

### Paso 8 · Verificación y operación básica

```bash
# Estado general de pods, jobs, servicios, ingress y certificado TLS
kubectl get pods,jobs,svc,ingress,certificate -n tsubaki

# Logs por componente
kubectl logs -n tsubaki job/ef-migrations-v1
kubectl logs -n tsubaki -l app=backend --tail=100 -f
kubectl logs -n tsubaki -l app=models --tail=100 -f
kubectl logs -n tsubaki -l app=redis --tail=50
```

Para ahorrar crédito de **Azure for Students** cuando no uses el clúster:

```bash
az aks stop --resource-group "$RG" --name "$AKS_NAME"
# Para volver a encenderlo:
az aks start --resource-group "$RG" --name "$AKS_NAME"
```

---

## Despliegue continuo (CI/CD con GitHub Actions)

El workflow [`.github/workflows/deploy.yml`](.github/workflows/deploy.yml) ejecuta automáticamente:

1. **Pruebas:** `dotnet test` (`backend`), `yarn lint` + `yarn test` (`frontend`) y `pytest` (`models`) en cada `push` o `pull_request` a `main` / `deploy/kubernetes`.
2. **Build & Deploy a AKS:** en cada `push` a `main` o `deploy/kubernetes` (o ejecución manual `workflow_dispatch`), construye las imágenes de `backend`, `models` y `frontend` etiquetadas con el SHA del commit, las sube a ACR y actualiza el clúster con `kubectl set image` + `kubectl rollout status`.

Configura en GitHub (**Settings → Secrets and variables → Actions**) los siguientes secretos:

- `AZURE_CREDENTIALS` (JSON del Service Principal con acceso a ACR y AKS)
- `AZURE_RESOURCE_GROUP`
- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_ANON_KEY`

Si usas otro ACR o clúster AKS, actualiza las variables en la sección `env:` (`ACR_NAME`, `ACR_LOGIN_SERVER`, `AKS_CLUSTER_NAME`) dentro de [`.github/workflows/deploy.yml`](.github/workflows/deploy.yml).

---

## Despliegue alternativo con Docker Compose (local o servidor VM)

Todo el stack (`frontend`, `backend`, `models`, `migrations`, `redis` y Caddy como reverse proxy HTTPS) puede levantarse en un solo host:

1. Copia las plantillas de variables y completa tus credenciales:

   ```bash
   cp .env.example .env
   cp backend/.env.example backend/.env
   cp models/.env.example models/.env
   ```

2. En `.env` define `MODELS_API_KEY` (`openssl rand -base64 32`), las variables `NEXT_PUBLIC_SUPABASE_*`, y en producción configura `SITE_DOMAIN=tudominio.com` y `HSTS_MAX_AGE=31536000` (con DNS apuntando al servidor y puertos `80`/`443` abiertos).
3. Asegúrate de tener `models/model/derma_classifier_best.keras`.
4. Levanta el stack (detecta automáticamente GPU NVIDIA si está disponible):

   ```bash
   ./docker-up.sh up -d --build          # Linux / macOS
   ```
   ```powershell
   .\docker-up.ps1 up -d --build         # Windows PowerShell
   ```

- **Modo desarrollo (hot reload):** `./docker-up.sh --dev up --build` (o `.\docker-up.ps1 --dev up --build`).
- **Logs / detener:** `docker compose logs -f backend` | `docker compose down`.
- **Acceso:** `https://localhost` en local o `https://$SITE_DOMAIN` en servidor.

---

## Ejecución local sin Docker (desarrollo)

| Servicio | Comando | URL |
|---|---|---|
| `backend` (.NET 10 SDK) | `cd backend && cp .env.example .env && dotnet restore && dotnet run` | `http://localhost:5217` |
| `frontend` (Node.js 22 + Yarn) | `cd frontend && yarn install && yarn dev` *(configura `frontend/.env.local`)* | `http://localhost:3000` |
| `models` (Python 3.12) | `cd models && python -m venv .venv && source .venv/bin/activate && pip install -r requirements.txt && cp .env.example .env && uvicorn main:app --host 0.0.0.0 --port 8000 --reload` | `http://localhost:8000` |

---

## Documentación adicional

| Documento | Contenido |
|---|---|
| [`docs/despliegue-azure-kubernetes.md`](docs/despliegue-azure-kubernetes.md) | Guía detallada de AKS, cuotas Azure for Students, hardening y troubleshooting |
| [`docs/setup-y-despliegue.md`](docs/setup-y-despliegue.md) | Setup completo en Docker Compose, local y datos de prueba |
| [`docs/backend.md`](docs/backend.md) | Arquitectura, endpoints, caché Redis y modelo de datos (.NET 10) |
| [`docs/frontend.md`](docs/frontend.md) | Rutas, flujo de predicción y dashboard de análisis (Next.js) |
| [`docs/models.md`](docs/models.md) | Endpoints `/predict`, `/analysis/*`, `/chat` y configuración (FastAPI) |
| [`docs/analisis-de-datos.md`](docs/analisis-de-datos.md) | Plantillas de análisis, exportación CSV/ZIP y scripts `TESTING_*` |
| [`docs/user-manual.md`](docs/user-manual.md) | Manual de usuario y base de conocimiento del asistente virtual |
