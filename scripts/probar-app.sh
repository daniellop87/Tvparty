#!/usr/bin/env bash
# En el emulador de GitHub: firma las apps recién compiladas, las descarga del servidor y comprueba que entran solas.
set -euo pipefail
mkdir -p pantallas; T=$(ls -d "$ANDROID_HOME"/build-tools/* | sort -V | tail -1); N=http://10.0.2.2:3000
keytool -genkeypair -keystore prueba.p12 -storetype PKCS12 -storepass prueba -alias p -keyalg RSA -keysize 2048 -dname CN=Prueba
for s in tv:tele mando:mando; do
  "$T/zipalign" -f 4 "$(ls nuevos/app-"${s%:*}"-release*.apk)" a.apk
  "$T/apksigner" sign --ks prueba.p12 --ks-pass pass:prueba --out "public/apps/tvparty-${s#*:}.apk" a.apk
done
PORT=3000 node server/index.js > pantallas/servidor.txt 2>&1 & SERVIDOR=$!; trap 'kill $SERVIDOR' EXIT; sleep 3
foto() { adb exec-out screencap -p > "pantallas/$1.png"; }
mal=0
for a in mando tele; do
  p=casa.tvparty.$([ $a = tele ] && echo tv || echo mando)
  curl -s -H 'Host: 10.0.2.2:3000' "localhost:3000/app/$a" -o "$a.apk"; "$T/apksigner" verify --min-sdk-version 24 "$a.apk"; adb install -r "$a.apk"
  adb logcat -c; adb shell am start -W -n "$p/casa.tvparty.MainActivity"; sleep 20; foto "$a"
  adb logcat -d > "pantallas/$a.log"; grep -q "FATAL EXCEPTION" "pantallas/$a.log" && { echo "$a se cierra"; mal=1; }
  adb shell dumpsys activity activities | grep -m1 -i "resumed" || true
  adb shell am force-stop "$p"
done
exit $mal
