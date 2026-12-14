#!/bin/bash
# Сборка APK без Gradle. Нужен Android SDK (platform 34, build-tools 34).
set -e
cd "$(dirname "$0")"
SDK=${ANDROID_HOME:-/opt/android-sdk}
BT=$SDK/build-tools/35.0.0
JAR=$SDK/platforms/android-34/android.jar
KS=${KEYSTORE:-keystore/release.jks}
rm -rf build && mkdir -p build/res build/classes build/dex build/assets
# приложение = shopapp/index.html + локальная библиотека QR (работает без интернета)
sed 's#https://cdnjs.cloudflare.com/ajax/libs/qrcodejs/1.0.0/qrcode.min.js#qrcode.min.js#' ../shopapp/index.html > build/assets/index.html
cp assets/qrcode.min.js build/assets/
$BT/aapt2 compile --dir res -o build/res/
$BT/aapt2 link -o build/unsigned.apk -I $JAR --manifest AndroidManifest.xml -A build/assets build/res/*.flat --java build/gen --min-sdk-version 24 --target-sdk-version 34
javac --release 11 -nowarn -classpath $JAR -d build/classes $(find src build/gen -name '*.java') 2>&1 | grep -v "^warning\|^Note\|bootstrap" || true
(cd build/classes && jar cf ../classes.jar .)
$BT/d8 --release --min-api 24 --lib $JAR --output build/dex build/classes.jar
(cd build/dex && zip -q -u ../unsigned.apk classes.dex)
$BT/zipalign -f -p 4 build/unsigned.apk build/aligned.apk
if [ ! -f "$KS" ]; then
  mkdir -p "$(dirname "$KS")"
  keytool -genkeypair -keystore "$KS" -alias shop -keyalg RSA -keysize 2048 -validity 10000 \
    -storepass shopapp123 -keypass shopapp123 -dname "CN=Shop Uchet" >/dev/null 2>&1
fi
$BT/apksigner sign --ks "$KS" --ks-pass pass:shopapp123 --key-pass pass:shopapp123 --out build/uchet-magazina.apk build/aligned.apk
$BT/apksigner verify build/uchet-magazina.apk && ls -la build/uchet-magazina.apk
