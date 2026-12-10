/* Glose — © Enzo Jadot. Logiciel libre sous licence CeCILL v2.1 (voir LICENCE à la racine du dépôt). */
/* ===================== Glose 3.2 : préférences personnelles, animations, accessibilité, premiers pas, signalement, mises à jour ===================== */

const REPO = 'enzokriis/glose';
const CONTACT = 'enzokriis@gmail.com';

/* ---------- préférences personnelles (valent pour tous les projets, sur ce Mac) ---------- */
const PREF_KEYS = ['readSize', 'readWidth', 'justify', 'margin', 'snapWords'];
function prefs() { try { return JSON.parse(localStorage.getItem('glose:prefs') || '{}'); } catch { return {}; } }
function savePref(k, v) { const p = prefs(); p[k] = v; try { localStorage.setItem('glose:prefs', JSON.stringify(p)); } catch { } }
on('open', () => { const p = prefs(); for (const k of PREF_KEYS) if (k in p) P.settings[k] = p[k]; });

/* ---------- animations : sobres, et coupées si macOS demande de « réduire les animations » ---------- */
const MQ_REDUCE = window.matchMedia ? matchMedia('(prefers-reduced-motion: reduce)') : null;
function applyMotion() { const a = prefs().anim || 'auto'; document.documentElement.classList.toggle('nomotion', a === 'off' || (a === 'auto' && !!MQ_REDUCE?.matches)); }
MQ_REDUCE?.addEventListener?.('change', applyMotion); applyMotion();
/* retour visuel : le passage qui vient d'être codé s'illumine brièvement */
function flashRange(docId, s, e, color) {
  const art = $(`article.docview[data-doc="${docId}"]`); if (!art || document.documentElement.classList.contains('nomotion')) return;
  const d = docById(docId); const pa = d ? paraIndexAt(d, s) : -1, pb = d ? paraIndexAt(d, Math.max(s, e - 1)) : -1;
  const spans = pa >= 0 && pb - pa < 300 ? Array.from({ length: pb - pa + 1 }, (_, k) => $(`.para[data-i="${pa + k}"]`, art)).filter(Boolean).flatMap(p => [...p.querySelectorAll('.ptext span[data-s]')]) : art.querySelectorAll('.ptext span[data-s]');
  const hit = [];
  for (const sp of spans) { const a = +sp.dataset.s, b = a + sp.textContent.length; if (b > s && a < e) hit.push(sp); }
  for (const sp of hit) sp.classList.remove('justcoded');
  if (hit.length) void art.offsetWidth;
  for (const sp of hit) { if (color) sp.style.setProperty('--fl', color); sp.classList.add('justcoded'); }
}

/* ---------- accessibilité : chaque bouton-icône reçoit un nom lisible par VoiceOver ---------- */
function a11yLabels(root) {
  for (const b of root.querySelectorAll('button[title]:not([aria-label]), .icon[title]:not([aria-label]), [data-act][title]:not([aria-label])')) {
    const txt = b.textContent.replace(/[^\p{L}\p{N}]/gu, ''); if (txt.length < 3) b.setAttribute('aria-label', b.title);
  }
}
{ let pend = false; new MutationObserver(() => { if (pend) return; pend = true; requestAnimationFrame(() => { pend = false; a11yLabels(document.body); }); }).observe(document.body, { childList: true, subtree: true }); }

/* ---------- l'en-tête : dans l'application, Aide et Fermer sont dans les menus du Mac ---------- */
if (NATIVE) document.body.classList.add('native');

/* ---------- premiers pas ---------- */
function didStep(k) { try { localStorage.setItem('glose:did:' + k, '1'); } catch { } }
const didS = k => localStorage.getItem('glose:did:' + k) === '1';
function firstStepsHtml() {
  if (!P || FS.mode === 'demo' || localStorage.getItem('glose:steps:hidden')) return '';
  const steps = [
    [P.documents.length > 0, 'Importer des sources', 'Bouton ＋ en face de « Sources », ou glisser des fichiers .docx, .pdf, .txt, .srt…', 'import'],
    [P.codes.length > 0 && P.refs.length > 0, 'Coder un premier passage', 'Sélectionnez du texte : la fenêtre de codage s’ouvre ; tapez le nom d’un code.', null],
    [P.codes.some(c => c.fav), 'Marquer un code favori', 'Étoile ☆ dans l’arbre : ses passages se codent ensuite d’une touche (1 à 9).', null],
    [didS('cite'), 'Citer un passage', `Sélection puis ⇧${MOD}C : citation et note de bas de page pour Word.`, null],
    [didS('export'), 'Exporter', 'Espace Exports : citations par code, livre de codes, rapport.', 'export'],
  ];
  const n = steps.filter(s => s[0]).length; if (n === steps.length) return '';
  return `<div class="steps1"><div class="s1h"><h4>Premiers pas <span class="muted">${n} / ${steps.length}</span></h4><button class="lnk small" id="s1hide">masquer</button></div>
    ${steps.map(([ok, t, d, act]) => `<div class="s1${ok ? ' ok' : ''}"><span class="s1c">${ok ? '✓' : ''}</span><div><b>${t}</b><p class="small muted">${d}</p>${!ok && act ? `<button class="btn sm" data-act="${act === 'export' ? 'viewexport' : act}">${act === 'import' ? 'Importer…' : 'Ouvrir les exports'}</button>` : ''}</div></div>`).join('')}
    <p class="small muted">Mode d’emploi complet : menu Aide.</p></div>`;
}
document.addEventListener('click', e => { if (e.target.id === 's1hide') { localStorage.setItem('glose:steps:hidden', '1'); renderInspector(); } }, true);
{ const oc = openCite; openCite = function () { didStep('cite'); return oc.apply(this, arguments); }; }
{ const sb = saveBlob; saveBlob = function () { didStep('export'); return sb.apply(this, arguments); }; }

/* ---------- signaler un problème : jamais de données du projet ---------- */
const ERRLOG = [];
window.addEventListener('error', e => { ERRLOG.push(`${new Date().toISOString().slice(11, 19)} ${e.message} (${(e.filename || '').split('/').pop()}:${e.lineno})`); if (ERRLOG.length > 20) ERRLOG.shift(); });
window.addEventListener('unhandledrejection', e => { ERRLOG.push(`${new Date().toISOString().slice(11, 19)} ${e.reason?.message || e.reason}`); if (ERRLOG.length > 20) ERRLOG.shift(); });
async function techInfo() {
  const i = NATIVE ? await NATIVE.info().catch(() => ({})) : {};
  return [`Glose ${APP_VERSION}${i.version ? ' (application ' + i.version + ')' : ''} · format ${SCHEMA}`, `Système : ${i.platform || navigator.platform}${i.arch ? ' ' + i.arch : ''}${i.osVersion ? ' ' + i.osVersion : ''}`, `Écran : ${screen.width}×${screen.height} · ${document.documentElement.classList.contains('dark') ? 'sombre' : 'clair'}`,
    P ? `Projet ouvert : ${pl(P.documents.length, 'source(s)')}, ${pl(P.codes.length, 'code(s)')}, ${pl(P.refs.length, 'passage(s)')} — aucun contenu transmis` : 'Aucun projet ouvert',
    ERRLOG.length ? 'Dernières erreurs :\n' + ERRLOG.join('\n') : 'Aucune erreur enregistrée'].join('\n');
}
async function reportProblem() {
  const info = await techInfo();
  openModal('Signaler un problème ou une idée', `
    <p class="small">Décrivez ce que vous faisiez, ce qui s’est passé et ce que vous attendiez. Une capture d’écran aide beaucoup (ajoutez-la à votre message).</p>
    <textarea id="rpTxt" rows="6" placeholder="Ex. : en important un .srt de ShareDocs, les locuteurs ne sont pas reconnus…"></textarea>
    <label class="chk"><input type="checkbox" id="rpInfo" checked> joindre les informations techniques ci-dessous</label>
    <pre class="rpinfo">${esc(info)}</pre>
    <p class="small muted">Aucun texte, nom de source ou de code de votre projet n’est joint. Vérifiez votre message avant l’envoi s’il cite un entretien.</p>
    <div class="btnrow"><button class="btn primary" id="rpMail">Envoyer par e-mail</button><button class="btn" id="rpGh">Ouvrir sur GitHub</button><button class="btn ghost" data-mclose>Annuler</button></div>
    <p class="small muted">E-mail : ${CONTACT} · GitHub (compte nécessaire) : github.com/${REPO}/issues</p>`, m => {
    const body = () => $('#rpTxt', m).value.trim() + ($('#rpInfo', m).checked ? '\n\n---\n' + info : '');
    const title = () => ($('#rpTxt', m).value.trim().split('\n')[0] || 'Problème').slice(0, 80);
    const open = u => NATIVE ? NATIVE.openExternal(u) : window.open(u, '_blank');
    $('#rpMail', m).onclick = () => { open(`mailto:${CONTACT}?subject=${encodeURIComponent('[Glose ' + APP_VERSION + '] ' + title())}&body=${encodeURIComponent(body())}`); closeModal(); };
    $('#rpGh', m).onclick = () => { open(`https://github.com/${REPO}/issues/new?title=${encodeURIComponent(title())}&body=${encodeURIComponent(body().slice(0, 6000))}`); closeModal(); };
    setTimeout(() => $('#rpTxt', m)?.focus(), 30);
  });
}

/* ---------- mises à jour : une fiche latest.json publiée avec chaque version sur GitHub ---------- */
const cmpVer = (a, b) => { const x = String(a).split('.').map(Number), y = String(b).split('.').map(Number); for (let i = 0; i < 3; i++) { if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) - (y[i] || 0); } return 0; };
async function checkUpdates(manual) {
  if (!NATIVE?.checkUpdate) { if (manual) toast('Les mises à jour se vérifient dans l’application Glose (Mac ou Windows)'); return; }
  const p = prefs();
  if (!manual && (p.updates === false || Date.now() - (p.lastCheck || 0) < 20 * 3600e3)) return;
  savePref('lastCheck', Date.now());
  let info; try { info = await NATIVE.checkUpdate(); } catch (e) { if (manual) toast('Impossible de vérifier les mises à jour : ' + e.message, 'err', 6000); return; }
  const i = await NATIVE.info(); const cur = i.version || APP_VERSION;
  if (!info?.version || cmpVer(info.version, cur) <= 0) { if (manual) toast(`Glose est à jour (version ${cur})`); return; }
  if (!manual && p.skip === info.version) return;
  const win = i.platform === 'win32';
  const url = (win ? info.url_win : i.arch === 'arm64' ? info.url_arm64 : info.url_x64) || info.page;
  const when = info.date ? ` · publiée le ${esc(new Date(info.date).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' }))}` : '';
  const notes = info.notes?.length ? `<h4>Nouveautés</h4><ul class="small">${info.notes.map(n => `<li>${esc(n)}</li>`).join('')}</ul>` : '';
  if (info.patch) {
    // correctif : l'interface seule, installée sur le clic, sans retélécharger l'application
    const mo = Math.max(1, Math.round(info.patch.size / 1e6));
    openModal(`Correctif Glose ${info.version}`, `
      <div class="upkind patch"><span class="upk">Correctif</span><span>S’installe en quelques secondes, sans retélécharger l’application (${mo} Mo).</span></div>
      <p>Vous utilisez la version ${esc(cur)}${when}.</p>${notes}
      <p class="small muted">Glose enregistre et ferme votre projet, installe le correctif, puis redémarre : vous rouvrez le projet d’un clic. En cas de problème au démarrage, Glose revient de lui-même à la version actuelle.</p>
      <div class="btnrow"><button class="btn primary" id="upPatch">Installer et relancer</button><button class="btn" id="upLater">Plus tard</button><button class="btn ghost" id="upSkip">Ignorer cette version</button></div>`, m => {
      $('#upPatch', m).onclick = async e => {
        const b = e.currentTarget; b.disabled = true; b.textContent = 'Installation…';
        try { if (P) await closeProject(true); await NATIVE.installPatch(); }
        catch (err) { b.disabled = false; b.textContent = 'Installer et relancer'; toast('Le correctif n’a pas pu être installé : ' + err.message + '. Vous pouvez télécharger la version complète.', 'err', 9000); if (!P) showStart(); }
      };
      $('#upLater', m).onclick = closeModal;
      $('#upSkip', m).onclick = () => { savePref('skip', info.version); closeModal(); };
    });
    return;
  }
  // mise à jour complète : l'application elle-même change, il faut la retélécharger
  openModal(`Glose ${info.version} est disponible`, `
    <div class="upkind full"><span class="upk">Mise à jour complète</span><span>Cette version modifie l’application elle-même : il faut la retélécharger (environ 470 Mo).</span></div>
    <p>Vous utilisez la version ${esc(cur)}${when}.</p>${notes}
    <div class="box small"><b>Installer</b><ol>${win ? '<li>Téléchargez l’archive Windows.</li><li>Quittez Glose, puis extrayez l’archive au même endroit que l’ancienne version en remplaçant le dossier « Glose » (vos raccourcis continuent de fonctionner).</li>' : `<li>Téléchargez l’archive (${i.arch === 'arm64' ? 'Mac Apple Silicon' : 'Mac Intel'}) puis ouvrez-la.</li><li>Quittez Glose et glissez la nouvelle Glose.app dans Applications, en remplaçant l’ancienne.</li>`}<li>Vos projets ne bougent pas : ils sont dans vos dossiers.</li></ol></div>
    <div class="btnrow"><button class="btn primary" id="upGo">Télécharger</button><button class="btn" id="upLater">Plus tard</button><button class="btn ghost" id="upSkip">Ignorer cette version</button></div>`, m => {
    $('#upGo', m).onclick = () => { NATIVE.openExternal(url); closeModal(); toast('Téléchargement lancé dans votre navigateur', '', 5000); };
    $('#upLater', m).onclick = closeModal;
    $('#upSkip', m).onclick = () => { savePref('skip', info.version); closeModal(); };
  });
}
function askUpdateConsent() {
  return new Promise(res => openModal('Mises à jour', `<p>Glose peut vérifier une fois par jour, au démarrage, si une nouvelle version est disponible.</p>
    <p class="small muted">Seule la question « quelle est la dernière version ? » est envoyée à GitHub : aucune donnée de vos projets, aucun identifiant. Réglable à tout moment dans les Réglages.</p>
    <div class="btnrow"><button class="btn primary" id="ucYes">Vérifier automatiquement</button><button class="btn" id="ucNo">Non merci</button></div>`, m => {
    $('#ucYes', m).onclick = () => { savePref('updates', true); closeModal(); res(true); };
    $('#ucNo', m).onclick = () => { savePref('updates', false); closeModal(); res(false); };
  }));
}

/* ---------- nouveautés de la version (3.9.1 : présentation soignée) ----------
   À la première ouverture après une mise à jour : la version, une phrase, les nouveautés principales en cartes (avec un
   bouton qui y mène), les améliorations plus petites, et — si l'on a sauté des versions — ce qu'elles apportaient. */
const NEWS = {
  '4.1.2': { title: 'Retouche', items: ['Marge : l’étiquette d’un code proposé, au survol de sa bande pointillée, n’est plus coupée au bord du paragraphe'] },
  '4.1.1': { title: 'Cinquante couleurs', items: ['Palette des codes : cinquante teintes au lieu de douze, toutes aussi douces et choisies pour se distinguer le plus possible ; le nuancier les range par teinte', 'Dans le nuancier, les teintes déjà prises par un autre code sont estompées (son nom au survol)', 'À l’ouverture d’un projet, les codes qui partageaient une couleur en reçoivent une propre, leurs surlignages avec ; les autres ne bougent pas, les couleurs choisies à la main non plus, et l’original est gardé dans les sauvegardes', 'Premier correctif installé sans retélécharger Glose'] },
  '4.1': { title: 'Correctifs en un clic', lead: 'Désormais, quand une version ne change que l’interface, elle s’installe en quelques secondes, sans retélécharger Glose.', items: ['Mises à jour : un correctif est présenté comme tel (« s’installe en quelques secondes »), une mise à jour complète aussi (« à retélécharger ») ; rien ne s’installe sans votre clic', 'Un correctif n’est accepté que s’il vient du dépôt de Glose et que son empreinte correspond ; le mode d’emploi suit', 'Si un correctif ne démarrait pas, Glose reviendrait de lui-même à la version précédente ; Réglages › Général permet aussi de revenir à l’origine', 'Cette version-ci est une mise à jour complète : c’est elle qui apprend à Glose à installer les correctifs', 'Fenêtre de codage : elle ne sursaute plus au survol d’un code proposé quand elle s’ouvre au-dessus du passage', 'Modifier un paragraphe : un appel de note en exposant (ou un italique) ne s’étend plus à tout le texte saisi ; les passages déjà touchés sont réparés à l’ouverture du projet'] },
  '4.0.2': { title: 'Finitions', items: ['Écrans d’analyse, de recherche, des cas, de méthode et d’export centrés dans une colonne, au lieu d’être collés à gauche', 'Cartes de passage : l’en-tête passe à la ligne au lieu de déborder sur le texte', 'Liste des sources : une icône par indicateur (média, pseudonymisée, non citable, exclue de Claude) ; le filtre d’état retrouve ses marges', 'Inspecteur d’un code : le nuancier tient sur une ligne'] },
  '4.0.1': { title: 'Correctifs', lead: 'L’ouverture des projets est plus sûre, l’affichage plus net et plus rapide.', items: ['Ouvrir un projet depuis l’accueil : « Ouverture de… » pendant le chargement, et un message clair (avec accès aux sauvegardes) si le projet ne peut pas être ouvert — plus jamais un clic sans effet', 'Projets aux données inhabituelles (un code rangé sous lui-même, des couleurs non standard) : ils s’ouvrent normalement', 'Colonne de gauche plus claire et plus nette ; fenêtre plus chaude sous la translucidité de macOS ; surlignages un peu plus présents', 'Longs entretiens : défilement et affichage plus rapides', 'Mode sombre : titres du livre de codes et bouton principal accordés'] },
  '4.0': { title: 'Une nouvelle allure', lead: 'Glose change de visage : plus calme, plus net, fait pour lire et coder des heures. Vos projets et vos codages ne changent pas.',
    cards: [
      { ic: 'lire', t: 'Une page faite pour lire', d: 'Un sérif contemporain, un papier doux, ni blanc ni noir purs. Les horodatages s’effacent, les intervenants ressortent.' },
      { ic: 'verre', t: 'Le verre, là où l’on navigue', d: 'La colonne de gauche et les barres laissent deviner le bureau (macOS, Windows 11). La page et l’inspecteur restent opaques, pour le calme.' },
      { ic: 'palette', t: 'Des couleurs accordées', d: 'Douze teintes de même intensité ; un sous-code prend une nuance de son parent. Vos couleurs ont été converties, l’original est gardé dans les sauvegardes.' },
      { ic: 'surligne', t: 'La légende se range', d: 'Une pastille « N codes » en haut de la source : tous les codes, un seul, ou aucun surligné. Le passage choisi ressort, les autres restent visibles.' },
    ],
    items: ['Fenêtre de codage : « Non citable » et « Mémo » à côté de l’extrait, « Étendre » sur une seule ligne, le code avant son parent', 'Inspecteur : bornes sur une ligne, « Décoder » devient une gomme, à l’écart des actions courantes', 'Propositions dans la marge : une bande en pointillés à côté des bandes de codage (une étiquette « Code ? » en mode étiquettes)', 'Accueil : projets récents avec leurs couleurs et des dates comme « Il y a 3 jours »', 'Icônes redessinées, d’un seul trait ; pluriels exacts partout', 'Mode sombre accordé ; « Réduire la transparence » et « Réduire les animations » sont respectés'] },
  '3.9.1': { title: 'Finitions', lead: 'Quelques détails soignés, pour un outil plus agréable au quotidien.', items: ['Petits boutons plus lisibles, en pastilles, avec un seul style dans toute l’application', 'Près du bas de l’écran, la fenêtre de codage s’ouvre au-dessus de la sélection', 'Les icônes sont bien centrées sur leurs boutons', 'Corriger le texte d’une source n’est plus présenté comme « exceptionnel »', 'Glose devient un logiciel libre, sous licence CeCILL (voir « À propos »)'] },
  '3.9': { title: 'Une assistance qui sait se taire', lead: 'Glose met en avant le bon code — et ne dit rien quand rien ne convient. Tout est calculé sur votre ordinateur.',
    cards: [
      { ic: '◎', t: 'Une mise en avant fiable', d: 'Glose apprend de vos codages : un code n’est « proposé » que s’il est quasi sûr. Sur un vrai projet, 9 fois sur 10 le code du chercheur.', go: { label: 'Fiabilité sur ce projet', when: () => P && typeof iaReady === 'function' && iaReady(), run: () => showSettings('ia') } },
      { kbd: 'Tab', t: 'Tab pour appliquer', d: 'Le code mis en avant s’applique d’une touche. Entrée et les chiffres gardent leur effet.' },
      { ic: '⇄', t: 'Échos entre entretiens', d: 'Le même point, abordé dans un autre entretien : sur le passage codé, et en pointillés dans Analyses › Comparer. À vous de les relier.', go: { label: 'Ouvrir Comparer', when: () => !!P, run: () => { UI.ana = UI.ana || {}; UI.ana.tab = 'cmp'; if (typeof A !== 'undefined' && A.cmp) A.cmp.sub = 'links'; setView('ana'); renderAll(); } } },
      { ic: '⤓', t: 'Bien plus léger', d: '470 Mo à télécharger au lieu de 3 Go : le modèle de rédaction est retiré, et ses 2,9 Go libérés s’il était installé.' },
    ] },
  '3.8': { items: ['Fenêtre de codage : une seule suggestion, le code de votre grille qui convient', '« Parent › Nom » dans la fenêtre de codage crée un code directement sous son parent', 'Locuteurs : un × retire une fausse détection sans toucher au texte', 'Application plus légère (environ 15 % de moins à télécharger) et plus rapide à démarrer'] },
  '3.7': ['Assistance locale bien plus juste : nouveau modèle de langue (bge-m3), choisi et réglé sur de vrais entretiens', 'Fenêtre de codage : un code est mis en avant quand il se détache nettement', 'Recherche : résultats classés par pertinence (mots, sens et occurrences mêlés), ou dans l’ordre du texte, au choix', 'Les titres, lignes de sommaire, fiches d’entretien et noms de locuteurs ne faussent plus les résultats'],
  '3.6': ['Assistance locale : un modèle de langue tourne sur votre ordinateur — aucun texte n’est envoyé, rien n’est codé sans vous', 'Fenêtre de codage : le code qui correspond est mis en avant (« proposé ») ; au survol, le passage qui le justifie.', 'Clic droit › Passages semblables, dans tout le corpus, à coder d’un coup', 'Inspecteur d’un code : passages qui pourraient en relever, passages à revoir, codes qui se recoupent', 'Recherche : les passages proches par le sens, même sans le mot cherché', 'Claude peut aussi chercher par le sens (calcul local, mêmes règles de confidentialité)', 'Un seul interrupteur dans les Réglages pour tout désactiver', 'Réglages refaits : six rubriques, aperçu du texte, et pour chaque réglage s’il vaut sur cet ordinateur ou dans ce projet'],
  '3.5': ['Analyses : une page d’accueil qui présente chaque outil, puis un sélecteur pour passer de l’un à l’autre ; Glose rouvre le dernier utilisé', 'Recherche : résultats regroupés par source, contexte plus large, navigation au clavier (↑ ↓, Espace, Entrée), cocher toute une source d’un coup', 'Cas : un vrai tableau, trié d’un clic sur une colonne, modifiable en lot ; le détail d’un cas s’ouvre à droite', 'Méthode : le livre de codes se lit comme un document et se modifie sur place ; le journal devient une chronologie filtrable ; la fiabilité suit trois étapes', 'Exports : une galerie de sorties, chacune avec sa page', 'Les volets latéraux n’apparaissent que s’ils ont quelque chose à montrer ; la colonne de gauche se replie (⌘\\)', 'Beaucoup plus rapide sur les gros corpus (enregistrement, lexique, codage dans un long entretien)'],
  '3.4': ['Nouveau logo, en léger relief', 'Lecteur audio et vidéo en bas du texte (la vidéo flotte dans un coin, déplaçable) ; le paragraphe en cours de lecture est signalé, et le texte peut suivre la lecture', 'Légende des codes plus lisible : un clic isole un code, avec le nombre de passages', 'Les mémos liés à un passage apparaissent dans la marge : un clic les ouvre, modifiables sur place', 'Analyses : dans la liste des passages, déplacez, ajoutez ou retirez un code au survol, ou plusieurs à la fois', 'Un passage codé sur plusieurs paragraphes garde une barre continue', 'Un clic dans le texte ramène le volet de droite sur la source'],
  '3.3': ['Dossiers pour ranger les sources (une source peut être dans plusieurs) : « Par dossier » en haut de la liste', 'Fiche de l’entretien dans l’inspecteur : durée, mode, consentement, conditions…', 'Renommer une source : double-clic ou F2', 'Analyses › Comparer : correspondances entre passages, tableau par thème, proximité, convergences et silences', 'Relier deux passages : clic droit sur une sélection › Relier à un autre passage', 'Table des enquêtés et pseudonymes (Excel), dans Exports', 'Le clignotement prend la couleur du code ; barres de marge à la hauteur exacte du passage'],
  '3.2': ['Vérification des mises à jour (une fois par jour, réglable)', 'Animations sobres ; elles suivent le réglage « Réduire les animations » de macOS', 'Supprimer un code, un cas, un mémo ou un codage se fait tout de suite, avec « Annuler » dans le message', 'Réglages séparés : vos préférences de lecture (pour tous vos projets) et celles du projet', 'Modèles de projet pour la sociologie, l’histoire, la science politique et le droit', 'Premiers pas guidés dans un nouveau projet', 'Aide › Signaler un problème (e-mail ou GitHub, sans données du projet)', 'Recherche dans le corpus beaucoup plus rapide sur les gros corpus', 'Sécurité renforcée : Glose n’accède qu’aux dossiers que vous avez ouverts'],
};
// les anciennes entrées (simples listes) deviennent { items }
for (const [k, v] of Object.entries(NEWS)) if (Array.isArray(v)) NEWS[k] = { items: v };
const verCmp = (a, b) => { const x = String(a).split('.').map(Number), y = String(b).split('.').map(Number); for (let i = 0; i < 3; i++) { const d = (x[i] || 0) - (y[i] || 0); if (d) return d; } return 0; };
const GI_NEWS = { '⤓': '<path d="M12 4.5v11M7.5 11l4.5 4.5 4.5-4.5M5 19.5h14"/>',
  lire: '<path d="M12 5v16"/><path d="M16 13h2"/><path d="M16 9h2"/><path d="M20.001 19A2 2 0 0 0 22 17V5a2 2 0 0 0-1.999-2L16 3.002A5 5 0 0 0 12 5a5 5 0 0 0-4-2H4a2 2 0 0 0-2 2v12a2 2 0 0 0 1.999 2H8a5 5 0 0 1 4 2 5 5 0 0 1 4-2z"/><path d="M6 13h2"/><path d="M6 9h2"/>',
  verre: '<path d="M12.83 2.18a2 2 0 0 0-1.66 0L2.6 6.08a1 1 0 0 0 0 1.83l8.58 3.91a2 2 0 0 0 1.66 0l8.58-3.9a1 1 0 0 0 0-1.83z"/><path d="M2 12a1 1 0 0 0 .58.91l8.6 3.91a2 2 0 0 0 1.65 0l8.58-3.9A1 1 0 0 0 22 12"/><path d="M2 17a1 1 0 0 0 .58.91l8.6 3.91a2 2 0 0 0 1.65 0l8.58-3.9A1 1 0 0 0 22 17"/>',
  palette: '<path d="M12 22a1 1 0 0 1 0-20 10 9 0 0 1 10 9 5 5 0 0 1-5 5h-2.25a1.75 1.75 0 0 0-1.4 2.8l.3.4a1.75 1.75 0 0 1-1.4 2.8z"/><circle cx="13.5" cy="6.5" r=".6" fill="currentColor"/><circle cx="17.5" cy="10.5" r=".6" fill="currentColor"/><circle cx="6.5" cy="12.5" r=".6" fill="currentColor"/><circle cx="8.5" cy="7.5" r=".6" fill="currentColor"/>',
  surligne: '<path d="m9 11-6 6v3h9l3-3"/><path d="m22 12-4.6 4.6a2 2 0 0 1-2.8 0l-5.2-5.2a2 2 0 0 1 0-2.8L14 4"/>' };
const newsIcon = ch => GI_NEWS[ch] ? `<svg class="gi" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${GI_NEWS[ch]}</svg>` : gi(ch);
function whatsNew() {
  const lastR = localStorage.getItem('glose:lastRelease'), lastV = localStorage.getItem('glose:lastVersion');
  localStorage.setItem('glose:lastVersion', APP_VERSION); localStorage.setItem('glose:lastRelease', APP_RELEASE);
  if (!lastR && !lastV) return false;                                   // première ouverture : la visite guidée s'en charge
  const from = lastR || (lastV === APP_VERSION ? APP_VERSION + '.0' : lastV);
  const vs = Object.keys(NEWS).filter(v => verCmp(v, from) > 0 && verCmp(v, APP_RELEASE) <= 0).sort((a, b) => -verCmp(a, b));
  if (!vs.length) return false;
  showNews(vs);
  return true;
}
function showNews(vs) {
  // la version qui porte la présentation : la plus récente qui a des cartes, sinon la plus récente
  const hero = vs.find(v => NEWS[v].cards) || vs[0]; const H = NEWS[hero];
  const newer = vs.filter(v => verCmp(v, hero) > 0), older = vs.filter(v => verCmp(v, hero) < 0);
  const shown = vs[0];
  const cards = (H.cards || []).map((c, i) => `<div class="nw-card" style="--i:${i}"><div class="nw-ic">${c.kbd ? `<kbd>${esc(c.kbd)}</kbd>` : newsIcon(c.ic)}</div><h4>${esc(c.t)}</h4><p>${esc(c.d)}</p>${c.go && (!c.go.when || c.go.when()) ? `<button class="lnk" data-nwgo="${i}">${esc(c.go.label)} ›</button>` : ''}</div>`).join('');
  const list = items => `<ul class="nw-list">${items.map(x => `<li>${gi('✓')}<span>${esc(x)}</span></li>`).join('')}</ul>`;
  const html = `<div class="nw">
    <div class="nw-hero"><div class="nw-kicker">Nouveautés</div><div class="nw-title"><span class="nw-brand">Glose<span>.</span></span> <b>${esc(shown)}</b></div>${H.title ? `<div class="nw-sub">${esc(H.title)}</div>` : ''}${H.lead ? `<p class="nw-lead">${esc(H.lead)}</p>` : ''}</div>
    ${cards ? `<div class="nw-cards">${cards}</div>` : ''}
    ${!H.cards && H.items ? `<div class="nw-sec">${list(H.items)}</div>` : ''}
    ${H.cards && H.items ? `<div class="nw-sec"><h5>Aussi dans la ${esc(hero)}</h5>${list(H.items)}</div>` : ''}
    ${newer.map(v => `<div class="nw-sec"><h5>Et dans la ${esc(v)}${NEWS[v].title ? ' · ' + esc(NEWS[v].title.toLowerCase()) : ''}</h5>${list(NEWS[v].items || [])}</div>`).join('')}
    ${older.length ? `<details class="nw-sec nw-past"><summary>Depuis votre dernière ouverture, ${older.length > 1 ? `les versions ${esc(older[older.length - 1])} à ${esc(older[0])} ont` : `la version ${esc(older[0])} a`} aussi apporté…</summary>${older.map(v => `<h5>${esc(v)}${NEWS[v].title ? ' · ' + esc(NEWS[v].title) : ''}</h5>${list([...(NEWS[v].cards || []).map(c => c.t + ' — ' + c.d), ...(NEWS[v].items || [])])}`).join('')}</details>` : ''}
    <div class="nw-foot">${NATIVE ? '<button class="lnk txt" data-act="manual">Tout le détail dans le mode d’emploi</button>' : '<span class="muted small">Tout le détail dans le mode d’emploi.</span>'}<button class="btn primary" data-mclose>Continuer</button></div>
  </div>`;
  openModal(`Nouveautés de Glose ${shown}`, html, M => {
    M.querySelector('.mbox').classList.add('news');
    $$('[data-nwgo]', M).forEach(b => b.onclick = () => { const c = H.cards[+b.dataset.nwgo]; closeModal(); c.go.run(); });
    setTimeout(() => M.querySelector('.nw-foot .btn.primary')?.focus(), 50);
  });
}
/* n'ouvre une fenêtre d'information que si aucune autre n'est affichée (sinon elle la remplacerait) */
const busyUI = () => ['#modal', '#dlg', '#palette'].some(s => $(s)?.style.display === 'flex') || !['', 'none'].includes($('#tour')?.style.display || '');
async function startup32(tries = 0) {
  if (busyUI()) { if (tries < 60) setTimeout(() => startup32(tries + 1), 2000); return; }
  if (whatsNew()) return;
  if (!NATIVE) return;
  if (prefs().updates === undefined) { if (localStorage.getItem('glose:toured') || localStorage.getItem('glose:recent')) { if (await askUpdateConsent()) checkUpdates(); } return; }
  checkUpdates();
}
/* arbre des codes : les nœuds qui apparaissent (sous-codes dépliés, nouveau code) glissent en place */
{ const rl = renderLeft; let prev = null; renderLeft = function () {
  const r = rl.apply(this, arguments);
  const now = new Set($$('#left .cnode').map(n => n.dataset.code));
  if (prev && prev.size) { const fresh = $$('#left .cnode').filter(n => !prev.has(n.dataset.code)); if (fresh.length && fresh.length <= 60) fresh.forEach((n, i) => { n.style.animationDelay = Math.min(i * 12, 120) + 'ms'; n.classList.add('enter'); }); }
  prev = P ? now : null; return r;
}; }
