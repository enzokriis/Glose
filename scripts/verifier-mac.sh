#!/bin/bash
# Vérifie une archive Mac de Glose telle que l'utilisateur la recevra : décompressée comme le fait le Finder,
# l'application doit porter une signature intacte. Une signature cassée produit chez l'utilisateur le message
# « Glose est endommagé » (et l'oblige à passer par le Terminal) : on refuse alors de publier.
# Usage : scripts/verifier-mac.sh release/Glose-X.Y.Z-Mac-AppleSilicon.zip [autres archives…]
set -euo pipefail
command -v codesign >/dev/null || { echo "codesign absent : vérification possible seulement sur un Mac"; exit 0; }
for ZIP in "$@"; do
  T=$(mktemp -d); trap 'rm -rf "$T"' EXIT
  ditto -x -k "$ZIP" "$T"   # même décompression que l'Utilitaire d'archive
  APP="$T/Glose.app"
  test -d "$APP" || { echo "::error::$ZIP ne contient pas Glose.app à sa racine"; exit 1; }
  echo "== $(basename "$ZIP")"
  codesign --verify --deep --strict --verbose=2 "$APP" || { echo "::error::signature de Glose.app invalide dans $ZIP (l'utilisateur verrait « Glose est endommagé »)"; exit 1; }
  codesign -dv "$APP" 2>&1 | grep -E '^(Identifier|Format|Signature|Authority|TeamIdentifier)=' || true
  for ARCH in $(lipo -archs "$APP/Contents/MacOS/Glose"); do echo "architecture : $ARCH"; done
  # Gatekeeper refuse forcément une application non notarisée : on affiche son avis sans échouer
  spctl --assess --type execute -vv "$APP" 2>&1 | sed 's/^/Gatekeeper (attendu : refus, « Ouvrir quand même » nécessaire) : /' || true
  rm -rf "$T"; trap - EXIT
done
