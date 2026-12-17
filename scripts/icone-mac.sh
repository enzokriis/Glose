#!/bin/bash
# Pose l'icône de Glose dans une application Mac (Glose.app) :
#  - electron.icns : l'icône classique (relief peint), lue par macOS 11 à 15
#  - Assets.car    : l'icône en calques d'Icon Composer (desktop/icons/Glose.icon), lue par macOS 26 (Tahoe) et suivants,
#                    qui y dessinent eux-mêmes le verre, les reflets et les variantes sombre, transparente et teintée.
#                    Il faut actool d'Xcode 26 ou plus récent (présent sur les Mac de GitHub) ; sans lui, seule
#                    l'icône classique est posée, avec un avertissement (ou une erreur si GLOSE_ICONE_CALQUES=obligatoire).
# Usage : scripts/icone-mac.sh chemin/vers/Glose.app
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
APP="$1"; RES="$APP/Contents/Resources"; PLIST="$APP/Contents/Info.plist"
cp "$ROOT/desktop/icons/Glose.icns" "$RES/electron.icns"
cmp -s "$ROOT/desktop/icons/Glose.icns" "$RES/electron.icns" || { echo "icône non appliquée"; exit 1; }

VACTOOL=0
if command -v xcrun >/dev/null && xcrun --find actool >/dev/null 2>&1; then
  # un actool qui échoue ne doit pas arrêter l'empaquetage (set -e) : on retombe sur l'icône classique avec le message ci-dessous
  VACTOOL=$( { xcrun actool --version --output-format human-readable-text 2>/dev/null || true; } | awk -F': *' '/short-bundle-version/{print int($2)}')
fi
if [ "${VACTOOL:-0}" -lt 26 ]; then
  MSG="actool d'Xcode 26 introuvable : l'icône en calques pour macOS 26 et suivants n'est pas incluse (l'icône classique sert partout)"
  if [ "${GLOSE_ICONE_CALQUES:-}" = obligatoire ]; then echo "::error::$MSG"; exit 1; fi
  echo "::warning::$MSG"; exit 0
fi
T=$(mktemp -d); trap 'rm -rf "$T"' EXIT
mkdir -p "$T/out"
cp -R "$ROOT/desktop/icons/Glose.icon" "$T/Glose.icon"
# --enable-icon-stack-fallback-generation=disabled : macOS 15 et avant gardent l'icône classique (electron.icns)
# au lieu d'une image tirée des calques ; option non documentée, ignorée par certaines versions d'actool
xcrun actool "$T/Glose.icon" --compile "$T/out" --output-format human-readable-text --notices --warnings --errors \
  --app-icon Glose --include-all-app-icons --enable-on-demand-resources NO --development-region fr \
  --target-device mac --platform macosx --minimum-deployment-target 11.0 \
  --enable-icon-stack-fallback-generation=disabled \
  --output-partial-info-plist "$T/out/partiel.plist"
test -s "$T/out/Assets.car" || { echo "::error::actool n'a pas produit Assets.car"; exit 1; }
cp "$T/out/Assets.car" "$RES/Assets.car"
/usr/libexec/PlistBuddy -c "Delete :CFBundleIconName" "$PLIST" 2>/dev/null || true
/usr/libexec/PlistBuddy -c "Add :CFBundleIconName string Glose" "$PLIST"
/usr/libexec/PlistBuddy -c "Print :CFBundleIconFile" "$PLIST" >/dev/null 2>&1 || /usr/libexec/PlistBuddy -c "Add :CFBundleIconFile string electron.icns" "$PLIST"
echo "icône en calques posée (actool $VACTOOL) : $(du -h "$RES/Assets.car" | cut -f1)"
