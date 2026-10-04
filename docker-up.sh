#!/usr/bin/env bash
# Runs `docker compose` adding docker-compose.gpu.yml only if an NVIDIA GPU +
# container runtime are actually usable, so the same command works on
# machines with or without a GPU.
set -euo pipefail
cd "$(dirname "$0")"

FILES=(-f docker-compose.yml)

# --dev: monta el código por volumen con hot reload (docker-compose.dev.yml).
if [[ "${1:-}" == "--dev" ]]; then
    FILES+=(-f docker-compose.dev.yml)
    shift
    echo "Modo desarrollo: usando docker-compose.dev.yml"
fi

if command -v nvidia-smi >/dev/null 2>&1 && nvidia-smi >/dev/null 2>&1; then
    if docker info 2>/dev/null | grep -qi nvidia; then
        FILES+=(-f docker-compose.gpu.yml)
        echo "GPU NVIDIA detectada: usando docker-compose.gpu.yml"
    else
        echo "GPU NVIDIA detectada, pero Docker no tiene el runtime nvidia configurado (nvidia-container-toolkit). Corriendo en CPU."
    fi
else
    echo "No se detectó GPU NVIDIA. Corriendo en CPU."
fi

docker compose "${FILES[@]}" "$@"
