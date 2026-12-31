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
  # Un enlace del QR, con la app cerrada y con ella abierta: tiene que acabar en la app y con el código puesto.
  if [ $a = mando ]; then
    adb shell cmd package query-activities --brief -a android.intent.action.VIEW -c android.intent.category.BROWSABLE -d https://sofarra.com/j/ABCD | grep "$p" || { echo "sofarra.com no es suyo"; mal=1; }
    for c in ABCD WXYZ; do
      adb shell "am start -W -a android.intent.action.VIEW -c android.intent.category.BROWSABLE -d 'sofarra://10.0.2.2:3000/j/$c?s=http'"; sleep 12; foto "enlace-$c"
      adb shell dumpsys activity activities | grep -i "resumedactivity" | grep "$p" || { echo "el enlace $c no abre la app"; mal=1; }
      # Lo que dice el servidor es lo que de verdad ha pedido la app.
      adb shell uiautomator dump /sdcard/v.xml >/dev/null 2>&1 && adb shell cat /sdcard/v.xml | grep -o "text=\"$c\"" || echo "no veo $c en pantalla"
    done
    adb logcat -d | grep -q "FATAL EXCEPTION" && { echo "se cierra con un enlace"; mal=1; }
    adb shell am force-stop "$p"
  fi
done
exit $mal
