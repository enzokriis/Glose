#!/bin/bash
# Fabrique l'archive Mac (Apple Silicon ; ARCHS="arm64 x64" pour ajouter Intel) dans release/.
# Sur un Mac : certificat auto-signé de Glose s'il est fourni, sinon signature ad hoc (pas de compte développeur
# Apple). Ailleurs : archives non signées.
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"; cd "$ROOT"
V=$(node -p "require('./desktop/package.json').version")
EXTRA=${ELECTRON_ZIP_DIR:+--electron-zip-dir=$ELECTRON_ZIP_DIR}
rm -rf build/Glose-darwin-* build/stage && mkdir -p build release
for ARCH in ${ARCHS:-arm64}; do
  (cd desktop && npx --no-install electron-packager . Glose --platform=darwin --arch=$ARCH $EXTRA \
    --icon=icons/Glose.icns --out="$ROOT/build" --app-bundle-id=fr.glose.app --app-version=$V --build-version=$V \
    --app-copyright="Enzo Jadot" --app-category-type=public.app-category.education --no-asar --overwrite --quiet \
    --ignore='^/node_modules/electron($|/)' --ignore='^/node_modules/@electron' --ignore='^/node_modules/\.bin' \
    --ignore='^/node_modules/@tesseract\.js-data' --ignore='^/build($|/)' --ignore='\.map$' \
    --ignore='^/node_modules/tesseract\.js-core/tesseract-core(-simd|-relaxedsimd)?\.(js|wasm)$' --ignore='^/node_modules/tesseract\.js-core/.*\.wasm\.js$' \
    --ignore='^/node_modules/tesseract\.js/(dist|docs|examples)($|/)' --ignore='^/node_modules/zlibjs($|/)' --ignore='^/node_modules/.*\.(md|d\.ts)$')
  # Electron est traduit en 220 langues : seules les traductions française et anglaise servent à Glose
  find "build/Glose-darwin-$ARCH/Glose.app/Contents/Frameworks/Electron Framework.framework/Versions/A/Resources" -maxdepth 1 -name '*.lproj' ! -name 'fr.lproj' ! -name 'en.lproj' -exec rm -rf {} +
  APPDIR="build/Glose-darwin-$ARCH/Glose.app"
  # l'icône de Glose (l'outil d'empaquetage ne l'applique pas toujours sur macOS) : on la pose et on vérifie
  cp desktop/icons/Glose.icns "$APPDIR/Contents/Resources/electron.icns"
  cmp -s desktop/icons/Glose.icns "$APPDIR/Contents/Resources/electron.icns" || { echo "icône non appliquée"; exit 1; }
  # GLOSE_MAC_IDENTITY : certificat auto-signé de Glose (même identité d'une version à l'autre, voir
  # scripts/certificat-mac.sh) ; à défaut, signature ad hoc
  if command -v codesign >/dev/null; then codesign --force --deep --sign "${GLOSE_MAC_IDENTITY:--}" "$APPDIR"; fi
  NAME=$([ $ARCH = arm64 ] && echo AppleSilicon || echo Intel)
  rm -rf build/stage && mkdir -p build/stage && cp -R "$APPDIR" build/stage/ && cp scripts/LISEZ-MOI.txt build/stage/ && cp LICENCE build/stage/LICENCE.txt
  (cd build/stage && rm -f "$ROOT/release/Glose-$V-Mac-$NAME.zip" && zip -qry -9 "$ROOT/release/Glose-$V-Mac-$NAME.zip" Glose.app LISEZ-MOI.txt LICENCE.txt)
done
cp desktop/extension/glose-claude.mcpb release/Glose-pour-Claude.mcpb
ls -la release
