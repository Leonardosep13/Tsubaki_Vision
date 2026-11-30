# Tsubaki Vision — Guía de despliegue en Azure y Kubernetes (AKS)

Esta guía describe cómo desplegar **Tsubaki Vision** en producción usando **Azure Container Registry (ACR)** y **Azure Kubernetes Service (AKS)**, aprovechando la arquitectura desacoplada con **Redis** para caché distribuida y **MigrationRunner** como `Job` independiente de migraciones EF Core.

---

## Índice

1. [Arquitectura en Azure + AKS](#1-arquitectura-en-azure--aks)
2. [Prerrequisitos](#2-prerrequisitos)
3. [Crear infraestructura en Azure (RG, ACR y AKS)](#3-crear-infraestructura-en-azure-rg-acr-y-aks)
4. [Construir y subir las imágenes a ACR](#4-construir-y-subir-las-imágenes-a-acr)
5. [Instalar Ingress Controller y TLS (cert-manager)](#5-instalar-ingress-controller-y-tls-cert-manager)
6. [Configurar Namespace, Secrets y ConfigMaps](#6-configurar-namespace-secrets-y-configmaps)
7. [Manifiestos de Kubernetes](#7-manifiestos-de-kubernetes)
8. [Ejecución del despliegue y actualizaciones](#8-ejecución-del-despliegue-y-actualizaciones)
9. [Verificación y troubleshooting](#9-verificación-y-troubleshooting)

---

## 1. Arquitectura en Azure + AKS

```mermaid
flowchart LR
    U[Internet / Usuario] -->|HTTPS 443| ING[NGINX Ingress Controller + TLS]
    ING -->|/api/*| BE[backend Deployment .NET 10 :5217 - 2+ réplicas]
    ING -->|/*| FE[frontend Deployment Next.js :3000 - 2+ réplicas]
    BE -->|IDistributedCache :6379| RD[Redis / Azure Cache for Redis]
    BE -->|X-API-Key :8000| ML[models Deployment FastAPI + Keras :8000]
    MIG[migrations Job - MigrationRunner] -->|Database.Migrate| SB[(Supabase Postgres)]
    BE -->|Datos y Storage| SB
    ML -->|Opinión y Chat| GM[Google Gemini API]
```

### Componentes en Kubernetes

| Recurso | Tipo K8s | Puerto | Réplicas | Notas |
|---|---|---|---|---|
| `ingress-nginx` | Ingress Controller | 80 / 443 | 1+ | Reemplaza a Caddy. Terminación TLS (cert-manager), límite de cuerpo 12 MB, timeout 90 s hacia `/api/*`. |
| `frontend` | Deployment + Service | 3000 | 2+ | UI Next.js. Llama a `/api/*` en el mismo origen. |
| `backend` | Deployment + Service (+ HPA) | 5217 | 2+ | API .NET 10 sin estado local (usa Redis para caché). |
| `migrations` | Job | — | 1 (una vez) | Ejecuta `MigrationRunner` antes de actualizar/arrancar `backend`. |
| `redis` | Deployment + Service | 6379 | 1 | Caché distribuida para `PredictionDraftCache` y `AnalysisExplanationCache` (puede sustituirse por Azure Cache for Redis). |
| `models` | Deployment + Service | 8000 | 1+ | Inferencia CNN + Gemini. Aislado con `NetworkPolicy` para aceptar tráfico solo de `backend`. |

---

## 2. Prerrequisitos

En tu máquina local o entorno de CI/CD:

- [Azure CLI (`az`)](https://learn.microsoft.com/es-es/cli/azure/install-azure-cli) autenticado (`az login`).
- [`kubectl`](https://kubernetes.io/docs/tasks/tools/) y [`helm`](https://helm.sh/docs/intro/install/) (en **Azure Cloud Shell** ya vienen preinstalados; en Ubuntu/Debian local puedes instalarlos con `az aks install-cli` y `curl https://raw.githubusercontent.com/helm/helm/main/scripts/get-helm-3 | bash`).
- Docker Engine con soporte de `buildx` (o usar `az acr build` para construir directamente en Azure).
- El archivo del modelo entrenado en `models/model/derma_classifier_best.keras`.
- Credenciales de **Supabase** (Postgres, Auth, Storage) y **Google Gemini API Key**.

---

## 3. Crear infraestructura en Azure (RG, ACR y AKS)

Define las variables base de tu entorno (ajustado a **Azure for Students** en la región **Chile Central**):

```bash
export RG="tsubaki-aks-rg"
export LOCATION="chilecentral"
export ACR_NAME="tsubakiacr$RANDOM"   # debe ser único globalmente, solo minúsculas/números
                                      # ⚠️  Anota el valor resultante: echo $ACR_NAME
export AKS_NAME="tsubaki-aks"
export DOMAIN="tsubaki.tudominio.com" # dominio público para TLS
```

> **Limitaciones de Azure for Students:**
> - **Cuota de vCPUs:** Las suscripciones Student suelen tener un límite de **4 a 6 vCPUs** por región y **$100 USD** de crédito. Antes de crear el clúster, verifica tu cuota y los tamaños de VM disponibles en `chilecentral`:
>   ```bash
>   az vm list-usage --location $LOCATION -o table
>   az vm list-skus --location $LOCATION --resource-type virtualMachines \
>     --query "[?contains(name,'Standard_B2s_v2') || contains(name,'Standard_B2as_v2') || contains(name,'Standard_D2s_v5')].name" -o table
>   ```
> - **Sin GPU:** Las VMs con GPU (`NC`/`ND`) tienen cuota `0` en el plan Student; el servicio `models` correrá en CPU.

### 3.1 Resource Group y Container Registry (ACR)

> **Nota para suscripciones nuevas o Azure for Students:** Si es la primera vez que usas estos servicios en la suscripción, registra primero los proveedores de recursos necesarios para evitar errores `MissingSubscriptionRegistration`:
> ```bash
> az provider register --namespace Microsoft.ContainerRegistry --wait
> az provider register --namespace Microsoft.ContainerService --wait
> az provider register --namespace Microsoft.Network --wait
> az provider register --namespace Microsoft.Compute --wait
> az provider register --namespace Microsoft.Storage --wait
> ```

```bash
az group create --name $RG --location $LOCATION

az acr create \
  --resource-group $RG \
  --name $ACR_NAME \
  --sku Basic
```

> **Nota sobre tamaño y costo (ACR):** El SKU `Basic` (~$5 USD/mes, **10 GB** incluidos) es suficiente para el plan Student si mantienes 1 sola etiqueta activa de `models` (~4–6 GB). Si vas a guardar múltiples versiones de la imagen `models`, usa `--sku Standard` (~$20 USD/mes, 100 GB) o limpia tags antiguos con `az acr repository delete`.

### 3.2 Clúster AKS conectado al ACR

Usamos **2 nodos `Standard_B2s_v2`** (2 vCPUs y 8 GiB de RAM cada uno = **4 vCPUs totales**, dentro de la cuota Student, y suficiente RAM por nodo para TensorFlow) con `--network-policy azure` para que las `NetworkPolicy` tengan efecto:

```bash
az aks create \
  --resource-group $RG \
  --name $AKS_NAME \
  --location $LOCATION \
  --node-count 2 \
  --node-vm-size Standard_B2s_v2 \
  --node-osdisk-size 64 \
  --network-plugin azure \
  --network-policy azure \
  --enable-managed-identity \
  --attach-acr $ACR_NAME \
  --generate-ssh-keys
```

> **Alternativa de VM:** Si `Standard_B2s_v2` no aparece disponible en tu suscripción para `chilecentral`, sustitúyelo por `Standard_B2as_v2` o `Standard_D2s_v5` (también de 2 vCPUs y 8 GiB de RAM). Evita nodos de 4 GiB de RAM (`Standard_B2ls_v2` o `Standard_B2s` v1), ya que tras la reserva del sistema de AKS no quedaría memoria suficiente para el pod de `models`.

> **Ahorro de crédito Student:** Cuando no estés usando el clúster, puedes pausarlo para no consumir crédito de cómputo:
> ```bash
> az aks stop --resource-group $RG --name $AKS_NAME
> # Para volver a encenderlo:
> az aks start --resource-group $RG --name $AKS_NAME
> ```

*(Solo suscripciones Pay-As-You-Go, no disponible en Azure for Students)* Si deseas ejecutar `models` en GPU NVIDIA, agrega un node pool dedicado con GPU:

```bash
az aks nodepool add \
  --resource-group $RG \
  --cluster-name $AKS_NAME \
  --name gpupool \
  --node-count 1 \
  --node-vm-size Standard_NC4as_T4_v3 \
  --node-taints sku=gpu:NoSchedule
```

### 3.3 Obtener credenciales de `kubectl`

```bash
az aks get-credentials --resource-group $RG --name $AKS_NAME --overwrite-existing
kubectl get nodes
```

---

## 4. Construir y subir las imágenes a ACR

> **Importante (Azure Cloud Shell vs. PC local):** **Azure Cloud Shell no tiene un daemon de Docker**, por lo que `az acr login`, `docker build` y `docker push` fallarán si los ejecutas ahí. Ejecuta esta sección **desde tu máquina local** (dentro de la raíz del repositorio, donde ya tienes Docker y el modelo `.keras`), iniciando sesión primero con `az login` y exportando `ACR_NAME`:
> ```bash
> az login
> export ACR_NAME="tsubakiacr27233" # el mismo nombre que usaste en el paso 3.1
> ```
> *(Alternativa sin Docker local: usar `az acr build --registry $ACR_NAME --image <imagen>:$TAG ...` para compilar directamente en Azure.)*

Inicia sesión en el registro:

```bash
az acr login --name $ACR_NAME
export ACR_LOGIN_SERVER=$(az acr show --name $ACR_NAME --query loginServer -o tsv)
export TAG="v1.0.0"
```

### 4.1 `backend` y `migration-runner`

```bash
docker build -t $ACR_LOGIN_SERVER/tsubaki-backend:$TAG ./backend
docker push $ACR_LOGIN_SERVER/tsubaki-backend:$TAG

docker build -t $ACR_LOGIN_SERVER/tsubaki-migrations:$TAG \
  -f ./backend/MigrationRunner/Dockerfile ./backend
docker push $ACR_LOGIN_SERVER/tsubaki-migrations:$TAG
```

### 4.2 `models`

Asegúrate de tener el archivo `.keras` en `models/model/` antes de construir:

```bash
docker build -t $ACR_LOGIN_SERVER/tsubaki-models:$TAG -f ./models/dockerfile ./models
docker push $ACR_LOGIN_SERVER/tsubaki-models:$TAG
```

### 4.3 `frontend`

Las variables `NEXT_PUBLIC_*` se incrustan en tiempo de compilación en Next.js:

```bash
docker build -t $ACR_LOGIN_SERVER/tsubaki-frontend:$TAG \
  --build-arg NEXT_PUBLIC_SUPABASE_URL="https://xxxx.supabase.co" \
  --build-arg NEXT_PUBLIC_SUPABASE_ANON_KEY="<tu-supabase-anon-key>" \
  --build-arg NEXT_PUBLIC_API_URL="" \
  ./frontend
docker push $ACR_LOGIN_SERVER/tsubaki-frontend:$TAG
```

---

## 5. Instalar Ingress Controller y TLS (cert-manager)

> **Nota:** Si ejecutaste la sección 3 en Cloud Shell y ahora estás en tu máquina local, vuelve a ejecutar `az aks get-credentials --resource-group $RG --name $AKS_NAME --overwrite-existing` en tu terminal local (con `RG` y `AKS_NAME` definidos) para que `kubectl` y `helm` apunten al clúster.

### 5.1 NGINX Ingress Controller

```bash
helm repo add ingress-nginx https://kubernetes.github.io/ingress-nginx
helm repo update

helm upgrade --install ingress-nginx ingress-nginx/ingress-nginx \
  --namespace ingress-nginx --create-namespace \
  --set controller.allowSnippetAnnotations=true \
  --set controller.config.annotations-risk-level=Critical \
  --set controller.service.annotations."service\.beta\.kubernetes\.io/azure-load-balancer-health-probe-request-path"=/healthz
```

Obtén la IP pública asignada al Load Balancer y apunta tu registro DNS **A** (`$DOMAIN`) hacia ella:

```bash
kubectl get svc ingress-nginx-controller -n ingress-nginx -w
```

### 5.2 cert-manager (Let's Encrypt automático)

> **Si usas Cloudflare:** antes de continuar, deja el registro `A` en modo **DNS only (nube gris)** hasta que el certificado quede emitido (`READY = True`). Después podrás volver a activar el proxy (nube naranja) usando **SSL/TLS → Full (strict)** en Cloudflare.

Instala `cert-manager` y espera a que sus pods (incluido el `webhook`) estén listos:

```bash
helm repo add jetstack https://charts.jetstack.io
helm repo update

helm upgrade --install cert-manager jetstack/cert-manager \
  --namespace cert-manager --create-namespace \
  --set crds.enabled=true

kubectl rollout status deployment/cert-manager-webhook -n cert-manager --timeout=120s
```

Crea la carpeta `k8s/` (si aún no existe) y genera el manifiesto del `ClusterIssuer` en `k8s/cluster-issuer.yaml`, **cambiando `tu-correo@tudominio.com` por tu correo real** (Let's Encrypt lo usa para avisos de vencimiento):

```bash
mkdir -p k8s

cat << 'EOF' > k8s/cluster-issuer.yaml
apiVersion: cert-manager.io/v1
kind: ClusterIssuer
metadata:
  name: letsencrypt-prod
spec:
  acme:
    server: https://acme-v02.api.letsencrypt.org/directory
    email: jaime.rios5609@alumnos.udg.mx
    privateKeySecretRef:
      name: letsencrypt-prod
    solvers:
      - http01:
          ingress:
            class: nginx
EOF
```

Aplica el `ClusterIssuer` y verifica que aparezca con `READY = True`:

```bash
kubectl apply -f k8s/cluster-issuer.yaml
kubectl get clusterissuer letsencrypt-prod
```

---

## 6. Configurar Namespace, Secrets y ConfigMaps

Crea el namespace `tsubaki`:

```bash
kubectl create namespace tsubaki
```

### 6.1 Secretos (`tsubaki-secrets`)

Genera `MODELS_API_KEY` y `REDIS_PASSWORD` con `openssl rand -base64 32` y crea el secreto con tus credenciales reales (no subas este archivo a git):

```bash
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

# Guarda MODELS_API_KEY y REDIS_PASSWORD en un lugar seguro (p.ej. Azure Key Vault).
echo "MODELS_API_KEY=$MODELS_API_KEY"
echo "REDIS_PASSWORD=$REDIS_PASSWORD"
```

> **Nota sobre Supabase:**
> - El backend valida los JWT usando el endpoint JWKS de `SUPABASE_URL` (`/auth/v1`) y usa los nombres de bucket `"profile-pictures"` y `"predictions"` definidos en `SupabaseStorageService.cs`, por lo que `SUPABASE_JWT_SECRET`, `SUPABASE_STORAGE_BUCKET` y `SUPABASE_STORAGE_BUCKET_PREDICTIONS` no son necesarios en el secreto.
> - En proyectos recientes de Supabase, el host directo `db.<ref>.supabase.co` suele ser **solo IPv6** (y AKS usa IPv4 por defecto). Si al conectar desde AKS falla la resolución/conexión, usa los datos del **Session Pooler** de Supabase (botón **Connect → Session pooler**): `DB_HOST="aws-0-<region>.pooler.supabase.com"`, `DB_PORT="5432"` y `DB_USER="postgres.<ref>"`.

> **Recomendación de producción:** En lugar de `kubectl create secret`, considera usar [Azure Key Vault Provider for Secrets Store CSI Driver](https://learn.microsoft.com/es-es/azure/aks/csi-secrets-store-driver) para gestionar secretos con rotación automática, auditoría y cifrado en reposo.

### 6.2 ConfigMap (`tsubaki-config`)

Crea y aplica `k8s/configmap.yaml` (asegúrate de tener definido `$DOMAIN`, o reemplaza `$DOMAIN` por tu dominio):

```bash
cat << EOF > k8s/configmap.yaml
apiVersion: v1
kind: ConfigMap
metadata:
  name: tsubaki-config
  namespace: tsubaki
data:
  ASPNETCORE_ENVIRONMENT: "Production"
  FASTAPI_BASE_URL: "http://models-svc:8000"
  FRONTEND_ORIGINS: "https://${DOMAIN}"
  AllowedHosts: "${DOMAIN};localhost"
  PREDICTION_DATA_TABLE_PREFIX: ""
EOF

kubectl apply -f k8s/configmap.yaml
```

> **Alternativa gestionada (Azure Cache for Redis):** Si prefieres usar Azure Cache for Redis en lugar del pod `redis`, actualiza `REDIS_CONNECTION` dentro de `tsubaki-secrets` a `<nombre>.redis.cache.windows.net:6380,password=<clave>,ssl=True,abortConnect=False` y omite el manifiesto de `redis`.

---

## 7. Manifiestos de Kubernetes

Asegúrate de tener exportadas las variables `ACR_LOGIN_SERVER`, `TAG` y `DOMAIN` antes de generar los archivos (en la sección 8 se aplican en orden con `kubectl apply`):

```bash
export ACR_NAME="<tu-acr-name>"         # el mismo nombre que usaste en el paso 3.1
export ACR_LOGIN_SERVER=$(az acr show --name $ACR_NAME --query loginServer -o tsv)
export TAG="v1.0.0"
export DOMAIN="tsubaki.tudominio.com"   # reemplaza por tu dominio real
mkdir -p k8s
```

### 7.1 `k8s/redis.yaml`

```bash
cat << 'EOF' > k8s/redis.yaml
apiVersion: apps/v1
kind: Deployment
metadata:
  name: redis
  namespace: tsubaki
spec:
  replicas: 1
  selector:
    matchLabels:
      app: redis
  template:
    metadata:
      labels:
        app: redis
    spec:
      containers:
        - name: redis
          image: redis:7-alpine
          command: ["redis-server", "--requirepass", "$(REDIS_PASSWORD)", "--protected-mode", "yes"]
          env:
            - name: REDIS_PASSWORD
              valueFrom:
                secretKeyRef:
                  name: tsubaki-secrets
                  key: REDIS_PASSWORD
          ports:
            - containerPort: 6379
          securityContext:
            runAsNonRoot: true
            runAsUser: 999
            runAsGroup: 999
            allowPrivilegeEscalation: false
            readOnlyRootFilesystem: true
            seccompProfile:
              type: RuntimeDefault
          volumeMounts:
            - name: redis-data
              mountPath: /data
          resources:
            requests:
              cpu: "100m"
              memory: "128Mi"
            limits:
              cpu: "250m"
              memory: "256Mi"
          readinessProbe:
            exec:
              command: ["sh", "-c", "REDISCLI_AUTH=\"$REDIS_PASSWORD\" redis-cli ping"]
            initialDelaySeconds: 5
            periodSeconds: 10
          livenessProbe:
            exec:
              command: ["sh", "-c", "REDISCLI_AUTH=\"$REDIS_PASSWORD\" redis-cli ping"]
            initialDelaySeconds: 10
            periodSeconds: 15
      volumes:
        - name: redis-data
          emptyDir: {}
---
apiVersion: v1
kind: Service
metadata:
  name: redis-svc
  namespace: tsubaki
spec:
  selector:
    app: redis
  ports:
    - port: 6379
      targetPort: 6379
EOF
```

### 7.2 `k8s/migrations-job.yaml`

Ejecuta las migraciones EF Core de forma atómica antes de levantar o actualizar el backend:

```bash
cat << EOF > k8s/migrations-job.yaml
apiVersion: batch/v1
kind: Job
metadata:
  name: ef-migrations-v1
  namespace: tsubaki
spec:
  backoffLimit: 3
  ttlSecondsAfterFinished: 600
  template:
    spec:
      restartPolicy: OnFailure
      containers:
        - name: migrations
          image: ${ACR_LOGIN_SERVER}/tsubaki-migrations:${TAG}
          envFrom:
            - secretRef:
                name: tsubaki-secrets
          resources:
            requests:
              cpu: "100m"
              memory: "128Mi"
            limits:
              cpu: "500m"
              memory: "256Mi"
EOF
```

### 7.3 `k8s/models.yaml`

```bash
cat << EOF > k8s/models.yaml
apiVersion: apps/v1
kind: Deployment
metadata:
  name: models
  namespace: tsubaki
spec:
  replicas: 1
  strategy:
    type: RollingUpdate
    rollingUpdate:
      # En clústeres pequeños (plan Student), si el 2.º nodo no tiene 2.5 GiB libres
      # durante una actualización, cambia maxUnavailable a 1 y maxSurge a 0.
      maxUnavailable: 0
      maxSurge: 1
  selector:
    matchLabels:
      app: models
  template:
    metadata:
      labels:
        app: models
    spec:
      # ── Descomenta si usas el node pool con GPU (ver sección 3.2) ──
      # tolerations:
      #   - key: sku
      #     operator: Equal
      #     value: gpu
      #     effect: NoSchedule
      # nodeSelector:
      #   agentpool: gpupool
      containers:
        - name: models
          image: ${ACR_LOGIN_SERVER}/tsubaki-models:${TAG}
          ports:
            - containerPort: 8000
          env:
            - name: GOOGLE_API_KEY
              valueFrom:
                secretKeyRef:
                  name: tsubaki-secrets
                  key: GOOGLE_API_KEY
            - name: MODELS_API_KEY
              valueFrom:
                secretKeyRef:
                  name: tsubaki-secrets
                  key: MODELS_API_KEY
          securityContext:
            runAsNonRoot: true
            allowPrivilegeEscalation: false
            seccompProfile:
              type: RuntimeDefault
          resources:
            requests:
              cpu: "500m"
              memory: "2560Mi"
            limits:
              cpu: "1500m"
              memory: "5Gi"
              # Descomenta si usas node pool con GPU (Pay-As-You-Go):
              # nvidia.com/gpu: 1
          startupProbe:
            httpGet:
              path: /health
              port: 8000
            failureThreshold: 30
            periodSeconds: 5
          readinessProbe:
            httpGet:
              path: /health
              port: 8000
            periodSeconds: 15
          livenessProbe:
            httpGet:
              path: /health
              port: 8000
            periodSeconds: 30
---
apiVersion: v1
kind: Service
metadata:
  name: models-svc
  namespace: tsubaki
spec:
  selector:
    app: models
  ports:
    - port: 8000
      targetPort: 8000
EOF
```

### 7.4 `k8s/backend.yaml`

Con Redis y las migraciones separadas, `backend` puede escalar horizontalmente a múltiples réplicas:

```bash
cat << EOF > k8s/backend.yaml
apiVersion: apps/v1
kind: Deployment
metadata:
  name: backend
  namespace: tsubaki
spec:
  replicas: 2
  selector:
    matchLabels:
      app: backend
  template:
    metadata:
      labels:
        app: backend
    spec:
      containers:
        - name: backend
          image: ${ACR_LOGIN_SERVER}/tsubaki-backend:${TAG}
          ports:
            - containerPort: 5217
          envFrom:
            - configMapRef:
                name: tsubaki-config
            - secretRef:
                name: tsubaki-secrets
          securityContext:
            runAsNonRoot: true
            allowPrivilegeEscalation: false
            seccompProfile:
              type: RuntimeDefault
          resources:
            requests:
              cpu: "100m"
              memory: "256Mi"
            limits:
              cpu: "500m"
              memory: "512Mi"
          startupProbe:
            httpGet:
              path: /health
              port: 5217
            failureThreshold: 10
            periodSeconds: 5
          readinessProbe:
            httpGet:
              path: /health
              port: 5217
            initialDelaySeconds: 10
            periodSeconds: 15
          livenessProbe:
            httpGet:
              path: /health
              port: 5217
            initialDelaySeconds: 20
            periodSeconds: 30
---
apiVersion: v1
kind: Service
metadata:
  name: backend-svc
  namespace: tsubaki
spec:
  selector:
    app: backend
  ports:
    - port: 5217
      targetPort: 5217
EOF
```

*(Opcional)* Auto-escalado horizontal (`k8s/backend-hpa.yaml`):

```bash
cat << 'EOF' > k8s/backend-hpa.yaml
apiVersion: autoscaling/v2
kind: HorizontalPodAutoscaler
metadata:
  name: backend-hpa
  namespace: tsubaki
spec:
  scaleTargetRef:
    apiVersion: apps/v1
    kind: Deployment
    name: backend
  minReplicas: 2
  maxReplicas: 3
  metrics:
    - type: Resource
      resource:
        name: cpu
        target:
          type: Utilization
          averageUtilization: 70
EOF
```

### 7.5 `k8s/frontend.yaml`

```bash
cat << EOF > k8s/frontend.yaml
apiVersion: apps/v1
kind: Deployment
metadata:
  name: frontend
  namespace: tsubaki
spec:
  replicas: 2
  selector:
    matchLabels:
      app: frontend
  template:
    metadata:
      labels:
        app: frontend
    spec:
      containers:
        - name: frontend
          image: ${ACR_LOGIN_SERVER}/tsubaki-frontend:${TAG}
          ports:
            - containerPort: 3000
          securityContext:
            runAsNonRoot: true
            allowPrivilegeEscalation: false
            readOnlyRootFilesystem: true
            seccompProfile:
              type: RuntimeDefault
          volumeMounts:
            - name: tmp
              mountPath: /tmp
            - name: next-cache
              mountPath: /app/.next/cache
          resources:
            requests:
              cpu: "100m"
              memory: "192Mi"
            limits:
              cpu: "300m"
              memory: "384Mi"
          readinessProbe:
            httpGet:
              path: /
              port: 3000
            initialDelaySeconds: 10
            periodSeconds: 15
          livenessProbe:
            httpGet:
              path: /
              port: 3000
            initialDelaySeconds: 20
            periodSeconds: 30
      volumes:
        - name: tmp
          emptyDir: {}
        - name: next-cache
          emptyDir: {}
---
apiVersion: v1
kind: Service
metadata:
  name: frontend-svc
  namespace: tsubaki
spec:
  selector:
    app: frontend
  ports:
    - port: 3000
      targetPort: 3000
EOF
```

### 7.6 `k8s/ingress.yaml`

Configura el límite de subida de 12 MB y timeout de 90 s (equivalentes al `Caddyfile`):

```bash
cat << EOF > k8s/ingress.yaml
apiVersion: networking.k8s.io/v1
kind: Ingress
metadata:
  name: tsubaki-ingress
  namespace: tsubaki
  annotations:
    cert-manager.io/cluster-issuer: "letsencrypt-prod"
    nginx.ingress.kubernetes.io/proxy-body-size: "12m"
    nginx.ingress.kubernetes.io/proxy-read-timeout: "90"
    nginx.ingress.kubernetes.io/proxy-send-timeout: "90"
    nginx.ingress.kubernetes.io/ssl-redirect: "true"
    # ── Cabeceras de seguridad (equivalentes al Caddyfile) ──
    nginx.ingress.kubernetes.io/configuration-snippet: |
      more_set_headers "Strict-Transport-Security: max-age=31536000; includeSubDomains";
      more_set_headers "X-Content-Type-Options: nosniff";
      more_set_headers "X-Frame-Options: DENY";
      more_set_headers "Referrer-Policy: strict-origin-when-cross-origin";
      more_set_headers "Permissions-Policy: camera=(self), microphone=(), geolocation=()";
      more_set_headers "Content-Security-Policy: frame-ancestors 'none'; base-uri 'self'; object-src 'none'";
spec:
  ingressClassName: nginx
  tls:
    - hosts:
        - ${DOMAIN}
      secretName: tsubaki-tls
  rules:
    - host: ${DOMAIN}
      http:
        paths:
          - path: /api
            pathType: Prefix
            backend:
              service:
                name: backend-svc
                port:
                  number: 5217
          - path: /
            pathType: Prefix
            backend:
              service:
                name: frontend-svc
                port:
                  number: 3000
EOF
```

### 7.7 `k8s/network-policies.yaml` (aislamiento interno)

Aplica una política por defecto que deniega todo el tráfico ingress, y luego permite explícitamente solo las conexiones necesarias:

```bash
cat << 'EOF' > k8s/network-policies.yaml
# ── Denegar todo el tráfico ingress por defecto ──────────────────────────────
apiVersion: networking.k8s.io/v1
kind: NetworkPolicy
metadata:
  name: default-deny-ingress
  namespace: tsubaki
spec:
  podSelector: {}
  policyTypes:
    - Ingress
  ingress: []
---
# ── Permitir Ingress Controller → frontend y backend ────────────────────────
apiVersion: networking.k8s.io/v1
kind: NetworkPolicy
metadata:
  name: allow-ingress-to-frontend-and-backend
  namespace: tsubaki
spec:
  podSelector:
    matchExpressions:
      - key: app
        operator: In
        values: ["frontend", "backend"]
  policyTypes:
    - Ingress
  ingress:
    - from:
        - namespaceSelector:
            matchLabels:
              kubernetes.io/metadata.name: ingress-nginx
      ports:
        - protocol: TCP
          port: 3000
        - protocol: TCP
          port: 5217
---
# ── Permitir backend → models (solo puerto 8000) ────────────────────────────
apiVersion: networking.k8s.io/v1
kind: NetworkPolicy
metadata:
  name: allow-backend-to-models
  namespace: tsubaki
spec:
  podSelector:
    matchLabels:
      app: models
  policyTypes:
    - Ingress
  ingress:
    - from:
        - podSelector:
            matchLabels:
              app: backend
      ports:
        - protocol: TCP
          port: 8000
---
# ── Permitir backend → redis (solo puerto 6379) ─────────────────────────────
apiVersion: networking.k8s.io/v1
kind: NetworkPolicy
metadata:
  name: allow-backend-to-redis
  namespace: tsubaki
spec:
  podSelector:
    matchLabels:
      app: redis
  policyTypes:
    - Ingress
  ingress:
    - from:
        - podSelector:
            matchLabels:
              app: backend
      ports:
        - protocol: TCP
          port: 6379
EOF
```

### 7.8 `k8s/pdb.yaml` (`PodDisruptionBudget`)

Garantiza al menos una réplica disponible de `backend` y `frontend` durante mantenimientos o drenado de nodos en AKS:

```bash
cat << 'EOF' > k8s/pdb.yaml
apiVersion: policy/v1
kind: PodDisruptionBudget
metadata:
  name: backend-pdb
  namespace: tsubaki
spec:
  minAvailable: 1
  selector:
    matchLabels:
      app: backend
---
apiVersion: policy/v1
kind: PodDisruptionBudget
metadata:
  name: frontend-pdb
  namespace: tsubaki
spec:
  minAvailable: 1
  selector:
    matchLabels:
      app: frontend
EOF
```

---

## 8. Ejecución del despliegue y actualizaciones

### Despliegue inicial

1. Aplica la configuración, Redis, migraciones y espera a que el `Job` termine correctamente:

```bash
kubectl apply -f k8s/configmap.yaml
kubectl apply -f k8s/redis.yaml
kubectl apply -f k8s/migrations-job.yaml
kubectl wait --for=condition=complete --timeout=180s job/ef-migrations-v1 -n tsubaki
```

2. Despliega los microservicios, políticas de red e Ingress:

```bash
kubectl apply -f k8s/models.yaml
kubectl apply -f k8s/backend.yaml
kubectl apply -f k8s/backend-hpa.yaml   # opcional (solo si lo creaste en 7.4)
kubectl apply -f k8s/frontend.yaml
kubectl apply -f k8s/network-policies.yaml
kubectl apply -f k8s/pdb.yaml
kubectl apply -f k8s/ingress.yaml
```

### Actualizaciones futuras (nueva versión)

1. Construye y sube las imágenes con el nuevo `$TAG`.
2. Si hay nuevas migraciones EF Core, crea un nuevo `Job` con nombre único (p. ej. `ef-migrations-v2`) y espera `condition=complete`.
3. Actualiza las imágenes con `kubectl set image` o aplicando los manifiestos actualizados:

```bash
kubectl set image deployment/backend backend=$ACR_LOGIN_SERVER/tsubaki-backend:$NEW_TAG -n tsubaki
kubectl set image deployment/frontend frontend=$ACR_LOGIN_SERVER/tsubaki-frontend:$NEW_TAG -n tsubaki
kubectl rollout status deployment/backend -n tsubaki
kubectl rollout status deployment/frontend -n tsubaki
```

---

## 9. Verificación y troubleshooting

```bash
# Estado general de pods, jobs, servicios e ingress
kubectl get pods,jobs,svc,ingress -n tsubaki

# Verificar certificado TLS emitido por cert-manager
kubectl get certificate -n tsubaki

# Logs por servicio
kubectl logs -n tsubaki job/ef-migrations-v1
kubectl logs -n tsubaki -l app=backend --tail=100 -f
kubectl logs -n tsubaki -l app=models --tail=100 -f
kubectl logs -n tsubaki -l app=redis --tail=50
```

### Problemas frecuentes

- **`models` en `CrashLoopBackOff` o `/health` devuelve 503:** Verifica que `models/model/derma_classifier_best.keras` estaba presente al construir la imagen y que el pod tiene al menos `4Gi` de límite de memoria.
- **Error `413 Request Entity Too Large` al subir una foto:** Revisa la anotación `nginx.ingress.kubernetes.io/proxy-body-size: "12m"` en `k8s/ingress.yaml`.
- **`backend` falla al conectar con Redis:** Comprueba que el pod `redis` está `Running` (`kubectl exec -n tsubaki deploy/redis -- sh -c 'REDISCLI_AUTH="$REDIS_PASSWORD" redis-cli ping'`) y que `REDIS_CONNECTION` en `tsubaki-secrets` incluye el host (`redis-svc:6379`) y la contraseña correcta.
- **El Job de migraciones falla:** Inspecciona `kubectl logs -n tsubaki job/ef-migrations-v1` y verifica las credenciales `DB_*` en `tsubaki-secrets` y que el firewall de Supabase permita conexiones desde las IPs salientes de AKS.
