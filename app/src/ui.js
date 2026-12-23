/* Glose — © Enzo Jadot. Logiciel libre sous licence CeCILL v2.1 (voir LICENCE à la racine du dépôt). */
/* ===================== Composants d'interface ===================== */

/* ---------- boîtes de dialogue (remplacent prompt/confirm) ---------- */
function dialog({ title, message = '', input = null, ok = 'OK', cancel = 'Annuler', danger = false, choices = null }) {
  return new Promise(res => {
    const D = $('#dlg');
    D.innerHTML = `<div class="dbox" role="dialog" aria-modal="true" aria-label="${esc(title)}">
      <h2>${esc(title)}</h2>${message ? `<p>${esc(message).replace(/\n/g, '<br>')}</p>` : ''}
      ${input ? `<input id="dlgIn" value="${esc(input.value || '')}" placeholder="${esc(input.placeholder || '')}">` : ''}
      ${choices ? `<div class="dchoices">${choices.map((c, i) => `<button class="btn${i === 0 ? ' primary' : ''}" data-dc="${i}">${esc(c)}</button>`).join('')}</div>` : ''}
      <div class="dbtns">${cancel ? `<button class="btn" data-dx>${esc(cancel)}</button>` : ''}${choices ? '' : `<button class="btn ${danger ? 'dangerfill' : 'primary'}" data-dok>${esc(ok)}</button>`}</div></div>`;
    D.style.display = 'flex';
    const prevFocus = document.activeElement;
    const done = v => { D.style.display = 'none'; D.innerHTML = ''; document.removeEventListener('keydown', key, true); prevFocus?.focus?.(); res(v); };
    const okv = () => input ? ($('#dlgIn').value.trim() || null) : true;
    const key = e => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); done(input || choices ? null : false); } if (e.key === 'Enter' && !choices && !document.activeElement?.closest('#dlg [data-dx]')) { e.preventDefault(); e.stopPropagation(); done(okv()); } };
    document.addEventListener('keydown', key, true);
    D.onclick = e => {
      if (e.target === D) done(input || choices ? null : false);
      if (e.target.closest('[data-dx]')) done(input || choices ? null : false);
      if (e.target.closest('[data-dok]')) done(okv());
      const c = e.target.closest('[data-dc]'); if (c) done(+c.dataset.dc);
    };
    setTimeout(() => { const i = $('#dlgIn'); if (i) { i.focus(); i.select(); } else $('#dlg [data-dok], #dlg [data-dc]')?.focus(); }, 20);
  });
}
const askText = (title, value = '', message = '', placeholder = '') => dialog({ title, message, input: { value, placeholder } });
const askConfirm = (title, message, o = {}) => dialog({ title, message, ok: o.ok || 'Confirmer', danger: o.danger });
const askChoice = (title, message, choices) => dialog({ title, message, choices });

/* ---------- historique de navigation ---------- */
const HIST = { back: [], fwd: [], lock: false };
function navState() {
  const sc = $('#docscroll') || $('.pane');
  return { view: UI.view, docId: UI.docId, docId2: UI.docId2, insp: UI.insp ? JSON.parse(JSON.stringify(UI.insp)) : null, scroll: sc ? sc.scrollTop : 0, ana: A.tab, mtab: UI.method.tab };
}
function navPush() { if (HIST.lock || !P) return; HIST.back.push(navState()); if (HIST.back.length > 80) HIST.back.shift(); HIST.fwd = []; renderNavBtns(); }
function navRestore(s) {
  HIST.lock = true;
  Object.assign(UI, { view: s.view, docId: s.docId, docId2: s.docId2, insp: s.insp }); A.tab = s.ana; UI.method.tab = s.mtab;
  if (s.view === 'code' && s.docId) UI._scrollKeep = { doc: s.docId, top: s.scroll };
  renderAll();
  if (s.view !== 'code') { const p = $('.pane'); if (p) p.scrollTop = s.scroll; }
  HIST.lock = false; renderNavBtns();
}
function navBack() { if (!HIST.back.length) return; HIST.fwd.push(navState()); navRestore(HIST.back.pop()); }
function navFwd() { if (!HIST.fwd.length) return; HIST.back.push(navState()); navRestore(HIST.fwd.pop()); }
function renderNavBtns() { const b = $('#navBack'), f = $('#navFwd'); if (b) b.disabled = !HIST.back.length; if (f) f.disabled = !HIST.fwd.length; }

/* ---------- palette de commandes ---------- */
function openPalette() {
  if (!P) return;
  const items = [];
  const V = { code: 'Codage', search: 'Recherche', ana: 'Analyses', cases: 'Cas', method: 'Méthode', export: 'Exports' };
  for (const [k, l] of Object.entries(V)) items.push({ t: 'Aller à', l, run: () => { navPush(); UI.view = k; renderAll(); } });
  for (const d of P.documents) items.push({ t: 'Source', l: d.name, run: () => openDoc(d.id) });
  for (const { code } of codesInTreeOrder()) items.push({ t: 'Code', l: codePath(code.id), col: code.color, run: () => { navPush(); UI.codeId = code.id; UI.leftTab = 'codes'; UI.insp = { type: 'code', id: code.id }; renderLeft(); renderInspector(); showInspector(); } });
  for (const k of P.cases.items) items.push({ t: 'Cas', l: k.name, run: () => { navPush(); UI.caseId = k.id; UI.leftTab = 'cases'; UI.insp = { type: 'case', id: k.id }; renderLeft(); renderInspector(); showInspector(); } });
  for (const m of P.memos) items.push({ t: 'Mémo', l: m.title, run: () => { UI.insp = { type: 'memo', id: m.id }; renderLeft(); renderInspector(); showInspector(); } });
  const acts = [['Importer des sources…', 'import'], ['Nouveau code…', 'newcode'], ['Nouveau cas…', 'newcase'], ['Nouveau mémo', 'newmemo'], ['Réglages…', 'settings'], ['Aide et raccourcis', 'help'], ['Sauvegardes…', 'backups'], ...(copyAvail() ? [['Sauvegarder une copie vers…', 'copyOut']] : []), ['Masquer / afficher l’inspecteur', 'toggleinsp'], ['Replier / déplier la colonne de gauche', 'toggleleft'], ['Comparer avec une autre source…', 'split'], ['Rechercher dans la source…', 'findDoc'], ['Citer la sélection…', 'cite'], ['Texte justifié (activer / désactiver)', 'justify'], ['Marquer la source comme traitée', 'toggleDone'], ['Attribuer les tours de parole…', 'speakers'], ['Claude : activer / désactiver', 'aiToggle'], ['Claude : suggestions', 'aiSuggestions'], ['Claude : ce que Claude peut voir', 'aiPreview'], ['Supprimer le projet…', 'deleteProject'], ['Renommer la source…', 'renamedoc'], ['Nouveau dossier…', 'newfolder'], ['Comparer les entretiens', 'compare'], ['Table des enquêtés et pseudonymes (.xlsx)…', 'pseudotable']];
  for (const [l, a] of acts) items.push({ t: 'Action', l, run: () => doAct(a) });
  const M = $('#palette');
  M.innerHTML = `<div class="pbox"><input id="palq" placeholder="Aller à une source, un code, un cas, un mémo, une action…" autocomplete="off"><div id="pallist"></div><div class="pfoot"><kbd>↑</kbd><kbd>↓</kbd> naviguer · <kbd>↵</kbd> ouvrir · <kbd>Échap</kbd> fermer</div></div>`;
  M.style.display = 'flex';
  let hi = 0, shown = [];
  const score = (q, s) => { const a = norm(s), b = norm(q); if (!b) return 1; const i = a.indexOf(b); if (i >= 0) return 100 - i; let j = 0; for (const ch of a) if (ch === b[j]) j++; return j === b.length ? 10 : 0; };
  const render = () => {
    const q = $('#palq').value.trim();
    shown = items.map(it => ({ it, s: score(q, it.l) })).filter(x => x.s > 0).sort((a, b) => b.s - a.s).slice(0, 40).map(x => x.it);
    hi = Math.min(hi, Math.max(0, shown.length - 1));
    $('#pallist').innerHTML = shown.map((it, i) => `<div class="pli${i === hi ? ' hi' : ''}" data-pi="${i}"><span class="pt">${it.t}</span>${it.col ? `<i style="background:${it.col}"></i>` : ''}<span>${esc(it.l)}</span></div>`).join('') || '<div class="pli muted">Aucun résultat</div>';
    $('.pli.hi')?.scrollIntoView({ block: 'nearest' });
  };
  const close = () => { M.style.display = 'none'; M.innerHTML = ''; };
  const run = i => { const it = shown[i]; close(); if (it) it.run(); };
  $('#palq').oninput = () => { hi = 0; render(); };
  $('#palq').onkeydown = e => {
    if (e.key === 'ArrowDown') { hi = Math.min(shown.length - 1, hi + 1); render(); e.preventDefault(); }
    if (e.key === 'ArrowUp') { hi = Math.max(0, hi - 1); render(); e.preventDefault(); }
    if (e.key === 'Enter') { run(hi); e.preventDefault(); }
    if (e.key === 'Escape') { close(); e.stopPropagation(); }
  };
  M.onclick = e => { if (e.target === M) close(); const p = e.target.closest('[data-pi]'); if (p) run(+p.dataset.pi); };
  render(); $('#palq').focus();
}

/* ---------- inspecteur contextuel ---------- */
const INSP_DEFAULT = { code: true, search: true, ana: true, cases: true, method: false, export: false };
function inspPref() { try { return JSON.parse(localStorage.getItem('glose:insp') || 'null') || INSP_DEFAULT; } catch { return INSP_DEFAULT; } }
function applyInspVisibility() {
  const v = UI.view;
  document.body.classList.toggle('noinsp', !inspShownFor(v));
  document.body.classList.toggle('noleft', !leftPref()[v]);
  $$('[data-act="toggleleft"]').forEach(b => b.classList.toggle('on', !!leftPref()[v]));
  $$('[data-act="toggleinsp"]').forEach(b => b.classList.toggle('on', inspShownFor(v)));
}
/* panneaux : on n'anime qu'après le premier affichage, et la colonne ne s'anime pas sur une très longue source (le texte se recomposerait à chaque image) */
{ const ap = applyInspVisibility; applyInspVisibility = function () {
  const b = document.body, d = UI.view === 'code' && UI.docId ? docById(UI.docId) : null;
  b.classList.toggle('bigdoc', (d ? paras(d).length : 0) + (UI.docId2 && d ? paras(docById(UI.docId2) || d).length : 0) > 400);
  const r = ap.apply(this, arguments); if (!b.classList.contains('panes')) requestAnimationFrame(() => requestAnimationFrame(() => b.classList.add('panes'))); return r; }; }
function toggleInspector() { const p = { ...inspPref() }; p[UI.view] = !p[UI.view]; localStorage.setItem('glose:insp', JSON.stringify(p)); applyInspVisibility(); }
function showInspector() { if (document.body.classList.contains('noinsp')) { const p = { ...inspPref() }; p[UI.view] = true; localStorage.setItem('glose:insp', JSON.stringify(p)); applyInspVisibility(); } }

/* ---------- sections repliables de l'inspecteur ---------- */
function foldState() { try { return new Set(JSON.parse(localStorage.getItem('glose:fold') || '[]')); } catch { return new Set(); } }
function applyFolds(root) {
  const f = foldState();
  $$('.isec[data-fold]', root).forEach(s => { s.classList.toggle('folded', f.has(s.dataset.fold)); });
}
document.addEventListener('click', e => {
  const h = e.target.closest('.isec[data-fold] > h4'); if (!h || e.target.closest('button, a, select, input')) return;
  const s = h.parentElement; const f = foldState(); const k = s.dataset.fold;
  f.has(k) ? f.delete(k) : f.add(k); localStorage.setItem('glose:fold', JSON.stringify([...f])); plier(s, 'folded', f.has(k));
}, true);

/* ---------- thème ---------- */
function applyTheme() {
  const t = localStorage.getItem('glose:theme') || 'auto';
  const dark = t === 'dark' || (t === 'auto' && matchMedia('(prefers-color-scheme: dark)').matches);
  document.documentElement.classList.toggle('dark', dark);
}
matchMedia('(prefers-color-scheme: dark)').addEventListener?.('change', applyTheme);
applyTheme();

/* ---------- visite guidée ---------- */
const TOUR = [
  ['#left .lsec.docs', 'Vos sources', 'Importez entretiens, archives et notes avec ＋. Le chiffre indique le nombre de passages codés.'],
  ['#center', 'Coder', 'Sélectionnez un passage : une fenêtre propose vos codes. Les touches 1 à 9 appliquent vos codes favoris (★), R répète le dernier code.'],
  ['#left .lsec.codes', 'Codes, cas et mémos', 'Glissez un code sur un autre pour l’y ranger, ou glissez un passage sélectionné sur un code pour le coder.'],
  ['#nav', 'Six espaces', 'Recherche, Analyses (matrices, réseau, frise…), Cas, Méthode (livre de codes, journal, fiabilité) et Exports.'],
  ['.projet', 'Tout est enregistré', 'En continu, avec copies de secours et sauvegardes horodatées : le menu à côté du nom les montre. Un G rouge apparaît en haut à droite si un enregistrement n’a pas pu se faire. ' + MOD + 'P ouvre la palette pour aller n’importe où.'],
];
function startTour(i = 0) {
  const T = $('#tour'); if (i >= TOUR.length) { T.style.display = 'none'; localStorage.setItem('glose:toured', '1'); return; }
  const [sel, title, text] = TOUR[i]; const el = $(sel); if (!el) return startTour(i + 1);
  const r = el.getBoundingClientRect();
  T.style.display = 'block';
  T.innerHTML = `<div class="tmask" style="left:${r.left - 4}px;top:${r.top - 4}px;width:${r.width + 8}px;height:${r.height + 8}px"></div>
    <div class="tbub" style="left:${Math.min(window.innerWidth - 340, Math.max(12, r.left + 20))}px;top:${Math.min(window.innerHeight - 170, r.top + Math.min(r.height, 160) + 12)}px">
      <span class="muted small">${i + 1} / ${TOUR.length}</span><h3>${title}</h3><p>${text}</p>
      <div class="btnrow"><button class="btn sm" data-tskip>Passer</button><button class="btn primary sm" data-tnext>${i === TOUR.length - 1 ? 'Terminer' : 'Suivant'}</button></div></div>`;
  T.onclick = e => { if (e.target.closest('[data-tnext]')) startTour(i + 1); if (e.target.closest('[data-tskip]')) startTour(TOUR.length); };
  document.addEventListener('keydown', function esc(e) { if (e.key === 'Escape' && T.style.display === 'block') { e.stopPropagation(); document.removeEventListener('keydown', esc, true); startTour(TOUR.length); } }, true);
}

/* ===== Glose 3.5 — disposition contextuelle des volets (ancienne couche v36) ===== */
// icône au trait, partagée par les onglets
const SV = d => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;

/* ---------- 1. Disposition : volets contextuels hors codage ---------- */
const VIEW_INSP = { search: ['list', 'code', 'refs', 'memo', 'case', 'xlink'], ana: ['list', 'code', 'refs', 'memo', 'case', 'xlink'], cases: ['case', 'list', 'code', 'refs'], method: ['code', 'memo', 'list', 'refs'], export: ['list'] };
const LEFT_DEFAULT = { code: true, search: true, ana: false, cases: false, method: false, export: false };
UI.inspForce = {};
function leftPref() { try { return { ...LEFT_DEFAULT, ...JSON.parse(localStorage.getItem('glose:left') || '{}') }; } catch { return { ...LEFT_DEFAULT }; } }
function inspShownFor(v) {
  if (v === 'code') return !!inspPref().code;
  if (UI.inspForce[v] != null) return UI.inspForce[v];
  return !!(UI.insp && (VIEW_INSP[v] || []).includes(UI.insp.type));
}
{ const si = showInspector; showInspector = function () { if (UI.view === 'code') return si.apply(this, arguments); UI.inspForce[UI.view] = null; if (!inspShownFor(UI.view)) UI.inspForce[UI.view] = true; applyInspVisibility(); }; }
{ const ti = toggleInspector; toggleInspector = function () { if (UI.view === 'code') { ti.apply(this, arguments); applyInspVisibility(); return; } UI.inspForce[UI.view] = !inspShownFor(UI.view); applyInspVisibility(); if (inspShownFor(UI.view)) renderInspector(); }; }
function toggleLeft() { const p = leftPref(); p[UI.view] = !p[UI.view]; localStorage.setItem('glose:left', JSON.stringify(p)); applyInspVisibility(); }
UI.inspKey = {};
{ const ri = renderInspector; renderInspector = function () {
  const r = ri.apply(this, arguments);
  if (UI.view !== 'code') { const v = UI.view, k = UI.insp ? UI.insp.type + ':' + UI.insp.id : ''; if (k !== UI.inspKey[v]) { UI.inspKey[v] = k; if (k) UI.inspForce[v] = null; } addInspClose(); }
  applyInspVisibility(); return r; }; }
function addInspClose() {
  const R = $('#right'); if (!R || $('.inspx', R)) return;
  const b = document.createElement('button'); b.className = 'inspx mb-btn'; b.title = 'Fermer le volet'; b.setAttribute('aria-label', 'Fermer le volet');
  b.innerHTML = SV('<path d="M6.5 6.5l11 11M17.5 6.5l-11 11"/>');
  b.onclick = () => { UI.inspForce[UI.view] = false; applyInspVisibility(); };
  R.prepend(b);
}
{ const sv = setView; setView = function (v) { const r = sv.apply(this, arguments); applyInspVisibility(); return r; }; }
document.addEventListener('click', e => { const b = e.target.closest('[data-act="toggleleft"]'); if (b) { e.stopPropagation(); toggleLeft(); } }, true);
document.addEventListener('keydown', e => { if ((e.metaKey || e.ctrlKey) && e.key === '\\' && P) { e.preventDefault(); toggleLeft(); } });
