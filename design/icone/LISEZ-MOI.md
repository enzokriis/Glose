# Icône de Glose (depuis la version 4.2)

Un **G en Fraunces italique** et, dans sa marge, une **bande de codage** rouge, ocre et bleue : une glose,
c'est une annotation en marge. Le nom « Glose. » de l'interface est dans la même police.

Tout part d'un seul dessin vectoriel, refait d'un coup par `python3 design/icone/fabriquer.py`
(Python 3 avec Pillow, Node avec Playwright pour passer du SVG aux images).

| Fichier | Rôle |
|---|---|
| `glose-icone.svg` | dessin de référence, avec le relief « sorti » (G et bande posés sur la plaque, liseré de verre) |
| `glose-icone-plate.svg` | version plate pour 16, 32 et 64 px : le relief y salirait le dessin |
| `glose-icone-windows*.svg` | variantes Windows : plaque plus grande (pas de marge réservée à l'ombre du Dock) |
| `../../desktop/icons/Glose.icns` | icône Mac classique, lue par macOS 11 à 15 |
| `../../desktop/icons/Glose.icon/` | icône en calques (format Icon Composer) pour macOS 26 Tahoe et 27 Golden Gate : le système dessine lui-même le verre, les reflets et les variantes sombre, transparente et teintée. Elle s'ouvre et se retouche dans Icon Composer (gratuit, sur le site développeur d'Apple). `scripts/icone-mac.sh` la compile avec actool d'Xcode 26 au moment d'empaqueter |
| `../../desktop/icons/Glose.ico` | icône Windows (16 à 256 px) |
| `glyphe-G-fraunces.json` | contour du G (Fraunces Italic, wght 900, opsz 72, SOFT 50, WONK 1) |
| `apercu.swift` | aperçu de l'icône telle que macOS l'affiche (utilisé par le flux « Icône Mac ») |

Règles de dessin : plaque à coins continus comme le gabarit d'Apple (rayon 22,37 %, lissage 60 %) ; G à 58 % de la
hauteur de la plaque, centré entre sa boîte et son poids visuel (il penche et pèse à gauche) ; relief « sorti » modelé (G et bande bombés, éclairés du haut, soulevés par une ombre portée ; encre en
léger dégradé ; intensité réglée par RELIEF dans fabriquer.py) ; en 16, 24, 32, 48 et 64 px, dessin plat calé sur la grille de pixels (bande nette) ; bande de la hauteur du G ; plaque crème `#FCF8F1` → `#EFE6D7` ; encre `#1E1C19` ; rouge `#C8553D`,
ocre `#E0A100`, bleu `#2F6690`. Pas de logo d'application sur l'écran d'accueil des projets : le nom seul.

Police : Fraunces, © The Fraunces Project Authors, licence SIL OFL 1.1 (`OFL-Fraunces.txt`).
