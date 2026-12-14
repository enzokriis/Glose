/* Glose — © Enzo Jadot. Logiciel libre sous licence CeCILL v2.1 (voir LICENCE à la racine du dépôt). */
// Signature Ed25519 des correctifs d'interface (4.2).
// Partagé par l'enveloppe (main.js, qui vérifie) et la publication (scripts/latest-json.mjs, qui signe) :
// la clé publique et la forme du message signé ne sont écrites qu'ici.
// La clé privée n'est jamais dans le dépôt : c'est le secret GLOSE_SIGN_KEY, lu par le workflow « Publication ».
// Changer la clé (ou ce fichier) change l'enveloppe : relever « gloseShell » dans desktop/package.json.
'use strict';

/* clé publique Ed25519 (PEM, SPKI) de Glose, créée le 10 décembre 2026 (ssh-keygen, empreinte OpenSSH : voir le journal).
   null : pas de signature exigée (empreinte SHA-256 seule) */
const PUBLIC_KEY = `-----BEGIN PUBLIC KEY-----
MCowBQYDK2VwAyEAZT0zBgvQuaMbyTiYdSVLotBbT14SvmSPQo5EanT89OM=
-----END PUBLIC KEY-----`;

/* ce qui est signé : la version et le niveau d'enveloppe en tête, puis le fichier lui-même.
   Un correctif signé ne peut donc pas être resservi sous un autre numéro de version ni pour une autre enveloppe. */
const uiMessage = (version, shell, data) => Buffer.concat([Buffer.from(`Glose-interface ${version} ${shell}\n`), data]);
const manualMessage = (version, data) => Buffer.concat([Buffer.from(`Glose-mode-emploi ${version}\n`), data]);

module.exports = { PUBLIC_KEY, uiMessage, manualMessage };
