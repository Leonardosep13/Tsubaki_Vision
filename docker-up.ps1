#!/usr/bin/env pwsh
# Runs `docker compose` adding docker-compose.gpu.yml only if an NVIDIA GPU +
# container runtime are actually usable, so the same command works on
# machines with or without a GPU. PowerShell equivalent of docker-up.sh.

Set-StrictMode -Version Latest
$ErrorActionPreference = "Stop"

Set-Location -Path $PSScriptRoot

$composeFiles = @("-f", "docker-compose.yml")

# --dev: monta el codigo por volumen con hot reload (docker-compose.dev.yml).
$composeArgs = $args
if ($args.Count -gt 0 -and $args[0] -eq "--dev") {
    $composeFiles += @("-f", "docker-compose.dev.yml")
    $composeArgs = $args[1..($args.Count - 1)]
    Write-Host "Modo desarrollo: usando docker-compose.dev.yml"
}

$hasNvidiaSmi = Get-Command nvidia-smi -ErrorAction SilentlyContinue
$gpuAvailable = $false
if ($hasNvidiaSmi) {
    & nvidia-smi *> $null
    $gpuAvailable = ($LASTEXITCODE -eq 0)
}

if ($gpuAvailable) {
    $dockerInfo = docker info 2>$null
    if ($dockerInfo -match "nvidia") {
        $composeFiles += @("-f", "docker-compose.gpu.yml")
        Write-Host "GPU NVIDIA detectada: usando docker-compose.gpu.yml"
    } else {
        Write-Host "GPU NVIDIA detectada, pero Docker no tiene el runtime nvidia configurado (nvidia-container-toolkit / Docker Desktop GPU support). Corriendo en CPU."
    }
} else {
    Write-Host "No se detecto GPU NVIDIA. Corriendo en CPU."
}

docker compose @composeFiles @composeArgs
exit $LASTEXITCODE
