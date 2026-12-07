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
    P ? `Projet ouvert : ${P.documents.length} source(s), ${P.codes.length} code(s), ${P.refs.length} passage(s) — aucun contenu transmis` : 'Aucun projet ouvert',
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
  openModal(`Glose ${info.version} est disponible`, `
    <p>Vous utilisez la version ${esc(cur)}${info.date ? ` · nouvelle version publiée le ${esc(new Date(info.date).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' }))}` : ''}.</p>
    ${info.notes?.length ? `<h4>Nouveautés</h4><ul class="small">${info.notes.map(n => `<li>${esc(n)}</li>`).join('')}</ul>` : ''}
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

/* ---------- nouveautés de la version ---------- */
const WHATSNEW = {
  '3.9': ['Assistance plus fiable : Glose apprend de vos codages et ne met un code en avant que s’il est quasi sûr (sur un vrai projet, 9 fois sur 10 le code choisi par le chercheur) ; sinon « peut-être », ou rien', 'Tab applique le code mis en avant', 'Échos entre entretiens : sur un passage codé, le même point abordé dans un autre entretien ; dans Analyses › Comparer, en pointillés. À vous de les relier (confirme, contredit, précise…)', 'Le modèle de rédaction est retiré : s’il avait été téléchargé, ses 2,9 Go sont libérés', 'Réglages : la fiabilité de la mise en avant, mesurée sur votre projet'],
  '3.8': ['Fenêtre de codage : une seule suggestion, le code de votre grille qui convient, ou un nom de nouveau code', 'Les noms de nouveaux codes sont rédigés sur l’ordinateur par un petit modèle de langue, dans le style de votre grille', '« Parent › Nom » dans la fenêtre de codage crée un code directement sous son parent', 'Locuteurs : un × retire une fausse détection sans toucher au texte', 'Application plus légère (environ 15 % de moins à télécharger) et plus rapide à démarrer', 'L’assistance télécharge une fois son nouveau modèle de rédaction (environ 2,6 Go, d’office sur les ordinateurs d’au moins 12 Go de mémoire, à la demande en dessous) ; le reste est repris tel quel'],
  '3.7': ['Assistance locale bien plus juste : nouveau modèle de langue (bge-m3), choisi et réglé sur de vrais entretiens', 'Fenêtre de codage : un code est mis en avant quand il se détache nettement ; sinon, trois pistes, plus discrètes', 'Recherche : résultats classés par pertinence (mots, sens et occurrences mêlés), ou dans l’ordre du texte, au choix', 'Les titres, lignes de sommaire, fiches d’entretien et noms de locuteurs ne faussent plus les résultats', 'Le modèle se télécharge à nouveau une fois (environ 470 Mo) ; l’analyse des projets est refaite d’elle-même'],
  '3.6': ['Assistance locale : un modèle de langue tourne sur votre ordinateur — aucun texte n’est envoyé, rien n’est codé sans vous', 'Fenêtre de codage : le code qui correspond est mis en avant (« proposé ») ; au survol, le passage qui le justifie. Si rien ne correspond, un nom de nouveau code est suggéré', 'Clic droit › Passages semblables, dans tout le corpus, à coder d’un coup', 'Inspecteur d’un code : passages qui pourraient en relever, passages à revoir, codes qui se recoupent', 'Recherche : les passages proches par le sens, même sans le mot cherché', 'Claude peut aussi chercher par le sens (calcul local, mêmes règles de confidentialité)', 'Un seul interrupteur dans les Réglages pour tout désactiver', 'Réglages refaits : six rubriques, aperçu du texte, et pour chaque réglage s’il vaut sur cet ordinateur ou dans ce projet'],
  '3.5': ['Analyses : une page d’accueil qui présente chaque outil, puis un sélecteur pour passer de l’un à l’autre ; Glose rouvre le dernier utilisé', 'Recherche : résultats regroupés par source, contexte plus large, navigation au clavier (↑ ↓, Espace, Entrée), cocher toute une source d’un coup', 'Cas : un vrai tableau, trié d’un clic sur une colonne, modifiable en lot ; le détail d’un cas s’ouvre à droite', 'Méthode : le livre de codes se lit comme un document et se modifie sur place ; le journal devient une chronologie filtrable ; la fiabilité suit trois étapes', 'Exports : une galerie de sorties, chacune avec sa page', 'Les volets latéraux n’apparaissent que s’ils ont quelque chose à montrer ; la colonne de gauche se replie (⌘\\)', 'Beaucoup plus rapide sur les gros corpus (enregistrement, lexique, codage dans un long entretien)'],
  '3.4': ['Nouveau logo, en léger relief', 'Lecteur audio et vidéo en bas du texte (la vidéo flotte dans un coin, déplaçable) ; le paragraphe en cours de lecture est signalé, et le texte peut suivre la lecture', 'Légende des codes plus lisible : un clic isole un code, avec le nombre de passages', 'Les mémos liés à un passage apparaissent dans la marge : un clic les ouvre, modifiables sur place', 'Analyses : dans la liste des passages, déplacez, ajoutez ou retirez un code au survol, ou plusieurs à la fois', 'Un passage codé sur plusieurs paragraphes garde une barre continue', 'Un clic dans le texte ramène le volet de droite sur la source'],
  '3.3': ['Dossiers pour ranger les sources (une source peut être dans plusieurs) : « Par dossier » en haut de la liste', 'Fiche de l’entretien dans l’inspecteur : durée, mode, consentement, conditions…', 'Renommer une source : double-clic ou F2', 'Analyses › Comparer : correspondances entre passages, tableau par thème, proximité, convergences et silences', 'Relier deux passages : clic droit sur une sélection › Relier à un autre passage', 'Table des enquêtés et pseudonymes (Excel), dans Exports', 'Le clignotement prend la couleur du code ; barres de marge à la hauteur exacte du passage'],
  '3.2': ['Vérification des mises à jour (une fois par jour, réglable)', 'Animations sobres ; elles suivent le réglage « Réduire les animations » de macOS', 'Supprimer un code, un cas, un mémo ou un codage se fait tout de suite, avec « Annuler » dans le message', 'Réglages séparés : vos préférences de lecture (pour tous vos projets) et celles du projet', 'Modèles de projet pour la sociologie, l’histoire, la science politique et le droit', 'Premiers pas guidés dans un nouveau projet', 'Aide › Signaler un problème (e-mail ou GitHub, sans données du projet)', 'Recherche dans le corpus beaucoup plus rapide sur les gros corpus', 'Sécurité renforcée : Glose n’accède qu’aux dossiers que vous avez ouverts'],
};
function whatsNew() {
  const last = localStorage.getItem('glose:lastVersion'); localStorage.setItem('glose:lastVersion', APP_VERSION);
  if (!last || last === APP_VERSION || !WHATSNEW[APP_VERSION]) return false;
  openModal(`Nouveautés de Glose ${APP_VERSION}`, `<ul>${WHATSNEW[APP_VERSION].map(x => `<li>${esc(x)}</li>`).join('')}</ul><p class="small muted">Le détail est dans le mode d’emploi (menu Aide).</p><div class="btnrow"><button class="btn primary" data-mclose>Continuer</button></div>`);
  return true;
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
