# Séparation des voix

Glose reconnaît qui parle au timbre de la voix, sur l'ordinateur. Le code est dans `desktop/transcription/voix.js` et `attribuer.js` ; l'écran, dans `app/src/voix.js`.

## Étapes

1. **Qui parle, par fenêtres de 10 s** : pyannote segmentation 3.0 (MIT, © 2022 CNRS).
2. **Une empreinte par voix et par fenêtre**, sur les instants où une personne parle seule : WeSpeaker ResNet34-LM (CC BY 4.0).
3. **Réunion des empreintes**. Des groupes sûrs d'abord (`SUR`), puis les groupes se rejoignent selon la distance de leurs centres. Deux grands groupes doivent être proches (`SEUIL_GRAND`) ; un petit, plus bruité, rejoint de plus loin (`SEUIL`).
4. **Vote** des fenêtres, qui se recouvrent, pour chaque instant.
5. **Mots** (`attribuer.js`) : la suite de voix la moins coûteuse, un changement coûtant peu en fin de phrase et davantage au milieu.

## Mesures (22 décembre 2026)

34 enregistrements du corpus ESLO (Orléans, 1968-1971 et 2008-2014, CC BY-NC), 30 premières minutes de chacun au plus. Le corpus ne sert qu'à mesurer : aucun son ni texte n'est dans le dépôt.

| | Entretiens et dialogues à 2 ou 3 (29) | Repas à 3 à 6 personnes (5) |
| --- | --- | --- |
| Nombre de personnes trouvé seul | 28 sur 29 (la personne manquée parle 15 s) | 1 sur 5 |
| Mots donnés à la mauvaise personne, nombre deviné | médiane 6 %, de 2 à 16 % | de 31 à 62 % |
| Mots donnés à la mauvaise personne, nombre donné | médiane 6 %, de 2 à 16 % | de 34 à 46 % |

- L'heure des mots est ici interpolée dans chaque segment et le texte n'a pas de ponctuation. Avec des tours parfaits, la même règle se trompe encore de 1 à 3 %.
- Les pires entretiens sont ceux où l'on se coupe sans cesse la parole.
- Une personne seule n'est jamais coupée en deux (51 essais, avec les empreintes d'une seule personne).
- Un premier réglage sur 16 entretiens a trouvé le bon nombre sur les 13 suivants. Le seuil des grands groupes a été fixé ensuite, en regardant l'ensemble : il n'a pas été contrôlé sur d'autres entretiens.
- Vitesse avec 2 fils : 10 fois le temps réel sur un serveur (Xeon 2,1 GHz), 20 fois sur un PC Windows de GitHub, 4,8 fois sur un Mac M1 virtuel de GitHub (une heure de son en 12 minutes environ). De 70 à 230 Mo de mémoire. Pas encore mesuré sur un MacBook Air.
- Dialogue de synthèse, vrais modèles, Mac et Windows : 50 tours retrouvés sur 50, 99,4 % de la parole à la bonne personne. C'est un contrôle de fonctionnement, pas une mesure de qualité.

`e2e/voix-vraies.js` et le processus « Séparation des voix » essaient les vrais modèles sur Mac et Windows.
