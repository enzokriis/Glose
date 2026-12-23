/* Glose — © Enzo Jadot. Logiciel libre sous licence CeCILL v2.1 (voir LICENCE à la racine du dépôt). */
/* ---------- correspondances entre passages ---------- */
const XL_TYPES = [['confirme', 'confirme', 'var(--ok)'], ['contredit', 'contredit', 'var(--danger)'], ['precise', 'précise', '#2f6690'], ['evenement', 'même événement', '#7b4b94'], ['formule', 'même formule', '#b4541b'], ['autre', 'autre lien', 'var(--mute)']];
const xlType = k => XL_TYPES.find(t => t[0] === k) || XL_TYPES.at(-1);
const xlEnds = id => (P.xends || []).filter(x => x.linkId === id);
function xlOther(end) { return (P.xends || []).find(x => x.linkId === end.linkId && x.id !== end.id); }
function startLink(from) {
  if (!from) { toast('Sélectionnez d’abord un passage'); return; }
  UI.linkFrom = { docId: from.docId, start: from.start, end: from.end };
  getSelection().removeAllRanges();
  let b = $('#linkbar'); if (!b) { document.body.insertAdjacentHTML('beforeend', '<div id="linkbar" role="status"></div>'); b = $('#linkbar'); }
  b.innerHTML = `<span>⇄ Sélectionnez le passage correspondant — dans cette source ou une autre (vue côte à côte ◫ conseillée).</span><button class="btn sm" id="lkSplit">Comparer avec…</button><button class="btn sm ghost" id="lkCancel">Annuler (Échap)</button>`;
  b.className = 'on'; $('#lkCancel').onclick = cancelLink; $('#lkSplit').onclick = () => pickSplit();
}
function cancelLink() { UI.linkFrom = null; const b = $('#linkbar'); if (b) b.className = ''; }
document.addEventListener('keydown', e => { if (e.key === 'Escape' && UI.linkFrom && !$('#modal')?.style.display.includes('flex')) cancelLink(); });
const snip = (r, n = 220) => { const d = docById(r.docId); const t = d ? d.text.slice(r.start, r.end).replace(/\n/g, ' / ') : ''; return t.length > n ? t.slice(0, n) + '…' : t; };
function linkDialog(to) {
  const from = UI.linkFrom; if (!from) return;
  if (from.docId === to.docId && from.start < to.end && to.start < from.end) { toast('Les deux passages se chevauchent : choisissez un autre passage'); return; }
  let type = localStorage.getItem('glose:lastXl') || 'confirme';
  const side = r => `<div class="xlside"><div class="rmeta"><span class="src">${esc(docById(r.docId).name)} · § ${paraIndexAt(docById(r.docId), r.start) + 1}</span></div><blockquote>${esc(snip(r, 400))}</blockquote></div>`;
  openModal('Relier deux passages', `<div class="xlpair">${side(from)}<div class="xlmid">⇄</div>${side(to)}</div>
    <div class="xltypes">${XL_TYPES.map(([k, l, c]) => `<button class="xlt${k === type ? ' on' : ''}" data-xlt="${k}" style="--c:${c}">${l}</button>`).join('')}</div>
    <textarea id="xlNote" rows="2" placeholder="Note (facultatif) : en quoi ces passages se répondent"></textarea>
    <div class="btnrow"><button class="btn primary" id="xlOk">Relier</button><button class="btn ghost" data-mclose>Annuler</button></div>`, m => {
    $$('[data-xlt]', m).forEach(b => b.onclick = () => { type = b.dataset.xlt; $$('[data-xlt]', m).forEach(x => x.classList.toggle('on', x === b)); });
    $('#xlOk', m).onclick = () => { createLink(from, to, type, $('#xlNote', m).value.trim()); localStorage.setItem('glose:lastXl', type); closeModal(); cancelLink(); };
  });
}
function createLink(a, b, type, note, by) {
  pushUndo(); P.xlinks ||= []; P.xends ||= [];
  const id = 'x_' + uid(); P.xlinks.push({ id, type, note: note || '', created: Date.now(), ...(by ? { by } : {}) });
  for (const [side, r] of [['a', a], ['b', b]]) P.xends.push({ id: 'xe_' + uid(), linkId: id, side, docId: r.docId, start: r.start, end: r.end });
  log(`Correspondance « ${xlType(type)[1]} » : ${docById(a.docId).name} § ${paraIndexAt(docById(a.docId), a.start) + 1} ⇄ ${docById(b.docId).name} § ${paraIndexAt(docById(b.docId), b.start) + 1}${by === 'claude' ? ' (proposée par Claude)' : ''}`);
  touch(); if (UI.view === 'code') { rerenderRange(a.docId, a.start, a.end); rerenderRange(b.docId, b.start, b.end); }
  toast(`Passages reliés : ${xlType(type)[1]}`); return id;
}
function deleteLink(id) {
  const ends = xlEnds(id); pushUndo();
  P.xlinks = P.xlinks.filter(l => l.id !== id); P.xends = P.xends.filter(x => x.linkId !== id);
  touch(); if (UI.view === 'code') for (const x of ends) rerenderRange(x.docId, x.start, x.end); else renderAll();
  if (UI.insp?.type === 'xlink') { UI.insp = null; renderInspector(); }
  toastUndo('Correspondance supprimée');
}
function cleanLinks() {
  if (!P?.xends) return; const ok = new Set(P.documents.map(d => d.id));
  const bad = new Set(P.xends.filter(x => !ok.has(x.docId)).map(x => x.linkId));
  if (bad.size) { P.xlinks = P.xlinks.filter(l => !bad.has(l.id)); P.xends = P.xends.filter(x => !bad.has(x.linkId)); }
}
function xlEndHtml(x) {
  const d = docById(x.docId); if (!d) return '';
  return `<div class="ref xlref" data-open="${x.docId}|${x.start}|${x.end}"><div class="rmeta"><span class="src">${esc(d.name)} · § ${paraIndexAt(d, x.start) + 1}</span>${x.orphan ? '<span class="badge red">passage introuvable</span>' : ''}</div><blockquote>${esc(snip(x, 500))}</blockquote></div>`;
}
function renderLinkInspector(R) {
  const l = (P.xlinks || []).find(x => x.id === UI.insp.id); if (!l) { R.innerHTML = '<div class="insp-empty"><p>Correspondance supprimée.</p></div>'; return; }
  const [a, b] = xlEnds(l.id); const [, lab, col] = xlType(l.type);
  R.innerHTML = `<div class="ihead"><span class="eyebrow">Correspondance</span><h2 style="color:${col}">⇄ ${esc(lab)}</h2>${l.by === 'claude' ? '<p class="muted small">✳ proposée par Claude, validée</p>' : ''}</div>
    <div class="isec">${a ? xlEndHtml(a) : ''}<div class="xlarrow">⇅</div>${b ? xlEndHtml(b) : ''}</div>
    <div class="isec"><h4>Type</h4><div class="xltypes">${XL_TYPES.map(([k, t, c]) => `<button class="xlt${k === l.type ? ' on' : ''}" data-xlset="${k}" style="--c:${c}">${t}</button>`).join('')}</div>
      <h4>Note</h4><textarea id="xlEdit" rows="3" placeholder="En quoi ces passages se répondent">${esc(l.note || '')}</textarea></div>
    <div class="isec"><div class="btnrow"><button class="btn sm" id="xlSide">Voir côte à côte</button><button class="btn sm danger" id="xlDel">Supprimer le lien</button></div></div>`;
  // le type ou la note changent aussi ce qu'affiche la vue derrière : la source (bandes) ou les analyses (pastille, ✎)
  const behind = () => { if (UI.view === 'code') rerenderViewerKeep(); else if (UI.view === 'ana') renderAnalyses(); };
  $$('[data-xlset]', R).forEach(btn => btn.onclick = () => { if (l.type === btn.dataset.xlset) return; pushUndo(); l.type = btn.dataset.xlset; touch(); renderInspector(); behind(); });
  $('#xlEdit', R).onchange = e => { l.note = e.target.value.trim(); touch(); behind(); };
  $('#xlDel', R).onclick = () => deleteLink(l.id);
  $('#xlSide', R).onclick = () => { if (!a || !b) return; UI.docId = a.docId; UI.docId2 = b.docId !== a.docId ? b.docId : null; UI.view = 'code'; renderAll(); };
}
{ const ri0 = renderInspector0; renderInspector0 = function () { if (UI.insp?.type === 'xlink') { const R = $('#right'); return renderLinkInspector(R); } return ri0.apply(this, arguments); }; }
document.addEventListener('click', e => { const c = e.target.closest('[data-xend]'); if (!c || !P) return; e.stopPropagation(); const x = P.xends.find(y => y.id === c.dataset.xend); if (x) { UI.insp = { type: 'xlink', id: x.linkId }; showInspector(); renderInspector(); } }, true);

/* ---------- l'onglet Comparer des analyses ---------- */
A.cmp = A.cmp || { sub: 'links', type: '', code: '', sub2: true, docs: null, mode: 'presence', near: '', conv: 'all' };
const CMP_SUBS = [['links', 'Correspondances'], ['table', 'Tableau comparatif'], ['prox', 'Proximité'], ['conv', 'Convergences et silences']];
function cmpDocs() { const dp = scopeDocPred(A.scope); return P.documents.filter(dp); }
function compareView() {
  const C = A.cmp; let body = '';
  if (C.sub === 'links') body = cmpLinksHtml(); else if (C.sub === 'table') body = cmpTableHtml(); else if (C.sub === 'prox') body = cmpProxHtml(); else body = cmpConvHtml();
  return `<div class="subtabs">${CMP_SUBS.map(([k, l]) => `<button class="${C.sub === k ? 'on' : ''}" data-cmps="${k}">${l}</button>`).join('')}</div>${body}`;
}
function bindCompare() {
  $$('[data-cmps]').forEach(b => b.onclick = () => { A.cmp.sub = b.dataset.cmps; renderAnalyses(); });
  const C = A.cmp; const re = () => renderAnalyses();
  bindSel('#cmpType', C, 'type', re); bindSel('#cmpCode', C, 'code', re); bindSel('#cmpSub', C, 'sub2', re); bindSel('#cmpMode', C, 'mode', re); bindSel('#cmpNear', C, 'near', re); bindSel('#cmpConv', C, 'conv', re);
  $$('[data-cmpdoc]').forEach(cb => cb.onchange = () => { const s = new Set(C.docs || []); cb.checked ? s.add(cb.dataset.cmpdoc) : s.delete(cb.dataset.cmpdoc); C.docs = [...s]; re(); });
  $$('[data-xlopen]').forEach(b => b.onclick = () => { UI.insp = { type: 'xlink', id: b.dataset.xlopen }; showInspector(); renderInspector(); });
  $$('[data-open]').forEach(el => el.onclick = () => { const [d, s, e] = el.dataset.open.split('|'); openDoc(d, { start: +s, end: +e }); });
  $$('[data-pair]').forEach(td => td.onclick = () => { C.pair = td.dataset.pair; re(); });
  $$('[data-codeinsp]').forEach(b => b.onclick = () => { UI.insp = { type: 'code', id: b.dataset.codeinsp }; showInspector(); renderInspector(); });
  const x = $('#xlXlsx'); if (x) x.onclick = () => exportLinksXlsx().catch(err => toast(err.message, 'err'));
  const w = $('#xlDocx'); if (w) w.onclick = () => exportLinksDocx().catch(err => toast(err.message, 'err'));
  const t = $('#cmpDocx'); if (t) t.onclick = () => exportCompareDocx().catch(err => toast(err.message, 'err'));
}
function linksInScope() {
  const ok = new Set(cmpDocs().map(d => d.id)); const C = A.cmp;
  return (P.xlinks || []).filter(l => (!C.type || l.type === C.type)).map(l => ({ l, ends: xlEnds(l.id) })).filter(o => o.ends.length === 2 && o.ends.some(e => ok.has(e.docId)));
}
function cmpLinksHtml() {
  const L = linksInScope(); const C = A.cmp;
  return `${ctlRow(`Type <select id="cmpType">${optList(XL_TYPES.map(([k, l]) => [k, l]), C.type, 'tous')}</select><span class="muted">${pl(L.length, 'correspondance(s)')}</span><span class="figb"><button class="btn sm" id="xlXlsx">Table (.xlsx)</button><button class="btn sm" id="xlDocx">Table (Word)</button></span>`)}
    ${L.length ? `<div class="xltable">${L.sort((p, q) => q.l.created - p.l.created).map(({ l, ends: [a, b] }) => { const [, lab, col] = xlType(l.type); return `<div class="xlrow"><div class="xlcell" data-open="${a.docId}|${a.start}|${a.end}"><b>${esc(docById(a.docId)?.name || '')}</b> <span class="muted">§ ${paraIndexAt(docById(a.docId), a.start) + 1}</span><p>${esc(snip(a))}</p></div>
      <button class="xlbadge" data-xlopen="${l.id}" style="--c:${col}" title="${esc(l.note || 'Ouvrir la correspondance')}">⇄<br>${esc(lab)}${l.note ? '<br><span>✎</span>' : ''}</button>
      <div class="xlcell" data-open="${b.docId}|${b.start}|${b.end}"><b>${esc(docById(b.docId)?.name || '')}</b> <span class="muted">§ ${paraIndexAt(docById(b.docId), b.start) + 1}</span><p>${esc(snip(b))}</p></div></div>`; }).join('')}</div>`
      : `<div class="tips"><h4>Relier des passages</h4><ul><li>Sélectionnez un passage, clic droit › <b>Relier à un autre passage…</b>, puis sélectionnez le passage qui lui répond, dans la même source ou une autre (vue côte à côte conseillée).</li><li>Choisissez le type : confirme, contredit, précise, même événement, même formule.</li><li>Claude peut aussi proposer des correspondances (Claude › Suggestions), que vous validez.</li></ul></div>`}`;
}
function cmpTableHtml() {
  const C = A.cmp; const code = codeById(C.code);
  const ids = code ? (C.sub2 ? descendants(code.id) : [code.id]) : [];
  const pred = scopePred(A.scope); const docs = cmpDocs();
  const refsOf = d => P.refs.filter(r => r.docId === d.id && !r.orphan && ids.includes(r.codeId) && (!pred || pred(r))).sort((a, b) => a.start - b.start);
  const withAny = docs.filter(d => refsOf(d).length);
  const chosen = C.docs ? docs.filter(d => C.docs.includes(d.id)) : withAny.slice(0, 6);
  return `${ctlRow(`Thème <select id="cmpCode">${codeOptions(C.code, 'choisir un code…')}</select><label class="chk"><input type="checkbox" id="cmpSub"${C.sub2 ? ' checked' : ''}> avec les sous-codes</label>${code ? '<span class="figb"><button class="btn sm" id="cmpDocx">Exporter (Word)</button></span>' : ''}`)}
    ${code ? `<details class="cmpdocs"><summary>Sources comparées : ${chosen.length} sur ${docs.length}</summary><div class="ilist">${docs.map(d => `<label class="chk"><input type="checkbox" data-cmpdoc="${d.id}"${chosen.includes(d) ? ' checked' : ''}> ${esc(d.name)} <span class="muted">${refsOf(d).length}</span></label>`).join('')}</div></details>
    <div class="cmptab" style="--n:${Math.max(1, chosen.length)}">${chosen.map(d => { const rs = refsOf(d); return `<div class="cmpcol"><h4>${esc(d.name)} <span class="muted">${rs.length}</span></h4>${rs.length ? rs.map(r => `<div class="cmpq" data-open="${r.docId}|${r.start}|${r.end}"><span class="muted small">§ ${paraIndexAt(d, r.start) + 1}${ids.length > 1 ? ' · ' + esc(codeById(r.codeId).name) : ''}</span><p>${esc(snip(r, 600))}</p></div>`).join('') : '<p class="silence">— rien sur ce thème —</p>'}</div>`; }).join('')}</div>`
      : '<p class="muted pad">Choisissez un code : chaque source choisie devient une colonne, avec ses passages en regard. Les colonnes vides signalent un silence.</p>'}`;
}
function profiles(docs) {
  const leaf = new Map(); for (const r of P.refs) { if (r.orphan) continue; const k = r.docId; if (!leaf.has(k)) leaf.set(k, new Map()); const m = leaf.get(k); m.set(r.codeId, (m.get(r.codeId) || 0) + 1); }
  return new Map(docs.map(d => [d.id, leaf.get(d.id) || new Map()]));
}
function cosine(a, b, presence) {
  let dot = 0, na = 0, nb = 0; const w = v => presence ? (v ? 1 : 0) : v;
  for (const [k, v] of a) { const x = w(v); na += x * x; if (b.has(k)) dot += x * w(b.get(k)); }
  for (const v of b.values()) { const y = w(v); nb += y * y; }
  return na && nb ? dot / Math.sqrt(na * nb) : 0;
}
function cmpProxHtml() {
  const C = A.cmp; const docs = cmpDocs().filter(d => P.refs.some(r => r.docId === d.id && !r.orphan));
  if (docs.length < 2) return '<p class="muted pad">Il faut au moins deux sources codées dans la portée.</p>';
  const pr = profiles(docs); const pres = C.mode === 'presence';
  const S = (a, b) => cosine(pr.get(a.id), pr.get(b.id), pres);
  const short = s => s.length > 22 ? s.slice(0, 21) + '…' : s;
  const big = docs.length > 40;
  const target = docById(C.near) || docs[0];
  const near = docs.filter(d => d !== target).map(d => ({ d, s: S(target, d) })).sort((x, y) => y.s - x.s);
  let pairHtml = '';
  if (C.pair) { const [ia, ib] = C.pair.split('|'); const a = docById(ia), b = docById(ib); if (a && b) { const A1 = pr.get(a.id) || new Map(), B1 = pr.get(b.id) || new Map(); const both = [...A1.keys()].filter(k => B1.has(k)), onlyA = [...A1.keys()].filter(k => !B1.has(k)), onlyB = [...B1.keys()].filter(k => !A1.has(k)); const chips = ks => ks.map(k => codeById(k)).filter(Boolean).map(c => `<button class="tag" style="--c:${c.color}" data-codeinsp="${c.id}">${esc(c.name)}</button>`).join(' ') || '<span class="muted">—</span>'; pairHtml = `<div class="card pairbox"><h4>${esc(a.name)} ⇄ ${esc(b.name)} · ${Math.round(S(a, b) * 100)} %</h4><p><b>En commun</b> ${chips(both)}</p><p><b>Seulement ${esc(short(a.name))}</b> ${chips(onlyA)}</p><p><b>Seulement ${esc(short(b.name))}</b> ${chips(onlyB)}</p></div>`; } }
  return `${ctlRow(`Mesure <select id="cmpMode">${optList([['presence', 'codes présents (oui / non)'], ['volume', 'nombre de passages par code']], C.mode)}</select><span class="muted">similarité cosinus des profils de codes · 100 % = mêmes thèmes</span>`)}
    <div class="proxgrid"><div><h4>Les plus proches de <select id="cmpNear">${optList(docs.map(d => [d.id, d.name]), target.id)}</select></h4>
      <div class="nearlist">${near.slice(0, 12).map(({ d, s }) => `<div class="nearrow" data-pair="${target.id}|${d.id}"><span>${esc(d.name)}</span><span class="nbar"><i style="width:${Math.round(s * 100)}%"></i></span><b>${Math.round(s * 100)} %</b></div>`).join('')}</div></div>
      ${pairHtml}</div>
    ${big ? '<p class="muted">Plus de 40 sources : la carte de chaleur est masquée ; utilisez la liste ci-dessus ou réduisez la portée (dossier, attribut).</p>' : `<h4>Carte de proximité</h4><div class="mwrap"><table class="matrix prox"><tr><th></th>${docs.map(d => `<th class="vh"><span>${esc(short(d.name))}</span></th>`).join('')}</tr>${docs.map(a => `<tr><th class="rh" title="${esc(a.name)}">${esc(short(a.name))}</th>${docs.map(b => { if (a === b) return '<td class="diag"></td>'; const s = S(a, b); return `<td data-pair="${a.id}|${b.id}"${heatAttr(Math.round(s * 100), 100)} title="${esc(a.name)} ⇄ ${esc(b.name)}">${Math.round(s * 100) || ''}</td>`; }).join('')}</tr>`).join('')}</table></div><p class="muted small">Cliquez une case pour voir les codes partagés et ceux propres à chaque source.</p>`}`;
}
function cmpConvHtml() {
  const C = A.cmp; const docs = cmpDocs(); const N = docs.length;
  if (N < 2) return '<p class="muted pad">Il faut au moins deux sources dans la portée.</p>';
  const pred = scopePred(A.scope);
  const has = new Map(); for (const r of P.refs) { if (r.orphan || (pred && !pred(r))) continue; if (!has.has(r.codeId)) has.set(r.codeId, new Set()); has.get(r.codeId).add(r.docId); }
  const cover = c => { const s = new Set(); for (const id of descendants(c.id)) for (const d of has.get(id) || []) s.add(d); return docs.filter(d => s.has(d.id)); };
  const rows = P.codes.map(c => ({ c, docs: cover(c) })).filter(x => x.docs.length).sort((a, b) => b.docs.length - a.docs.length || collator.compare(a.c.name, b.c.name));
  const shared = rows.filter(x => x.docs.length / N >= .75), rare = rows.filter(x => x.docs.length <= 2 && N >= 4);
  const silences = []; for (const x of shared) for (const d of docs) if (!x.docs.includes(d)) silences.push({ d, c: x.c, n: x.docs.length });
  const bar = x => `<span class="nbar"><i style="width:${Math.round(x.docs.length / N * 100)}%;background:${x.c.color}"></i></span>`;
  const line = x => `<div class="convrow"><button class="tag" style="--c:${x.c.color}" data-codeinsp="${x.c.id}">${esc(codePath(x.c.id))}</button>${bar(x)}<b>${x.docs.length} / ${N}</b>${x.docs.length / N >= .6 && x.docs.length < N ? `<span class="muted small">absent de : ${docs.filter(d => !x.docs.includes(d)).map(d => esc(d.name)).slice(0, 6).join(', ')}${N - x.docs.length > 6 ? '…' : ''}</span>` : x.docs.length <= 2 ? `<span class="muted small">seulement : ${x.docs.map(d => esc(d.name)).join(', ')}</span>` : ''}</div>`;
  const pick = C.conv;
  return `${ctlRow(`Afficher <select id="cmpConv">${optList([['all', 'tous les codes'], ['shared', 'thèmes partagés (≥ 75 % des sources)'], ['rare', 'thèmes minoritaires (1 ou 2 sources)'], ['silence', 'silences notables']], pick)}</select><span class="muted">${pl(N, 'source(s)')} dans la portée</span>`)}
    ${pick === 'silence' ? (silences.length ? `<p class="muted small">Un silence = un thème abordé par au moins 75 % des sources, mais pas par celle-ci.</p><div class="convlist">${silences.sort((a, b) => collator.compare(a.d.name, b.d.name)).map(s => `<div class="convrow silrow"><b>${esc(s.d.name)}</b><span>ne parle pas de</span><button class="tag" style="--c:${s.c.color}" data-codeinsp="${s.c.id}">${esc(s.c.name)}</button><span class="muted small">(${s.n} / ${N} sources l’abordent)</span></div>`).join('')}</div>` : '<p class="muted pad">Aucun silence notable.</p>')
      : `<div class="convlist">${(pick === 'shared' ? shared : pick === 'rare' ? rare : rows).map(line).join('') || '<p class="muted pad">Rien à afficher.</p>'}</div>`}`;
}

/* ---------- exports : correspondances, tableau comparatif, table des pseudonymes ---------- */
const XLSX_MIME = { 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': ['.xlsx'] };
async function saveXlsx(sheets, name) {
  const wb = XLSX.utils.book_new();
  for (const [title, rows, widths] of sheets) { const ws = XLSX.utils.aoa_to_sheet(rows); if (widths) ws['!cols'] = widths.map(w => ({ wch: w })); XLSX.utils.book_append_sheet(wb, ws, title.slice(0, 31)); }
  const buf = XLSX.write(wb, { bookType: 'xlsx', type: 'array' });
  await saveBlob(new Blob([buf], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }), name, 'Classeur Excel', XLSX_MIME);
}
function linkRows(conf) {
  const cell = x => { const d = docById(x.docId); if (conf && d.privacy === 'nocite') return '[source non citable]'; if (conf && isRestricted(d.id, x.start, x.end)) return '[passage non citable]'; const t = d.text.slice(x.start, x.end).replace(/\s*\n\s*/g, ' '); return conf ? pseudonymize(t, d) : t; };
  return linksInScope().map(({ l, ends: [a, b] }) => [xlType(l.type)[1], docDisplayName(docById(a.docId), conf), paraIndexAt(docById(a.docId), a.start) + 1, cell(a), docDisplayName(docById(b.docId), conf), paraIndexAt(docById(b.docId), b.start) + 1, cell(b), l.note || '', l.by === 'claude' ? 'Claude (validé)' : '', new Date(l.created).toLocaleDateString('fr-FR'), etatRelue(docById(a.docId)), etatRelue(docById(b.docId))]);
}
const toujours = () => true;                                     // correspondances et comparatif : confidentialité toujours appliquée
var exportLinksXlsx = enConf(async function () {
  const rows = linkRows(true); if (!rows.length) { toast('Aucune correspondance à exporter'); return; }
  await saveXlsx([['Correspondances', [['Type', 'Source A', '§ A', 'Passage A', 'Source B', '§ B', 'Passage B', 'Note', 'Proposée par', 'Créée le', 'Transcription A', 'Transcription B'], ...rows], [16, 24, 6, 60, 24, 6, 60, 30, 14, 12, 14, 14]]], `Correspondances — ${safeName(P.name)}.xlsx`);
}, toujours);
var exportLinksDocx = enConf(async function () {
  const rows = linkRows(true); if (!rows.length) { toast('Aucune correspondance à exporter'); return; }
  const { Paragraph, TextRun, HeadingLevel, Packer, Table, TableRow, TableCell, WidthType, ShadingType } = docx;
  const cell = (t, w, head) => new TableCell({ width: { size: w, type: WidthType.PERCENTAGE }, shading: head ? { type: ShadingType.CLEAR, fill: 'E8E4DC' } : undefined, children: [new Paragraph({ children: [new TextRun({ text: String(t), size: 18, bold: !!head })] })] });
  const trs = [new TableRow({ tableHeader: true, children: [cell('Passage A', 38, 1), cell('Lien', 14, 1), cell('Passage B', 38, 1), cell('Note', 10, 1)] })];
  const nr = x => x === 'non relue' ? ` · ${NON_RELUE}` : '';
  for (const r of rows) trs.push(new TableRow({ children: [cell(`${r[1]}, § ${r[2]}${nr(r[10])}\n« ${r[3]} »`, 38), cell(r[0], 14), cell(`${r[4]}, § ${r[5]}${nr(r[11])}\n« ${r[6]} »`, 38), cell(r[7], 10)] }));
  const ch = [new Paragraph({ heading: HeadingLevel.TITLE, children: [new TextRun(`Correspondances entre passages — ${P.name}`)] }), new Table({ width: { size: 100, type: WidthType.PERCENTAGE }, rows: trs })];
  const nom = `Correspondances — ${safeName(P.name)}.docx`; await saveBlob(await Packer.toBlob(docxDoc(ch, true)), nom, 'Document Word', DOCX_MIME);
}, toujours);
var exportCompareDocx = enConf(async function () {
  const C = A.cmp; const code = codeById(C.code); if (!code) return;
  const ids = C.sub2 ? descendants(code.id) : [code.id]; const pred = scopePred(A.scope); const docs = cmpDocs();
  const refsOf = d => P.refs.filter(r => r.docId === d.id && !r.orphan && ids.includes(r.codeId) && (!pred || pred(r))).sort((a, b) => a.start - b.start);
  const chosen = C.docs ? docs.filter(d => C.docs.includes(d.id)) : docs.filter(d => refsOf(d).length).slice(0, 6);
  const { Paragraph, TextRun, HeadingLevel, Packer, Table, TableRow, TableCell, WidthType, ShadingType } = docx;
  const w = Math.floor(100 / Math.max(1, chosen.length));
  const txt = r => { const d = docById(r.docId); if (d.privacy === 'nocite' || isRestricted(d.id, r.start, r.end)) return '[non citable]'; return pseudonymize(d.text.slice(r.start, r.end).replace(/\s*\n\s*/g, ' '), d); };
  const head = new TableRow({ tableHeader: true, children: chosen.map(d => new TableCell({ width: { size: w, type: WidthType.PERCENTAGE }, shading: { type: ShadingType.CLEAR, fill: 'E8E4DC' }, children: [new Paragraph({ children: [new TextRun({ text: docDisplayName(d, true), bold: true, size: 18 })] })] })) });
  const body = new TableRow({ children: chosen.map(d => { const rs = refsOf(d); return new TableCell({ width: { size: w, type: WidthType.PERCENTAGE }, children: rs.length ? rs.flatMap(r => [new Paragraph({ children: [new TextRun({ text: `§ ${paraIndexAt(d, r.start) + 1}${mentionRelue(r)}`, size: 16, color: '777777' })] }), new Paragraph({ children: [new TextRun({ text: `« ${txt(r)} »`, size: 18 })] })]) : [new Paragraph({ children: [new TextRun({ text: '— rien sur ce thème —', italics: true, size: 18, color: '999999' })] })] }); }) });
  const ch = [new Paragraph({ heading: HeadingLevel.TITLE, children: [new TextRun(`${codePath(code.id)} — tableau comparatif`)] }), new Paragraph({ children: [new TextRun({ text: `${P.name} · ${new Date().toLocaleDateString('fr-FR')}`, italics: true, size: 18 })] }), new Table({ width: { size: 100, type: WidthType.PERCENTAGE }, rows: [head, body] })];
  const nom = `Comparatif — ${safeName(code.name)}.docx`; await saveBlob(await Packer.toBlob(docxDoc(ch, true)), nom, 'Document Word', DOCX_MIME);
}, toujours);
async function exportPseudoTable() {
  const ok = await askConfirm('Exporter la table des enquêtés et de leurs pseudonymes ?', 'Ce fichier associe les noms réels aux pseudonymes : il lève l’anonymat de vos enquêtés. Conservez-le à part du manuscrit et des exports, dans un emplacement protégé (dossier chiffré, FileVault ou BitLocker), et ne le transmettez pas.', { ok: 'Exporter quand même', danger: true });
  if (!ok) return;
  const nameAttr = P.attributes.find(isNameAttr);
  const fn = P.attributes.find(a => /fonction|profession/i.test(a.name)); const dateA = P.attributes.find(a => a.type === 'date');
  const docs = P.documents.filter(d => d.privacy === 'pseudo' || d.pseudonym || Object.values(d.speakers || {}).some(s => s.pseudonym) || (nameAttr && d.attrs?.[nameAttr.id]));
  const conf = { normal: 'citable', pseudo: 'pseudonymisée', nocite: 'ne jamais citer' };
  const rows = [['DOCUMENT CONFIDENTIEL — lève l’anonymat des enquêtés. Ne pas diffuser.'], [`${P.name} · exporté le ${new Date().toLocaleString('fr-FR')}`], [],
    ['Source', 'Enquêté (nom réel)', 'Pseudonyme', 'Fonction', 'Date', 'Durée', 'Mode', 'Consentement, citation', 'Locuteurs (nom → pseudonyme)', 'Confidentialité', 'Dossiers'],
    ...docs.sort((a, b) => collator.compare(a.name, b.name)).map(d => [d.name, nameAttr ? attrDisplay(nameAttr, d.attrs?.[nameAttr.id]) : '', d.pseudonym || '', fn ? d.attrs?.[fn.id] || '' : '', dateA ? attrDisplay(dateA, d.attrs?.[dateA.id]) : '', d.fiche?.duree || '', d.fiche?.mode || '', d.fiche?.consent || '', Object.entries(d.speakers || {}).filter(([, s]) => s.pseudonym).map(([l, s]) => `${l} → ${s.pseudonym}`).join(' ; '), conf[d.privacy] || '', foldersOfDoc(d).map(f => f.name).join(', ')])];
  const tbl = [['DOCUMENT CONFIDENTIEL'], [], ['Nom réel', 'Remplacé par'], ...(P.settings.pseudoTable || []).filter(p => p.from).map(p => [p.from, p.to])];
  await saveXlsx([['Enquêtés', rows, [28, 26, 18, 24, 12, 10, 14, 28, 36, 16, 20]], ['Table de pseudonymisation', tbl, [30, 30]]], `CONFIDENTIEL — enquêtés et pseudonymes — ${safeName(P.name)}.xlsx`);
  log('Table des enquêtés et pseudonymes exportée (document confidentiel)');
  touch();
}
{ const re = renderExport; renderExport = function () { const r = re.apply(this, arguments); const b = $('#xpseudo'); if (b) b.onclick = () => exportPseudoTable().catch(e => toast(e.message, 'err')); return r; }; }

/* ---------- Claude : correspondances dans le contexte et propositions ---------- */
{ const ac = aiContext; aiContext = () => enLot(() => {
  const ctx = ac(); const ok = new Set(ctx.sources.map(s => s.id));
  ctx.correspondances = (P.xlinks || []).map(l => { const [a, b] = xlEnds(l.id); if (!a || !b || !ok.has(a.docId) || !ok.has(b.docId)) return null; const da = docById(a.docId), db = docById(b.docId); return { type: xlType(l.type)[1], a: { source: a.docId, paragraphe: paraIndexAt(da, a.start) + 1, citation: aiSlice(da, a.start, a.end).slice(0, 500) }, b: { source: b.docId, paragraphe: paraIndexAt(db, b.start) + 1, citation: aiSlice(db, b.start, b.end).slice(0, 500) }, note: aiPseudo(l.note || '', null) }; }).filter(Boolean);
  ctx.dossiers = (P.folders || []).map(f => ({ nom: aiPseudo(folderPath(f.id), null), sources: f.docIds.filter(id => ok.has(id)) }));
  return ctx;
}); }
function aiLinkSugHtml(x, k) {
  const it = x.it; const da = aiFindDoc(it.source_a), db = aiFindDoc(it.source_b);
  const la = da ? aiLocate(da, it.citation_a, it.paragraphe_a) : { err: 'source A inconnue' }, lb = db ? aiLocate(db, it.citation_b, it.paragraphe_b) : { err: 'source B inconnue' };
  x._a = da && !la.err ? { docId: da.id, start: la.start, end: la.end } : null; x._b = db && !lb.err ? { docId: db.id, start: lb.start, end: lb.end } : null;
  const t = xlType(XL_TYPES.some(z => z[0] === it.type) ? it.type : (XL_TYPES.find(z => norm(z[1]) === norm(it.type || ''))?.[0] || 'autre'));
  x._type = t[0];
  return `<div class="sug" data-sug="${k}"><div class="rmeta"><span class="eyebrow">Correspondance proposée</span><span class="xlb" style="--c:${t[2]}">⇄ ${esc(t[1])}</span>${la.err || lb.err ? `<span class="badge red">${esc(la.err || lb.err)}</span>` : ''}</div>
    <div class="xlpair small"><div><b>${esc(da?.name || it.source_a)}</b>${aiPar(it.paragraphe_a) ? ' · § ' + aiPar(it.paragraphe_a) : ''}<blockquote>${esc(it.citation_a || '')}</blockquote></div><div class="xlmid">⇄</div><div><b>${esc(db?.name || it.source_b)}</b>${aiPar(it.paragraphe_b) ? ' · § ' + aiPar(it.paragraphe_b) : ''}<blockquote>${esc(it.citation_b || '')}</blockquote></div></div>
    ${it.justification ? `<p class="small muted">✳ ${esc(it.justification)}</p>` : ''}
    <div class="btnrow"><button class="btn sm primary" data-sok="${k}"${x._a && x._b ? '' : ' disabled'}>Relier</button><button class="btn sm ghost" data-sno="${k}">Refuser</button></div></div>`;
}
{ const sh = aiSugHtml; aiSugHtml = function (x, k) { return x.type === 'correspondances' ? aiLinkSugHtml(x, k) : sh.apply(this, arguments); }; }
on('open', () => { P.folders ||= []; P.xlinks ||= []; P.xends ||= []; cleanLinks(); UI.linkFrom = null; });
