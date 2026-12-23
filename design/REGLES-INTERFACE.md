# Règles d'interface de Glose

À lire avant toute modification de l'interface (`app/src`), par une personne ou par un agent.
Ces règles résument les choix déjà faits pour Glose (direction artistique de décembre 2026) et
quelques règles de finition. Elles s'appliquent au mode clair, au mode sombre et au contraste augmenté.
Une règle ne se contourne pas en silence : si elle gêne, on la discute et on modifie ce fichier.

Glose est un outil de recherche. Le texte des sources est l'objet du travail : l'interface doit
s'effacer devant lui, répondre tout de suite et ne jamais distraire pendant le codage.

**Ni bouton ni fonction inutile** (règle d'Enzo, 22 décembre 2026). Avant d'en ajouter un, dire quel geste du
chercheur il sert et pourquoi l'existant n'y suffit pas ; sans réponse nette, on ne l'ajoute pas.

## 0. Relief sans flou (choix d'Enzo, 22 décembre 2026)

Glose se fond dans macOS : la page occupe la fenêtre, les colonnes flottent dessus. Tout est dans `app/src/relief.css`.

- **Ni flou, ni dégradé, ni halo.** Les surfaces sont opaques ; la profondeur vient d'un filet et d'une ombre, sous une seule
  lumière. Trois hauteurs, pas plus : `--h1` commande, `--h2` colonne, `--h3` menu, fenêtre, dialogue. Fonds : `--paper` la page,
  `--pan` ce qui flotte, `--pan-haut` ce qui passe au-dessus.
- Le défilement reste à 60 images par seconde : lire toutes les mesures avant d'écrire, ne rien redessiner pendant le défilement.
- Les deux colonnes commencent **à la même hauteur** ; les outils se posent en haut de celle de droite.
- **État de l'enregistrement : rien quand tout va bien** (Enzo, 22 décembre 2026). Le petit G de Glose apparaît, rouge sur un disque pâle,
  seulement si l'enregistrement a échoué ou n'est pas fait au bout de 10 s. Les mots sont au survol et pour les lecteurs d'écran ;
  un échec a en plus une notification. Les sauvegardes s'ouvrent par le menu du projet ou les Réglages.
- À partir de 1200 px, la fenêtre de codage s'ouvre dans la marge, à la hauteur du passage : elle ne cache pas le texte.
- Un choix se lit au relief et à l'encre ; dans un sélecteur à icônes, le rouge reste à l'icône. La pastille choisie est **plus claire que sa
  barre** et posée dessus (`--seg-on` et une ombre), jamais grise : un gris la creuse (Enzo, 23 décembre 2026).
- L'anneau de focus est pour le clavier : il ne s'allume pas sur un bouton cliqué à la souris, même si l'on appuie ensuite sur une touche.
- **Pied d'une fenêtre** : les commandes annexes à gauche ; à droite, « Annuler » puis l'action principale (`.btnrow`, automatique).
- Une fenêtre pose une question à la fois. Ce qui a une bonne réponse d'office tient sur une ligne, avec « Modifier » (`details`).
- Une attente longue dit l'étape, le temps restant et la suite (`.trpied.vide`) : le temps en grand, une ligne fine, les commandes, rien d'autre.
- Transcription, « la page se remplit » (Enzo, 22 décembre 2026) : l'avancement tient sur une ligne fixe au-dessus de la page ; les prochains
  tours de parole attendent en gris à leur vraie place (`.trsuite` : voix, heure, longueur d'après la durée réelle). Sans voix trouvées, pas de gris :
  on n'invente rien. Ce gris est caché aux lecteurs d'écran et n'entre jamais dans le texte.

**Annonce d'une grande version** : une œuvre classique très granuleuse, liée au thème de la version, et tout le contenu
visible sans défiler. Règle complète : `design/annonce/LISEZ-MOI.md`.

## 1. Jetons, jamais de valeurs en dur

- Couleurs, rayons, tailles de texte, durées : toujours par les variables de `app/src/theme.css`
  (`--ink`, `--paper`, `--rule`, `--r-sm`, `--t-ui`, `--d-2`…). Une couleur hexadécimale dans une
  règle nouvelle est une erreur, sauf dans un jeton.
- Rôles de couleur : brique `--rub` (#b04a33) pour l'identité, l'onglet actif, les icônes des cartes
  d'outils, le bouton principal (un seul bouton plein par vue) ; bleu pour les liens et l'information ;
  ocre pour la marque de recherche et l’attente ; ce qui avance (transcription, écoute) et le bouton de lecture sont en rouge brique (Enzo, 22 décembre 2026). Le rouge du logo (#C8553D) ne sert pas au texte.
- Les quantités (matrices, frise, lexique, réseau) sont à l'encre (`--q-ink`, de `--q-min` à `--q-max`),
  jamais en brique.

## 2. Formes

- Rayons : 4, 8, 12, 16 px et pilule (99 px). Rien d'autre.
- **Rayons concentriques** : un élément arrondi posé près du bord d'un autre a pour rayon
  *rayon extérieur − marge* (minimum 2 px). Exemple : menu de 14 px avec 5 px de marge → éléments de 9 px
  (8 px avec la grille). Deux arrondis égaux emboîtés donnent un coin « épais » qui se voit.
  **La fenêtre compte aussi** : celle de Glose a un angle de 16 px sous macOS 26 (mesuré sur une capture) ; les colonnes, posées à 6 px
  du cadre (`--bord`), ont donc un angle de 10 px (`--coin`). Changer l'un change l'autre. Un cran hors de la grille, pour cette raison seule.
- **Sélecteurs horizontaux : tous en pilule**, barre et pastille (Enzo, 23 décembre 2026). La ligne choisie de la colonne de gauche et du menu des Réglages est la même pastille claire. Les menus déroulants gardent 8 px.
- Un nom écrit par l'utilisateur n'est jamais coupé net : il passe à la ligne, ou finit par « … » avec le nom entier au survol.
- Une marque utile seulement au moment d'agir (étoile, « sans définition » dans la colonne) vient au survol.
- Une commande a l'air d'un bouton : pas de texte nu cliquable pour un export (Enzo, 23 décembre 2026).
- Filets plutôt que cadres ; un seul niveau de cadre (le panneau). Hauteurs de contrôle : 26 et 30 px,
  grille de 4 px.
- **Filets translucides** : un filet est une encre à faible opacité (`--rule`, `--line`, ou
  `color-mix(in srgb, <couleur> 30%, transparent)`), pas un gris opaque. Il prend ainsi la teinte de
  n'importe quel fond. Exception : le contraste augmenté (`:root.hc`) garde des filets pleins.

## 3. Texte et icônes

- Tailles : 11,5 / 12 / 13 / 15 / 17 / 21 px, 26 px pour un titre de page. Icônes : 14 px dans une ligne, 17 px pour une commande, 20 px pour un outil. Titres en Source Serif 4 ;
  Fraunces seulement pour le nom « Glose. ». Chiffres alignés (`tabular-nums`) dans les tableaux.
- Accord des tailles : Source Serif 4 a l'œil plus petit qu'Inter, 15 px en Source Serif vont avec 13 px en Inter. Volet : titre 17, section 13 gras,
  contenu 13 ou 15 (texte cité), repères et liens 12. Un titre de section n'est jamais plus petit que ce qu'il contient.
- Accueil : la carte sobre (marque, une phrase, commandes). Pas de décor de glose autour (essayé, refusé par Enzo).
- Barre du haut, volet déplié : le G en tête, puis Réglages, Aide, Aller à et le volet au même pas. Réglages reste toujours visible.
- **Graisse des icônes accordée au texte** : le trait d'une icône linéaire vaut environ la graisse du
  texte voisin (≈ 0,092 em, entre 1,15 et 1,6 px), quelle que soit la taille du dessin. `theme.css`
  l'applique à tout `svg[viewBox="0 0 24 24"][stroke="currentColor"]` ; une nouvelle icône doit suivre ce
  format (Lucide, 24 × 24, `stroke="currentColor"`) pour en profiter.

## 4. Mode sombre

- **Plus une surface est haute, plus elle est claire** : fenêtre < page et panneaux < dialogue
  (`--pan-haut`), menu et fenêtre de codage. En sombre, l'ombre ne se voit presque pas :
  c'est la clarté qui dit ce qui est au-dessus.

## 5. Mouvement : « le texte ne bouge pas, l'encre bouge »

- Une courbe (`--e-out`), trois durées (`--d-1` 90 ms, `--d-2` 160 ms, `--d-3` 320 ms). Rien au-delà de
  400 ms pour un geste d'interface.
- On n'anime pas : le texte des sources, les changements de vue (fondu seulement), les compteurs, les
  listes en cascade. Pas de rebond, pas d'effet élastique, pas de bouton « aimanté », pas d'inclinaison
  qui suit la souris, pas d'animation décorative en boucle.
- On anime ce qui change et seulement quand ça change :
  - **la transcription passe d'un état à l'autre sans coupure** (Enzo, 22 décembre 2026, `trGlisse`) : la ligne rouge monte du centre à sa place
    sous le titre, le gris arrive en décalé puis glisse, le texte nouveau s'encre sur place (opacité seule, seule exception à « pas le texte des
    sources »), la ligne se remplit puis s'efface à la fin. Entre deux passages, rien ne tourne ;
  - **le lecteur s'étire de la pastille à la barre** et s'y replie (`mbPlier`, 320 ms) : une seule boîte, le bouton rouge voyage avec elle ;
  - **un menu naît du point cliqué** (`transform-origin` au point du clic ; la fenêtre de codage grandit
    depuis la sélection) ;
  - **la pastille d'un sélecteur glisse** vers le nouveau choix, et **tous les sélecteurs à pastille glissent
    de la même façon** (règle d'Enzo, 20 décembre 2026) : 190 ms, même courbe, horizontal ou vertical,
    aspect d'arrivée pris en route, aucun fondu des libellés. C'est un composant commun de `finition.js` :
    tout conteneur de boutons dont un seul est choisi (`.on`, `aria-selected`, `aria-pressed`,
    `aria-checked`) et se distingue par son fond ou son ombre glisse d'office ; un nouveau sélecteur n'a
    rien à déclarer, il suffit de suivre ce schéma. Exclure explicitement ce qui n'est pas un choix unique :
    interrupteurs indépendants (`.tgl`), nuancier (`.swatches`), ou `data-noglide` sur le conteneur ;
  - **un retour d'action reste sur place** : « Copier » devient « Copiée » dans le bouton (fondu flou,
    `copiedSwap`), plutôt que seulement une notification ailleurs ;
  - **un bouton qui lance un travail long devient sa barre de progression** (`btnProgress`) : il se
    désactive, se remplit et ne peut plus être cliqué deux fois.
  - **toute barre de progression avance doucement au début puis accélère vers la fin** (règle d'Enzo,
    21 décembre 2026) : à durée réelle égale, l'attente paraît plus courte, car on la juge surtout à sa fin.
    C'est un composant commun de `finition.js` (« 4 bis ») : une barre de chargement ne pose jamais sa largeur
    elle-même, elle passe par `progBar(remplissage, fraction réelle, clé de la tâche)` (ou `progPc` dans un
    gabarit, `btnProgress` pour un bouton). Garanties : la barre **ne recule jamais** (`progOubli(clé)` au début
    d'une nouvelle tâche), **jamais 100 % avant la vraie fin** (plafond à 99 %), courbe qui ne paraît jamais figée
    au départ ; **seule la longueur dessinée change** : chiffres, Mo, temps restant et
    `aria-valuenow` restent vrais. **Exception** (Enzo, 22 décembre 2026) : la transcription d'un enregistrement de cinq minutes ou plus montre l'avancement réel (`progPc(clé, f, true)`). À côté d'une barre, on écrit plutôt des quantités (« 120 Mo sur 240 », « 3 sur 8 ») qu'un pourcentage, qui se comparerait à la longueur. Pour une transcription, la barre couvre tout le travail (voix puis texte) et rejoint chaque mesure à vitesse régulière, un demi-pixel à la fois (`trPas`, `trTic`), sans jamais dépasser ce qui est fait. Ailleurs, le glissé entre deux mesures est linéaire et court (240 ms), seule exception
    à la courbe `--e-out` (une courbe qui freine ferait avancer par à-coups). Il reste actif en mouvement réduit
    (choix d'Enzo : la barre doit toujours être fluide ; c'est une information qui avance sur place, pas un décor),
    seule exception à la coupure des animations.
  - **un travail de plusieurs minutes se suit là où est son résultat** (transcription, `transcrire.js`) : dans la
    liste, un temps restant en mots courts et un filet de 2 px sous la ligne, absent tant que rien n'avance ; en bas
    du texte, la barre, une phrase et au plus deux boutons. Ni pastille qui clignote, ni fenêtre qui retient. Ce qui
    est déjà affiché **ne se redessine pas** quand la suite arrive, et une sélection en cours n'est jamais défaite.
    Quand une fenêtre se ferme à la fin d'un travail, `await progFin()` laisse voir la barre finir. Ne s'applique
    pas à ce qui n'est pas une attente (position de lecture audio, avancée d'un test d'accord inter-codeurs).
- L'application doit **faire ressentir sa fluidité** : un changement d'état visible (choix, ouverture, apparition)
  passe par un mouvement court plutôt que par un saut, dans les limites ci-dessus (rien sur le texte des sources).
- **Suivi de lecture** (`suivi.js`) : pendant l'écoute, seule l'encre avance (un trait rouge Glose, `--rub`, sous la phrase entendue ; un code peut avoir la même couleur, donc le trait se distingue par sa forme : 3 px contre 2, contre les lettres, sans toucher le trait du code, et fondu sous l'encre pour laisser lire jambages et cédilles) et la
  page garde la ligne lue à hauteur constante. Ni fond coloré, ni repère en marge, ni numéro coloré (choix d'Enzo, 21 décembre
  2026). Sans l'heure de chaque mot, rien ne s'affiche. La page ne bouge jamais quand l'utilisateur a la main : molette,
  sélection, fenêtre de codage.
- **Rien ne saute** (décembre 2026) : quand une liste est redessinée, on n'efface pas pour tout reposer.
  - Appeler `flipAvant(racine, 'sélecteur des lignes')` juste avant de redessiner (exemples : `renderLeft`,
    `renderSearch` dans `finition.js`). Les lignes reconnues avant/après (`data-code`, `data-doc`, `data-case`,
    `data-memo`, `data-folder`, `data-sdoc`, `data-hitrow`, sinon id ou classes) glissent de l'ancienne place à la
    nouvelle ; les nouvelles se dévoilent sur place ; les retirées se replient en accordéon sous celles qui remontent.
    160 ms (`PLI_MS`), courbe `--e-out`, **pas de cascade**. Une nouvelle liste se donne un attribut `data-*` stable
    par ligne et l'ajoute à `FLIP_ATTR` si besoin.
  - Pas de fondu quand rien n'est commun (changement d'onglet : c'est un autre contenu), ni pendant la frappe
    dans un filtre (la liste suit le clavier).
  - Un redessin **garde la position de défilement** de la liste quand on reste au même endroit (replier un code
    en bas de l'arbre ne ramène plus en haut).
  - Un bloc repliable sans redessin (sections de l'inspecteur) passe par `plier(élément, classe, état)` au lieu
    de `classList.toggle` ; les `<details>` se déplient seuls en CSS (`::details-content`), sauf les menus flottants.
- Une animation se vérifie **à l'image près sur le vrai composant** (images figées ou vidéo ralentie, en clair
  et en sombre) : vérifier qu'elle se lance ne suffit pas (leçon de la 4.2.0, où la pastille s'effaçait au lieu
  de glisser parce qu'un fondu CSS du bouton la masquait).
- Toute animation se coupe quand Réglages › Animations est sur « Non » ou que le système demande moins
  de mouvement : tester `motionOK()` en JavaScript, prévoir `:root.nomotion` en CSS. Seule exception : le
  remplissage des barres de progression (voir plus haut).

## 5 bis. Son

- Glose n'a qu'un son : « c'est prêt », à la fin d'une file de transcription (`pret.js`). Jamais pour un clic, une
  erreur ou un codage. Une seule fois par file, jamais pendant une écoute, coupable dans Réglages › Transcription.
- Une notification du système ne nomme ni source, ni personne : elle s'affiche écran verrouillé.

## 6. Actions risquées

- Suppression courante (code, cas, mémo, dossier, correspondance) : tout de suite, avec « Annuler » dans
  la notification (pile d'annulation).
- Suppression lourde (retirer une source et ses codages, supprimer des cas en lot, un attribut, un projet) :
  une confirmation qui **chiffre la perte** (« ses 12 codages seront supprimés »), une sauvegarde quand
  c'est possible, puis « Annuler » si la suppression peut l'être.
- Pas de « maintenir pour supprimer » : le geste est caché (on croit le bouton cassé), inaccessible au
  clavier et aux lecteurs d'écran, difficile en cas de troubles moteurs, et il ne dit pas ce qu'on perd.

## 7. Accessibilité

- Texte à 4,5:1 au moins (7:1 en contraste augmenté), contrôles et repères à 3:1.
- Tout est atteignable au clavier, avec un focus visible ; une information n'est jamais portée par la
  seule couleur (les codes ont aussi un nom).

## 8. Ne s'applique pas à Glose

Conseils courants pour les sites web, sans objet ici : `100dvh` (Glose est une application de bureau,
pas Safari mobile), images en `mix-blend-mode: multiply` (pas de photos de produits).

## Vérifier

- Captures avant/après en clair, en sombre et en contraste augmenté pour toute modification visible.
- `node e2e/instantanes.js` compare le HTML des écrans ; le job « Écrans inchangés » échoue par
  construction quand un écran change volontairement.
