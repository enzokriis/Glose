# Transcription locale

Glose transcrit un entretien sur l'ordinateur, sans envoyer le son. Seuls les modèles, publics, sont téléchargés (une fois).
Le code est dans `desktop/transcription/` ; l'interface l'appelle par `gloseNative.tr`.

## Étapes d'une tâche

1. **Préparation** (`convertir.js`) : chaque enregistrement devient un WAV 16 kHz mono, par `afconvert` sur Mac, sinon par le lecteur de Chromium. Les parties sont mises bout à bout.
2. **Voix** (`voix-processus.js`, `voix.js`), si elles sont demandées et installées. Sans elles, la transcription se fait quand même.
3. **Découpage** (`son.js`) : blocs de 28 s au plus, coupés dans un silence ou sur un changement de voix. Le silence n'est pas transcrit : Whisper y invente des phrases.
4. **Transcription** (`whisper.js`) : `whisper-cli` par lots de 40 blocs, sans contexte d'un bloc à l'autre, ce qui empêche une boucle de se propager. Metal sur Mac ; après deux échecs, processeur.
5. **Contrôle** (`texte.js`) : un bloc qui boucle, vide, troué ou très incertain est refait en morceaux de 12 s au plus. Ce qui échoue encore devient un segment `perte`, visible dans le texte.

Tout est écrit au fur et à mesure dans `transcription/taches/<id>` (données de l'application). Après une fermeture ou une panne, la file reprend au bloc près. `oublier` efface tout.

## Appels

| Appel | Effet |
| --- | --- |
| `etat()`, `onEtat(f)` | modèles installés, téléchargement en cours ; `voixPrevue` : la séparation des voix vient avec le modèle |
| `installer('large' \| 'turbo' \| 'voix')`, `annulerInstallation()`, `supprimer(m)` | le téléchargement reprend où il s'était arrêté ; chaque fichier est vérifié (SHA-256) |
| `ajouter({ id, nom, parties: [{ chemin, debut? }], modele?, langue, voix, vocabulaire?, plage?, seulement? })` | met en file ; `plage` (`{ debut, fin }`) passe devant |
| `file()`, `onTache(f)` | tâches et avancement ; `onTache` porte aussi les nouveaux `segments` |
| `pause(id)`, `reprendre(id)`, `annuler(id)`, `oublier(id)` | |
| `resultat(id)` | JSON au format Whisper, avec l'heure et la confiance de chaque mot ; lisible à tout moment, `complet` dit s'il est fini |

Phases : `attente`, `preparation`, `voix`, `transcription`, `pause`, `fini`, `erreur`.
Codes d'erreur : `modele-absent`, `son-introuvable`, `son-illisible`, `son-vide`, `disque-plein`, `memoire`, `moteur-arrete`, `reseau`, `fichier-altere`.

## Modèle conseillé

`etat().conseil` = `{ modele, raison, puce, memoire, place }` (Go), d'après la puce, la mémoire et la place libre (`conseil.js`). `raison` est une phrase à afficher telle quelle. L'utilisateur garde le choix.
Modèle précis sur les Mac à puce Apple dès 8 Go de mémoire (mesuré sur un MacBook Air M2 de 8 Go), sauf le M1 de 8 Go, pas encore mesuré ; rapide ailleurs.

## Ce qui se corrige sans téléchargement complet

Le moteur rend, avec les segments, les mots bruts de chaque bloc (`blocs`) et les tours de voix (`tours`). L'interface refait l'assemblage avec `attribuer.js` et `assemblage.js`, inclus par `app/build.mjs` : attribution des mots, coupes et paragraphes se corrigent donc par un correctif d'interface, comme la mise au propre. Le conseil du modèle (`conseil.js`) suit la même règle : l'enveloppe décrit l'ordinateur (`etat().machine`), l'interface conseille.

Les seuils de la séparation des voix, de la découpe du son, du contrôle des blocs ratés et cinq réglages de Whisper sont dans `reglages.js`, avec leurs bornes. Un correctif d'interface les change dans `TR_REGLAGES` (`app/src/transcrire.js`), envoyés avec chaque tâche. L'enveloppe n'accepte que des nombres sous un nom connu et entre les bornes ; sinon, la valeur par défaut sert. Les écarts sont figés au lancement et gardés dans `d.transcript.reglages`.

Demandent un téléchargement complet : le moteur Whisper, ONNX Runtime, la méthode de séparation des voix (`voix.js`) et les modèles, dont l'empreinte reste figée.

## Fichiers à télécharger

La version GitHub `transcription-1` porte le moteur, les modèles et `manifeste.json`. L'empreinte de ce manifeste est inscrite dans `modeles.js` (`FICHE`) : une version publiée ne se modifie pas, on publie `transcription-2`.
Le processus « Transcription locale » (`.github/workflows/transcription.yml`) construit le moteur, l'essaie dans Glose sur Mac et Windows avec les vrais modèles, et publie seulement si on le demande.

Pour travailler sans la version publiée : `node scripts/transcription-fiche.mjs <entrée> <sortie>`, puis lancer Glose non empaqueté avec `GLOSE_TR_SOURCE=<sortie>`.

## Essais

- `npm test` (dans `app`) : découpage, mots, boucles, passages perdus.
- `e2e/e2e50.js` : la file complète avec un Whisper simulé (panne, boucle, pause, fermeture brutale, fichier abîmé…).
- `e2e/transcription-vraie.js` : le vrai moteur sur un entretien inventé, dit par une voix de synthèse.
