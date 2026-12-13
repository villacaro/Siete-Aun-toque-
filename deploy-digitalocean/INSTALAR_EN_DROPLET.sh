#!/usr/bin/env bash
set -e

APP_DIR="${1:-/var/www/siete-a-un-toque}"
PORT="${2:-3077}"

echo "========================================================================"
echo "  *siete (A un toque) - Instalacion en carpeta separada: $APP_DIR"
echo "========================================================================"

if ! command -v node >/dev/null 2>&1; then
  echo "[1/3] Instalando Node.js 20 LTS..."
  curl -fsSL https://deb.nodesource.com/setup_20.x | bash -
  apt-get install -y nodejs
else
  echo "[1/3] Node.js ya instalado: $(node -v)"
fi

NODE_BIN="$(command -v node)"

echo "[2/3] Creando servicio systemd permanente en puerto $PORT..."
cat > /etc/systemd/system/siete-a-un-toque.service <<EOF
[Unit]
Description=AsteriscoSiete (*siete) Kiosco POS & App Movil
After=network.target

[Service]
Type=simple
WorkingDirectory=$APP_DIR
Environment=PORT=$PORT
Environment=HOST=0.0.0.0
ExecStart=$NODE_BIN $APP_DIR/server.js
Restart=always
RestartSec=3

[Install]
WantedBy=multi-user.target
EOF

systemctl daemon-reload
systemctl enable siete-a-un-toque
systemctl restart siete-a-un-toque

if command -v ufw >/dev/null 2>&1; then
  ufw allow "$PORT/tcp" >/dev/null 2>&1 || true
fi

sleep 2
echo "[3/3] Verificando salud del servidor..."
curl -fsS "http://127.0.0.1:$PORT/health" && echo ""
echo ""
echo "========================================================================"
echo "  LISTO! *siete ACTIVO 24/7 EN CARPETA SEPARADA ($APP_DIR)"
echo "  Kiosco POS:     http://142.93.255.93:$PORT/"
echo "  App Movil:      http://142.93.255.93:$PORT/movil"
echo "  Video Oficial:  http://142.93.255.93:$PORT/docs/Video_Explicativo_AsteriscoSiete.html"
echo "  Inversionistas: http://142.93.255.93:$PORT/docs/Presentacion_Inversionistas_AsteriscoSiete.html"
echo "========================================================================"
