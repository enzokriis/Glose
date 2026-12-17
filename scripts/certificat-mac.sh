#!/bin/bash
# Crée le certificat auto-signé de Glose pour macOS (à lancer UNE fois, par le mainteneur, sur sa machine).
# Pourquoi : une signature ad hoc change à chaque version, et macOS redemande alors les autorisations
# (accès à Documents…) après chaque mise à jour. Signé avec ce certificat, Glose garde la même identité
# d'une version à l'autre. Il ne remplace pas un compte développeur Apple : la première ouverture reste
# bloquée par Gatekeeper (« Ouvrir quand même »).
# Usage : scripts/certificat-mac.sh [dossier de sortie]   (crée glose-mac.p12 et affiche quoi copier dans GitHub)
# Le fichier .p12 contient la clé privée : ne le versez jamais dans le dépôt, gardez-en une copie sûre.
set -euo pipefail
OUT=${1:-.}; mkdir -p "$OUT"; T=$(mktemp -d); trap 'rm -rf "$T"' EXIT
CN=${GLOSE_CERT_CN:-Glose self-signed}   # en ASCII : le trousseau et codesign le lisent sans surprise
cat > "$T/cnf" <<CNF
[req]
distinguished_name = dn
prompt = no
x509_extensions = ext
[dn]
CN = $CN
O = Glose
[ext]
basicConstraints = critical,CA:false
keyUsage = critical,digitalSignature
extendedKeyUsage = critical,codeSigning
subjectKeyIdentifier = hash
CNF
openssl req -x509 -newkey rsa:3072 -sha256 -days 3650 -nodes -config "$T/cnf" -keyout "$T/cle.pem" -out "$T/cert.pem" 2>/dev/null
PASS=$(openssl rand -hex 24)
# algorithmes « historiques » : le trousseau de macOS n'importe pas les .p12 chiffrés en AES par OpenSSL 3
LEGACY=$(openssl pkcs12 -help 2>&1 | grep -q -- '-legacy' && echo -legacy || true)
openssl pkcs12 -export $LEGACY -inkey "$T/cle.pem" -in "$T/cert.pem" -name "$CN" -passout "pass:$PASS" -out "$OUT/glose-mac.p12"
echo "Certificat créé : $OUT/glose-mac.p12 (valable 10 ans)"
echo "Empreinte SHA-1 : $(openssl x509 -in "$T/cert.pem" -noout -fingerprint -sha1 | cut -d= -f2)"
echo
echo "Dans GitHub › Settings › Secrets and variables › Actions, créez deux secrets :"
echo "  GLOSE_MAC_CERT_P12      = le contenu affiché par : base64 -i \"$OUT/glose-mac.p12\" | tr -d '\\n'"
echo "  GLOSE_MAC_CERT_PASSWORD = $PASS"
