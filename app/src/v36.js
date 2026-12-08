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
applyInspVisibility = function () {
  const v = UI.view;
  document.body.classList.toggle('noinsp', !inspShownFor(v));
  document.body.classList.toggle('noleft', !leftPref()[v]);
  $$('[data-act="toggleleft"]').forEach(b => b.classList.toggle('on', !!leftPref()[v]));
  $$('[data-act="toggleinsp"]').forEach(b => b.classList.toggle('on', inspShownFor(v)));
};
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

/* ---------- 3. Recherche ---------- */
const SR = { order: (() => { try { return localStorage.getItem('glose:sordre') || 'pert'; } catch { return 'pert'; } })(), morePert: 0, more: new Map(), fold: new Set(), hist: (() => { try { return JSON.parse(localStorage.getItem('glose:shist') || '[]'); } catch { return []; } })() };
const SEARCH_PAGE = 30;
renderSearch = function () {
  const S = UI.search; const C = $('#center');
  const exactR = S.results.filter(r => !r.sem), semR = S.results.filter(r => r.sem);
  const byDoc = new Map(); for (const r of exactR) { if (!byDoc.has(r.docId)) byDoc.set(r.docId, []); byDoc.get(r.docId).push(r); }
  const idxOf = new Map(S.results.map((r, i) => [r, i]));
  const refsBy = new Map(); if (S.results.length) for (const x of P.refs) { if (x.orphan || !byDoc.has(x.docId)) continue; if (!refsBy.has(x.docId)) refsBy.set(x.docId, []); refsBy.get(x.docId).push(x); }
  const nOn = S.results.filter(r => r.on).length;
  const opt = (id, on, label, title) => `<button type="button" class="tgl${on ? ' on' : ''}" data-sopt="${id}" aria-pressed="${on}" title="${esc(title)}">${label}</button>`;
  const kw = (d, r) => {
    const a = Math.max(0, r.start - 110), b = Math.min(d.text.length, r.end + 110);
    const L = esc(d.text.slice(a, r.start)).replace(/\n/g, '<span class="pbrk">/</span>'), M = esc(d.text.slice(r.start, r.end)), R2 = esc(d.text.slice(r.end, b)).replace(/\n/g, '<span class="pbrk">/</span>');
    return `<span class="kwl">${a > 0 ? '…' : ''}${L}</span><mark>${M}</mark><span class="kwr">${R2}${b < d.text.length ? '…' : ''}</span>`;
  };
  const pert = SR.order === 'pert' && S.results.some(r => r.rel != null);
  const already = r => P.refs.filter(x => x.docId === r.docId && !x.orphan && x.start < Math.max(r.end, r.start + 1) && x.end > r.start).map(x => codeById(x.codeId)).filter(Boolean);
  const pertRow = r => {
    const i = idxOf.get(r); const d = docById(r.docId); let body;
    if (r.sem) { const t = d.text.slice(r.start, r.end); body = `${esc(t.length > 320 ? t.slice(0, 320) + '…' : t).replace(/\n/g, '<span class="pbrk">/</span>')}`; } else body = kw(d, r);
    return `<div class="hit2${r.on ? ' on' : ''}${r.sem ? ' semhit' : ''}" data-hitrow="${i}" tabindex="-1"><input type="checkbox" data-hit="${i}"${r.on ? ' checked' : ''} aria-label="Cocher">
      <span class="pn">§ ${paraIndexAt(d, r.start) + 1}</span><div class="kwic2" data-goto="${i}" title="Ouvrir dans la source"><span class="semsrc">${esc(d.name)}</span>${r.sem ? `<span class="semtag">${typeof SPARK !== 'undefined' ? SPARK : ''}par le sens</span>` : ''} ${body}</div>
      <span class="already">${already(r).map(c => `<i style="background:${c.color}" title="déjà codé : ${esc(c.name)}"></i>`).join('')}</span></div>`;
  };
  const pertList = () => { const all = S.results.map((r, k) => ({ r, k })).sort((a, b) => (b.r.rel || 0) - (a.r.rel || 0) || a.k - b.k).map(x => x.r); const shown = SR.morePert || 50;
    return `<section class="sdoc2 spert"><div class="shits">${all.slice(0, shown).map(pertRow).join('')}${all.length > shown ? `<button class="lnk smore" data-smorep="1">Afficher ${Math.min(150, all.length - shown)} de plus · ${all.length - shown} restants</button>` : ''}</div></section>`; };
  const docBlock = ([id, rs]) => {
    const d = docById(id); const shown = SR.more.get(id) || SEARCH_PAGE; const folded = SR.fold.has(id);
    const allOn = rs.every(r => r.on);
    return `<section class="sdoc2${folded ? ' folded' : ''}" data-sdoc="${id}">
      <div class="sdh"><button class="sfold" data-sfold="${id}" aria-expanded="${!folded}" title="${folded ? 'Déplier' : 'Replier'}">${SV('<path d="M6 9.5l6 6 6-6"/>')}</button>
        <input type="checkbox" data-sdocall="${id}"${allOn ? ' checked' : ''} title="Cocher toutes les occurrences de cette source">
        <span class="kind ${d.kind}">${d.kind}</span><b>${esc(d.name)}</b><span class="cnt">${rs.length}</span></div>
      ${folded ? '' : `<div class="shits">${rs.slice(0, shown).map(r => {
        const i = idxOf.get(r);
        const coded = (refsBy.get(d.id) || []).filter(x => x.start <= r.start && x.end > r.start).map(x => codeById(x.codeId)).filter(Boolean);
        return `<div class="hit2${r.on ? ' on' : ''}" data-hitrow="${i}" tabindex="-1"><input type="checkbox" data-hit="${i}"${r.on ? ' checked' : ''} aria-label="Cocher cette occurrence">
          <span class="pn">§ ${paraIndexAt(d, r.start) + 1}</span><div class="kwic2" data-goto="${i}" title="Ouvrir dans la source">${kw(d, r)}</div>
          <span class="already">${coded.map(c => `<i style="background:${c.color}" title="déjà codé : ${esc(c.name)}"></i>`).join('')}</span></div>`;
      }).join('')}${rs.length > shown ? `<button class="lnk smore" data-smore="${id}">Afficher ${Math.min(SEARCH_PAGE * 3, rs.length - shown)} de plus · ${rs.length - shown} restantes</button>` : ''}</div>`}
    </section>`;
  };
  C.innerHTML = `<div class="pane search2">
    <div class="panehead"><h1>Recherche</h1></div>
    <form id="sform" class="sbar" autocomplete="off">
      <span class="sico">${SV('<circle cx="10.8" cy="10.8" r="6.3"/><path d="M15.4 15.4l4.6 4.6"/>')}</span>
      <input id="sq" value="${esc(S.q)}" placeholder="Un mot, une expression… « rappel à l’ordre », censure, déontolog" aria-label="Rechercher dans le corpus">
      <button class="btn primary">Rechercher</button>
    </form>
    <div class="sopts2">${opt('accents', S.accents, 'Sans accents', 'Trouve « deontologie » comme « déontologie »')}${opt('caseS', S.caseS, 'Aa Casse', 'Respecter majuscules et minuscules')}${opt('word', S.word, 'Mot entier', 'Ne pas trouver « sanctions » en cherchant « sanction »')}${opt('regex', S.regex, '.* Expression régulière', 'Pour les recherches avancées')}
      ${SR.hist.length && !S.results.length ? `<span class="shist">Récentes : ${SR.hist.slice(0, 6).map(h => `<button type="button" class="chipq" data-shist="${esc(h)}">${esc(h)}</button>`).join('')}</span>` : ''}</div>
    ${scopeHtml(S.scope)}
    ${S.error ? `<p class="err">${esc(S.error)}</p>` : ''}
    ${S.results.length ? `
    <div class="sres-bar">
      <span>${exactR.length ? `<b>${exactR.length.toLocaleString('fr-FR')}</b> occurrence${exactR.length > 1 ? 's' : ''} dans <b>${byDoc.size}</b> source${byDoc.size > 1 ? 's' : ''}${exactR.length > 3000 ? ' (limitée aux 3 000 premières)' : ''}` : 'Aucune occurrence exacte'}${semR.length ? ` · <b>${semR.length}</b> proche${semR.length > 1 ? 's' : ''} par le sens` : ''}</span>
      <span class="sel"><span id="sOnCount">${nOn}</span> cochée${nOn > 1 ? 's' : ''} · <button class="lnk txt" id="sall">tout</button> / <button class="lnk txt" id="snone">rien</button></span>
      <span class="sact">Coder <select id="scode" aria-label="Code"><option value="__new">＋ nouveau code…</option>${codeOptions(UI.codeId)}</select>
        par <select id="sunit" aria-label="Unité"><option value="hit">occurrence</option><option value="sent" selected>phrase</option><option value="para">paragraphe</option><option value="turn">tour de parole</option></select>
        <button class="btn primary sm" id="sgo"${nOn ? '' : ' disabled'}>Coder ${nOn}</button></span>
    </div>
    <div class="sorderbar"><span class="sordr" role="group" aria-label="Classer les résultats"><span class="muted small">Classer par</span><button type="button" class="${SR.order === 'pert' ? 'on' : ''}" data-sorder="pert" title="Les passages qui répondent le mieux à la recherche d’abord">pertinence</button><button type="button" class="${SR.order !== 'pert' ? 'on' : ''}" data-sorder="texte" title="Source par source, dans l’ordre du texte">ordre du texte</button></span>
      <span class="skeys muted small">↑ ↓ pour parcourir · Espace pour cocher · Entrée pour ouvrir</span></div>
    <div class="sres2">${pert ? pertList() : [...byDoc.entries()].map(docBlock).join('') + (semR.length ? `<section class="sdoc2 ssem"><div class="sdh">${typeof SPARK !== 'undefined' ? SPARK : ''}<b>Proches par le sens</b><span class="muted small">ne contiennent pas « ${esc(S.q)} », mais en parlent</span></div><div class="shits">${semR.map(r => { const i = idxOf.get(r); const d = docById(r.docId); const t = d.text.slice(r.start, r.end); const coded = P.refs.filter(x => x.docId === r.docId && !x.orphan && x.start < r.end && x.end > r.start).map(x => codeById(x.codeId)).filter(Boolean);
      return `<div class="hit2${r.on ? ' on' : ''}" data-hitrow="${i}" tabindex="-1"><input type="checkbox" data-hit="${i}"${r.on ? ' checked' : ''} aria-label="Cocher ce passage"><span class="pn">§ ${paraIndexAt(d, r.start) + 1}</span><div class="kwic2" data-goto="${i}" title="Ouvrir dans la source"><span class="semsrc">${esc(d.name)}</span> ${esc(t.length > 320 ? t.slice(0, 320) + '…' : t).replace(/\n/g, '<span class="pbrk">/</span>')}</div><span class="already">${coded.map(c => `<i style="background:${c.color}" title="déjà codé : ${esc(c.name)}"></i>`).join('')}</span></div>`; }).join('')}</div></section>` : '')}</div>` : (S.q && !S.error ? `<div class="empty">${SV('<circle cx="10.8" cy="10.8" r="6.3"/><path d="M15.4 15.4l4.6 4.6M8.5 10.8h4.6"/>')}<h3>Aucune occurrence de « ${esc(S.q)} »</h3><p>Essayez sans « mot entier », avec « sans accents », ou élargissez la portée.</p></div>` : `<div class="stips">
      <div><b>Sans accents</b><span>« deontologie » trouve « déontologie ».</span></div>
      <div><b>Sans « mot entier »</b><span>« sanction » trouve aussi « sanctions », « sanctionner ».</span></div>
      <div><b>Expression régulière</b><span><code>censure (simple|avec exclusion)</code>, <code>rappels? à l.ordre</code></span></div>
      <div><b>Coder d’un coup</b><span>Cochez les occurrences pertinentes, puis codez-les à la phrase, au paragraphe ou au tour de parole.</span></div></div>`)}
  </div>`;
  const run = () => { Object.assign(S, { q: $('#sq').value }); SR.morePert = 0; if (S.q.trim()) { SR.hist = [S.q.trim(), ...SR.hist.filter(h => h !== S.q.trim())].slice(0, 12); try { localStorage.setItem('glose:shist', JSON.stringify(SR.hist)); } catch { } } SR.more.clear(); SR.fold.clear(); runSearch(); renderSearch(); };
  $('#sform').onsubmit = e => { e.preventDefault(); run(); };
  $$('[data-sopt]').forEach(b => b.onclick = () => { S[b.dataset.sopt] = !S[b.dataset.sopt]; if (S.q.trim()) runSearch(); renderSearch(); });
  $$('[data-shist]').forEach(b => b.onclick = () => { $('#sq').value = b.dataset.shist; run(); });
  bindScope(C, S.scope, () => { if (S.q.trim()) runSearch(); renderSearch(); });
  const q = $('#sq'); if (!S.results.length) { q.focus(); q.setSelectionRange(q.value.length, q.value.length); }
  if (!S.results.length) return;
  const recount = () => { const n = S.results.filter(r => r.on).length; $('#sOnCount').textContent = n; const g = $('#sgo'); g.textContent = 'Coder ' + n; g.disabled = !n; };
  $$('[data-hit]').forEach(cb => cb.onchange = () => { const r = S.results[+cb.dataset.hit]; r.on = cb.checked; cb.closest('.hit2').classList.toggle('on', r.on); recount(); });
  $$('[data-sdocall]').forEach(cb => cb.onchange = () => { for (const r of S.results) if (r.docId === cb.dataset.sdocall) r.on = cb.checked; renderSearch(); });
  $('#sall').onclick = () => { S.results.forEach(r => r.on = true); renderSearch(); };
  $('#snone').onclick = () => { S.results.forEach(r => r.on = false); renderSearch(); };
  $$('[data-goto]').forEach(k => k.onclick = () => { const r = S.results[+k.dataset.goto]; openDoc(r.docId, r); });
  $$('[data-sfold]').forEach(b => b.onclick = () => { const id = b.dataset.sfold; SR.fold.has(id) ? SR.fold.delete(id) : SR.fold.add(id); renderSearch(); });
  $$('[data-sorder]').forEach(b => b.onclick = () => { SR.order = b.dataset.sorder; try { localStorage.setItem('glose:sordre', SR.order); } catch { } renderSearch(); });
  $$('[data-smorep]').forEach(b => b.onclick = () => { SR.morePert = (SR.morePert || 50) + 150; renderSearch(); });
  $$('[data-smore]').forEach(b => b.onclick = () => { const id = b.dataset.smore; SR.more.set(id, (SR.more.get(id) || SEARCH_PAGE) + SEARCH_PAGE * 3); renderSearch(); });
  // clavier : parcourir, cocher, ouvrir
  const rows = () => $$('.hit2'); const res = $('.sres2');
  res.onkeydown = e => {
    const list = rows(); const cur = document.activeElement?.closest?.('.hit2'); const i = list.indexOf(cur);
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); const n = list[Math.max(0, Math.min(list.length - 1, i + (e.key === 'ArrowDown' ? 1 : -1)))] || list[0]; n?.focus(); n?.scrollIntoView({ block: 'nearest' }); }
    else if (e.key === ' ' && cur) { e.preventDefault(); const cb = $('[data-hit]', cur); cb.checked = !cb.checked; cb.dispatchEvent(new Event('change')); }
    else if (e.key === 'Enter' && cur) { e.preventDefault(); $('[data-goto]', cur).click(); }
  };
  rows()[0]?.setAttribute('tabindex', '0');
  $('#sgo').onclick = async () => {
    let codeId = $('#scode').value;
    if (codeId === '__new') { const n = await askText('Nouveau code', S.q.trim(), 'Les occurrences cochées seront codées sous ce nouveau code.'); if (!n) return; codeId = createCode(n, null).id; }
    const unit = $('#sunit').value; const sel = S.results.filter(r => r.on); if (!sel.length) return;
    pushUndo(); let n = 0;
    for (const r of sel) {
      const d = docById(r.docId); let s = r.start, e = r.end;
      if (unit === 'sent') [s, e] = sentenceAround(d, s, e);
      if (unit === 'para') { const p = paras(d)[paraIndexAt(d, s)]; s = p.start; e = p.end; }
      if (unit === 'turn') [s, e] = turnRange(d, s);
      if (addRef(d.id, codeId, s, e, { noUndo: true })) n++;
    }
    log(`Recherche « ${S.q} » : ${pl(n, 'passage(s) codé(s)')} sous « ${codePath(codeId)} » (unité : ${unit})`);
    toastUndo(`${pl(n, 'passage(s) codé(s)')} sous « ${codeById(codeId).name} »`); renderLeft(); renderSearch();
  };
};
renderSearchCount = function () { const n = UI.search.results.filter(r => r.on).length; const el = $('#sOnCount'); if (el) el.textContent = n; };

/* ---------- 4. Cas : un vrai tableau ---------- */
const CS = { sort: 'name', dir: 1, sel: new Set() };
renderCases = function () {
  const C = $('#center');
  if (!UI.caseType || !caseTypeById(UI.caseType)) UI.caseType = P.cases.types[0]?.id || null;
  const t = caseTypeById(UI.caseType);
  const items = t ? P.cases.items.filter(k => k.typeId === t.id) : [];
  const f = norm(UI.caseFilter || '');
  const cnt = new Map(), pas = new Map();
  for (const l of P.caseLinks) { cnt.set(l.caseId, (cnt.get(l.caseId) || 0) + 1); pas.set(l.caseId, (pas.get(l.caseId) || 0) + 1); }
  const srcs = new Map(); const addSrc = (k, id) => { if (!srcs.has(k)) srcs.set(k, new Set()); srcs.get(k).add(id); };
  for (const d of P.documents) { for (const k of d.caseIds) { cnt.set(k, (cnt.get(k) || 0) + 1); addSrc(k, d.id); } for (const s of Object.values(d.speakers || {})) if (s.caseId) { cnt.set(s.caseId, (cnt.get(s.caseId) || 0) + 1); addSrc(s.caseId, d.id); } }
  for (const l of P.caseLinks) addSrc(l.caseId, l.docId);
  const val = (k, key) => key === 'name' ? k.name : key === 'srcs' ? (srcs.get(k.id)?.size || 0) : key === 'pas' ? (pas.get(k.id) || 0) : (k.attrs?.[key] || '');
  let shown = items.filter(k => !f || norm(k.name).includes(f) || Object.values(k.attrs || {}).some(v => norm(v).includes(f)));
  shown.sort((a, b) => { const x = val(a, CS.sort), y = val(b, CS.sort); return CS.dir * (typeof x === 'number' ? x - y : collator.compare(String(x), String(y))) || collator.compare(a.name, b.name); });
  for (const id of [...CS.sel]) if (!items.some(k => k.id === id)) CS.sel.delete(id);
  const th = (key, label, cls = '') => `<th class="${cls}${CS.sort === key ? ' sorted' : ''}" data-csort="${key}" aria-sort="${CS.sort === key ? (CS.dir > 0 ? 'ascending' : 'descending') : 'none'}">${label}<i class="sar">${CS.sort === key ? (CS.dir > 0 ? '↑' : '↓') : ''}</i></th>`;
  const nsel = CS.sel.size;
  C.innerHTML = `<div class="pane cases2">
    <div class="panehead"><h1>Cas</h1>
      <div class="tabs2">${P.cases.types.map(x => `<button data-ctype="${x.id}" class="${x.id === UI.caseType ? 'on' : ''}">${esc(x.name)} <span class="muted">${P.cases.items.filter(k => k.typeId === x.id).length}</span></button>`).join('')}<button data-act="newcasetype" title="Nouveau type de cas">＋ Type</button></div></div>
    <p class="anadesc">Une personne, une institution, une affaire, un événement… Chaque cas porte des attributs et se rattache à une source, à un locuteur ou à des passages ; ses attributs servent ensuite de colonnes et de filtres dans les analyses.</p>
    <div class="ctool">
      <div class="cfilter">${SV('<circle cx="10.8" cy="10.8" r="6.3"/><path d="M15.4 15.4l4.6 4.6"/>')}<input id="caseFilter" placeholder="Filtrer les cas…" value="${esc(UI.caseFilter || '')}" aria-label="Filtrer les cas"></div>
      ${t ? `<button class="btn sm primary" data-act="newcaserow">＋ Nouveau cas</button>` : ''}
      <span class="grow"></span>
      ${t ? `<button class="btn sm" data-act="casetypes" title="Nom du type, attributs">Attributs de « ${esc(t.name)} »…</button>` : ''}
      <details class="cmore"><summary class="btn sm" title="Importer, exporter, doublons">⋯</summary><div class="cmenu">
        <label class="cmi">Importer un tableau (CSV, Excel)…<input type="file" id="caseImport" accept=".csv,.tsv,.txt,.xlsx,.xlsm,.ods" hidden></label>
        ${t?.source ? `<button class="cmi" id="caseResync" title="${esc(t.source.path || '')}">Resynchroniser depuis « ${esc(t.source.name)} »</button>` : ''}
        ${t ? `<button class="cmi" id="caseDups">Chercher les doublons…</button><button class="cmi" id="caseCsv">Exporter ce tableau (CSV)</button>` : ''}
      </div></details>
    </div>
    ${nsel ? `<div class="cbulk"><b>${nsel} cas sélectionné${nsel > 1 ? 's' : ''}</b>
      ${t.attrs.length ? `<span>Donner à « <select id="cbAttr">${t.attrs.map(a => `<option value="${a.id}">${esc(a.name)}</option>`).join('')}</select> » la valeur <input id="cbVal" placeholder="valeur"> <button class="btn sm" id="cbSet">Appliquer</button></span>` : ''}
      <button class="btn sm danger" id="cbDel">Supprimer</button><button class="lnk" id="cbClear">Désélectionner</button></div>` : ''}
    ${t ? (items.length ? `<div class="cgrid"><table class="cases2t"><thead><tr><th class="ck"><input type="checkbox" id="cAll"${nsel && nsel === shown.length ? ' checked' : ''} aria-label="Tout sélectionner"></th>${th('name', 'Nom')}${t.attrs.map(a => th(a.id, esc(a.name))).join('')}${th('srcs', 'Sources', 'num')}${th('pas', 'Passages', 'num')}<th class="ck"></th></tr></thead><tbody>
      ${shown.slice(0, 2000).map(k => `<tr data-krow="${k.id}" class="${k.id === UI.caseId ? 'on' : ''}${CS.sel.has(k.id) ? ' sel' : ''}"><td class="ck"><input type="checkbox" data-ksel="${k.id}"${CS.sel.has(k.id) ? ' checked' : ''} aria-label="Sélectionner ${esc(k.name)}"></td><td class="nm"><input class="kn" value="${esc(k.name)}" aria-label="Nom"></td>${t.attrs.map(a => `<td>${attrInput(a, k.attrs?.[a.id], 'kcell')}</td>`).join('')}<td class="num">${srcs.get(k.id)?.size || '<span class="muted">0</span>'}</td><td class="num">${pas.get(k.id) || '<span class="muted">0</span>'}</td><td class="ck"><button class="rowx" data-kdel="${k.id}" title="Supprimer ce cas" aria-label="Supprimer ${esc(k.name)}">${SV('<path d="M5 7h14M10 7V5h4v2M7 7l.8 12h8.4L17 7"/>')}</button></td></tr>`).join('')}
      </tbody></table>${shown.length > 2000 ? `<p class="muted pad">${shown.length - 2000} cas supplémentaires : affinez le filtre.</p>` : ''}${!shown.length ? '<p class="muted pad">Aucun cas ne correspond au filtre.</p>' : ''}</div>`
      : `<div class="empty">${SV('<circle cx="9" cy="8.5" r="3.2"/><path d="M3.5 19c.8-3.2 3-5 5.5-5s4.7 1.8 5.5 5"/><path d="M16 11h5M18.5 8.5v5"/>')}<h3>Aucun cas « ${esc(t.name)} »</h3><p>Ajoutez-les un par un, ou importez un tableau (une ligne par cas, une colonne par attribut).</p><div class="btnrow"><button class="btn primary" data-act="newcaserow">＋ Nouveau cas</button><label class="btn">Importer un tableau…<input type="file" id="caseImport2" accept=".csv,.tsv,.txt,.xlsx,.xlsm,.ods" hidden></label></div></div>`)
      : `<div class="empty">${SV('<circle cx="9" cy="8.5" r="3.2"/><path d="M3.5 19c.8-3.2 3-5 5.5-5s4.7 1.8 5.5 5"/>')}<h3>Pas encore de cas</h3><p>Créez un type (« Personne », « Sanction », « Institution »…) ou importez un tableau.</p><div class="btnrow"><button class="btn primary" data-act="newcasetype">＋ Nouveau type de cas</button><label class="btn">Importer un tableau…<input type="file" id="caseImport2" accept=".csv,.tsv,.txt,.xlsx,.xlsm,.ods" hidden></label></div></div>`}
  </div>`;
  $$('[data-ctype]').forEach(b => b.onclick = () => { UI.caseType = b.dataset.ctype; CS.sel.clear(); renderCases(); });
  const fi = $('#caseFilter'); fi.oninput = debounce(() => { UI.caseFilter = fi.value; renderCases(); const x = $('#caseFilter'); x.focus(); x.setSelectionRange(x.value.length, x.value.length); }, 200);
  for (const id of ['#caseImport', '#caseImport2']) { const el = $(id); if (el) el.onchange = e => { const file = e.target.files[0]; if (file) importCaseTable(file); }; }
  $$('[data-csort]').forEach(h => h.onclick = () => { const k = h.dataset.csort; if (CS.sort === k) CS.dir = -CS.dir; else { CS.sort = k; CS.dir = 1; } renderCases(); });
  $$('tr[data-krow]').forEach(tr => {
    const k = caseById(tr.dataset.krow);
    tr.querySelector('.kn').onchange = e => { k.name = e.target.value.trim() || k.name; touch(); renderLeft(); };
    $$('[data-kcell]', tr).forEach(el => el.onchange = async () => { const a = t.attrs.find(x => x.id === el.dataset.kcell); let v = el.value; if (v === '__new') { v = ((await askText(`Nouvelle valeur pour « ${a.name} »`)) || '').trim(); if (v && !a.options.includes(v)) a.options.push(v); k.attrs = k.attrs || {}; k.attrs[a.id] = v; touch(); renderCases(); return; } k.attrs = k.attrs || {}; k.attrs[a.id] = v; touch(); });
    tr.onclick = e => { if (e.target.closest('input,select,button,label')) return; UI.caseId = k.id; UI.insp = { type: 'case', id: k.id }; $$('tr.on').forEach(x => x.classList.remove('on')); tr.classList.add('on'); showInspector(); renderInspector(); };
  });
  $$('[data-ksel]').forEach(cb => cb.onchange = () => { cb.checked ? CS.sel.add(cb.dataset.ksel) : CS.sel.delete(cb.dataset.ksel); renderCases(); });
  const all = $('#cAll'); if (all) { all.indeterminate = nsel > 0 && nsel < shown.length; all.onchange = () => { if (all.checked) shown.forEach(k => CS.sel.add(k.id)); else CS.sel.clear(); renderCases(); }; }
  $$('[data-kdel]').forEach(b => b.onclick = () => deleteCase(b.dataset.kdel));
  const rs = $('#caseResync'); if (rs) rs.onclick = () => resyncCases(t).catch(e => toast('Resynchronisation impossible : ' + e.message, 'err', 8000));
  const dp = $('#caseDups'); if (dp) dp.onclick = () => showDuplicates(t);
  const csv = $('#caseCsv'); if (csv) csv.onclick = () => {
    const q = s => `"${String(s ?? '').replace(/"/g, '""')}"`;
    const lines = [['Nom', ...t.attrs.map(a => a.name), 'Sources', 'Passages'].map(q).join(';'), ...items.map(k => [k.name, ...t.attrs.map(a => k.attrs?.[a.id] || ''), srcs.get(k.id)?.size || 0, pas.get(k.id) || 0].map(q).join(';'))];
    downloadBlob(new Blob(['﻿' + lines.join('\n')], { type: 'text/csv;charset=utf-8' }), `cas-${safeName(t.name)}.csv`);
  };
  const cs = $('#cbSet'); if (cs) cs.onclick = () => { const aid = $('#cbAttr').value, v = $('#cbVal').value.trim(); const a = t.attrs.find(x => x.id === aid); if (a?.options && v && !a.options.includes(v) && a.type === 'list') a.options.push(v); pushUndo(); for (const id of CS.sel) { const k = caseById(id); if (k) { k.attrs = k.attrs || {}; k.attrs[aid] = v; } } log(`Cas : « ${a?.name} » = « ${v} » pour ${CS.sel.size} cas`); touch(); toastUndo(`« ${a?.name} » mis à jour pour ${CS.sel.size} cas`); renderCases(); };
  const cd = $('#cbDel'); if (cd) cd.onclick = async () => { const ids = [...CS.sel]; if (!(await askConfirm(`Supprimer ${ids.length} cas ?`, 'Leurs rattachements aux sources, locuteurs et passages seront supprimés. Vous pourrez annuler.', { ok: 'Supprimer', danger: true }))) return; pushUndo(); const set = new Set(ids); P.cases.items = P.cases.items.filter(k => !set.has(k.id)); P.caseLinks = P.caseLinks.filter(l => !set.has(l.caseId)); for (const d of P.documents) { d.caseIds = d.caseIds.filter(k => !set.has(k)); for (const s of Object.values(d.speakers || {})) if (set.has(s.caseId)) s.caseId = null; } log(`${ids.length} cas supprimés`); CS.sel.clear(); touch(); renderLeft(); toastUndo(`${ids.length} cas supprimés`); renderCases(); };
  const cc = $('#cbClear'); if (cc) cc.onclick = () => { CS.sel.clear(); renderCases(); };
  // menu « ⋯ » : se referme au clic ailleurs
  const det = $('.cmore'); if (det) document.addEventListener('mousedown', function f(e) { if (!det.isConnected) return document.removeEventListener('mousedown', f); if (!det.contains(e.target)) det.open = false; });
};

/* ---------- 5. Méthode ---------- */
renderMethod = function () {
  const C = $('#center'); const T = UI.method.tab;
  const body = { codebook: codebookView, journal: journalView, memos: memosView, rel: relView }[T]();
  const ico = { codebook: '<path d="M5 4.5h11a2 2 0 0 1 2 2V20H7a2 2 0 0 1-2-2z"/><path d="M5 18a2 2 0 0 1 2-2h11M9 8.5h6M9 11.5h4"/>', journal: '<circle cx="12" cy="12" r="8"/><path d="M12 7.5V12l3 2"/>', memos: '<path d="M6 3.8h8.6l4.4 4.4v12H6z"/><path d="M14.4 3.8v4.6H19M8.8 12.6h7.4M8.8 16h5"/>', rel: '<path d="M4 12.5l4.5 4.5L20 6.5"/><path d="M4 7.5l3 3" opacity=".5"/>' };
  C.innerHTML = `<div class="pane method2 m-${T}"><div class="panehead"><h1>Méthode</h1><div class="tabs2">${M_TABS.map(([k, l]) => `<button data-mtab="${k}" class="${T === k ? 'on' : ''}">${SV(ico[k])}${l}</button>`).join('')}</div></div>${body}</div>`;
  $$('[data-mtab]').forEach(b => b.onclick = () => { UI.method.tab = b.dataset.mtab; renderMethod(); });
  ({ codebook: bindCodebook, journal: bindJournal, memos: bindMemos, rel: bindRel }[T])();
};
/* livre de codes : un document qu'on édite en cliquant dans le texte */
codebookView = function () {
  const rows = codesInTreeOrder(); const nodef = rows.filter(x => !x.code.memo).length;
  const fld = (code, k, label, ph) => `<div class="cbf"><span class="cbl">${label}</span><textarea data-cb="${code.id}|${k}" rows="1" placeholder="${esc(ph)}" class="${k === 'memo' && !code.memo ? 'warnfield' : ''}">${esc(code[k] || '')}</textarea></div>`;
  return `<div class="cbtool"><p class="anadesc">${pl(rows.length, 'code(s)')} · ${nodef ? `<b class="warn">${nodef} sans définition</b>` : 'tous définis'}. Cliquez dans un texte pour le modifier ; l’enregistrement est automatique.</p>
    <span class="grow"></span><button class="btn sm" data-act="cbdocx">Word</button><button class="btn sm" data-act="cbmd">Markdown</button><button class="btn sm" id="snapNew" title="Garder une copie datée de la grille, pour la comparer plus tard">Figer une version…</button>${P.snapshots.length ? `<button class="btn sm" id="snapCmp">Comparer les versions…</button>` : ''}</div>
    <nav class="cbtoc">${rows.map(({ code, depth }) => `<a href="#cb-${code.id}" style="padding-left:${8 + depth * 12}px" class="${code.memo ? '' : 'nodef'}"><i style="background:${code.color}"></i>${esc(code.name)}</a>`).join('')}</nav>
    <div class="cbdoc">${rows.map(({ code, depth }) => { const st = codeStats(code.id, true); const ex = (code.exemplars || []).length;
      return `<article class="cbent d${Math.min(depth, 3)}" id="cb-${code.id}"><div class="cbh"><i style="background:${code.color}"></i><h3><a class="lnk" data-cbcode="${code.id}" title="Ouvrir le code">${esc(code.name)}</a></h3>${code.parentId ? `<span class="cbpath">${esc(codePath(code.parentId))}</span>` : ''}<span class="cbst">${st.refs} passage${st.refs > 1 ? 's' : ''} · ${st.docs} source${st.docs > 1 ? 's' : ''}${ex ? ` · ★ ${ex}` : ''}</span></div>
        ${fld(code, 'memo', 'Définition', 'Ce que recouvre ce code…')}${fld(code, 'incl', 'Inclure', 'Critères d’inclusion, cas limites à coder ici…')}${fld(code, 'excl', 'Exclure', 'Ce qui relève d’un autre code…')}</article>`; }).join('') || '<div class="empty"><h3>Aucun code</h3><p>Les codes créés pendant le codage apparaîtront ici.</p></div>'}</div>`;
};
{ const bc = bindCodebook; bindCodebook = function () { bc(); const grow = t => { t.style.height = 'auto'; t.style.height = (t.scrollHeight + 2) + 'px'; }; const tas = $$('.cbdoc textarea'); tas.forEach(t => t.style.height = 'auto'); const hs = tas.map(t => t.scrollHeight); tas.forEach((t, i) => t.style.height = (hs[i] + 2) + 'px'); tas.forEach(t => { t.addEventListener('input', () => grow(t)); t.addEventListener('blur', () => t.classList.toggle('warnfield', t.dataset.cb.endsWith('|memo') && !t.value.trim())); });
  $$('.cbtoc a').forEach(a => a.onclick = e => { e.preventDefault(); $(a.getAttribute('href'))?.scrollIntoView({ behavior: 'smooth', block: 'start' }); }); }; }
/* journal : une chronologie par jour */
journalView = function () {
  const f = UI.method.jf || 'all'; const q = norm(UI.method.jq || '');
  const items = [...P.journal].reverse().filter(j => (f === 'all' || j.kind === f) && (!q || norm(j.text).includes(q)));
  const day = t => new Date(t).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  let cur = '', html = '';
  for (const j of items.slice(0, 800)) { const d = day(j.t); if (d !== cur) { if (cur) html += '</div>'; cur = d; html += `<h4 class="jday">${d}</h4><div class="jlist">`; }
    html += `<div class="jent2 ${j.kind}"><span class="jdot"></span><span class="jt">${new Date(j.t).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}</span><span class="jx">${j.kind === 'note' ? '<b class="jtag">Note</b>' : ''}${esc(j.text).replace(/\n/g, '<br>')}</span></div>`; }
  if (cur) html += '</div>';
  const nn = P.journal.filter(j => j.kind === 'note').length;
  return `<p class="anadesc">La trace datée des décisions de codage (créations, fusions, redéfinitions, imports…) et vos notes réflexives : la matière du chapitre méthodologique.</p>
    <div class="jadd2"><textarea id="jNote" rows="2" placeholder="Une décision, un doute, un changement d’orientation… (⌘↵ pour ajouter)"></textarea><button class="btn primary sm" id="jAdd">Ajouter</button></div>
    <div class="jtool"><div class="seg">${[['all', `Tout <span>${P.journal.length}</span>`], ['note', `Mes notes <span>${nn}</span>`], ['auto', `Événements <span>${P.journal.length - nn}</span>`]].map(([k, l]) => `<button data-jf="${k}" class="${f === k ? 'on' : ''}">${l}</button>`).join('')}</div>
      <div class="cfilter">${SV('<circle cx="10.8" cy="10.8" r="6.3"/><path d="M15.4 15.4l4.6 4.6"/>')}<input id="jq" placeholder="Chercher dans le journal…" value="${esc(UI.method.jq || '')}"></div><span class="grow"></span><button class="btn sm" id="jMd">Exporter (Markdown)</button>
      <select id="jFilter" hidden>${optList([['all', 'tout'], ['note', 'mes notes'], ['auto', 'événements automatiques']], f)}</select></div>
    <div class="journal2">${html || '<div class="empty"><h3>Rien à afficher</h3><p>Le journal se remplit au fil du travail ; vos notes s’y ajoutent ici.</p></div>'}</div>`;
};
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
