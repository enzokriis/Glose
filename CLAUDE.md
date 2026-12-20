# Glose — consignes pour les agents

- Langue du dépôt : français (code commenté, commits, journal des modifications).
- Avant de toucher l'interface (`app/src`), lire et suivre `design/REGLES-INTERFACE.md`.
- `app/build.mjs` concatène tous les fichiers de `app/src` en un seul script : l'ordre de la liste est
  un contrat (portée partagée, fonctions surchargées par les fichiers suivants).
- Un changement sous `desktop/` (hors `package.json`) est un changement de « coquille » : il impose un
  téléchargement complet. Les correctifs d'interface s'installent dans l'application.
