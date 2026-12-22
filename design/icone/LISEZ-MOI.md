# Icône de Glose (depuis la version 4.2)

Un **G noir en Fraunces italique, découpé en trois passages** ; celui du milieu est **codé** (rouge) et sort
légèrement du texte : c'est le geste de Glose, découper un passage et lui donner un code (piste « 6A », choisie
le 15 décembre 2026). Le nom « Glose. » de l'interface est dans la même police.

Tout part d'un seul dessin vectoriel, refait d'un coup par `python3 design/icone/fabriquer.py`
(Python 3 avec Pillow, Node avec Playwright pour passer du SVG aux images).

| Fichier | Rôle |
|---|---|
| `glose-icone.svg` | dessin de référence, avec le relief « sans flou » (tranches du G posées sur la plaque, une seule lumière, sans dégradé) |
| `glose-icone-plate.svg` | version plate pour 16, 32 et 64 px : le relief y salirait le dessin |
| `glose-icone-windows*.svg` | variantes Windows : plaque plus grande (pas de marge réservée à l'ombre du Dock) |
| `../../desktop/icons/Glose.icns` | icône Mac classique, lue par macOS 11 à 15 |
| `../../desktop/icons/Glose.icon/` | icône en calques (format Icon Composer) pour macOS 26 Tahoe et 27 Golden Gate : deux calques à deux profondeurs, le texte (tranches noires, `texte.png`) et au-dessus le passage codé (`passage.png`) ; les calques sont mats (`glass` et `specular` à faux) ; le système dessine le liseré de la plaque, les ombres et les variantes sombre, transparente et teintée. Elle s'ouvre et se retouche dans Icon Composer (gratuit, sur le site développeur d'Apple). `scripts/icone-mac.sh` la compile avec actool d'Xcode 26 au moment d'empaqueter |
| `../../desktop/icons/Glose.ico` | icône Windows (16 à 256 px) |
| `glose-pochette.png` | image de Glose dans les commandes de son du système (barre des menus, centre de contrôle), à la forme de l'app, plate et sans marge, embarquée dans l'interface |
| `glyphe-G-fraunces.json` | contour du G (Fraunces Italic, wght 900, opsz 72, SOFT 50, WONK 1) |
| `apercu.swift` | aperçu de l'icône telle que macOS l'affiche (utilisé par le flux « Icône Mac ») |

Règles de dessin : plaque à coins arrondis continus (rayon 22,45 %) ; G à 60 % de la hauteur de la plaque, centré
entre sa boîte et son poids visuel (il penche et pèse à gauche) ; deux coupes aux endroits naturels de la lettre, sous
le bec du haut et sous la barre (`COUPES` dans `fabriquer.py`, en unités de la police) ; passage du milieu rouge
`#C8553D`, décalé de 3,9 % vers la droite (`DECALAGE`) ; le reste en encre `#1E1C19`, unie ; relief « sorti »
(ombre portée et ombre de contact, filet clair net sur les bords hauts : la lumière des panneaux de l'interface) ; en 16 à 64 px, dessin plat
calé sur la grille de pixels, sans jour entre les tranches sous 48 px ; plaque en papier uni `#EFE4D2`, sans dégradé ni reflet (Enzo, 22 décembre 2026) ; calques
macOS 26+ : calques mats, sans verre ni biseau (rendu vérifié sur macOS 26 le 22 décembre 2026), G crème `#F3ECE0` sur fond `#24211E` en mode sombre.
Pas de logo d'application sur l'écran d'accueil des projets : le nom seul.

Police : Fraunces, © The Fraunces Project Authors, licence SIL OFL 1.1 (`OFL-Fraunces.txt`).
