# Glose

**Analyse qualitative de données textuelles pour macOS et Windows** — entretiens, archives, notes.
On y code des passages de textes, on les rattache à des cas, on interroge le corpus et on en exporte citations, livres de codes et figures. Pensé pour la recherche en sciences humaines et sociales, en français.

![Glose](docs/manual/img/code.png)

## Télécharger

➡️ **[Dernière version](https://github.com/enzokriis/glose/releases/latest)** — prenez l’image disque **Mac-AppleSilicon.dmg** (Mac M1, M2, M3, M4…) ou l’archive **Windows** (Windows 10 et 11, 64 bits), ainsi que le mode d’emploi (PDF). Chaque archive contient un LISEZ-MOI pour l’installation.

- **Mac** : ouvrez l’image disque et glissez **Glose** sur Applications dans la fenêtre qui s’affiche (l’archive .zip reste proposée). L’application n’est pas signée par un compte développeur Apple : à la première ouverture, macOS la bloque ; cliquez **Terminé**, puis ouvrez **Réglages Système › Confidentialité et sécurité** et cliquez **Ouvrir quand même** (pas besoin du Terminal).
- **Windows** : clic droit sur l’archive › **Extraire tout…** dans un dossier durable, puis lancez **Glose.exe** dans le dossier « Glose ». Au premier lancement, Windows affiche « Windows a protégé votre ordinateur » : **Informations complémentaires › Exécuter quand même**.

Détails (installation et désinstallation) dans `LISEZ-MOI.txt` et au chapitre 2 du mode d’emploi.

[Politique de signature du code (Code signing policy)](CODE_SIGNING.md) · [Confidentialité (Privacy)](CONFIDENTIALITE.md)

Glose vérifie ensuite une fois par jour, si vous l’acceptez, qu’une nouvelle version existe. Les mises à jour sont signées ; les correctifs s’installent d’un clic, et les versions complètes se téléchargent et se vérifient d’elles-mêmes : il ne reste qu’à glisser la nouvelle Glose à la place de l’ancienne.

## Ce que fait Glose

- **Sources** : Word, PDF (y compris scannés, avec reconnaissance de texte intégrée), Markdown/Obsidian, texte, **transcriptions Whisper** (Huma-Num ShareDocs) avec horodatages et locuteurs.
- **Codage** rapide : fenêtre de codage au clavier, favoris sur les touches 1 à 9, arbre de codes avec définitions, critères d’inclusion et d’exclusion.
- **Cas** et attributs (import Excel), **locuteurs** et rôles (enquêteur, enquêté…).
- **Page annotée** : codes en glose dans la marge, **reprise de la lecture** là où on l’avait laissée (texte et audio).
- **Lecteur audio et vidéo** synchronisé avec la transcription, **mémos dans la marge**, recodage depuis les analyses.
- **Sources rangées en dossiers** (une source peut être dans plusieurs) et **fiche de l’entretien** (date, durée, conditions).
- **Recherche** dans une source ou tout le corpus ; **analyses** : matrices, co-occurrences, réseau, requêtes, frise ; figures exportables.
- **Comparer les entretiens** : correspondances entre passages (confirme, contredit, précise…), tableau comparatif par thème, proximité, convergences et silences.
- **Citer** un passage pour Word : citation avec l’italique et note de bas de page.
- **Exports** : banque de citations (Word, Markdown), livre de codes, rapport HTML, CSV, **REFI-QDA** (échange avec NVivo, ATLAS.ti, MAXQDA).
- **Méthode** : journal de codage, mémos, instantanés du livre de codes, fiabilité intra-codeur.
- **Confidentialité** : sources pseudonymisées ou « ne jamais citer », passages non citables, table de pseudonymisation, table des enquêtés et de leurs pseudonymes (Excel).
- **Assistance locale** : un modèle de langue tourne sur l’ordinateur (aucun texte envoyé) et met en avant le code qui correspond à un passage, les passages semblables, ce qui pourrait relever d’un code ou serait mieux ailleurs, et cherche par le sens. Il propose, vous décidez ; un interrupteur suffit à tout désactiver.
- **Claude** (facultatif, désactivé par défaut) : avec Claude Desktop, Claude lit une version filtrée du projet et propose des codages, des définitions ou des correspondances que vous validez.

## Vos données

Un projet est un **dossier de votre ordinateur** : `projet-glose.json` (lisible, écrit de façon atomique et vérifiée), des sauvegardes horodatées et des jalons jamais effacés (dont un avant chaque nouvelle version). **Fichier › Sauvegarder une copie vers…** en garde une copie hors de l’ordinateur (clé USB chiffrée, dossier synchronisé). Glose ne transmet rien, sauf ce que vous laissez lire à Claude et la vérification des mises à jour (une simple demande de numéro de version à GitHub). L’assistance locale télécharge une fois son modèle depuis les versions GitHub de Glose ; son analyse (des nombres, pas du texte) est rangée dans le dossier du projet (`.glose-ia`).

## Un problème, une idée ?

Menu **Aide › Signaler un problème ou une idée**, ou bien [ouvrez un ticket](https://github.com/enzokriis/glose/issues), ou écrivez à **enzokriis@gmail.com**. Ne joignez jamais d’extrait d’entretien confidentiel.

## Pour les développeurs

| Dossier | Contenu |
|---|---|
| `app/` | l’interface (JavaScript sans cadriciel), assemblée en un seul fichier HTML par `build.mjs` ; tests unitaires (`npm test`) |
| `desktop/` | l’application Mac et Windows (Electron) : fichiers, menus, OCR, sécurité |
| `claude-extension/` | l’extension Claude Desktop (serveur MCP sans dépendance) |
| `e2e/` | tests de bout en bout de l’application ; `instantanes.js` compare les écrans de deux constructions de l’interface (sans Electron) |
| `docs/` | mode d’emploi (sources et PDF) |
| `scripts/` | assemblage, archives Mac et Windows, fiche de mise à jour |

```sh
cd app && npm ci && npm test && npm run build      # interface : app/dist/Glose.html
cd ../desktop && npm ci && cd .. && node scripts/prepare-desktop.mjs
cd desktop && npx electron .                        # lancer l’application
```

Publier une version : mettre à jour `desktop/package.json`, `APP_VERSION` (app/src/core.js) et `CHANGELOG.md`, puis pousser l’étiquette `vX.Y.Z` : le flux GitHub Actions *Publication* fabrique et publie les archives (Mac et Windows). On peut aussi lancer ce flux à la main (Actions › Publication › Run workflow).

© Enzo Jadot. Glose est un logiciel libre, distribué sous licence [CeCILL v2.1](LICENCE) (texte anglais, de même valeur : [LICENCE-en.txt](LICENCE-en.txt)). Il est fourni tel quel, sans garantie.
