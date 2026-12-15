#!/bin/bash
# Image disque Mac (.dmg) : la fenêtre « glissez Glose sur Applications » (fond aux couleurs de Glose, flèche,
# raccourci Applications). Outils gratuits : dmgbuild (Python, écrit la mise en page du Finder sans piloter le Finder)
# et tiffutil (fond Retina). Signée avec le certificat de Glose s'il est fourni, sinon ad hoc.
# Usage : scripts/dmg-mac.sh build/Glose-darwin-arm64/Glose.app release/Glose-X.Y.Z-Mac-AppleSilicon.dmg
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
APP="$1"; OUT="$2"
V=$(node -p "require('$ROOT/desktop/package.json').version")
command -v hdiutil >/dev/null || { echo "hdiutil absent : image disque possible seulement sur un Mac"; exit 0; }
T=$(mktemp -d); trap 'rm -rf "$T"' EXIT
python3 -m venv "$T/venv" && "$T/venv/bin/pip" install -q 'dmgbuild==1.6.*'
tiffutil -cathidpicheck "$ROOT/design/dmg/fond.png" "$ROOT/design/dmg/fond@2x.png" -out "$T/fond.tiff" >/dev/null
cat > "$T/reglages.py" <<PY
import os
files = [defines['app']]
symlinks = {'Applications': '/Applications'}
format = 'ULFO'                     # compression lzfse (macOS 10.11 et suivants)
filesystem = 'HFS+'
background = defines['fond']
window_rect = ((200, 140), (660, 420))
default_view = 'icon-view'
show_status_bar = False; show_tab_view = False; show_toolbar = False; show_pathbar = False; show_sidebar = False
icon_size = 128
text_size = 13
icon_locations = {'Glose.app': (170, 200), 'Applications': (490, 200)}
# pas de hide_extensions : il pose un drapeau Finder (com.apple.FinderInfo) sur Glose.app, que
# codesign --strict refuse (« detritus ») ; le Finder masque déjà « .app » par défaut.
PY
rm -f "$OUT"
"$T/venv/bin/dmgbuild" -s "$T/reglages.py" -D app="$APP" -D fond="$T/fond.tiff" "Glose $V" "$OUT"
if command -v codesign >/dev/null; then codesign --force --sign "${GLOSE_MAC_IDENTITY:--}" "$OUT"; fi
# contrôle : l'image se monte, contient Glose.app signée et le raccourci Applications
M=$(mktemp -d); hdiutil attach -nobrowse -readonly -mountpoint "$M" "$OUT" >/dev/null
trap 'hdiutil detach -quiet "$M" || true; rm -rf "$T"' EXIT
test -d "$M/Glose.app" && test -L "$M/Applications" || { echo "::error::image disque incomplète"; exit 1; }
codesign --verify --deep --strict "$M/Glose.app" || { echo "::error::signature de Glose.app invalide dans l'image disque"; exit 1; }
ls "$M"/.background.* >/dev/null 2>&1 || { echo "::error::fond de la fenêtre absent de l'image disque"; exit 1; }   # dmgbuild le pose à la racine
echo "image disque : $OUT ($(du -h "$OUT" | cut -f1))"
