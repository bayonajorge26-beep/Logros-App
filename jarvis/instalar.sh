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

mkdir -p "$APP" "$HOME/Applications"
chmod 700 "$HOME/.jarvis"
for f in jarvis.py panel.html; do
  curl -fsSL "$BASE/$f" -o "$APP/$f.nuevo"
  mv "$APP/$f.nuevo" "$APP/$f"
done
if pkill -f "$APP/jarvis.py" 2>/dev/null; then sleep 1; fi

cat > "$APP/abrir.sh" <<'SH'
#!/bin/bash
URL="http://127.0.0.1:8765/"
if ! curl -fs "$URL" >/dev/null; then
  nohup /usr/bin/python3 "$HOME/.jarvis/app/jarvis.py" >"$HOME/.jarvis/registro.txt" 2>&1 </dev/null &
  for _ in $(seq 60); do curl -fs "$URL" >/dev/null && break; sleep 0.25; done
fi
if ! curl -fs "$URL" >/dev/null; then
  echo "Jarvis no ha arrancado. Detalle:"
  tail -n 15 "$HOME/.jarvis/registro.txt"
  exit 1
fi
# Chrome es el que mejor reconoce la voz; si no está, el navegador habitual
open -na "Google Chrome" --args --app="$URL" >/dev/null 2>&1 || open "$URL"
SH

# osacompile crea una app nativa; un guion suelto como ejecutable hace que macOS pida Rosetta
rm -rf "$LANZADOR"
osacompile -o "$LANZADOR" -e 'do shell script "/bin/bash \"$HOME/.jarvis/app/abrir.sh\" 2>&1"' ||
  echo "No se ha podido crear el icono. Puedes abrirlo con: bash ~/.jarvis/app/abrir.sh"

# Sin </dev/null se tragaría el resto de este guion cuando llega por curl | bash
bash "$APP/abrir.sh" </dev/null
echo "Listo. Jarvis está abierto. Para abrirlo otro día, búscalo en Spotlight."
