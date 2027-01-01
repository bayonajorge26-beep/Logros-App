#!/bin/bash
# Crea el APK firmado. Necesita: apt install aapt apksigner zipalign dalvik-exchange, y el android-all de Robolectric.
# Uso: ANDROID_JAR=... CLAVE=carpeta-privada VERSION=1 android/construir.sh salida.apk
# La clave de firma NO va en este repositorio, que es público.
set -euo pipefail
cd "$(dirname "$0")"; T=$(mktemp -d); trap 'rm -rf "$T"' EXIT
python3 version.py
mkdir -p "$T"/{gen,cls,ass/web}
python3 - "$T/ass/web" <<'P'
import json, shutil, sys
d = '../docs/dejar-de-fumar/'
for n in [*json.load(open(d + 'version.json'))['archivos'], 'version.json']: shutil.copy(d + n, sys.argv[1])
P
aapt package -f -m -J "$T/gen" -M AndroidManifest.xml -S res -A "$T/ass" -I "$ANDROID_JAR" -F "$T/a.apk" \
  --min-sdk-version 24 --target-sdk-version 34 --version-code "$VERSION" --version-name "1.$VERSION"
javac -nowarn --release 8 -cp "$ANDROID_JAR" -d "$T/cls" src/es/sinhumo/app/*.java "$T/gen/es/sinhumo/app/R.java" 2>&1 | grep -v "JAVA_TOOL\|warning\|^Note" || true
dalvik-exchange --dex --min-sdk-version=24 --output="$T/classes.dex" "$T/cls"
(cd "$T" && aapt add a.apk classes.dex >/dev/null)
zipalign -f -p 4 "$T/a.apk" "$T/b.apk"
apksigner sign --ks "$CLAVE/sin-humo.jks" --ks-pass "file:$CLAVE/clave.txt" --out "$1" "$T/b.apk"
rm -f "$1.idsig"; apksigner verify --min-sdk-version 24 --verbose "$1" 2>&1 | grep -E "^Verif|scheme" ; ls -l "$1"
