#!/bin/bash
# Instala Jarvis en un Mac: programa en ~/.jarvis/app y acceso directo en ~/Applications.
set -euo pipefail
BASE="${JARVIS_BASE:-https://raw.githubusercontent.com/bayonajorge26-beep/Logros-App/claude/brave-edison-lpq2nu/jarvis}"
APP="$HOME/.jarvis/app"
LANZADOR="$HOME/Applications/Jarvis.app"

[ "$(uname)" = "Darwin" ] || { echo "Este instalador es para Mac."; exit 1; }
# /usr/bin/python3 es un simple aviso si faltan las herramientas de Apple
if ! xcode-select -p >/dev/null 2>&1; then
  echo "Falta Python (gratis, de Apple). Acepta la ventana que se abre y, al terminar, repite este comando."
  xcode-select --install || true
  exit 1
fi

mkdir -p "$APP" "$LANZADOR/Contents/MacOS"
chmod 700 "$HOME/.jarvis"
for f in jarvis.py panel.html; do
  curl -fsSL "$BASE/$f" -o "$APP/$f.nuevo"
  mv "$APP/$f.nuevo" "$APP/$f"
done
pkill -f "$APP/jarvis.py" 2>/dev/null || true

cat > "$LANZADOR/Contents/Info.plist" <<'PLIST'
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
<key>CFBundleName</key><string>Jarvis</string>
<key>CFBundleIdentifier</key><string>local.jarvis.panel</string>
<key>CFBundleExecutable</key><string>Jarvis</string>
<key>CFBundlePackageType</key><string>APPL</string>
</dict></plist>
PLIST
cat > "$LANZADOR/Contents/MacOS/Jarvis" <<'SH'
#!/bin/bash
URL="http://127.0.0.1:8765/"
if ! curl -fs "$URL" >/dev/null; then
  nohup /usr/bin/python3 "$HOME/.jarvis/app/jarvis.py" >"$HOME/.jarvis/registro.txt" 2>&1 &
  for _ in $(seq 40); do curl -fs "$URL" >/dev/null && break; sleep 0.25; done
fi
# Chrome es el que mejor reconoce la voz; si no está, el navegador habitual
open -na "Google Chrome" --args --app="$URL" 2>/dev/null || open "$URL"
SH
chmod +x "$LANZADOR/Contents/MacOS/Jarvis"
echo "Listo. Jarvis está en la carpeta Aplicaciones de tu usuario y en Spotlight."
open "$LANZADOR"
