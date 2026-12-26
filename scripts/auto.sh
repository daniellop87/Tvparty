#!/usr/bin/env bash
# Mantiene el juego al día con GitHub, en un servidor con Docker y systemd.
#   sudo scripts/auto.sh instalar   lo comprueba cada 5 minutos, para siempre
#   sudo scripts/auto.sh            lo comprueba ahora
#   sudo scripts/auto.sh quitar     deja de actualizarse solo
# No actualiza si hay alguien jugando, y si la versión nueva no arranca vuelve a la anterior.
set -euo pipefail
cd "$(dirname "$(readlink -f "$0")")/.."
DIR=$PWD UNIT=/etc/systemd/system/tvparty-auto
[ "$(id -u)" = 0 ] || { echo 'Hace falta sudo.'; exit 1; }
[ -d .git ] || { echo 'Esta carpeta no viene de git: hay que clonar el repositorio.'; exit 1; }

case "${1:-ahora}" in
  instalar)
    printf '[Unit]\nDescription=TV Party: ponerse al día con GitHub\nAfter=network-online.target docker.service\nWants=network-online.target\n\n[Service]\nType=oneshot\nExecStart="%s/scripts/auto.sh"\n' "$DIR" > $UNIT.service
    printf '[Unit]\nDescription=TV Party: mirar si hay versión nueva\n\n[Timer]\nOnBootSec=2min\nOnUnitInactiveSec=5min\n\n[Install]\nWantedBy=timers.target\n' > $UNIT.timer
    systemctl daemon-reload; systemctl enable --now tvparty-auto.timer
    echo 'Hecho. Para ver qué hace: journalctl -u tvparty-auto -n 30'; exit ;;
  quitar) systemctl disable --now tvparty-auto.timer; rm -f $UNIT.service $UNIT.timer; systemctl daemon-reload; echo 'Ya no se actualiza solo.'; exit ;;
  ahora) ;;
  *) sed -n '2,6p' "$0"; exit 1 ;;
esac

exec 9> .git/tv-candado; flock -n 9 || { echo 'Ya hay una actualización en marcha.'; exit 0; }
# git, con el dueño de la carpeta: suya es la clave de GitHub.
OWNER=$(stat -c %U .)
git() { if [ "$OWNER" = root ]; then command git "$@"; else runuser -u "$OWNER" -- git "$@"; fi; }
note() { cat ".git/$1" 2>/dev/null || true; }
image() { docker inspect -f '{{.Image}}' tvparty 2>/dev/null || true; }
healthy() { for _ in $(seq 30); do [ "$(docker exec tvparty wget -qO- http://127.0.0.1:3000/salud 2>/dev/null || true)" = ok ] && return 0; sleep 2; done; return 1; }

git fetch --quiet
NEW=$(git rev-parse '@{u}')
[ "$NEW" != "$(note tv-puesta)" ] || exit 0
[ "$NEW" != "$(note tv-fallida)" ] || exit 0 # ya se probó y no arrancó: se espera a la siguiente
PEOPLE=$(docker exec tvparty wget -qO- http://127.0.0.1:3000/salud/gente 2>/dev/null || true)
case "$PEOPLE" in '' | 0 | *[!0-9]*) ;; *) echo "Hay versión nueva, pero están jugando ($PEOPLE). Luego."; exit 0 ;; esac

echo "Actualizando a ${NEW:0:7}"
git merge --ff-only --quiet '@{u}' || { echo 'Hay cambios hechos a mano en esta carpeta. Mira: git status'; exit 1; }
# La que funciona se guarda con su etiqueta: sin ella, Docker la borra al construir la nueva.
OLD=$(image); STALE=$(docker image inspect -f '{{.Id}}' tvparty:anterior 2>/dev/null || true)
[ -z "$OLD" ] || docker tag "$OLD" tvparty:anterior
if docker compose build --quiet && docker compose up -d && healthy; then
  echo "$NEW" > .git/tv-puesta; rm -f .git/tv-fallida
  [ -z "$STALE" ] || [ "$STALE" = "$OLD" ] || [ "$STALE" = "$(image)" ] || docker rmi "$STALE" >/dev/null 2>&1 || true
  echo "Listo: ${NEW:0:7}"; exit 0
fi
echo "$NEW" > .git/tv-fallida
if [ -n "$OLD" ]; then
  BAD=$(docker image inspect -f '{{.Id}}' tvparty 2>/dev/null || true)
  docker tag tvparty:anterior tvparty && docker compose up -d --no-build && healthy && echo 'La versión nueva no arranca. Sigue puesta la anterior.'
  [ -z "$BAD" ] || [ "$BAD" = "$(image)" ] || docker rmi "$BAD" >/dev/null 2>&1 || true
fi
exit 1
