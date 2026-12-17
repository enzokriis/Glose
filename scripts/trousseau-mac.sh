#!/bin/bash
# Pour la Publication et les tests sur macOS : installe le certificat de Glose (fichier .p12, mot de passe)
# dans un trousseau temporaire et écrit dans $GITHUB_ENV l'identité à passer à package-mac.sh.
# Usage : scripts/trousseau-mac.sh fichier.p12 motdepasse
set -euo pipefail
P12=$1; PASS=$2; KC="$RUNNER_TEMP/glose.keychain-db"; KPASS=$(openssl rand -hex 16)
security create-keychain -p "$KPASS" "$KC"
security set-keychain-settings -lut 3600 "$KC"
security unlock-keychain -p "$KPASS" "$KC"
security import "$P12" -k "$KC" -P "$PASS" -T /usr/bin/codesign
security set-key-partition-list -S apple-tool:,apple: -s -k "$KPASS" "$KC" >/dev/null
security list-keychains -d user -s "$KC" $(security list-keychains -d user | tr -d '"')
# le certificat n'est approuvé par personne : on prend l'identité par son empreinte, sans filtre « valide »
ID=$(security find-identity -p codesigning "$KC" | awk '/^ *[0-9]+\) [0-9A-F]{40}/ {print $2; exit}')
test -n "$ID" || { security find-identity -p codesigning "$KC"; echo "::error::aucune identité de signature dans le certificat"; exit 1; }
echo "identité de signature : $ID"
echo "GLOSE_MAC_IDENTITY=$ID" >> "$GITHUB_ENV"
