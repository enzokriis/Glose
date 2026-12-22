# Mise au propre d'une transcription

Interface : `app/src/propre.js`. Enveloppe : `desktop/ia/ponctuation.js` (téléchargement, processus) et `createPonctuation` dans `desktop/ia/src/moteur.js`.

- À l'import, sans modèle : hésitations, reprises, phrases dites deux fois, paragraphes autour des questions, caractères d'un autre alphabet signalés.
- Ponctuation : modèle [punctuate-all](https://huggingface.co/kredor/punctuate-all) (licence MIT, conversion int8 d'onnx-community, 280 Mo). Il choisit un signe après chaque mot ; il ne peut ni ajouter, ni retirer, ni changer un mot. Seuls les passages de 60 mots ou plus sans fin de phrase sont ponctués.
- Le modèle est lu dans la version GitHub `ponctuation-1`. Tant que l'empreinte de sa fiche n'est pas inscrite dans `ponctuation.js`, Glose ne propose pas la ponctuation.
- Essais avec le vrai modèle : `node scripts/transcription-fiche.mjs <entrée> <sortie> ponctuation-1`, puis `GLOSE_PONCT_SOURCE=<sortie>` (application non empaquetée).

- Transcriptions faites par Glose : même passage à la fin (`trFinir`), avec un seuil plus bas (32 mots), et ⌘Z rend le texte de Whisper. Une pause de la même personne ne coupe un paragraphe qu'en fin de phrase.
- Un mot répété à côté d'un mot incertain (« à à planir » pour « à aplanir ») n'est pas une reprise : il reste, signalé à la réécoute.
- Écarté : demander à Whisper de ponctuer par une amorce ponctuée. Il ponctue, mais change des mots, jusqu'à ajouter ou retirer une négation.

## Ce que cette étape ne fait pas

- Retrouver ce que Whisper n'a pas écrit : le passage est signalé, rien n'est inventé.
- Corriger seule un mot mal entendu ou un nom propre : il faut le son, Claude ou le chercheur. Pour un nom, le chercheur ne le fait qu'une fois (« Corriger un nom partout », `app/src/noms.js`) : chaque occurrence est montrée avant, et l'orthographe retenue est donnée à Whisper et reproposée quand elle revient mal écrite.
- Dire qui parle. Essayé sans le son, sur un entretien réel à trois voix : une règle sur les questions trouve moins de la moitié des interventions de l'enquêteur, et deux modèles de langue de 3 et 4 milliards de paramètres (2 à 3 Go) ne distinguent pas deux enquêtés. Un nom faux dans une citation est pire qu'un nom absent.
