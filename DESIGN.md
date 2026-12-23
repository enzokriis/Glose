---
name: Glose
description: Une page de lecture douce sous des panneaux opaques en relief ; le rouge de rubrique comme seule couleur d'identité.
colors:
  paper: "#fdfcfa"
  window: "#efece6"
  sub: "#f6f5f2"
  ink: "#24221f"
  text: "#2b2926"
  ink-soft: "#4f4b46"
  mute: "#69655e"
  faint: "#736e67"
  rubric: "#b04a33"
  rubric-dark-theme: "#de7a5f"
  rubric-contrast: "#8f3420"
  brand-logo: "#C8553D"
  ok: "#4f8f5a"
  warn: "#a86a1c"
  mark-ochre: "rgba(212,161,63,.30)"
  rule: "rgba(36,32,28,.08)"
  rule-strong: "rgba(36,32,28,.13)"
  fill: "rgba(36,32,28,.05)"
  selection: "rgba(176,74,51,.11)"
  paper-dark: "#232220"
  window-dark: "#1b1a18"
  ink-dark: "#ece8e1"
  mute-dark: "#a8a29a"
  focus-contrast: "#0b4fb3"
typography:
  page-title:
    fontFamily: "Glose Serif (Source Serif 4), Iowan Old Style, Georgia, serif"
    fontSize: "26px"
    fontWeight: 600
    lineHeight: 1.15
    letterSpacing: "-0.015em"
    fontVariation: '"opsz" 48'
  source-title:
    fontFamily: "Glose Serif (Source Serif 4), Iowan Old Style, Georgia, serif"
    fontSize: "16px"
    fontWeight: 600
    lineHeight: 1.25
    letterSpacing: "-0.01em"
    fontVariation: '"opsz" 24'
  section-head:
    fontFamily: "Glose Serif (Source Serif 4), Iowan Old Style, Georgia, serif"
    fontSize: "15px"
    fontWeight: 600
    fontVariation: '"opsz" 24'
  reading:
    fontFamily: "Glose Serif (Source Serif 4), Iowan Old Style, Georgia, serif"
    fontSize: "16px"
    fontWeight: 400
    lineHeight: 1.72
    fontVariation: '"opsz" 18'
  ui:
    fontFamily: "-apple-system, SF Pro Text, Segoe UI Variable Text, Segoe UI, system-ui, sans-serif"
    fontSize: "13px"
    fontWeight: 400
    lineHeight: 1.45
    letterSpacing: "-0.003em"
  meta:
    fontFamily: "-apple-system, SF Pro Text, Segoe UI Variable Text, Segoe UI, system-ui, sans-serif"
    fontSize: "12px"
    fontWeight: 500
  micro:
    fontFamily: "-apple-system, SF Pro Text, Segoe UI Variable Text, Segoe UI, system-ui, sans-serif"
    fontSize: "11.5px"
    fontWeight: 500
    fontFeature: '"tnum"'
  wordmark:
    fontFamily: "Glose Marque (Fraunces italic), Glose Serif, Georgia, serif"
    fontSize: "23px"
    fontWeight: 640
    lineHeight: 1
    letterSpacing: "-0.5px"
    fontVariation: '"opsz" 48'
rounded:
  xs: "4px"
  sm: "8px"
  md: "12px"
  lg: "16px"
  pill: "99px"
spacing:
  grid: "4px"
  control-sm: "26px"
  control-md: "30px"
  column-left: "270px"
  column-right: "340px"
  toolbar: "56px"
  reading-measure: "860px"
components:
  button:
    backgroundColor: "rgba(255,255,255,.82)"
    textColor: "{colors.ink}"
    typography: "{typography.meta}"
    rounded: "{rounded.pill}"
    padding: "0 12px"
    height: "26px"
  button-primary:
    backgroundColor: "{colors.rubric}"
    textColor: "#fffaf6"
    typography: "{typography.meta}"
    rounded: "{rounded.pill}"
    padding: "0 12px"
    height: "26px"
  button-big:
    rounded: "{rounded.pill}"
    padding: "0 18px"
    height: "36px"
  segmented:
    backgroundColor: "{colors.fill}"
    rounded: "{rounded.pill}"
    padding: "2px"
  segmented-item-on:
    backgroundColor: "#ffffff"
    textColor: "{colors.ink}"
    rounded: "{rounded.pill}"
    height: "24px"
  nav-tab-on:
    backgroundColor: "#ffffff"
    textColor: "{colors.ink}"
    typography: "{typography.ui}"
    rounded: "{rounded.pill}"
    height: "28px"
  input:
    backgroundColor: "{colors.fill}"
    textColor: "{colors.ink}"
    rounded: "{rounded.sm}"
    height: "28px"
  list-row:
    rounded: "{rounded.sm}"
    height: "30px"
    padding: "0 8px"
  list-row-selected:
    backgroundColor: "{colors.selection}"
    rounded: "{rounded.sm}"
  chip:
    textColor: "{colors.ink-soft}"
    typography: "{typography.micro}"
    rounded: "{rounded.pill}"
    padding: "2px 8px 2px 6px"
  popover:
    backgroundColor: "rgba(253,252,250,.86)"
    rounded: "18px"
    width: "400px"
  page:
    backgroundColor: "{colors.paper}"
    rounded: "{rounded.lg}"
---

# Design System: Glose

<!-- Relevé le 20 décembre 2026 à partir de app/src/theme.css (couche « Glose 4 ») et de app/src/core.js. Source de vérité : les jetons de theme.css ; ce fichier les décrit. -->

## Overview

**Creative North Star : « La page glosée »** (validée par Enzo le 20 décembre 2026)

Glose tient son nom de la glose : la note qu'un lecteur savant écrit dans la marge d'un texte. L'interface reprend cette scène. Au centre, une page de lecture claire, composée en serif, sur laquelle le chercheur travaille longtemps ; autour, des panneaux opaques en relief (barre d'outils, colonne de gauche, fenêtres passagères) qui porte les outils sans jamais recouvrir le texte. La seule couleur d'identité est le rouge de rubrique, l'encre rouge des manuscrits qui signalait les titres et les repères : elle désigne ce qui est actif, la marque et l'action principale, rien d'autre.

C'est un outil de recherche professionnel, pas un produit grand public : la précision passe avant l'effet, les quantités se lisent à l'encre, les cadres cèdent la place aux filets. Mais la DA ne doit pas devenir fade : contraste d'encre franc, titres en serif et touches de rouge brique restent la signature (décision d'Enzo, 14 décembre 2026).

**Key Characteristics :**
- Une page de papier chaud (#fdfcfa) posée sur une fenêtre grège (#efece6) légèrement grainée.
- Serif Source Serif 4 pour tout ce qui se lit (texte des sources, titres) ; police système pour tout ce qui se manipule.
- Rouge de rubrique (#b04a33) en touches : onglet actif, icônes d'outils, locuteur enquêté, un seul bouton plein par vue.
- Contrôles arrondis en pilule, deux hauteurs (26 et 30 px), grille de 4 px.
- Verre réservé à la navigation et aux fenêtres passagères ; la page elle-même est opaque.
- Trois thèmes cohérents : clair, sombre, contraste élevé (clair ou sombre).

## Colors

Une palette d'encre et de papier, presque monochrome, réchauffée par un seul rouge ; la couleur vive appartient aux codes du chercheur, pas à l'interface.

### Primary
- **Rouge de rubrique** (#b04a33, 5,3:1 sur le papier) : onglet de page actif, icônes des cartes d'outils, nom du locuteur enquêté, liens, contour de focus, bouton principal. En thème sombre #de7a5f, en contraste élevé #8f3420 (clair) et #ff9b80 (sombre).
- **Rouge du logo** (#C8553D, 4,25:1) : réservé à la marque (icône, « Glose. »). Jamais pour du texte d'interface.

### Secondary
- **Ocre de surlignage** (rgba(212,161,63,.30)) : résultats de recherche (`mark`), éléments en attente, flash de repérage.
- **Bleu d'information** : liens et informations (règle de `design/REGLES-INTERFACE.md`).
- **Vert d'état** (#4f8f5a) et **ambre d'alerte** (#a86a1c) : uniquement pour l'état d'enregistrement et les avertissements. Le disque vert veut dire « enregistré », l'anneau ambre « en cours » : la forme double la couleur.

### Neutral
- **Encre** (#24221f) : titres, texte d'interface, quantités.
- **Texte de lecture** (#2b2926) : corps des sources.
- **Encre douce** (#4f4b46), **gris d'annotation** (#69655e), **gris discret** (#736e67) : hiérarchie secondaire, compteurs, horodatages.
- **Papier** (#fdfcfa), **papier grisé** (#f6f5f2), **fenêtre** (#efece6) : les trois plans.
- **Filets** (encre à 8 %, 13 % et 5 %) et **fonds** (encre à 5 % et 8 %) : séparations et champs.

### Codes du chercheur
Les codes portent leurs propres teintes, tirées d'une palette de 50 couleurs nommées (`PALETTE` dans core.js : Saumon, Grenat, Terre cuite…). Dans le texte, un passage codé est teinté à 12 %, et à 27 % quand il est actif.

### Named Rules
**The Rubric Rule.** Le rouge marque ce qui est actif ou principal, jamais une surface : pas de fond rouge sauf l'unique bouton plein d'une vue.
**The Ink Quantity Rule.** Toute quantité (matrice, compteur, barre) s'exprime à l'encre, de 6 % à 62 % mêlée au papier (`--q-ink`, `--q-min`, `--q-max`) ; jamais en terracotta.
**The No Hard-Coded Color Rule.** Aucune couleur en dur dans un composant : passer par les jetons, sinon le thème sombre et le contraste élevé cassent.

## Typography

**Lecture et titres :** Glose Serif, c'est-à-dire Source Serif 4 embarquée (OFL), avec axe de taille optique ; repli Iowan Old Style, Georgia. Une serif de lecture longue, sérieuse sans être austère.
**Interface :** police du système (SF Pro sur Mac, Segoe UI Variable sur Windows), pour que les contrôles se sentent natifs.
**Marque :** Glose Marque (Fraunces italique), uniquement pour le nom « Glose. », dont le point est en rouge de rubrique.

### Hierarchy
- **Titre de page** (600, 26 px, interligne 1,15, approche −0,015 em, opsz 48) : en-tête des vues Analyses, Méthode, Exports.
- **Titre de source** (600, 16 px, interligne 1,25, opsz 24) : barre au-dessus de la page.
- **Titre de section** (600, 15 px, opsz 24) : cartes et sections de la Méthode, de l'inspecteur.
- **Lecture** (400, 16 px réglable, interligne 1,72, opsz 18, mesure 860 px réglable) : texte des sources ; césure automatique en mode justifié.
- **Interface** (400, 13 px, interligne 1,45) : tout le reste ; 600 pour l'élément sélectionné.
- **Méta** (500, 12 px) : boutons, statut, étiquettes.
- **Micro** (500, 11,5 px, chiffres tabulaires) : compteurs, horodatages, légendes.

Échelle fermée : 11,5 / 12 / 13 / 15 / 17 / 26 px. Pas de majuscules espacées ; pas de texte d'interface sous 11,5 px.

## Layout

- Fenêtre à trois colonnes : gauche 270 px (sources et codes), centre fluide (la page), droite 340 px (inspecteur) ; barre d'outils de 56 px sans bordure, qui sert aussi de zone de déplacement de la fenêtre.
- Les colonnes flottent à 6 px du cadre de la fenêtre, avec un angle de 10 px, concentrique à celui de la fenêtre du Mac (16 px).
- Grille de 4 px ; lignes de liste de 28 à 30 px ; marges intérieures de 8 à 18 px.
- Sous 1360 px de large, les colonnes passent à 250 et 316 px, le statut garde son mot (sans l'heure) et les onglets se resserrent. Quand la page fait moins de 760 px, le texte n'est plus justifié (pas de lézardes).

## Elevation & Depth

Profondeur douce et structurelle : des filets d'un demi-pixel et des ombres longues et diffuses, jamais d'ombre dure.

### Shadow Vocabulary
- **Filet** (`0 0 0 .5px rgba(36,32,28,.09)`) : contour de tout contrôle posé.
- **Lever** (`0 1px 2px rgba(36,32,28,.05), 0 10px 28px -16px rgba(36,32,28,.20)`) : ancien niveau, remplacé par `--h1` et `--h2`.
- **Flotter** (`0 0 0 .5px …, 0 24px 60px -24px rgba(36,32,28,.32), 0 2px 6px …`) : fenêtres passagères (fenêtre de codage, légende).
- **Liseré** : en sombre seulement, un reflet d'un demi-pixel en haut des panneaux.

**La règle du relief.** Depuis le 22 décembre 2026, aucune surface n'est floutée ni en dégradé : panneaux opaques, un filet et une ombre, trois hauteurs (`--h1` commande, `--h2` colonne, `--h3` menu et fenêtre ; `app/src/relief.css`). En sombre, plus haut veut dire plus clair.

## Shapes

Rayons fermés : 4 / 8 / 12 / 16 px et pilule (99 px). Pilule pour les boutons, menus, onglets principaux et puces ; sélecteurs horizontaux ; lignes des colonnes de gauche ; 8 px pour les champs et les menus déroulants ; 10 px pour les colonnes (angle de la fenêtre moins la marge) ; 18 px pour la fenêtre de codage. Une seule épaisseur de cadre : le panneau ; à l'intérieur, des filets plutôt que des boîtes.

## Components

### Boutons
Pilules discrètes en relief. 26 px de haut (36 px pour la version grande), fond opaque, filet d'un demi-pixel, texte 12 px 500. Survol : fond papier et ombre un peu plus nette. Appui : réduction à 98 %. **Principal** : fond rouge de rubrique, texte #fffaf6, un seul par vue. **Danger** : texte rouge sans fond. **Fantôme** : sans fond ni filet.

### Contrôle segmenté
Un seul style pour tous les sélecteurs à onglets : rail d'encre à 5 % en pilule (2 px de marge intérieure), segment actif blanc levé en pilule (24 px de haut), texte encre. Sur un onglet de page, seule l'icône active passe en rouge de rubrique.

**Tous les sélecteurs à pastille glissent, et tous de la même façon** (règle d'Enzo, décembre 2026 : l'application doit faire ressentir sa fluidité). Quand on change de choix, la pastille va de l'ancien au nouveau en 190 ms (`cubic-bezier(.2,.7,.2,1)`), à l'horizontale ou à la verticale, en prenant en route l'aspect d'arrivée (« Traitée » passe au vert) ; les libellés ne font aucun fondu. C'est un composant commun (`app/src/finition.js`, « la pastille des sélecteurs glisse ») : un conteneur de boutons dont un seul est choisi (classe `.on`, ou `aria-selected` / `aria-pressed` / `aria-checked`) et se distingue par son fond ou son ombre glisse d'office, sans rien déclarer. Exceptions explicites : interrupteurs indépendants (`.tgl`), nuancier (`.swatches`), et tout conteneur marqué `data-noglide`. Coupé quand les animations le sont.

### Navigation principale
Pilules de 28 px dans un rail arrondi ; l'onglet actif est un segment blanc levé, texte encre.

### Champs
Fond d'encre à 5 %, sans bordure, rayon 8 px, 28 px de haut ; focus : halo rouge de rubrique (0,5 px à 45 % + 3 px à 10 %). Les champs de filtre portent une loupe à gauche.

### Lignes de liste (sources, codes)
30 px (28 pour l'arbre des codes), rayon 8 px ; survol encre à 4,5 % ; sélection teintée de rouge à 11 % et texte en 600. Chaque code a sa pastille de 9 px.

### Gloses de marge (composant signature)
À droite du texte, chaque passage codé porte le nom de son code en Source Serif 4 italique, précédé d'un trait de la couleur du code : la page se lit comme une édition annotée. Un code ne se reconnaît jamais à sa seule couleur.

### Accueils Analyses et Exports
Une table des matières, pas une grille de cartes : filet au-dessus de chaque outil, titre en serif 17 px, icône en rouge de rubrique sans tuile, description en 12 px.

### Fenêtre de codage (composant signature)
Verre clair (rgba(253,252,250,.86)), rayon 18 px, 400 px de large, ombre « flotter », apparition en 140 ms (léger glissement vers le haut). L'extrait sélectionné y est rappelé en serif 14,5 px et reste teinté sur la page tant que la fenêtre est ouverte ; un en-tête indique que les numéros 1 à 9 suivent les codes récents.

### Texte de source (composant signature)
Serif de lecture ; locuteur enquêté en rouge de rubrique, enquêteur en gris ; horodatages en micro tabulaire, cliquables (rouge au survol) ; passages codés teintés de la couleur du code.

### Focus et mouvement
Focus visible : contour 2 px rouge de rubrique, décalé de 2 px (bleu #0b4fb3 en contraste élevé). Transitions de 100 à 200 ms ; toutes coupées si le système demande de réduire les animations. Une animation se vérifie à l'image près sur le vrai composant (vidéo ralentie ou images figées), pas seulement en constatant qu'elle se lance. Rien ne saute : une liste redessinée fait glisser ses lignes (160 ms, sans cascade), une section repliable se déplie en hauteur, la position de défilement est gardée (voir design/REGLES-INTERFACE.md).

## Do's and Don'ts

### Do:
- **Do** passer par les jetons (`--ink`, `--rub`, `--line`, `--t-*`, `--r-*`) pour toute couleur, taille ou rayon.
- **Do** composer en Glose Serif tout ce qui se lit et tous les titres ; police système pour les contrôles.
- **Do** garder le rouge de rubrique pour l'actif et le principal : onglet actif, icônes d'outils, locuteur enquêté, un bouton plein par vue.
- **Do** exprimer les quantités à l'encre (6 % à 62 %) avec des chiffres tabulaires.
- **Do** vérifier chaque écran en clair, en sombre et en contraste élevé.
- **Do** montrer à Enzo des captures avant/après avant toute modification d'un choix de DA qu'il a validé.

### Don't:
- **Don't** utiliser #C8553D (rouge du logo) pour du texte d'interface.
- **Don't** remplir de rouge des surfaces, des barres ou des cellules de tableau.
- **Don't** ajouter des cadres dans les cadres : un seul niveau de panneau, des filets à l'intérieur.
- **Don't** introduire une nouvelle taille de texte, un nouveau rayon ou une couleur en dur hors des échelles ci-dessus.
- **Don't** mettre de flou, de dégradé ou de halo, où que ce soit.
- **Don't** utiliser Glose Marque ailleurs que dans le nom « Glose. ».
- **Don't** ajouter un bouton ou une fonction inutile : chaque contrôle doit servir un geste réel du chercheur que l'existant ne couvre pas.
- **Don't** affadir la DA en retirant la couleur : on retire des cadres, pas le contraste ni les touches de rouge.
