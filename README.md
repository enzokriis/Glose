# Glose

**Analyse qualitative de données textuelles pour macOS** — entretiens, archives, notes.
On y code des passages de textes, on les rattache à des cas, on interroge le corpus et on en exporte citations, livres de codes et figures. Pensé pour la recherche en sciences humaines et sociales, en français.

![Glose](docs/manual/img/code31.png)

## Télécharger

➡️ **[Dernière version](https://github.com/enzokriis/glose/releases/latest)** — prenez l’archive **AppleSilicon** (Mac M1, M2, M3, M4…) ou **Intel**, ainsi que le mode d’emploi (PDF).

Décompressez, glissez **Glose** dans Applications. L’application n’est pas signée par un compte développeur Apple : à la première ouverture, macOS la bloque ; ouvrez **Réglages Système › Confidentialité et sécurité** et cliquez **Ouvrir quand même** (détails dans `LISEZ-MOI.txt` et au chapitre 2 du mode d’emploi).

Glose vérifie ensuite une fois par jour, si vous l’acceptez, qu’une nouvelle version existe.

## Ce que fait Glose

- **Sources** : Word, PDF (y compris scannés, avec reconnaissance de texte sur le Mac), Markdown/Obsidian, texte, **transcriptions Whisper** (Huma-Num ShareDocs) avec horodatages et locuteurs.
- **Codage** rapide : fenêtre de codage au clavier, favoris sur les touches 1 à 9, arbre de codes avec définitions, critères d’inclusion et d’exclusion.
- **Cas** et attributs (import Excel), **locuteurs** et rôles (enquêteur, enquêté…).
- **Recherche** dans une source ou tout le corpus ; **analyses** : matrices, co-occurrences, réseau, requêtes, frise ; figures exportables.
- **Citer** un passage pour Word : citation avec l’italique et note de bas de page.
- **Exports** : banque de citations (Word, Markdown), livre de codes, rapport HTML, CSV, **REFI-QDA** (échange avec NVivo, ATLAS.ti, MAXQDA).
- **Méthode** : journal de codage, mémos, instantanés du livre de codes, fiabilité intra-codeur.
- **Confidentialité** : sources pseudonymisées ou « ne jamais citer », passages non citables, table de pseudonymisation.
- **Claude** (facultatif, désactivé par défaut) : avec Claude Desktop, Claude lit une version filtrée du projet et propose des codages ou des définitions que vous validez.

## Vos données

Un projet est un **dossier de votre Mac** : `projet-glose.json` (lisible, écrit de façon atomique et vérifiée) et des sauvegardes horodatées. Glose ne transmet rien, sauf ce que vous laissez lire à Claude et la vérification des mises à jour (une simple demande de numéro de version à GitHub).

## Un problème, une idée ?

Menu **Aide › Signaler un problème ou une idée**, ou bien [ouvrez un ticket](https://github.com/enzokriis/glose/issues), ou écrivez à **enzokriis@gmail.com**. Ne joignez jamais d’extrait d’entretien confidentiel.

## Pour les développeurs

| Dossier | Contenu |
|---|---|
| `app/` | l’interface (JavaScript sans cadriciel), assemblée en un seul fichier HTML par `build.mjs` ; tests unitaires (`npm test`) |
| `desktop/` | l’application Mac (Electron) : fichiers, menus, OCR, sécurité |
| `claude-extension/` | l’extension Claude Desktop (serveur MCP sans dépendance) |
| `e2e/` | tests de bout en bout de l’application |
| `docs/` | mode d’emploi (sources et PDF) |
| `scripts/` | assemblage, archives Mac, fiche de mise à jour |

```sh
cd app && npm ci && npm test && npm run build      # interface : app/dist/Glose.html
cd ../desktop && npm ci && cd .. && node scripts/prepare-desktop.mjs
cd desktop && npx electron .                        # lancer l’application
```

Publier une version : mettre à jour `desktop/package.json`, `APP_VERSION` (app/src/core.js) et `CHANGELOG.md`, puis pousser l’étiquette `vX.Y.Z` : le flux GitHub Actions *Publication* fabrique et publie les archives sur un Mac.

© Enzo Jadot. Licence à préciser.
