/* Glose — © Enzo Jadot. Logiciel libre sous licence CeCILL v2.1 (voir LICENCE à la racine du dépôt). */
/* =====================================================================
   Glose 3.5 — onglets repensés : disposition contextuelle, accueil des
   analyses, recherche, cas, méthode, exports.
   ===================================================================== */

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

/* ---------- 2. Analyses : accueil en cartes, sélecteur d'outils ---------- */
const ANA_INFO = {
  matrix: { t: 'Matrice', d: 'Codes croisés avec les sources, dossiers, attributs ou cas : où chaque thème pèse.', ico: '<rect x="3.5" y="4" width="17" height="16" rx="2"/><path d="M3.5 9h17M3.5 14.5h17M9 4v16M14.5 4v16"/><rect x="9.6" y="9.6" width="4.3" height="4.3" fill="currentColor" stroke="none" opacity=".45"/>' },
  cooc: { t: 'Co-occurrences', d: 'Les codes qui vont ensemble dans un même passage, paragraphe ou tour de parole.', ico: '<path d="M4 4h16v16H4z"/><path d="M4 20L20 4" opacity=".35"/><rect x="11" y="5" width="4" height="4" fill="currentColor" stroke="none" opacity=".5"/><rect x="15.5" y="9.5" width="3.5" height="3.5" fill="currentColor" stroke="none" opacity=".3"/>' },
  net: { t: 'Réseau', d: 'La carte des codes et de leurs liens, à réorganiser à la main.', ico: '<circle cx="6" cy="7" r="2.4"/><circle cx="17.5" cy="6" r="2"/><circle cx="12" cy="17" r="2.8"/><path d="M8 8.3l2.8 6.4M15.9 7.4l-2.7 7.3M8.4 6.7l7.1-.6"/>' },
  query: { t: 'Requête', d: 'Combiner des codes : « Sanction ET Réaction SAUF Humour », par paragraphe ou par source.', ico: '<circle cx="9.5" cy="12" r="5.5"/><circle cx="14.5" cy="12" r="5.5"/><path d="M12 7.3a5.5 5.5 0 0 1 0 9.4a5.5 5.5 0 0 1 0-9.4z" fill="currentColor" stroke="none" opacity=".4"/>' },
  time: { t: 'Frise', d: 'Les thèmes au fil du temps, par période et avec vos événements repères.', ico: '<path d="M3.5 17h17"/><path d="M6 17v-3M10 17V9M14 17v-6M18 17V7" stroke-width="2.6"/><path d="M10 5.5l1.5-1.5 1.5 1.5" opacity=".5"/>' },
  lex: { t: 'Lexique', d: 'Les mots les plus employés, dans tout le corpus ou dans les passages d’un code.', ico: '<path d="M4 6h12M4 10h9M4 14h14M4 18h6" stroke-width="2.2"/>' },
  cmp: { t: 'Comparer', d: 'Correspondances entre passages, tableau par thème, proximité, convergences et silences.', ico: '<rect x="3.5" y="5" width="7" height="14" rx="1.5"/><rect x="13.5" y="5" width="7" height="14" rx="1.5"/><path d="M8.5 12h7M13.5 10l2 2-2 2" opacity=".6"/>' },
  frame: { t: 'Synthèse', d: 'Résumer, pour chaque source, ce qui relève de chaque thème (framework matrix).', ico: '<rect x="3.5" y="4" width="17" height="16" rx="2"/><path d="M3.5 9h17M9 4v16"/><path d="M11.5 12.5h6M11.5 15.5h4" opacity=".6"/>' },
};
const ANA_GROUPS = [['Croiser', 'Faire se rencontrer codes, sources et cas', ['matrix', 'cooc', 'net', 'query']], ['Situer', 'Placer dans le temps, mesurer les mots', ['time', 'lex']], ['Comparer et synthétiser', 'Mettre les entretiens face à face', ['cmp', 'frame']]];
const anaIco = k => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ANA_INFO[k].ico}</svg>`;
if (!A.tab || A.tab === 'matrix') A.tab = localStorage.getItem('glose:anaLast') || 'home';
{
  const ra = renderAnalyses;
  renderAnalyses = function () {
    const C = $('#center');
    if (A.tab === 'home' || !ANA_INFO[A.tab]) { A.tab = 'home'; return renderAnaHome(C); }
    try { localStorage.setItem('glose:anaLast', A.tab); } catch { }
    ra.apply(this, arguments);
    const head = $('.panehead', C); if (!head) return;
    head.className = 'panehead anahead';
    head.innerHTML = `<button class="crumb" data-atab="home" title="Toutes les analyses">${SV('<rect x="4" y="4" width="7" height="7" rx="1.5"/><rect x="13" y="4" width="7" height="7" rx="1.5"/><rect x="4" y="13" width="7" height="7" rx="1.5"/><rect x="13" y="13" width="7" height="7" rx="1.5"/>')}<span>Analyses</span></button>
      <span class="crsep">›</span><h1>${ANA_INFO[A.tab].t}</h1>
      <div class="toolsw" role="tablist" aria-label="Outils d’analyse">${ANA_GROUPS.map(([, , ks]) => ks.map(k => `<button role="tab" aria-selected="${A.tab === k}" data-atab="${k}" class="${A.tab === k ? 'on' : ''}" title="${esc(ANA_INFO[k].t)} — ${esc(ANA_INFO[k].d)}">${anaIco(k)}<span>${ANA_INFO[k].t}</span></button>`).join('')).join('<i class="tsep"></i>')}</div>`;
    $$('[data-atab]', head).forEach(b => b.onclick = () => { A.tab = b.dataset.atab; A.sel = null; renderAnalyses(); });
    const desc = document.createElement('p'); desc.className = 'anadesc'; desc.textContent = ANA_INFO[A.tab].d; head.after(desc);
  };
}
function renderAnaHome(C) {
  const last = localStorage.getItem('glose:anaLast');
  const nref = P.refs.filter(r => !r.orphan).length;
  C.innerHTML = `<div class="pane anahome"><div class="pcenter">
    <div class="panehead"><h1>Analyses</h1></div>
    <p class="anadesc">${pl(P.documents.length, 'source(s)')} · ${pl(P.codes.length, 'code(s)')} · ${pl(nref, 'passage(s) codé(s)')}. Choisissez un outil ; Glose rouvrira le dernier utilisé.</p>
    ${!nref ? '<div class="empty">' + SV('<path d="M4 19V5M4 19h16"/><path d="M8 15l3-4 3 2 4-6"/>') + '<h3>Rien à analyser pour l’instant</h3><p>Codez quelques passages dans l’onglet Codage : les analyses se rempliront d’elles-mêmes.</p></div>' : ''}
    <div class="agrid">${ANA_GROUPS.map(([g, sub, ks]) => `<section class="agrp" style="--n:${ks.length}"><h2>${g}<span>${sub}</span></h2><div class="acards">${ks.map(k => `<button class="acard${k === last ? ' last' : ''}" data-atab="${k}"><span class="aico">${anaIco(k)}</span><span class="atx"><b>${ANA_INFO[k].t}${k === last ? '<em>dernier utilisé</em>' : ''}</b><span>${ANA_INFO[k].d}</span></span></button>`).join('')}</div></section>`).join('')}</div></div>
  </div>`;
  $$('[data-atab]', C).forEach(b => b.onclick = () => { A.tab = b.dataset.atab; A.sel = null; renderAnalyses(); });
}

/* ---------- 5. Méthode ---------- */
{ const bc = bindCodebook; bindCodebook = function () { bc(); const grow = t => { t.style.height = 'auto'; t.style.height = (t.scrollHeight + 2) + 'px'; }; const tas = $$('.cbdoc textarea'); tas.forEach(t => t.style.height = 'auto'); const hs = tas.map(t => t.scrollHeight); tas.forEach((t, i) => t.style.height = (hs[i] + 2) + 'px'); tas.forEach(t => { t.addEventListener('input', () => grow(t)); t.addEventListener('blur', () => t.classList.toggle('warnfield', t.dataset.cb.endsWith('|memo') && !t.value.trim())); });
  $$('.cbtoc a').forEach(a => a.onclick = e => { e.preventDefault(); $(a.getAttribute('href'))?.scrollIntoView({ behavior: 'smooth', block: 'start' }); }); }; }
{ const bj = bindJournal; bindJournal = function () { bj(); $$('[data-jf]').forEach(b => b.onclick = () => { UI.method.jf = b.dataset.jf; renderMethod(); });
  const jq = $('#jq'); if (jq) jq.oninput = debounce(() => { UI.method.jq = jq.value; renderMethod(); const x = $('#jq'); x.focus(); x.setSelectionRange(x.value.length, x.value.length); }, 220);
  const n = $('#jNote'); if (n) n.addEventListener('keydown', e => { if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) { e.preventDefault(); $('#jAdd').click(); } }); }; }

/* ---------- 6. Exports : une galerie, puis la sortie choisie ---------- */
const XP = { cur: null };
const X_INFO = [
  ['quotes', 'Banque de citations', 'Les passages codés, classés par code, avec leur référence : à citer dans la thèse.', 'Word · Markdown', '<path d="M10 7.5c-2.8.6-4.5 2.6-4.5 5.6V17h4.3v-4.3H7.2"/><path d="M18.5 7.5c-2.8.6-4.5 2.6-4.5 5.6V17h4.3v-4.3h-2.6"/>'],
  ['obsidian', 'Coffre Obsidian', 'Une note par code, source, cas et mémo, reliées entre elles.', 'Dossier Markdown', '<path d="M12 3l6.5 4.5-1.5 10L12 21l-5-3.5-1.5-10z"/><path d="M12 3v18M5.5 7.5L12 12l6.5-4.5" opacity=".5"/>'],
  ['method', 'Annexes de méthode', 'Livre de codes, journal de codage, tableau de synthèse.', 'Word · Markdown', '<path d="M5 4.5h11a2 2 0 0 1 2 2V20H7a2 2 0 0 1-2-2z"/><path d="M5 18a2 2 0 0 1 2-2h11M9 8.5h6M9 11.5h4"/>'],
  ['data', 'Données et autres logiciels', 'Tous les passages pour un tableur ou R ; échange avec NVivo, ATLAS.ti, MAXQDA.', 'CSV · REFI-QDA', '<rect x="4" y="4" width="16" height="16" rx="2"/><path d="M4 9.5h16M4 14.5h16M9.5 4v16"/>'],
  ['report', 'Rapport à partager', 'Une page autonome, lisible dans un navigateur : pour le directeur de thèse.', 'HTML', '<rect x="3.5" y="5" width="17" height="14" rx="2"/><path d="M3.5 9h17M7 13h6M7 16h9"/>'],
  ['pseudo', 'Pseudonymes et enquêtés', 'Les remplacements appliqués aux exports, et la table confidentielle des enquêtés.', 'Réglages · Excel', '<circle cx="9" cy="8.5" r="3.2"/><path d="M3.5 19c.8-3.2 3-5 5.5-5s4.7 1.8 5.5 5"/><path d="M15.5 9.5h5M15.5 13h4" opacity=".6"/>'],
];
{
  const rx = renderExport;
  renderExport = function () {
    const C = $('#center');
    if (!XP.cur) {
      C.innerHTML = `<div class="pane exports2"><div class="pcenter"><div class="panehead"><h1>Exports</h1></div>
        <p class="anadesc">Que voulez-vous produire ? Chaque sortie respecte la confidentialité du projet quand vous le lui demandez (pseudonymes, passages non citables).</p>
        <div class="xcards">${X_INFO.map(([k, t, d, f, ic]) => `<button class="acard xcard" data-xp="${k}"><span class="aico">${SV(ic)}</span><span class="atx"><b>${t}</b><span>${d}</span><em>${f}</em></span></button>`).join('')}</div></div></div>`;
      $$('[data-xp]', C).forEach(b => b.onclick = () => { XP.cur = b.dataset.xp; renderExport(); });
      return;
    }
    rx.apply(this, arguments);
    const pane = $('.pane', C); pane.classList.add('exports2', 'xone');
    const cards = $$('.xgrid > section.card', C);
    const pick = { quotes: 0, pseudo: 1, obsidian: 2, method: 3, data: 4, report: 5 }[XP.cur];
    cards.forEach((s, i) => { if (i !== pick) s.remove(); });
    const info = X_INFO.find(x => x[0] === XP.cur);
    const head = $('.panehead', C);
    head.className = 'panehead anahead';
    head.innerHTML = `<button class="crumb" data-xp="" title="Toutes les sorties">${SV('<path d="M14.5 6l-6 6 6 6"/>')}<span>Exports</span></button><span class="crsep">›</span><h1>${info[1]}</h1>
      <div class="toolsw">${X_INFO.map(([k, t, , , ic]) => `<button data-xp="${k}" class="${k === XP.cur ? 'on' : ''}" title="${esc(t)}">${SV(ic)}<span>${t.split(' ')[0]}</span></button>`).join('')}</div>`;
    $$('[data-xp]', head).forEach(b => b.onclick = () => { XP.cur = b.dataset.xp || null; renderExport(); });
    const card = cards[pick]; if (card) { const h2 = $('h2', card); if (h2) h2.remove(); }
    if (XP.cur === 'quotes') { const prev = $('#xprev'); if (prev) prev.closest('p').classList.add('xprevbox'); }
  };
}

/* fiabilité : un parcours en trois étapes, toujours visible */
{
  const rv = relView;
  relView = function () {
    const run = P.reliability.find(t => !t.done); const anyDone = P.reliability.some(t => t.done);
    const step = run ? 2 : 1;
    const st = [['Choisir', 'les codes et le nombre de paragraphes'], ['Recoder à l’aveugle', run ? `paragraphe ${(run.pos || 0) + 1} sur ${run.units.length}` : 'sans voir votre premier codage'], ['Lire l’accord', anyDone ? 'kappa de Cohen, désaccords' : 'kappa de Cohen par code']];
    const html = rv.apply(this, arguments).replace(/^<p class="muted">/, '<p class="anadesc">');
    return `<ol class="relsteps">${st.map(([t, d], i) => `<li class="${i + 1 === step ? 'on' : i + 1 < step ? 'done' : ''}"><span class="rsn">${i + 1}</span><span><b>${t}</b><em>${d}</em></span></li>`).join('')}</ol>` + html;
  };
}
/* exports « annexes de méthode » : une ligne par document, avec ce qu'il contient */
function xRows(card, rows) {
  const box = document.createElement('div'); box.className = 'xrows';
  for (const [sel, t, d] of rows) { const b = $(sel, card); if (!b) continue; const r = document.createElement('div'); r.className = 'xrow'; r.innerHTML = `<div><b>${t}</b><span>${d}</span></div>`; b.classList.remove('primary'); b.textContent = /import/i.test(sel) ? 'Importer…' : 'Exporter'; r.appendChild(b); box.appendChild(r); }
  $$('.btnrow', card).forEach(x => { if (!x.children.length) x.remove(); });
  card.appendChild(box);
}
{
  const re = renderExport;
  renderExport = function () {
    re.apply(this, arguments);
    const card = $('.exports2.xone .xgrid > section.card'); if (!card) return;
    if (XP.cur === 'method') {
      $$('p.muted', card).forEach(p => p.remove());
      xRows(card, [
        ['[data-act="cbdocx"]', 'Livre de codes · Word', 'Chaque code avec sa définition, ses critères d’inclusion et d’exclusion, ses effectifs.'],
        ['[data-act="cbmd"]', 'Livre de codes · Markdown', 'La même chose en texte simple, pour Obsidian ou un dépôt.'],
        ['#jmd2', 'Journal de codage · Markdown', 'Toutes les décisions datées et vos notes réflexives, dans l’ordre.'],
        ['#fwx', 'Tableau de synthèse · Word', 'Le résumé de chaque source pour chaque thème (onglet Synthèse des analyses).'],
      ]);
    }
    if (XP.cur === 'data') {
      xRows(card, [
        ['#xcsv', 'Passages codés · CSV', 'Une ligne par passage : code, source, attributs, locuteur, cas, texte. Pour un tableur ou R.'],
        ['#xqdpx', 'Projet REFI-QDA · .qdpx', 'Le format d’échange lu par NVivo, ATLAS.ti et MAXQDA.'],
        ['[data-act="importQdpx"]', 'Importer un projet REFI-QDA', 'Reprendre un codage commencé dans un autre logiciel.'],
        ['[data-act="backup"]', 'Sauvegarde complète · .json', 'Tout le projet en un fichier, à garder en lieu sûr.'],
      ]);
      $$('p.muted', card).forEach(p => p.remove());
    }
  };
}

/* ---------- performances : le lexique se prépare pendant les temps morts ---------- */
function lexWarm() {
  const queue = (P?.documents || []).slice(); const pid = P?.id;
  const step = dl => { while (queue.length && (!dl || dl.timeRemaining() > 4)) { if (!P || P.id !== pid) return; const d = queue.shift(); try { lexDoc(d); } catch { } } if (queue.length) idle(step); };
  const idle = f => (window.requestIdleCallback ? requestIdleCallback(f, { timeout: 4000 }) : setTimeout(() => f(null), 200));
  setTimeout(() => idle(step), 2500);
}
on('open', lexWarm);
