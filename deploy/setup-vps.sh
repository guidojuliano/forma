#!/usr/bin/env bash
set -euo pipefail

echo "==> Preparando VPS para forma..."

if ! command -v docker >/dev/null 2>&1; then
  echo "==> Instalando Docker..."
  curl -fsSL https://get.docker.com | sh
  systemctl enable --now docker
fi

if ! docker compose version >/dev/null 2>&1; then
  echo "==> Instalando Docker Compose plugin..."
  apt-get update -y && apt-get install -y docker-compose-plugin
fi

if command -v ufw >/dev/null 2>&1 && ufw status | grep -q "Status: active"; then
  echo "==> Habilitando puertos 22, 80 y 443 en UFW..."
  ufw allow 22/tcp
  ufw allow 80/tcp
  ufw allow 443/tcp
  ufw allow 443/udp
fi

mkdir -p /opt/forma
echo "==> VPS listo en /opt/forma."
