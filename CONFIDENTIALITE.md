# Confidentialité · Privacy

## Français

Glose est fait pour des entretiens et des données sensibles : **tout reste sur votre ordinateur**.
Un projet est un dossier que vous choisissez (`projet-glose.json` et ses sauvegardes). Glose n’a ni compte,
ni serveur, ni mesure d’audience, ni publicité.

Depuis la version 4.2, l’interface d’analyse (la fenêtre où vous lisez et codez) n’a pas accès au réseau : ses
demandes vers Internet sont bloquées par l’application. Seule la partie de Glose qui gère l’installation se connecte,
et uniquement aux adresses publiques de Glose sur GitHub. Les seules connexions sont celles de ce tableau :

| Quand | Vers | Ce qui est envoyé | Réglage |
| --- | --- | --- | --- |
| Vérification des mises à jour, une fois par jour | GitHub (`github.com`, versions de Glose) | Une demande de fichier, avec le numéro de version de Glose ; aucune donnée de projet | Demandé au premier lancement ; Réglages › Mises à jour |
| Installation d’une mise à jour que vous acceptez | GitHub | Le téléchargement du fichier ; aucune donnée de projet | Chaque mise à jour est proposée, jamais imposée |
| Préversions, si vous les demandez | GitHub | La lecture d’une seconde fiche de versions (préversions) ; aucune donnée de projet | Désactivées par défaut ; Réglages › Mises à jour › Recevoir les préversions |
| Correcteur orthographique, sous Windows | Google (`redirector.gvt1.com`) | Le téléchargement unique du dictionnaire de la langue (le nom de la langue seulement) ; aucun texte n’est envoyé, la correction se fait sur l’ordinateur | Sur Mac, le correcteur du système est utilisé, sans téléchargement |
| Assistance locale, si vous l’activez | GitHub | Le téléchargement unique du modèle (environ 470 Mo) ; l’analyse se fait ensuite **sur l’ordinateur**, aucun texte n’est envoyé | Désactivée par défaut ; un interrupteur dans Glose |
| Claude, si vous l’activez | Anthropic, par l’application Claude Desktop | Ce que vous laissez lire à Claude : une version filtrée du projet : les sources « ne jamais citer » et celles que vous excluez ne sont jamais transmises, les passages non citables sont masqués, la pseudonymisation est appliquée | Désactivé par défaut, à activer projet par projet |
| Un lien que vous ouvrez (Signaler un problème, Zotero, aide) | Votre navigateur ou votre messagerie | Rien n’est envoyé par Glose lui-même | Un lien vers un autre site que GitHub (Glose), Zotero ou le courriel de contact demande confirmation |

**Pour un plan de gestion des données (PGD / DMP)**, une phrase prête à reprendre :

> Les données sont analysées avec Glose (version x.y.z), logiciel libre (CeCILL v2.1) qui fonctionne sur le poste
> du chercheur, sans compte ni serveur. L’interface d’analyse n’a pas accès au réseau ; les seules connexions de
> l’application (vérification des mises à jour, dictionnaire orthographique sous Windows, modules facultatifs
> désactivés par défaut) sont documentées et ne transmettent aucune donnée de projet.

Ces services ont leurs propres politiques :
[GitHub](https://docs.github.com/site-policy/privacy-policies/github-general-privacy-statement),
[Anthropic](https://www.anthropic.com/legal/privacy).

## English

Glose is designed for interviews and sensitive data: **everything stays on your computer**. A project is a
folder you choose. Glose has no account, no server, no analytics and no advertising.

Since version 4.2, the analysis interface (the window where you read and code) has no network access: its
Internet requests are blocked by the application. Only the part of Glose that handles installation connects, and
only to Glose's public addresses on GitHub. These are the only connections:

| When | To | What is sent | Setting |
| --- | --- | --- | --- |
| Daily update check | GitHub (Glose releases) | A file request with the Glose version number; no project data | Asked at first launch; Settings › Updates |
| Installing an update you accept | GitHub | The file download; no project data | Every update is offered, never forced |
| Pre-releases, if you ask for them | GitHub | Reading a second release sheet (pre-releases); no project data | Off by default; Settings › Updates › Receive pre-releases |
| Spell checker, on Windows | Google (`redirector.gvt1.com`) | One-time download of the language dictionary (language name only); no text is sent, checking runs on the computer | On Mac the system spell checker is used, nothing is downloaded |
| Local assistance, if you turn it on | GitHub | One-time download of the model (about 470 MB); the analysis then runs **on the computer** and no text is sent | Off by default; a switch in Glose |
| Claude, if you turn it on | Anthropic, through the Claude Desktop app | What you let Claude read: a filtered version of the project: "never quote" sources and the ones you exclude are never sent, non-quotable passages are masked, pseudonymisation is applied | Off by default, turned on per project |
| A link you open (report a problem, Zotero, help) | Your browser or mail app | Nothing is sent by Glose itself | A link to a site other than GitHub (Glose), Zotero or the contact address asks for confirmation |

These services have their own policies:
[GitHub](https://docs.github.com/site-policy/privacy-policies/github-general-privacy-statement),
[Anthropic](https://www.anthropic.com/legal/privacy).
