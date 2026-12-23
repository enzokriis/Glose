# Journal des versions

## 4.3.2

Correctif d’interface, installé dans Glose sans rien retélécharger.

### Pour vous

- Colonne de gauche : dans une fenêtre étroite, le « + » à côté de Codes, Cas et Mémos ne dépasse plus de sa barre
- Les deux panneaux suivent la courbe de la fenêtre du Mac : arrondis accordés, marge plus fine
- Analyses : les exports (CSV, SVG, PNG, Excel, Word) sont de vrais boutons ; « Filtrer » a la même marge que les autres
- Tous les sélecteurs sont en pilule, comme les onglets du haut ; la source et le code choisis aussi, dans la colonne de gauche
- Colonne de gauche : les barres, la recherche et les listes partagent le même bord, les boutons de droite le même axe
- Livre de codes : un nom long passe à la ligne au lieu d’être coupé, et le point « sans définition » reste visible
- Liste des codes : les noms ont plus de place, l’étoile et la marque « sans définition » viennent au survol ; un nom coupé se lit en entier au survol

## 4.3.1

Correctif d’interface, installé dans Glose sans rien retélécharger.

### Pour vous

- Barre du haut : l’onglet choisi est une pastille claire, en relief, au lieu d’un gris plat ; le cadre rouge ne s’allume plus autour d’un bouton cliqué à la souris
- Connexion à Claude : le dossier d’échange suit mieux l’interrupteur et la fermeture du projet, même sur un disque lent

## 4.3.0 · Verbatim

Glose transcrit vos enregistrements sur votre ordinateur. Version complète, à télécharger (enveloppe au niveau 10).

### Pour vous

- Transcrire un enregistrement sur votre ordinateur : déposez le son dans Glose, choisissez le modèle conseillé, lisez et codez le texte pendant qu’il s’écrit. Aucun son n’est envoyé. Le temps restant s’affiche dès le repérage des voix ; sur batterie, Glose conseille de brancher l’ordinateur pour un long entretien
- Les voix sont séparées : vous écoutez un extrait de chacune et vous lui donnez un nom
- Pendant l’écoute, la phrase entendue se souligne et la page suit (transcriptions faites par Glose)
- Le texte transcrit par Glose arrive ponctué, débarrassé des hésitations et des reprises, en paragraphes qui suivent la parole ; ⌘Z rend le texte brut, et un mot mal entendu reste signalé, jamais corrigé en silence
- Un seul oui pour préparer la transcription, dès l’accueil : Glose dit le poids, télécharge tout pendant que vous travaillez et reprend seul après une coupure
- Quitter pendant une transcription : Glose demande confirmation, et la transcription reprend où elle en était à la prochaine ouverture
- Plusieurs enregistrements pour un même entretien, avec un minutage continu
- Transcriptions importées (.json de ShareDocs, .srt…) : hésitations et reprises retirées dès l’import, ponctuation et paragraphes rétablis sur votre ordinateur, sans changer les mots ; le texte brut reste à un clic
- Relecture : passages à réécouter signalés, corrections proposées par Claude à accepter une par une ou en lot
- Nettoyage par Claude guidé pas à pas (lecture, voix, corrections, contrôle) : il vérifie les tours de parole là où l’on se coupe, garde la façon de parler et finit par un bilan des passages à réécouter
- Un passage tiré d’une transcription que vous n’avez pas encore relue le dit dans les exports, et l’annexe de méthode propose un paragraphe sur la transcription, à adapter
- Corriger un nom partout (clic droit sur le nom) : Glose montre chaque occurrence, propose les écritures voisines, corrige tous les entretiens d’un coup et retient l’orthographe pour les prochaines transcriptions ; tout s’annule en une fois

- Nouvelle interface, plus nette autour du texte, accordée à macOS ; nouvelle icône
- Projets plus sûrs : un dossier de projet dupliqué n’est plus confondu avec l’original, et la liste des sauvegardes d’un projet dans iCloud s’ouvre sans tout retélécharger

### Détail

- Temps restant d’une transcription calculé sur la vitesse réelle, sans remonter à chaque à-coup ; pour un long enregistrement, la barre montre l’avancement réel
- Modèle précis conseillé sur les Mac à puce Apple dès 8 Go de mémoire, sauf le M1 de 8 Go
- Moins de mémoire : le modèle de l’assistance locale est rendu après une minute sans calcul, et l’analyse du projet attend la fin d’une transcription
- Gros projets : enregistrer ne fige presque plus la fenêtre, la fiche d’un code très employé s’ouvre plus vite et garde sa place ; le moteur de lecture des scans est rendu lui aussi au repos
- Dossier de projet dupliqué : la copie de secours et la sauvegarde hors du projet de l’un ne sont plus prises pour celles de l’autre
- Projet dans iCloud ou un autre dossier synchronisé : ouvrir la liste des sauvegardes ne les retélécharge plus toutes ; un enregistrement resté en ligne est signalé comme tel et se relit une fois arrivé
- Dépôt de fichiers n’importe où dans la fenêtre ; panneau de droite plus calme, colonnes égales ; étiquettes de marge décollées du bord ; barres de progression
- Enregistrement : rien ne s’affiche quand tout va bien ; un G rouge apparaît si un enregistrement échoue ou tarde. Les sauvegardes s’ouvrent par le menu du projet
- Lecteur : il se déplie et se replie d’un seul geste, et quitte la barre des menus du Mac trente secondes après la fin de l’écoute
- « Arrêter » une transcription : un vrai bouton, et une question qui dit ce que devient le texte
- Notifications : macOS demande l’autorisation à la première transcription lancée, pas à la fin ; Réglages › Transcription ouvre les réglages du système
- Paragraphes, attribution des mots, seuils des voix, découpe du son et conseil du modèle se corrigent sans retélécharger Glose
- Un nom corrigé reste pseudonymisé sous toutes ses orthographes ; les mémos de la marge suivent leur passage quand le texte est modifié
- Quitter pendant un enregistrement automatique : la dernière modification est toujours écrite, sans fausse alerte
- Menus du clic droit : toujours entiers dans la fenêtre, même ouverts tout en bas ou à droite ; ils défilent si la fenêtre est trop basse
- Fenêtre étroite : les onglets ne passent plus sur les flèches « retour » et « avancer »
- Export Obsidian : deux sources, cas ou mémos de même nom gardent chacun leur fiche (la seconde remplaçait la première), numérotée au besoin, et chaque lien mène à la bonne
- Protection renforcée : projet contrôlé à l’ouverture, accès aux fichiers resserré, moteur de l’application mis à jour
- « Respecter la confidentialité » s’applique de la même façon à tous les formats d’export ; désactiver Claude pour un projet efface ce qui lui avait été transmis

## 4.2.5

Correctif d’interface, installé dans Glose sans rien retélécharger.

- Important : annuler la relecture d’un fichier source rend aussi l’ancien texte ; avant, seuls les codages revenaient, posés au mauvais endroit
- Mémos de la marge : après la correction d’un texte ou la relecture d’un fichier source, les mémos attachés à un passage suivent ce passage au lieu de se retrouver en face d’un autre

## 4.2.4

Correctif d’interface, installé dans Glose sans rien retélécharger.

- Important : après un premier import, les suivants ne faisaient plus rien, sans message, jusqu’à ce qu’on relance Glose ; ils fonctionnent de nouveau

## 4.2.3

Correctif d’interface, installé dans Glose sans rien retélécharger.

- Dépliages en douceur : sous-codes, dossiers, sections de l’inspecteur, sources dans la recherche et blocs repliables s’ouvrent et se referment en glissant
- Plus de sauts : quand une liste change (statut d’une source, code replié, source repliée dans la recherche), les lignes glissent à leur place, et la liste garde sa position au lieu de remonter tout en haut
- Arbre des codes : les boutons « Tout replier » et « Tout déplier », qui débordaient du volet, sont de nouveau visibles

## 4.2.2

Correctif d’interface, installé dans Glose sans rien retélécharger.

- Toutes les pastilles glissent de la même façon : statut de la source, outils d’analyse, sous-onglets de Comparer et menu des Réglages s’y ajoutent
- Marge : l’étiquette d’un code proposé ne s’affiche plus au mauvais endroit après un redimensionnement, ni par-dessus la fenêtre de codage ; modifier la note d’une correspondance met aussi la source à jour
- Fenêtre de codage : le surlignage « en attente » suit l’étendue choisie (paragraphe, phrase ou tour de parole) ; un en-tête « Favoris et récents » quand des favoris occupent les touches 1 à 9
- Mode sombre : les avertissements et la pastille des mémos prennent un ocre plus lisible sur le fond sombre

## 4.2.1

Correctif d’interface, installé dans Glose sans rien retélécharger.

- Barre du haut et sélecteurs (Codage, Recherche, Analyses…, onglets des volets, fenêtre de codage) : la pastille glisse vraiment jusqu’à l’onglet choisi. Elle s’effaçait puis réapparaissait, parce que son aspect était relevé sur le nouvel onglet en plein fondu ; il l’est désormais sur l’ancien, et les onglets ne font plus de fondu pendant le trajet

## 4.2.0

Mise à jour complète, publiée le 20 décembre 2026. Depuis la 4.1.5, elle s’installe à la main une dernière fois : les versions complètes suivantes se téléchargeront et se vérifieront toutes seules. Elle reprend tout ce qu’ont fait essayer les préversions 4.1.90 à 4.1.95 (voir leurs rubriques), avec les retouches ci-dessous. Vos projets et vos codages ne changent pas.

### Pour vous

- Vos projets mieux protégés : un jalon jamais effacé avant chaque nouvelle version, et une copie vers une clé USB ou un dossier synchronisé (Fichier › Sauvegarder une copie vers…)
- Une page faite pour lire et coder : nouvelle icône, codes en glose dans la marge, tableaux d’analyse intégrés, chaque source rouverte là où vous l’aviez laissée
- Mises à jour signées ; les prochaines versions complètes se téléchargent et se vérifient d’elles-mêmes (sur Mac, une fenêtre « glissez Glose sur Applications »)

### Détail

Sûreté et mises à jour
- Correctifs d’interface signés : Glose n’installe plus un correctif que s’il porte une signature Ed25519 de la clé de Glose, en plus de l’empreinte SHA-256. La signature couvre aussi le numéro de version et le niveau d’enveloppe (un correctif ne peut pas être resservi sous un autre numéro) ; le mode d’emploi qui l’accompagne est signé aussi (mal signé, il est écarté et celui d’origine reste). Au démarrage, une interface corrigée dont le fichier et l’empreinte ont été modifiés ensemble sur le disque est écartée grâce à la signature
- Sûreté : le numéro de version d’un correctif (qui sert de nom de dossier) doit être de la forme 1.2.3 ; une fiche ou un état local contenant « ../ » est ignoré et rien n’est supprimé hors du dossier des correctifs
- Publication : la fiche latest.json est signée avec le secret GLOSE_SIGN_KEY du dépôt ; la publication s’arrête si ce secret manque ou ne correspond pas à la clé publique de l’application (desktop/signature.js, empreinte SHA256:piBlaAC2888L0b35WkCKQbSt3TWVA+x9M+zrtElExyA), et vérifie la signature produite avant de publier ; la clé privée peut être au format PEM ou OpenSSH (ssh-keygen -t ed25519 -N "")
- Mise à jour complète : une fois la nouvelle version prête, Glose crée un jalon, enregistre et se ferme d’elle-même au bout de 5 secondes (bouton « Ne pas fermer »), pour qu’on n’ait plus qu’à glisser la nouvelle version ; pas de fermeture automatique quand Glose tourne hors de l’emplacement habituel. L’enregistrement est vérifié : s’il échoue, Glose reste ouverte et le dit (avant, elle se fermait quand même). Le bouton « Quitter Glose » devient « Enregistrer et quitter »

Lecture et codage
- Fenêtre de codage : elle suit le passage quand on fait défiler la source (calée au bord de la zone de lecture s’il en sort) ; après une longue sélection, elle reste entière à l’écran sans couvrir le lecteur audio ; elle grandit depuis la sélection, le passage reste teinté, « Chercher ou créer un code… », « Récents · touches 1 à n »
- Assistance : survoler un code proposé ne fait plus sauter le texte du paragraphe ; l’étiquette suit le pointeur et reste dans la fenêtre
- Retirer une source : la notification propose « Annuler », comme pour les autres suppressions ; les erreurs restent affichées jusqu’à « Fermer » ; notifications en bas à droite, hors de la page de lecture
- Citer : « Citation copiée » ou « Note copiée » s’affiche dans le bouton ; Importer : le bouton devient sa barre de progression, plus de double import

Analyses
- Relier, écarter ou déplier des échos, « Voir 8 de plus » ou changer un réglage ne ramène plus en haut de l’outil ; la pastille d’une correspondance suit son type quand on le change dans l’inspecteur
- Accueils Analyses et Exports en table des matières ; réseau sans cadre ; figures exportées en Source Serif 4 ; synthèse : résumés qui s’agrandissent

Interface
- Icônes au trait accordé au texte voisin ; mode sombre en profondeur (dialogues et menus plus clairs que la page, textes discrets à 4,5:1 au moins) ; menus qui naissent du point cliqué, pastille des sélecteurs qui glisse
- Petits écrans : colonnes plus étroites sous 1360 px, plus de justification sous 760 px ; l’état d’enregistrement garde un mot (anneau : en cours, disque : enregistré)
- Petites attentions : au survol du numéro de version, le G de « Glose. » devient un instant l’icône (interrupteur dans Réglages › Général ; immobile si les animations sont coupées)

Technique
- Règles d’interface écrites (design/REGLES-INTERFACE.md, DESIGN.md, PRODUCT.md) ; code mort retiré
- Mode d’emploi 4.2 : captures refaites ; installation par image disque, mise à jour assistée, préversions, jalons et copie hors de l’ordinateur, page annotée, reprise de la lecture, contraste, mise à jour de l’extension Claude ; README et LISEZ-MOI accordés
- Tests : correctif non signé, signé par une autre clé, signature d’une autre version, mode d’emploi mal signé, fichier et empreinte modifiés, numéro de version avec « ../ » (e2e41) ; fermeture automatique (e2e42) ; petites attentions (e2e45)

## 4.1.95

Sixième et dernière préversion de la 4.2.0 : icône définitive et dernières retouches. Version complète (enveloppe au niveau 8, celle de la 4.2.0).

### Pour vous

- Icône : une plaque crème « papier », qu’on distingue des icônes blanches voisines dans le Dock
- Claude Desktop : l’extension Glose s’installe de nouveau (elle était refusée par les dernières versions de Claude Desktop), et Glose propose une fois de la mettre à jour quand elle date d’une version précédente
- Codage : après une longue sélection, la fenêtre de codage reste entière à l’écran, sans couvrir le lecteur audio

### Détail

- Extension pour Claude : invite « comparer-entretiens » conforme au format MCPB ; icônes de 16 à 512 px ; l’extension note sa version (extension.json) au démarrage
- Point de « Glose. » au rouge de l’icône (sauf en contraste élevé) ; icône d’onglet pour la version web

## 4.1.94

Cinquième préversion de la 4.2.0 : vos projets sont protégés avant chaque changement de version, et la copie hors de l’ordinateur entre dans le menu Fichier. Version complète (nouvelle enveloppe, celle de la 4.2.0).

### Pour vous

- Vos projets sont gardés tels quels avant chaque nouvelle version : un jalon jamais effacé, et « Créer un jalon puis quitter » au moment d’installer
- Mise à jour sans déchets : ce que Glose a téléchargé est effacé ou mis à la corbeille dès que la nouvelle version est ouverte
- Fichier › Sauvegarder une copie vers… : la copie du projet sur une clé USB ou un dossier synchronisé, depuis le menu

### Détail

- Jalon « Avant Glose x.y » : créé une seule fois par projet et par version (4.2, 4.3…), à partir du fichier tel qu’il était sur le disque, avant toute migration ; noté au journal
- Fenêtre de mise à jour, projet ouvert : le jalon est créé avant de fermer ; s’il ne peut pas être écrit, Glose ne se ferme pas et le dit
- Mise à jour facile sur Mac : l’image disque est rangée dans un dossier de Glose (plus rien dans Téléchargements, pas de demande d’accès), éjectée puis effacée au premier lancement de la nouvelle version
- Windows (et Mac sans image disque) : le dossier déposé dans Téléchargements est noté et part à la corbeille au premier lancement d’une version au moins aussi récente, sauf si c’est de là que Glose tourne ; l’interface ne peut pas modifier cette liste
- Enveloppe : l’interface peut déclarer des entrées de menu (nom de commande et libellé filtrés, sans raccourci), pour qu’un correctif d’interface ajoute une commande sans nouvelle version complète

## 4.1.93

Quatrième préversion de la 4.2.0 : sur Mac, l’installation passe par une image disque (.dmg) et sa fenêtre « glissez Glose sur Applications ». Version complète (nouvelle enveloppe).

### Pour vous

- Mac : une fenêtre d’installation aux couleurs de Glose, il suffit de glisser l’icône sur Applications
- Mise à jour facile : Glose télécharge l’image disque, la vérifie et ouvre cette fenêtre pour vous
- Préversion d’essai : travaillez sur une copie de vos projets, pas sur votre corpus de thèse

### Détail

- Publication : image disque Glose-x.y.z-Mac-AppleSilicon.dmg (fond aux couleurs de Glose, flèche, raccourci Applications ; fabriquée avec dmgbuild, signée avec le certificat de Glose), à côté de l’archive .zip qui reste disponible
- Fiche des versions : l’image disque est décrite et signée à part (elle ne peut pas passer pour le zip) ; les préversions précédentes continuent de prendre le zip
- Mise à jour facile sur Mac : l’image est enregistrée dans Téléchargements, vérifiée, montée et sa fenêtre ouverte ; Glose éjecte d’elle-même, au lancement suivant, les images des versions déjà installées
- Téléchargement par le navigateur (depuis la 4.1.5) : le lien Mac mène à l’image disque

## 4.1.92

Troisième préversion de la 4.2.0 : nouvelle icône, donc version complète (l’icône fait partie de l’application). Depuis la 4.1.90 ou la 4.1.91, Glose la télécharge et la vérifie ; il reste à la glisser à la place de l’ancienne.

### Pour vous

- Préversion d’essai : travaillez sur une copie de vos projets, pas sur votre corpus de thèse
- Nouvelle icône : un G d’encre dont un passage, en rouge, est codé
- Bouton « Reprendre la lecture » centré ; fenêtre des Réglages plus haute, aux coins arrondis

## 4.1.91

Deuxième préversion de la 4.2.0. Elle sert à essayer la mise à jour facile : depuis la 4.1.90, Glose la télécharge, la vérifie et la range dans Téléchargements ; il ne reste qu’à la glisser à la place de l’ancienne. Même contenu que la 4.1.90 ; l’enveloppe passe au niveau 4, celui de la 4.2.0.

### Pour vous

- Préversion d’essai : travaillez sur une copie de vos projets, pas sur votre corpus de thèse
- Glose la télécharge et la vérifie elle-même : glissez-la ensuite à la place de l’ancienne
- Dites-nous si macOS ou Windows affiche un avertissement à l’ouverture

## 4.1.90

Préversion de la 4.2.0, pour essai avant la publication du 5 janvier 2027. Version complète (nouvelle enveloppe) : à installer à la main, une dernière fois. Seuls les Glose réglés sur « Recevoir les préversions » sont prévenus des préversions ; les autres ne voient rien.

### Pour vous

- Préversion d’essai : travaillez sur une copie de vos projets, pas sur votre corpus de thèse
- Nouvel aspect, tableaux d’analyse intégrés, reprise de la lecture là où vous l’aviez laissée, copie de sauvegarde vers une clé USB
- La suivante se téléchargera et se vérifiera toute seule : vous n’aurez plus qu’à la glisser

### Détail

- Mises à jour signées (clé de Glose et clé de secours) ; l’interface d’analyse n’a plus accès au réseau ; liens vers d’autres sites confirmés avant ouverture ; partages réseau limités aux dossiers ouverts dans Glose
- Version complète téléchargée, vérifiée et décompressée par Glose dans Téléchargements, à glisser à la place de l’ancienne ; consignes gardées dans « Installer Glose x.y.z.txt »
- Réglages › Mises à jour › « Recevoir les préversions »
- Électron 45.7.0 ; noms de fichiers du modèle d’assistance vérifiés
- Interface : titres en Source Serif 4, une seule feuille, navigation et composants harmonisés, lexique et réseau accordés, tableaux d’analyse en lavis sépia, nouvelle icône
- Page annotée : locuteurs en petites capitales, numéros de paragraphe en chiffres de livre, étiquettes des codes en glose dans la marge (par défaut pour les nouveaux projets quand la fenêtre est large ; bouton Marge pour changer)
- Mouvement : l’encre suit le codage, le passage retrouvé est désigné, panneaux qui glissent ; « Animations : Non » est respecté partout
- Lecture : chaque source rouvre là où on l’avait laissée (texte et audio)
- Sauvegardes : « Sauvegarder une copie vers… » (clé USB, ShareDocs) avec rappel chaque semaine
- Accessibilité : fenêtres en rôle « dialogue », progression annoncée, interrupteurs nommés
- Détail complet : rubrique 4.2.0 ci-dessus

## 4.1.5

Correctif d’interface (s’installe depuis la 4.1.0 à la 4.1.4 sans retélécharger l’application). Ne modifie pas vos projets à l’ouverture.

### Pour vous

- Important : quand « respecter la confidentialité » est cochée, tous les exports l’appliquent vraiment (livre de codes, journal, tableau .csv, figures, Obsidian, rapport)
- Pseudonymisation par mot entier : « Paul » ne change plus « Paulette », et « PAUL » est remplacé aussi
- Fenêtre de mise à jour plus claire : vraie taille, étapes exactes, au plus une fois par semaine pour les correctifs ordinaires

### Détail

- Confidentialité (option « respecter la confidentialité » cochée ; le comportement sans l’option ne change pas) : l’exemple type du livre de codes (Markdown et Word) était exporté brut, même non citable ; il est désormais omis s’il est non citable, pseudonymisé sinon, avec sa référence pseudonymisée. Le journal exporté depuis l’écran Exports remplace les noms des sources pseudonymisées par leur pseudonyme et masque ceux des sources « ne jamais citer » (les noms de fichiers importés y apparaissaient). Le tableau des passages (.csv) exclut les passages non citables et pseudonymise source, attributs, locuteurs, texte et annotations. Les figures (matrice par source) portent les pseudonymes. Export Obsidian : mémos, titres de mémos, mémos de cas et annotations pseudonymisés. Rapport, Obsidian, références de citation et Claude : pour une source pseudonymisée, les attributs qui situent ou permettent de joindre la personne (lieu, ville, adresse, établissement, entreprise, employeur, structure, contact, téléphone, date de naissance) sont masqués ; l’âge, la profession, etc. restent. Une source pseudonymisée sans pseudonyme sort comme « Source n », plus jamais sous son vrai nom. Export .qdpx : un avertissement rappelle que ce format contient le corpus brut (tests unitaires)
- Attributs : « Nombre d’enfants » (ou tout attribut commençant par « nom… ») n’est plus pris pour un nom de personne : il était remplacé par le pseudonyme dans les citations, et sa valeur (« 2 ») remplacée partout dans le texte transmis à Claude
- Pseudonymisation (exports et Claude) : par mot entier, sans tenir compte de la casse, en une seule passe (un pseudonyme n’est plus remplacé à son tour, « Paul → Marc » puis « Marc → Luc » ne donne plus « Luc » pour Paul) ; l’entrée la plus longue gagne (« Jean-Paul » avant « Paul ») ; une forme en capitales reçoit son pseudonyme en capitales ; apostrophes droite et courbe équivalentes (tests unitaires)
- Mises à jour : la fenêtre annonce la vraie taille d’une version complète (environ 135 Mo sur Mac, 165 Mo sur Windows, et non « 470 Mo », la taille du modèle d’assistance), sépare la date de la nouvelle version de la version utilisée, montre trois changements « Pour vous » (les autres repliés), donne les étapes exactes (macOS Sequoia : Réglages Système › Confidentialité et sécurité › « Ouvrir quand même » ; Windows : « Débloquer » l’archive, « Exécuter quand même ») et précise que projets, réglages et modèle d’assistance ne bougent pas. Badge neutre au lieu du rouge pour une version complète
- Rythme : la vérification automatique ne présente un correctif ordinaire qu’une fois par semaine au plus ; un correctif dont une note commence par « Important : », « Sécurité : » ou « Données : » est présenté tout de suite. « Me le rappeler dans une semaine » remplace « Plus tard » et « Ignorer cette version » ; Aide › Rechercher des mises à jour montre toujours la dernière version (tests unitaires)
- Fiche de version : les notes de mise à jour sont prises dans la rubrique « Pour vous » du journal des versions quand elle existe (trois lignes au lieu de tout le détail technique)
- Accessibilité : compteurs, références des passages, numéro de version et titres de la palette passent du gris pâle (2,4:1) au gris secondaire (5,6:1, au-dessus du seuil de 4,5:1) ; le gris pâle restant (horodatages, numéros de paragraphe, séparateurs) passe de 2,4:1 à 3,8:1 ; contour de focus plein (5,3:1) au lieu d’un halo à 1,5:1, visible aussi en mode de contraste élevé
- Barre du haut : l’indicateur « Enregistré · heure » n’est plus coupé quand la fenêtre est moyennement large (entre 1 360 et 1 450 px environ) ; c’est le nom du projet qui raccourcit
- Version : un seul numéro (celui de l’interface installée) sur l’accueil et dans « À propos » ; « Signaler un problème » indique la version de l’application, le niveau d’enveloppe et le correctif installé
- LISEZ-MOI Windows et mode d’emploi : l’avertissement SmartScreen peut revenir à chaque version complète (et non « une seule fois ») ; case « Débloquer » ; blocage par le Contrôle intelligent des applications de Windows 11 ; sous macOS Sequoia, le passage par Confidentialité et sécurité revient à chaque version complète

## 4.1.4

Correctif d’interface (s’installe depuis la 4.1.0, la 4.1.1, la 4.1.2 ou la 4.1.3 sans retélécharger l’application). Ne modifie pas vos projets à l’ouverture.

- Liste des passages (ouverte depuis les analyses ou l’écran Cas) : au survol d’un passage, la barre Déplacer · Code · Retirer recouvrait le bouton « citer », qu’on ne pouvait donc plus atteindre à la souris. Elle se range désormais au bout de la ligne « ± contexte · citer » ; quand le volet est étroit, ses boutons n’affichent que leur icône (le nom reste en infobulle). Test de bout en bout ajouté

## 4.1.3

Correctif d’interface (s’installe depuis la 4.1.0, la 4.1.1 ou la 4.1.2 sans retélécharger l’application). Ne modifie pas vos projets à l’ouverture.

- Sauvegardes : la rotation ne garde plus « les 60 plus récentes, toutes confondues », qui effaçait au bout d’environ 15 heures de travail les sauvegardes prises avant une suppression de code, une fusion ou un import. Les sauvegardes courantes (« auto », « ouverture ») s’espacent avec le temps : les 12 plus récentes, une par heure sur le dernier jour, une par jour sur 30 jours, une par semaine sur 6 mois, une par mois au-delà. Les 10 dernières de chaque opération risquée sont gardées à part, quel que soit leur âge ; un fichier au nom inconnu n’est jamais touché (tests unitaires)
- Jalons : « Créer un jalon… » dans la fenêtre des sauvegardes enregistre une version nommée du projet (« version envoyée au directeur ») que la rotation n’efface jamais ; le jalon est noté au journal
- Fusion d’un code : les mémos liés au code absorbé lui restent liés via le code d’arrivée (ils perdaient leur lien sans rien dire) ; l’exemple type suit le passage, même réuni à un passage voisin. Suppression d’un code : les mémos liés restent, sans ce lien. Export Obsidian : plus de lien `[[undefined]]` vers un code disparu
- Écran Cas : la colonne « Passages » devient « Passages codés » et compte, comme les analyses, les passages codés de la source entière, de la parole du locuteur rattaché au cas et des passages rattachés (elle affichait 0 pour une personne rattachée par son locuteur)
- Inspecteur d’une source : le rôle d’un locuteur s’affiche en entier (« Enquêteur » était coupé en « Enquête », presque identique à « Enquêté »)
- Sélection : un horodatage entre crochets coupé au début ou à la fin de la sélection, ou posé tout au bord, n’est plus inclus dans le passage codé ou cité (« ] Avez-vous… ») (tests unitaires)
- Import PDF : pdf.js ne compile plus de code pour les polices (`isEvalSupported: false`), parade à la faille CVE-2024-4367 de la version 3.11 embarquée, en attendant sa mise à jour
- Code : les couches v31–v38 deviennent des modules par fonctionnalité (aucun changement visible ; écrans comparés par instantanés en CI)
- Mode d’emploi : rotation des sauvegardes et jalons

## 4.1.2

Correctif d’interface (s’installe depuis la 4.1.0 ou la 4.1.1 sans retélécharger l’application).

- Marge en bandes : l’étiquette qui s’affiche au survol d’un code proposé (bande pointillée) était coupée au bord du paragraphe. Le paragraphe la laisse désormais dépasser le temps du survol ; elle se replie sur plusieurs lignes dans la place qui reste à droite, ou s’ouvre vers la gauche quand il n’en reste pas assez (test e2e40 à 1440, 1100 et 900 px)

## 4.1.1

Correctif d’interface (s’installe depuis la 4.1.0 sans retélécharger l’application).

- Palette des codes : 50 teintes au lieu de 12. Toutes en OKLCH, clarté 0,50 à 0,76, saturation retenue (plus basse pour les bleus-verts clairs, qui criaient), choisies une à une pour être le plus loin possible de toutes les autres et du rouge de la marque ; les douze d’origine en font partie. Nouveaux codes : les douze d’origine d’abord, puis chaque fois la teinte libre la plus éloignée de celles déjà prises. Les périodes suivent le même ordre
- Nuancier de l’inspecteur : dix colonnes rangées par teinte, nom de chaque teinte au survol ; les teintes déjà prises par un autre code de premier niveau sont estompées, avec son nom
- Projets existants : à l’ouverture, les codes de premier niveau qui partageaient une couleur (ou en avaient reçu une nuance faute de place) prennent la teinte libre la plus proche, leurs sous-codes des nuances assorties, et les surlignages suivent ; le premier code (dans l’ordre de l’arbre) garde la sienne. Les codes sans doublon, les nuances choisies pour les sous-codes et les couleurs choisies à la main ne bougent pas. Sauvegarde « avant-palette-50 », mention au journal et avertissement
- Mode d’emploi : section Couleurs

## 4.1.0

Mise à jour complète (nouvelle enveloppe) : elle apprend à Glose à installer les correctifs d’interface en un clic.

- Correctifs d’interface : Glose distingue désormais ses deux couches, l’application elle-même (enveloppe : fenêtre, accès aux fichiers, Electron, assistance locale) et son interface (un seul fichier). Quand une version ne change que l’interface, la fiche de version publie aussi ce fichier ; Glose le présente comme un « Correctif » (« s’installe en quelques secondes, sans retélécharger l’application ») avec « Installer et relancer ». Une version qui change l’enveloppe est présentée comme une « Mise à jour complète », à retélécharger
- Sûreté : le correctif n’est installé que sur le clic ; il n’est accepté que s’il vient du dépôt de Glose, que sa taille et son empreinte SHA-256 correspondent à la fiche de version et qu’il a été construit pour cette enveloppe (niveau d’enveloppe « gloseShell ») ; une signature Ed25519 est prévue (activée quand une clé est enregistrée dans le dépôt). Le projet est enregistré et fermé avant l’installation ; le mode d’emploi est mis à jour avec
- Retour arrière : une interface corrigée qui ne confirme pas son démarrage est écartée au lancement suivant (Glose revient à l’interface d’origine et le signale) ; un correctif modifié sur le disque est écarté aussi ; une telle interface n’empêche jamais de fermer la fenêtre. Réglages › Général indique le correctif installé et propose « Revenir à l’origine »
- Publication : un garde-fou refuse de publier si l’enveloppe a changé depuis la version précédente sans que son niveau ait été relevé
- Fenêtre de codage : quand elle s’ouvrait au-dessus du passage (bas de l’écran), survoler le code proposé ajoutait ou retirait l’encart « Proche de … », la fenêtre changeait de hauteur et se décalait sous la souris, en boucle (« sursaut »). L’encart reste désormais en place à hauteur fixe (deux lignes, la source et le § en tête) ; seul son texte change. Il n’apparaît plus vide pour une proposition sans passage justificatif
- Modifier un paragraphe : une mise en forme comprise dans le passage remplacé (appel de note en exposant, italique) s’étendait à tout le texte saisi, qui s’affichait en petits caractères. Elle disparaît désormais avec le passage ; celle qui le débordait s’arrête au bord ; celle qui le couvrait entièrement s’étend au texte saisi, comme dans un traitement de texte. À l’ouverture, les exposants de plusieurs mots nés de ce défaut sont retirés (avec la mise en forme née du même appel), et le journal le signale
- Tests : installation, lancement suivant, retour à l’origine, correctif défectueux, fichier modifié, empreinte fausse, enveloppe différente (e2e41, aussi sur Mac et Windows)

## 4.0.2

- Liste des sources : chaque indicateur a son icône (ondes sonores : média associé ; masque : pseudonymisée ; cercle barré : non citable ; robot barré : exclue de Claude). Depuis la 4.0, tous montraient un masque
- Colonne des sources : le filtre « Toutes / À traiter / ✓ » et le champ « Filtrer les sources » retrouvent leurs marges (ils touchaient les bords)
- Écrans pleine largeur (Analyses et ses outils, Recherche, Cas, Méthode, Exports) : le contenu est centré dans une colonne (1 200 px ; 900 px pour la Recherche, le Journal et la Fiabilité), au lieu d’être collé à gauche sur un grand écran
- Cartes de passage (inspecteur d’un code, listes de passages) : l’en-tête (code, source, § et locuteur) passe à la ligne au lieu de déborder sur le texte ; « ± contexte » et « citer » ne se touchent plus
- Inspecteur d’un code : le nuancier tient sur une ligne ; la pastille « autre couleur » est ronde

## 4.0.1

- Ouverture d’un projet depuis l’accueil : « Ouverture de … » s’affiche pendant le chargement et l’accueil ne réagit plus aux clics répétés ; si le projet ne peut pas être ouvert, un message donne la cause et propose les sauvegardes (auparavant, une erreur pouvait laisser le clic sans effet). Même chose depuis le menu « Ouvrir récent »
- Projets aux données inhabituelles : un code rangé sous lui-même, deux codes rangés l’un sous l’autre ou une couleur non hexadécimale ne bloquent plus la conversion des couleurs ni la vignette du projet récent (une boucle était possible)
- Apparence : colonne de gauche en panneau clair et net (elle paraissait grisée sous la translucidité de macOS) ; matière de la fenêtre plus chaude et plus dense ; capsules de la barre plus claires ; surlignages et pastilles de code un peu plus présents
- Longs entretiens : le surlignage atténué autour d’un passage sélectionné et le masquage de l’interface derrière l’accueil n’emploient plus de sélecteur « :has » (qui recalculait le style de tout le texte) ; le texte justifié n’emploie plus l’équilibrage des lignes. Sur un entretien de 3 000 paragraphes et 2 400 codages, le défilement est environ 20 % plus rapide
- Mode sombre : titres du livre de codes en encre (et non en rouge) ; bouton principal d’un rouge plus profond, texte lisible
- Tests : ouverture depuis l’accueil d’un vrai projet enregistré par la 3.9, d’un projet aux données inhabituelles et d’un projet abîmé, aussi sur Mac et Windows (GitHub)

## 4.0.0

Nouvelle direction artistique : une page de lecture douce posée sur une matière de verre, le rouge de rubrique comme seule couleur d’identité, des codes en teintes accordées. Les projets et les codages ne changent pas.

- Lecture : texte en Source Serif 4 (sérif contemporain, embarqué), papier doux (ni blanc ni noir purs, contraste du texte 14:1), interligne plus ample ; titres de la source en SF Pro ; noms des intervenants en petites capitales rouges, insécables même en texte justifié ; horodatages [hh:mm:ss] en retrait (gris, cliquables seulement avec un média)
- Verre réservé à la navigation : colonne de gauche, barre d’outils en capsules, fenêtre de codage et menus. La page, l’inspecteur, l’accueil et les réglages sont opaques. Sous macOS, la fenêtre laisse deviner le bureau (translucidité du système) ; sous Windows 11, matière Mica ; ailleurs, et avec « Réduire la transparence », tout est opaque. Le verre « Liquid Glass » natif de macOS 26 a été étudié et écarté (il impose une fenêtre transparente et des API privées)
- Couleurs des codes : douze teintes de même intensité (Ocre, Abricot, Olive, Vert, Sarcelle, Bleu, Indigo, Violet, Prune, Rose, Brun, Ardoise), le rouge laissé à la marque ; un sous-code prend une nuance de la couleur de son parent. À la première ouverture, les couleurs d’un projet sont converties une fois (teinte la plus proche, sans doublon), après une sauvegarde « avant-glose-4 » ; une ligne au journal de codage le signale. Dans l’inspecteur d’un code, un nuancier propose les douze teintes (ou six nuances du parent, pour un sous-code) ; changer la couleur d’un code recolore ses sous-codes
- Surlignage et soulignement toujours visibles ; quand un passage est sélectionné, son surlignage est renforcé et celui des autres atténué
- Légende des codes repliée en une pastille « N codes » dans la barre de la source : elle ouvre le choix du surlignage (tous, code choisi, aucun) et la liste des codes de la source ; elle reste disponible quand le surlignage est masqué ou en mode étiquettes
- Fenêtre de codage : « Non citable » et « Mémo » en icônes à côté de l’extrait (non italique), « Étendre » (phrase, paragraphe, tour de parole) sur une seule ligne, le nom du code avant celui de son parent
- Inspecteur : bornes du passage sur une ligne (« Sélection » n’apparaît que s’il y a une sélection dans le texte), « Décoder » devient une gomme en haut, à l’écart des actions courantes
- Propositions dans la marge : une bande en pointillés de la couleur du code, à côté des bandes de codage (plein = codé, pointillé = proposé) ; au survol, le nom du code ; en mode « étiquettes », une étiquette pointillée « Code ? ». L’ancien petit rond, à gauche, chevauchait les numéros de paragraphe à partir du § 100
- Barre d’outils : « Glose. », le nom du projet en entier, onglets en contrôle segmenté (pastille blanche en relief), recherche, colonnes et réglages en capsules ; l’état d’enregistrement en un point coloré et un mot (le détail au survol) ; plus compacte sous 1360 px
- Contrôles unifiés : trois formes (segmenté, pastille, bouton-menu), deux hauteurs ; un seul jeu d’icônes (Lucide, licence ISC) au trait fin ; plus de capitales grises ni d’italique dans l’interface (seule la marque reste en italique) ; actions principales au rouge de rubrique
- Accueil : le grand « Glose. », une phrase, les actions ; projets récents avec une vignette aux couleurs de leurs codes et des dates relatives (« Il y a 3 jours »)
- Recherche : séparateurs de paragraphe discrets dans les extraits ; Cas : menus du tableau discrets jusqu’au survol de la ligne
- Pluriels exacts dans toute l’application (« 1 codage », « 3 passages codés ») ; textes d’aide permanents remplacés par des aides au premier usage
- Mode sombre accordé ; animations sobres (150 à 200 ms) qui suivent « Réduire les animations »
- Polices embarquées sous licence OFL (Source Serif 4, Newsreader pour la marque) ; SF Pro sur Mac, Segoe UI sur Windows

## 3.9.1

- Licence : Glose devient un logiciel libre, sous licence CeCILL v2.1 (fichiers LICENCE et LICENCE-en.txt, mention dans chaque fichier source, dans « À propos » et dans les archives Mac et Windows). Fourni tel quel, sans garantie
- Fenêtre de codage : sa place est calculée d'après sa vraie hauteur — au-dessus de la sélection quand la place manque en dessous (elle disparaissait hors de l'écran près du bas), et elle y reste quand la liste change de taille ; toujours entièrement visible
- Petits boutons : un seul style dans toute l'application, la pastille (icône plus grande, bien centrée). Bas de la fenêtre de codage : « Étendre » phrase · paragraphe · tour de parole, « Non citable », « Mémo ». Les liens dans une phrase restent des liens
- Boutons à icône : le dessin est centré sur la zone cliquable (une marge intérieure le décalait de 3 px). Vérifié automatiquement dans les principales vues, en clair et en sombre
- Correction du texte dans Glose : n'est plus présentée comme « exceptionnelle » (menus, encadré, mode d'emploi)
- Mode d'emploi : l'icône de la couverture garde sa transparence (plus de carré noir)
- Nouveautés à la première ouverture après une mise à jour : fenêtre refaite — la version et une phrase, les nouveautés principales en cartes illustrées (avec un bouton qui mène à la fonction), les améliorations plus petites en dessous ; les versions correctives ont désormais leur note ; si l'on a sauté des versions, ce qu'elles apportaient est replié en bas (sans les fonctions retirées depuis)

## 3.9.0

- Assistance locale recentrée : elle met en avant, elle ne rédige plus. Le modèle de rédaction (Qwen3-4B) est retiré de l’application ; s’il avait été téléchargé, ses fichiers (environ 2,9 Go) sont supprimés au démarrage. Seul reste le modèle de sens (bge-m3, environ 470 Mo)
- Fenêtre de codage : une seule suggestion, ou rien quand aucun code de la grille ne convient (plus de nom de nouveau code). Tab applique le code mis en avant (⇧ Tab, ou Tab sans suggestion, passe toujours à « Rattacher à un cas » ; Entrée et les chiffres gardent leur effet)
- Glose apprend de chaque projet : un petit classifieur (régression ridge sur les plongements) appris sur les codages du chercheur s’ajoute à la comparaison aux passages les plus proches ; une confiance calibrée sur le projet lui-même (chaque passage codé relu sans lui-même, chaque proposition acceptée ou écartée) décide du niveau : « proposé » au-dessus de 0,8, « peut-être » au-dessus de 0,55, rien en dessous. Calculé en arrière-plan à chaque changement des codages (environ une seconde pour 200 passages codés). Mesuré sur un vrai projet de 183 passages codés et 24 codes : le code mis en avant est celui du chercheur 22 fois sur 25 (88 %), contre environ 7 fois sur 10 avec la règle de la 3.8. En dessous d’une soixantaine de passages codés, la règle prudente de la 3.8 s’applique
- Réglages › Assistance locale : « Fiabilité sur ce projet », mesurée en relisant les passages déjà codés
- Échos entre entretiens : deux passages de sources différentes, codés sous un même code (ou sa famille), dont chacun est parmi les deux plus proches de l’autre (sens et mots rares). Dans l’inspecteur d’un passage codé (« Fait écho, dans un autre entretien », au plus trois) et, en pointillés, sous les correspondances d’Analyses › Comparer. « Relier… » ouvre la boîte habituelle (confirme, contredit, précise…), « Sans rapport » écarte l’écho, retenu pour la suite. Sur le projet réel, 9 sur 10 des échos les plus nets portent bien sur le même point
- Glose ne qualifie pas lui-même un écho de convergence ou de tension : deux modèles d’inférence (mDeBERTa-v3 XNLI, MiniLMv2) ont été essayés sur de vrais entretiens ; ils ne reconnaissaient aucune des tensions relevées à la main et en signalaient de fausses (deux faits différents pris pour une contradiction). Ils ne sont donc pas installés

## 3.8.1

- Ordinateurs de moins de 12 Go de mémoire : le modèle de rédaction peut être essayé quand même (Réglages › Assistance locale › Noms de nouveaux codes). Il se télécharge à part (environ 2,6 Go), sans interrompre l’assistance ; le temps mis pour rédiger les derniers noms est affiché ; désactiver l’interrupteur le supprime
- La taille annoncée du téléchargement est celle qui concerne cet ordinateur

## 3.8.0

- Assistance locale, fenêtre de codage : une seule suggestion. Le code de la grille qui convient (« proposé » s’il se détache nettement, « peut-être » sinon), ou, si aucun ne convient, un nom de nouveau code ; plus de liste de pistes
- Noms de nouveaux codes rédigés par un petit modèle génératif local : Qwen3-4B (int4, ONNX Runtime, licence Apache 2.0), dans un processus à part lancé à la demande et arrêté après quatre minutes sans usage. La consigne donne la grille (à ne pas recopier, style à imiter) et quelques passages déjà codés avec leur code ; la partie commune est lue d’avance dès l’ouverture de la fenêtre de codage et gardée en mémoire ; si le nom tarde plus de 6 s, un nom provisoire tiré du passage s’affiche, remplacé dès que le modèle a répondu. Évalué en cachant tour à tour chaque code d’un vrai projet : noms conceptuels proches de l’idée d’origine, là où Qwen3-1.7B recopiait la grille une fois sur trois. Sans le modèle, ou s’il échoue, les mots propres au passage comme avant
- Le modèle de rédaction n’est installé que sur les ordinateurs d’au moins 12 Go de mémoire (sur le Mac de test à 7 Go, il mettait plus de quatre minutes à répondre) ; en dessous, les noms viennent des mots du passage et le téléchargement se limite à 470 Mo. Les Réglages l’indiquent
- Choix du code : mêmes plongements (bge-m3) ; un code est suggéré s’il ressemble au passage davantage que 60 % des passages du corpus. Ni les plongements ni le petit modèle ne devinant de façon fiable un code parent, aucun parent n’est proposé ; « Parent › Nom » dans la fenêtre de codage crée le code sous son parent
- Modèles publiés en version ia-4 : les fichiers déjà téléchargés (ia-3) sont repris, seul le modèle de rédaction est téléchargé (environ 2,6 Go, en morceaux recollés à la volée et vérifiés) ; place disque vérifiée avant le téléchargement
- Locuteurs : un × sur la fiche d’un locuteur le retire sans modifier le texte ; la redétection l’ignore ; « rétablir » ; annulable
- Poids et rapidité :
  - archives Mac 156 → 131 Mo, Windows 182 → 159 Mo : OCR réduit aux moteurs LSTM réellement utilisés et aux modèles « best_int » (même texte reconnu, 3,6 Mo au lieu de 17 Mo), traductions d’Electron limitées au français et à l’anglais sur Mac, fichiers de documentation et versions navigateur des bibliothèques retirés
  - bibliothèques d’import et d’export (Word, PDF, Excel) exécutées à leur premier usage seulement : démarrage plus rapide, moins de mémoire
  - mode d’emploi 9,6 → 5,9 Mo (captures en 256 couleurs)
  - l’ancien cache de l’OCR (environ 36 Mo) est supprimé
- Écran d’accueil : fondu bleuté visible en bas à droite

## 3.7.0

- Assistance locale entièrement revue, évaluée sur un vrai projet d’entretiens (codages retirés puis reproposés, requêtes jugées à la main) plutôt que sur un corpus d’essai :
  - nouveau modèle : bge-m3 (BAAI, licence MIT), int8, environ 470 Mo à télécharger une fois (au lieu de paraphrase-multilingual-mpnet-base-v2) ; le moteur prend en charge le regroupement par jeton de tête et des passages plus longs (384 jetons). Six modèles et deux reclasseurs comparés : les reclasseurs, trop lents pour un gain minime, sont écartés
  - fenêtre de codage : chaque passage est comparé aux deux passages codés les plus proches de chaque code, au nom et à la définition du code, et aux mots propres au code. Un code est « proposé » quand il se détache nettement (juste un peu plus de 8 fois sur 10 sur le projet réel) ; sinon trois « pistes » plus discrètes (le bon code y figure 3 fois sur 4) ; rien seulement si le passage ne ressemble à rien de la grille. Avant : le bon code en tête 4 fois sur 10, et le plus souvent aucune proposition
  - seules les propositions mises en avant puis écartées sont retenues comme refus (les pistes ne comptent pas)
  - les titres, lignes de sommaire, fiches d’entretien (« • Durée : … »), appels de note et répliques de quelques mots ne sont plus analysés ; les noms de locuteurs sont retirés des passages codés comme des paragraphes
  - passages semblables : les mots partagés départagent les passages également proches par le sens
  - inspecteur d’un code : « À revoir » compare chaque passage sans lui-même ; seuils de recoupement et de diversité recalés sur le nouveau modèle
- Recherche : résultats classés par pertinence (fusion des rangs : mots pondérés par leur rareté, sens, nombre d’occurrences) ou dans l’ordre du texte (choix retenu). Sur douze requêtes jugées à la main, 4 passages pertinents sur 5 en tête, contre 1 sur 3 auparavant pour le sens seul. Le classement par les mots marche aussi sans l’assistance et dans la version web ; les passages trouvés par le sens sont marqués « par le sens » dans la même liste
- L’analyse des projets déjà faite avec l’ancien modèle est refaite d’elle-même, en arrière-plan

## 3.6.1

- Mise en page : les grilles de cartes remplissent leurs rangées (Analyses : Croiser sur une ligne, Situer et Comparer côte à côte ; Exports : trois par rangée ; astuces de recherche en deux colonnes) et se centrent sur les grands écrans
- Livre de codes, journal, fiabilité et pages d’export : contenu centré au lieu d’un grand vide à droite

## 3.6.0

- Assistance locale : un modèle de langue multilingue (paraphrase-multilingual-mpnet-base-v2, environ 210 Mo, téléchargé une fois depuis les versions GitHub de Glose et vérifié) tourne sur l’ordinateur, dans un processus à part. Aucun texte n’est envoyé ; l’assistance ne fait que proposer. Une seule question au premier projet ; un seul interrupteur dans les Réglages pour tout désactiver (et supprimer le modèle)
- Fenêtre de codage : le code qui correspond au passage est mis en avant en tête de liste (« proposé »), sans être présélectionné ; au survol, le passage déjà codé qui justifie la proposition. Quand rien ne correspond dans la grille, un nom de nouveau code est suggéré, avec le nombre de passages semblables ailleurs dans le corpus. Une proposition écartée est retenue pour la suite
- Décision prudente, calibrée sur un corpus d’essai : vecteurs centrés sur le corpus, prototype de chaque code (passages, définition, propositions écartées), part lexicale, score ramené à l’ordinaire du code ; une proposition n’apparaît que si elle est nette (à l’essai : un passage sur deux, juste 19 fois sur 20)
- Clic droit › Passages semblables : la liste à droite, du plus proche au moins proche, à coder d’un coup
- Inspecteur d’un code (section Assistance) : passages non codés qui pourraient en relever (à coder d’un clic, ou à écarter), passages codés plus proches d’un autre code (déplacer, coder aussi, ou confirmer), codes qui se recoupent, codes aux passages très divers
- Recherche : section « Proches par le sens » sous les occurrences exactes
- Option : un point dans la marge signale les paragraphes qui ressemblent à un code (désactivée par défaut)
- L’analyse de chaque projet est rangée dans son dossier (sous-dossier caché « .glose-ia ») : rien n’est recalculé à la réouverture ni sur un autre ordinateur
- Réglages refaits : six rubriques (Général, Lecture, Codage, Assistance locale, Claude, Projet), interrupteurs et choix segmentés, aperçu du texte en direct ; chaque groupe dit s’il vaut sur cet ordinateur ou dans ce projet. Les réglages s’ouvrent aussi sans projet
- Claude : nouvel outil glose_rechercher_sens (recherche par le sens, calcul local, uniquement sur les paragraphes que Claude peut lire, pseudonymisés)

## 3.5.0

- Analyses : page d’accueil en cartes (Croiser, Situer, Comparer et synthétiser) ; dans un outil, fil d’Ariane et sélecteur d’outils ; la barre de réglages se tient au-dessus du résultat ; le dernier outil utilisé est rouvert
- Recherche : grande barre de recherche, options en interrupteurs, recherches récentes ; résultats regroupés par source (repliables, « afficher plus »), contexte élargi, points de couleur pour ce qui est déjà codé ; clavier : ↑ ↓ pour parcourir, Espace pour cocher, Entrée pour ouvrir ; cocher toute une source d’un coup ; « Coder n » avec annulation
- Cas : tableau trié d’un clic sur l’en-tête, une colonne par attribut, modification sur place, sélection multiple et modification ou suppression en lot ; colonnes Sources et Passages ; détail du cas à droite ; import, resynchronisation, doublons et export rangés dans le menu « ⋯ »
- Méthode : livre de codes présenté comme un document, avec sommaire, et modifiable sur place (champs qui s’agrandissent, codes sans définition signalés) ; journal en chronologie par jour, filtres et recherche, ⌘↵ pour ajouter une note ; test de fiabilité guidé en trois étapes
- Exports : galerie des sorties (citations, Obsidian, annexes de méthode, données et autres logiciels, rapport, pseudonymes), chacune sur sa page, avec une ligne par fichier et ce qu’il contient
- Volets : hors codage, l’inspecteur n’apparaît que lorsqu’il a quelque chose à montrer (il se ferme d’un clic) ; la colonne de gauche se replie (⌘\ ou bouton de l’en-tête), par onglet
- Performances, mesurées sur cinquante entretiens de huit heures (18 millions de caractères, 15 000 passages codés) : enregistrement trois fois plus rapide, lexique instantané (préparé pendant les temps morts), codage dans un long entretien sans redessiner toute la page, barres de marge calculées par groupe de passages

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
