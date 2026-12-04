# Journal des versions

## 3.4.2

- Correction : saisir une date au clavier (attributs d’une source ou d’un cas) faisait perdre le champ en cours de saisie ; la date s’enregistre maintenant au fil de la frappe, et l’inspecteur ne se redessine qu’une fois le champ quitté (ou avec Entrée)
- Icônes dessinées et plus grandes à la place des symboles typographiques : menus contextuels, flèches de dépliage, arbre des codes et des dossiers, statuts des sources, pastilles de marge, boutons de l’inspecteur
- Mode d’emploi : captures sans contour, ombre très légère

## 3.4.1

- Correction : au-delà de quatorze codes dans une source, certains passages n’avaient pas de barre dans la marge. Désormais chaque passage a sa barre, de la couleur de son code ; les passages qui se chevauchent se placent côte à côte, en un minimum de colonnes
- La légende indique combien de codes sont repliés derrière « +N », et leurs noms au survol

## 3.4.0

- Nouveau logo, en léger relief
- Lecteur audio en bas du texte (lecture, ± 5 s, progression, vitesse, réduction en pastille) ; vidéo dans une fenêtre flottante déplaçable ; paragraphe en cours signalé et suivi du texte ; ⌥ Espace (Windows : Ctrl+Espace) et ⌥←/→
- Mémos liés à un passage affichés dans la marge, ouverts dans une bulle et modifiables sur place
- Analyses : dans la liste des passages, déplacer vers un autre code, ajouter un code ou retirer, pour un passage ou une sélection
- Légende des codes avec le nombre de passages ; un clic isole un code
- Un passage codé sur plusieurs paragraphes garde une barre continue dans la marge
- Un clic dans le texte ramène l’inspecteur sur la source et termine l’ajustement des bornes (Échap aussi)
- La coche « traitée » quitte l’en-tête (elle reste dans la liste, l’inspecteur et le clic droit)
- Mode d’emploi entièrement refait : nouvelle maquette, sommaire paginé et cliquable, signets, premiers pas en dix minutes, méthodes de travail
## 3.3.0

- Version Windows (10 et 11, 64 bits), en plus de la version Mac
- Dossiers de sources, en arborescence : une source peut appartenir à plusieurs dossiers (glisser-déposer, clic droit)
- Fiche de l’entretien : durée, mode, enregistrement, consentement, personnes présentes, prise de contact, notes
- Renommer une source dans Glose (double-clic, F2 ou clic droit)
- Correspondances entre passages d’entretiens différents : confirme, contredit, précise, même événement, même formule
- Onglet Analyses › Comparer : correspondances, tableau comparatif par thème, proximité entre entretiens, convergences et silences
- Claude peut proposer des correspondances, que vous validez une à une
- Table des enquêtés et de leurs pseudonymes (Excel), avec avertissement de confidentialité
- Analyses et portée filtrables par dossier ; matrices « par dossier »
- Le clignotement après un codage prend la couleur du code ; les barres de marge suivent exactement les lignes surlignées
- Barre du haut plus lisible, icônes plus grandes
## 3.2.0

- Vérification des mises à jour, une fois par jour et avec votre accord (menu Aide › Rechercher des mises à jour)
- Animations sobres ; elles suivent le réglage « Réduire les animations » de macOS
- Supprimer un code, un cas, un mémo ou un codage se fait tout de suite, avec « Annuler » dans le message
- Réglages séparés : vos préférences de lecture (pour tous vos projets) et celles du projet
- Modèles de projet pour la sociologie, l’histoire, la science politique et le droit
- Premiers pas guidés dans un nouveau projet
- Aide › Signaler un problème ou une idée (e-mail ou GitHub, sans données du projet)
- Recherche dans le corpus beaucoup plus rapide sur les gros corpus ; historique d’annulation plus léger
- Annuler une correction de texte restaure aussi le texte
- Sécurité renforcée : Glose n’accède qu’aux dossiers que vous avez ouverts ou aux fichiers que vous avez choisis
- Accessibilité : boutons nommés pour VoiceOver, contrastes renforcés

## 3.1.0

- Clic droit sur les sources, les codes, le texte et les sélections
- Statut des sources (traitée ✓, en cours) et filtre « À traiter »
- ⌘F dans la source ouverte, ⇧⌘F dans tout le corpus ; texte justifié
- Étendre ou rétrécir un codage (poignées, boutons) ; la vue ne bouge plus pendant les modifications
- Bouton Citer : citation entre guillemets avec l’italique, et note de bas de page pour Word
- Transcriptions Whisper (.txt, .srt, .vtt, .json, .tsv), enregistrement associé, attribution des tours de parole
- Correction exceptionnelle du texte dans Glose ; suppression d’un projet
- Claude (avec Claude Desktop) : lecture filtrée du projet, propositions à valider, désactivé par défaut

## 3.0.0

- Application Mac (Electron), OCR intégré, enregistrement atomique, sauvegardes, reprise après plantage
- Cas et tableaux Excel, analyses et figures, fiabilité intra-codeur, exports Word / Markdown / REFI-QDA
