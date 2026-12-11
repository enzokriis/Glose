# Politique de signature du code · Code signing policy

*Free code signing provided by [SignPath.io](https://about.signpath.io), certificate by [SignPath Foundation](https://signpath.org).*

> État : la candidature de Glose au programme open source de SignPath Foundation est en cours.
> Tant qu’elle n’est pas acceptée, l’application Windows est publiée **non signée**.
> Status: Glose's application to the SignPath Foundation open source program is pending.
> Until it is accepted, the Windows application is published **unsigned**.

## Français

**Ce qui est signé.** L’application Windows de Glose (`Glose.exe` et les bibliothèques de l’archive
`Glose-<version>-Windows.zip`). L’éditeur affiché par Windows est « SignPath Foundation ».
L’application Mac porte une signature ad hoc (Glose n’a pas de compte développeur Apple).

**Comment.** Seuls les fichiers construits par le flux GitHub Actions
[« Publication »](.github/workflows/release.yml), sur des machines hébergées par GitHub, à partir du code public
de ce dépôt, sont soumis à la signature. Aucun fichier construit ailleurs n’est jamais signé. La clé privée reste
chez SignPath (module matériel sécurisé) ; personne dans le projet n’y a accès.

**Approbation.** Chaque demande de signature est approuvée à la main par l’approbateur, après vérification
qu’elle provient d’une version publiée de ce dépôt.

**Rôles.**

| Rôle | Personne |
| --- | --- |
| Auteur (droit d’écriture sur le dépôt) | [Enzo Jadot](https://github.com/enzokriis) |
| Relecteur (relit toute contribution extérieure) | [Enzo Jadot](https://github.com/enzokriis) |
| Approbateur (approuve chaque signature) | [Enzo Jadot](https://github.com/enzokriis) |

Les contributions extérieures passent par une *pull request* relue avant fusion. Tous les membres utilisent
l’authentification à deux facteurs sur GitHub et sur SignPath.

**Vie privée.** Voir [CONFIDENTIALITE.md](CONFIDENTIALITE.md). Glose ne transmet aucune donnée sans
l’accord de l’utilisateur.

**Signaler un problème.** [Ouvrir un ticket](https://github.com/enzokriis/glose/issues) ou écrire à
l’adresse indiquée dans le README.

## English

**What is signed.** The Glose Windows application (`Glose.exe` and the libraries in the
`Glose-<version>-Windows.zip` archive). Windows shows "SignPath Foundation" as the publisher.
The Mac application carries an ad hoc signature (Glose has no Apple developer account).

**How.** Only files built by the ["Publication"](.github/workflows/release.yml) GitHub Actions workflow, on
GitHub-hosted runners, from the public source code of this repository, are submitted for signing. Files built
anywhere else are never signed. The private key stays with SignPath in a hardware security module; nobody in the
project has access to it.

**Approval.** Every signing request is approved manually by the approver, after checking that it comes from a
published release of this repository.

**Roles.**

| Role | Person |
| --- | --- |
| Author (write access to the repository) | [Enzo Jadot](https://github.com/enzokriis) |
| Reviewer (reviews every outside contribution) | [Enzo Jadot](https://github.com/enzokriis) |
| Approver (approves every signing request) | [Enzo Jadot](https://github.com/enzokriis) |

Outside contributions go through a pull request reviewed before merging. All members use multi-factor
authentication on GitHub and SignPath.

**Privacy.** See [CONFIDENTIALITE.md](CONFIDENTIALITE.md). Glose transmits no data without the user's consent.

**Report a problem.** [Open an issue](https://github.com/enzokriis/glose/issues) or write to the address
given in the README.
