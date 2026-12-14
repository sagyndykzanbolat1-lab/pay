#!/bin/bash
# Сборка APK «Призмы» без Gradle. Нужны Java 17+, Node и Android SDK (platform 34, build-tools 35).
set -e
cd "$(dirname "$0")"
SDK=${ANDROID_HOME:-/opt/android-sdk}
BT=$SDK/build-tools/35.0.0
JAR=$SDK/platforms/android-34/android.jar
KS=${KEYSTORE:-keystore/prizma.jks}
PASS=${KS_PASS:-prizma2026}
node ../build.js
rm -rf build && mkdir -p build/res build/classes build/dex build/assets
cp ../dist/index.html build/assets/
$BT/aapt2 compile --dir res -o build/res/
$BT/aapt2 link -o build/unsigned.apk -I $JAR --manifest AndroidManifest.xml -A build/assets build/res/*.flat --java build/gen --min-sdk-version 24 --target-sdk-version 34
javac --release 11 -nowarn -classpath $JAR -d build/classes $(find src build/gen -name '*.java') 2>&1 | grep -v "^warning\|^Note\|bootstrap" || true
(cd build/classes && jar cf ../classes.jar .)
$BT/d8 --release --min-api 24 --lib $JAR --output build/dex build/classes.jar
(cd build/dex && zip -q -u ../unsigned.apk classes.dex)
$BT/zipalign -f -p 4 build/unsigned.apk build/aligned.apk
if [ ! -f "$KS" ]; then
  mkdir -p "$(dirname "$KS")"
  keytool -genkeypair -keystore "$KS" -alias prizma -keyalg RSA -keysize 2048 -validity 10000 \
    -storepass "$PASS" -keypass "$PASS" -dname "CN=Prizma" >/dev/null 2>&1
fi
$BT/apksigner sign --ks "$KS" --ks-pass pass:$PASS --key-pass pass:$PASS --out build/prizma.apk build/aligned.apk
$BT/apksigner verify build/prizma.apk && ls -la build/prizma.apk
