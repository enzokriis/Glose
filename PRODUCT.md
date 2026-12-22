# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

Interface web (JavaScript sans cadriciel, assemblée en un seul fichier HTML) livrée dans une application de bureau Electron pour macOS (Apple Silicon) et Windows 10/11. Pas de version mobile ni en ligne.

## Users

**Principal : chercheuses et chercheurs en sciences humaines et sociales**, francophones, qui mènent une analyse qualitative sur un corpus d'une cinquantaine d'entretiens, beaucoup en audio, peu en vidéo. Les doctorants sont le premier public visé, mais pas le seul.

Situation : de longues séances de codage sur un ordinateur portable personnel, avec des données d'entretien sensibles qu'ils n'ont pas le droit de confier à un service en ligne. Beaucoup n'ont pas de formation technique et découvrent l'analyse qualitative assistée par logiciel.

Tâche : transformer des entretiens et des documents en un codage défendable (codes définis, traçabilité, citations exactes), puis en écrits de recherche : thèse, article, rapport.

Secondaire : la direction de thèse ou les collègues, qui relisent, contre-codent un échantillon (fiabilité) et reçoivent des exports.

## Product Purpose

Glose permet de coder des passages de textes et de transcriptions, de les rattacher à des cas et à des locuteurs, d'interroger le corpus (matrices, co-occurrences, réseau, requêtes, frise, comparaison d'entretiens) et d'en sortir des citations, un livre de codes et des figures prêtes pour la thèse.

Réussir, c'est qu'un chercheur passe de ses transcriptions à des citations correctement référencées dans Word sans perdre de données, sans exposer ses enquêtés et sans devoir apprendre un logiciel professionnel coûteux.

## Positioning

**D'abord : tout reste sur l'ordinateur.** Ni compte, ni serveur, ni mesure d'audience ; la confidentialité (pseudonymisation, sources « ne jamais citer », passages non citables) s'applique à tous les exports de la même façon. C'est la promesse principale de Glose.

Ensuite :
- Pensé pour le chemin réel d'une recherche qualitative : transcriptions Whisper de Huma-Num ShareDocs avec horodatages et locuteurs, lecteur audio synchronisé, « Citer » vers Word avec note de bas de page, comparaison entre entretiens (confirme, contredit, précise…).
- Gratuit et libre (CeCILL v2.1), conçu en français pour la recherche SHS francophone.
- Une assistance qui propose sans décider : modèle local sur l'ordinateur, et Claude en option, désactivé par défaut, sur une version filtrée du projet.

## Operating Context

- Données d'entrée : Word, PDF (y compris scannés, avec reconnaissance de texte), Markdown/Obsidian, texte, transcriptions Whisper ; attributs de cas importés d'Excel.
- Outils voisins : Word (rédaction), Zotero, Obsidian, Excel, Claude Desktop ; échange REFI-QDA avec NVivo, ATLAS.ti, MAXQDA.
- Un projet est un dossier local (`projet-glose.json` + sauvegardes horodatées) ; sauvegarde vers un support externe (clé USB, ShareDocs) en préparation.
- Rituels : séances de codage longues, jalons avant les étapes importantes, journal de codage et mémos, rendus réguliers à la direction de thèse.

## Capabilities and Constraints

- Fonctionnalités confirmées : voir le README (sources, codage au clavier avec favoris 1 à 9, cas et attributs, locuteurs et rôles, mémos en marge, dossiers, recherche, analyses, comparer, citer, exports, méthode, confidentialité, assistance locale, Claude).
- Interface entièrement en français ; vocabulaire propre au domaine : source, passage, code, cas, locuteur, enquêteur/enquêté, mémo, jalon, livre de codes, correspondance. Aucune version anglaise prévue.
- Budget nul : pas de certificat de signature payant ; l'application Mac n'est pas signée par Apple.
- Deux types de mises à jour : les correctifs d'interface s'installent dans l'application ; les mises à jour complètes (coquille Electron) obligent à retélécharger, donc on les regroupe.
- Aucune donnée de projet ne sort de l'ordinateur sans action explicite de l'utilisateur.

## Brand Commitments

- Nom : **Glose** (la note dans la marge d'un texte). Logo et icône choisis par Enzo ; ne pas les modifier sans lui montrer d'abord.
- Voix : français soutenu mais simple, vouvoiement, sans jargon technique ; l'outil propose, le chercheur décide.
- Identité : un outil de recherche très professionnel et sobre, pas un produit grand public. Les choix visuels déjà faits sont consignés dans DESIGN.md.

## Evidence on Hand

- Mode d'emploi complet (`docs/manual/`, PDF publié avec chaque version) et captures (`docs/manual/img/`).
- Projet de démonstration intégré (`app/src/demo.js`).
- Une à deux personnes prêtes à tester les préversions. Peu de téléchargements publics pour l'instant (1 à 4 par version).
- Aucun témoignage, chiffre d'usage ou partenariat institutionnel à citer : ne pas en inventer.

## Product Principles

1. **Les données de l'enquêté passent avant tout** : rien ne sort sans action explicite, la confidentialité s'applique partout de la même façon, et aucune action ne doit pouvoir perdre du travail.
2. **Le chercheur décide** : l'assistance (locale ou Claude) propose et explique, ne code jamais à la place de quelqu'un.
3. **Défendable devant un jury ou des pairs** : traçabilité (journal, jalons, définitions, fiabilité) et citations exactes avant les effets.
4. **Apprendre en faisant** : un chercheur sans formation doit pouvoir coder son premier entretien sans lire le manuel.
5. **Améliorer l'existant** : on consolide l'application actuelle plutôt que d'ajouter de nouveaux pans.
6. **Rien d'inutile** : une fonction ou un bouton n'entre dans Glose que s'il sert un geste réel du chercheur que l'existant ne couvre pas.

## Accessibility & Inclusion

- Mode contraste élevé disponible (réglage, désactivé par défaut) ; thème clair et sombre.
- Codage possible au clavier ; « mouvement réduit » respecté.
- Objectif de lisibilité pendant de longues séances de lecture : contrastes du texte au moins AA (WCAG 2.1). Aucun besoin particulier connu chez les utilisateurs actuels.
