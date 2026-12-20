/* Glose — © Enzo Jadot. Logiciel libre sous licence CeCILL v2.1 (voir LICENCE à la racine du dépôt). */
// Signature Ed25519 des mises à jour (4.2) : correctifs d'interface, mode d'emploi, archives complètes, révocation de clé.
// Partagé par l'enveloppe (main.js, qui vérifie) et la publication (scripts/latest-json.mjs, qui signe) :
// les clés publiques et la forme des messages signés ne sont écrites qu'ici.
// Les clés privées ne sont jamais dans le dépôt : la courante est le secret GLOSE_SIGN_KEY, lu par le workflow
// « Publication » ; celle de secours est gardée hors ligne par l'auteur et ne sert que si la courante fuit.
// Changer une clé (ou ce fichier) change l'enveloppe : relever « gloseShell » dans desktop/package.json.
'use strict';

/* clés publiques Ed25519 (PEM, SPKI).
   - courante : signe chaque publication ; créée le 10 décembre 2026 (ssh-keygen, empreinte OpenSSH dans le journal)
   - secours  : gardée hors ligne. Si la courante fuit, l'auteur met la clé de secours dans GLOSE_SIGN_KEY : la
                publication suivante porte alors une révocation de la courante, signée par la clé de secours, que
                chaque application enregistre une fois pour toutes (voir main.js, revocations). La courante ne
                peut pas révoquer la clé de secours.
   pem null : clé pas encore fournie (ignorée). */
const KEYS = [
  { id: 'glose-1', role: 'courante', pem: `-----BEGIN PUBLIC KEY-----
MCowBQYDK2VwAyEAZT0zBgvQuaMbyTiYdSVLotBbT14SvmSPQo5EanT89OM=
-----END PUBLIC KEY-----` },
  /* créée le 14 décembre 2026 (ssh-keygen, empreinte OpenSSH SHA256:QJ2geNH2R32ZsIM6qhgGPxRc9mHeDdA7d5KHtfvXjlk) */
  { id: 'secours-1', role: 'secours', pem: `-----BEGIN PUBLIC KEY-----
MCowBQYDK2VwAyEAqkDLXZpl++H68LIaIqulLfI2g5z6rrmubIl6+/dO/Y0=
-----END PUBLIC KEY-----` },
].filter(k => k.pem);
const PUBLIC_KEY = KEYS.find(k => k.role === 'courante')?.pem || null;   // compatibilité : la clé qui signe d'ordinaire

/* ce qui est signé : un en-tête qui nomme l'objet, la version et le niveau d'enveloppe, puis le fichier lui-même.
   Un correctif signé ne peut donc pas être resservi sous un autre numéro de version ni pour une autre enveloppe. */
const uiMessage = (version, shell, data) => Buffer.concat([Buffer.from(`Glose-interface ${version} ${shell}\n`), data]);
const manualMessage = (version, data) => Buffer.concat([Buffer.from(`Glose-mode-emploi ${version}\n`), data]);
/* archive complète (plus de 100 Mo) : on signe sa description exacte (taille et empreinte SHA-256) plutôt que ses octets */
const appMessage = (version, shell, platform, size, sha256) => Buffer.from(`Glose-application ${version} ${shell} ${platform} ${size} ${sha256}\n`);
const revocationMessage = id => Buffer.from(`Glose-revocation ${id}\n`);

module.exports = { KEYS, PUBLIC_KEY, uiMessage, manualMessage, appMessage, revocationMessage };
