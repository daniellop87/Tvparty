#!/usr/bin/env bash
# Instala una versión de TV Party en un servidor con systemd, y vuelve a la anterior si no arranca.
# Uso: sudo bash instalar.sh [commit]
# A partir de ahí la aplicación se actualiza sola. No toca los datos (AUDIO_DIR).
set -euo pipefail
umask 022
SHA=${1:-291d17d436e746609624bf0a326bfbd1ec520ed6}
RAIZ=${RAIZ:-/opt/tvparty} SERVICIO=${SERVICIO:-tvparty} PUERTO=${PUERTO:-13000} UNIDADES=${UNIDADES:-/etc/systemd/system}
REPO=daniellop87/Tvparty; ACTUAL=$RAIZ/current; NUEVA=$RAIZ/releases/$SHA; CONF=$UNIDADES/$SERVICIO.service.d/90-tvparty.conf
[[ $SHA =~ ^[0-9a-f]{40}$ ]] || { echo "Hace falta el commit completo."; exit 1; }
[ "$(id -u)" = 0 ] || { echo "Ejecútalo con sudo."; exit 1; }
[ -L "$ACTUAL" ] || { echo "$ACTUAL no es un enlace: no toco nada."; exit 1; }
ANTES=$(readlink -f "$ACTUAL")
NODE=$(ls -d /opt/nodejs/*/bin 2>/dev/null | sort -V | tail -1 || true); export PATH="${NODE:+$NODE:}$PATH"
echo "Node $(node -v). Versión de ahora: $ANTES"

if [ ! -f "$NUEVA/.completa" ]; then
  TMP=$(mktemp -d "$RAIZ/releases/.nueva-XXXXXX"); trap 'rm -rf "$TMP"' EXIT
  echo "Bajando ${SHA:0:7}…"
  curl -fsSL --retry 3 "https://codeload.github.com/$REPO/tar.gz/$SHA" | tar xz -C "$TMP" --strip-components=1 --no-same-owner
  echo "Instalando librerías…"
  (cd "$TMP" && npm ci --omit=dev --ignore-scripts --no-audit --no-fund)
  touch "$TMP/.completa"; chmod 755 "$TMP"; chown -R --reference="$ANTES" "$TMP"
  [ ! -e "$NUEVA" ] || mv "$NUEVA" "$NUEVA.vieja-$(date +%s)"
  mv "$TMP" "$NUEVA"
fi

[ ! -f "$CONF" ] || cp "$CONF" "$CONF.antes"
mkdir -p "$(dirname "$CONF")"
printf '[Service]\nEnvironment=HOST=127.0.0.1\nEnvironment=MOSTRAR_CODIGO=no\n' > "$CONF"
poner() { ln -sfn "$1" "$ACTUAL.nuevo"; mv -T "$ACTUAL.nuevo" "$ACTUAL"; systemctl daemon-reload; systemctl restart "$SERVICIO"; }
echo "Cambiando de versión…"; bien=
if poner "$NUEVA"; then
  for _ in $(seq 1 45); do
    sleep 1; [ "$(readlink -f "$ACTUAL")" = "$NUEVA" ] && curl -fs --noproxy '*' "http://127.0.0.1:$PUERTO/salud" >/dev/null && { bien=1; break; }
  done
fi
if [ -z "$bien" ]; then
  echo "No arranca. Vuelvo a la versión anterior."; journalctl -u "$SERVICIO" -n 30 --no-pager | grep -vi 'código' || true
  if [ -f "$CONF.antes" ]; then mv "$CONF.antes" "$CONF"; else rm -f "$CONF"; fi
  poner "$ANTES"; exit 1
fi
rm -f "$CONF.antes"
echo; echo "Listo: ${SHA:0:7} en marcha. La actualización automática está activada."
curl -fs --noproxy '*' "http://127.0.0.1:$PUERTO/salud/version" | grep -o '"version":"[^"]*"\|"voces":[0-9]*' || true
echo "Si algo no te convence, la anterior sigue en $ANTES"
