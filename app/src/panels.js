/* Glose — © Enzo Jadot. Logiciel libre sous licence CeCILL v2.1 (voir LICENCE à la racine du dépôt). */
/* ===================== Colonnes latérales et inspecteur (v2) ===================== */

function renderLeft() {
  const L = $('#left');
  const f = norm(UI.docFilter);
  const docs = P.documents.filter(d => (!f || norm(d.name).includes(f)) && docStatusPass(d));
  const groups = new Map();
  for (const d of docs) { const g = d.attrs?.a_type || 'Sans type'; if (!groups.has(g)) groups.set(g, []); groups.get(g).push(d); }
  const order = [...(P.attributes.find(a => a.id === 'a_type')?.options || []), 'Sans type'];
  const gkeys = [...groups.keys()].sort((a, b) => (order.indexOf(a) + 1 || 99) - (order.indexOf(b) + 1 || 99) || collator.compare(a, b));
  const refCount = new Map(); for (const r of P.refs) if (!r.orphan) refCount.set(r.docId, (refCount.get(r.docId) || 0) + 1);
  const docsHtml = srcModeFolders() ? foldersHtml(docs, refCount) : gkeys.map(g => `<div class="grp">${esc(g)} <span>${groups.get(g).length}</span></div>` + groups.get(g).sort((a, b) => collator.compare(a.name, b.name)).map(d => ditemHtml(d, refCount, 0, '', g)).join('')).join('');
  const tab = UI.leftTab;
  let body = '';
  if (tab === 'codes') {
    const qc = quickCodes(), stats = codeCompteur(); const cf = norm(UI.codeFilter || '');
    const keep = new Set(); if (cf) for (const c of P.codes) if (norm(c.name).includes(cf)) { let x = c; while (x) { keep.add(x.id); x = x.parentId ? codeById(x.parentId) : null; } }
    const tree = (pid, depth) => childrenOf(pid).filter(c => !cf || keep.has(c.id)).map(c => {
      const kids = childrenOf(c.id).length; const st = stats(c.id, false); const sta = kids ? stats(c.id, true) : st;
      const col = UI.collapsed.has(c.id) && !cf; const qn = qc.indexOf(c.id);
      return `<div class="cnode${c.id === UI.codeId ? ' on' : ''}${cf && norm(c.name).includes(cf) ? ' match' : ''}" data-code="${c.id}" draggable="true" style="--d:${depth}" tabindex="-1">
        <span class="car">${kids ? (col ? '▸' : '▾') : ''}</span><i style="background:${c.color}"></i>
        <span class="cn">${esc(c.name)}</span>${c.memo ? '' : '<span class="nodef" title="Pas encore de définition">◌</span>'}
        <button class="fav${c.fav ? ' on' : ''}" data-fav="${c.id}" title="${c.fav ? 'Retirer des favoris' : 'Ajouter aux favoris (touches 1 à 9)'}">${c.fav ? '★' : '☆'}</button>${qn >= 0 && c.fav ? `<kbd class="qn">${qn + 1}</kbd>` : ''}
        <span class="cnt" title="${pl(st.refs, 'passage(s)')} dans ${pl(st.docs, 'source(s)')}${kids ? ` — avec sous-codes : ${sta.refs} / ${sta.docs}` : ''}">${(kids ? sta.refs : st.refs) || ''}</span>
      </div>${kids && !col ? tree(c.id, depth + 1) : ''}`;
    }).join('');
    body = `<div class="ctools"><input class="filter" id="codeFilter" placeholder="Filtrer les codes…" value="${esc(UI.codeFilter || '')}"><button class="icon" data-act="treemenu" title="Replier ou déplier les codes" aria-haspopup="menu">⋯</button></div>
      <div class="ctree" id="ctree" role="tree">${tree(null, 0) || (cf ? '<p class="muted pad">Aucun code ne correspond.</p>' : '<p class="muted pad">Pas encore de codes. Sélectionnez un passage dans une source pour créer le premier.</p>')}
      <div class="rootdrop" data-rootdrop="1">Déposer ici pour placer à la racine</div></div>`;
  } else if (tab === 'cases') {
    const cnt = new Map(); for (const l of P.caseLinks) cnt.set(l.caseId, (cnt.get(l.caseId) || 0) + 1);
    for (const d of P.documents) for (const k of d.caseIds || []) cnt.set(k, (cnt.get(k) || 0) + 1);
    body = `<div class="ctree">${P.cases.types.map(t => {
      const items = P.cases.items.filter(k => k.typeId === t.id).sort((a, b) => collator.compare(a.name, b.name));
      return `<div class="grp">${esc(t.name)} <span>${items.length}</span></div>` + items.map(k => `<div class="kitem${k.id === UI.caseId ? ' on' : ''}" data-case="${k.id}"><span class="kd">◆</span><span class="cn">${esc(k.name)}</span><span class="cnt">${cnt.get(k.id) || ''}</span></div>`).join('');
    }).join('') || '<p class="muted pad">Aucun cas. Les cas représentent des personnes, institutions, affaires, événements… Créez-en depuis un passage sélectionné, ou importez un tableau (CSV, Excel) dans l’onglet « Cas ».</p>'}</div>`;
  } else {
    const ms = [...P.memos].sort((a, b) => b.modified - a.modified);
    body = `<div class="ctree">${ms.map(m => `<div class="mitem${UI.insp?.type === 'memo' && UI.insp.id === m.id ? ' on' : ''}" data-memo="${m.id}"><span class="cn">${esc(m.title || 'Sans titre')}</span><span class="cnt">${fmtDay(m.modified)}</span></div>`).join('') || '<p class="muted pad">Aucun mémo. Les mémos accueillent vos réflexions analytiques ; ils peuvent être liés à des sources, codes, cas ou passages.</p>'}</div>`;
  }
  L.innerHTML = `
    <section class="lsec docs">
      <div class="lhead"><h3>Sources <span class="muted">${P.documents.length}</span></h3>${P.documents.length ? '<button class="icon" data-act="srcmenu" title="Ranger les sources" aria-haspopup="menu">⇅</button>' : ''}<button class="icon" data-act="import" title="Importer des sources">＋</button></div>
      ${P.documents.length > 6 ? `<input class="filter" id="docFilter" placeholder="Filtrer les sources…" value="${esc(UI.docFilter)}">` : ''}${statusFilterHtml()}
      <div class="dlist">${docsHtml || '<p class="muted pad">Aucune source importée.</p>'}</div>
    </section>
    <section class="lsec codes">
      <div class="ltabs">
        <button data-ltab="codes" class="${tab === 'codes' ? 'on' : ''}">Codes <span>${P.codes.length}</span></button>
        <button data-ltab="cases" class="${tab === 'cases' ? 'on' : ''}">Cas <span>${P.cases.items.length}</span></button>
        <button data-ltab="memos" class="${tab === 'memos' ? 'on' : ''}">Mémos <span>${P.memos.length}</span></button>
        <button class="icon" data-act="${tab === 'codes' ? 'newcode' : tab === 'cases' ? 'newcase' : 'newmemo'}" title="Nouveau">＋</button>
      </div>
      ${body}
    </section>`;
  const inp = $('#docFilter'); if (inp) inp.oninput = debounce(() => { UI.docFilter = inp.value; renderLeft(); const i = $('#docFilter'); i.focus(); i.setSelectionRange(i.value.length, i.value.length); }, 200);
  const cfi = $('#codeFilter'); if (cfi) { cfi.oninput = debounce(() => { UI.codeFilter = cfi.value; renderLeft(); const i = $('#codeFilter'); i.focus(); i.setSelectionRange(i.value.length, i.value.length); }, 150); cfi.onkeydown = e => { if (e.key === 'Escape') { UI.codeFilter = ''; renderLeft(); } }; }
}

/* ---------- opérations sur les codes ---------- */
function startRename(codeId) {
  const el = $(`.cnode[data-code="${codeId}"] .cn`); if (!el) return;
  const c = codeById(codeId);
  el.innerHTML = `<input class="rename" value="${esc(c.name)}">`;
  const i = el.querySelector('input'); i.focus(); i.select();
  let done = false;
  const fin = ok => {
    if (done) return; done = true;
    const v = i.value.trim();
    if (ok && v && v !== c.name) { pushUndo(); log(`Code renommé : « ${c.name} » → « ${v} »`); c.name = v; touch(); }
    renderLeft(); renderInspector(); if (UI.view === 'code') rerenderViewerKeep();
  };
  i.onkeydown = e => { if (e.key === 'Enter') fin(true); if (e.key === 'Escape') fin(false); e.stopPropagation(); };
  i.onblur = () => fin(true);
}
async function newCodeInline(parent = UI.codeId || null) {
  const name = await askText(parent ? `Nouveau sous-code de « ${codeById(parent).name} »` : 'Nouveau code', '', parent ? 'Pour créer un code à la racine, désélectionnez d’abord le code courant (Échap dans l’arbre).' : '', 'Nom du code');
  if (!name) return;
  const c = createCode(name, parent); if (parent) UI.collapsed.delete(parent);
  UI.codeId = c.id; UI.leftTab = 'codes'; UI.insp = { type: 'code', id: c.id }; renderLeft(); renderInspector();
}
function moveCode(id, newParent, refId, pos) {
  if (id === newParent || id === refId) return;
  if (newParent && descendants(id).includes(newParent)) { toast('Impossible : un code ne peut pas être placé sous un de ses sous-codes'); return; }
  const c = codeById(id);
  if (!refId && (c.parentId || null) === (newParent || null)) return;
  pushUndo(); c.parentId = newParent || null; if (newParent) UI.collapsed.delete(newParent);
  if (refId) { const sib = childrenOf(newParent).filter(x => x.id !== id); const i = sib.findIndex(x => x.id === refId); sib.splice(pos === 'after' ? i + 1 : i, 0, c); sib.forEach((x, k) => x.order = k); }
  log(`Code déplacé : « ${c.name} » → ${newParent ? '« ' + codePath(newParent) + ' »' : 'racine'}`);
  touch(); renderLeft(); renderInspector();
}
async function deleteCode(id) {
  const ids = descendants(id); const n = P.refs.filter(r => ids.includes(r.codeId)).length;
  const name = codeById(id).name;
  if (n > 0) backup('avant-suppression-code');
  pushUndo(); log(`Code supprimé : « ${codePath(id)} » (${pl(ids.length, 'code(s)')}, ${pl(n, 'passage(s)')})`);
  P.codes = P.codes.filter(c => !ids.includes(c.id)); P.refs = P.refs.filter(r => !ids.includes(r.codeId));
  for (const m of P.memos || []) m.links = (m.links || []).filter(l => !(l.t === 'code' && ids.includes(l.id)));   // un mémo lié au code supprimé reste, sans ce lien
  if (ids.includes(UI.codeId)) UI.codeId = null; UI.insp = UI.docId ? { type: 'doc', id: UI.docId } : null;
  touch(); renderAll(); toastUndo(`« ${name} » supprimé${ids.length > 1 ? ` avec ${pl(ids.length - 1, 'sous-code(s)')}` : ''}${n ? ` (${pl(n, 'passage(s)')})` : ''}`);
}
async function mergeCode(id, into) {
  if (!into || into === id) return;
  if (descendants(id).includes(into)) { toast('Impossible de fusionner dans un sous-code'); return; }
  const a = codeById(id), b = codeById(into);
  backup('avant-fusion');
  pushUndo(); log(`Fusion de codes : « ${codePath(id)} » → « ${codePath(into)} »`);
  const moving = P.refs.filter(r => r.codeId === id);
  P.refs = P.refs.filter(r => r.codeId !== id);
  const ex = [b, a].map(c => c.exampleRefId && [...moving, ...P.refs].find(r => r.id === c.exampleRefId)).find(Boolean);
  for (const r of moving) { const n = addRef(r.docId, into, r.start, r.end, { noUndo: true }); if (n && r.comment) n.comment = [n.comment, r.comment].filter(Boolean).join('\n'); }
  // l'exemple type (celui du code d'arrivée, sinon celui du code absorbé) suit le passage, même s'il a été réuni à un passage voisin
  if (ex) b.exampleRefId = P.refs.find(r => r.codeId === into && r.docId === ex.docId && r.start <= ex.start && r.end >= ex.end)?.id || null;
  for (const c of P.codes) if (c.parentId === id) c.parentId = into;
  for (const m of P.memos || []) {   // les mémos liés au code absorbé passent au code d'arrivée
    if (!(m.links || []).some(l => l.t === 'code' && l.id === id)) continue;
    const had = m.links.some(l => l.t === 'code' && l.id === into);
    m.links = m.links.filter(l => !(l.t === 'code' && l.id === id)); if (!had) m.links.push({ t: 'code', id: into });
  }
  for (const k of ['memo', 'incl', 'excl']) if (a[k]) b[k] = [b[k], `[depuis « ${a.name} »] ${a[k]}`].filter(Boolean).join('\n\n');
  P.codes = P.codes.filter(c => c.id !== id);
  UI.codeId = into; UI.insp = { type: 'code', id: into }; touch(); renderAll(); toastUndo(`« ${a.name} » fusionné dans « ${b.name} »`);
}
function newMemo(title, links = []) {
  const m = { id: 'm_' + uid(), title: title || 'Nouveau mémo', text: '', links, created: Date.now(), modified: Date.now() };
  P.memos.push(m); UI.leftTab = 'memos'; log(`Mémo créé : « ${m.title} »`); touch(); return m;
}
function linkLabel(l) {
  if (l.t === 'doc') return docById(l.id) ? '▤ ' + docById(l.id).name : null;
  if (l.t === 'pos') { const d = docById(l.id); return d ? `▤ ${d.name} § ${paraIndexAt(d, l.start) + 1}` : null; }
  if (l.t === 'code') return codeById(l.id) ? '● ' + codeById(l.id).name : null;
  if (l.t === 'case') return caseById(l.id) ? '◆ ' + caseById(l.id).name : null;
  return null;
}
function memosLinkedTo(t, id) { return P.memos.filter(m => m.links.some(l => (l.t === t || (t === 'doc' && l.t === 'pos')) && l.id === id)); }

/* ---------- inspecteur ---------- */
function refCard(r, opts = {}) {
  const d = docById(r.docId), c = codeById(r.codeId); if (!d || !c) return '';
  const t = refText(r); const lab = speakerAt(d, r.start);
  const pin = opts.pin ? `<button class="lnk pin" data-pin="${r.id}" title="Choisir comme exemple type du code">${!opts.pinned ? '☆' : opts.nom ? '★' : '★ exemple type'}</button>` : '';
  return `<div class="ref" data-open="${r.id}">
    <div class="rmeta">${opts.showCode !== false ? `<span class="tag" style="--c:${c.color}" title="${esc(codePath(c.id))}">${esc(c.name)}</span>` : ''}
      <span class="src">${opts.sansSource && !opts.nom ? '' : esc(d.name) + ' · '}§ ${paraIndexAt(d, r.start) + 1}${opts.sansSource && minuteAt(d, r.start) ? ' · ' + minuteAt(d, r.start) : ''}${d.pageStarts ? ' · p. ' + pageAt(d, r.start) : ''}${lab ? ' · ' + esc(lab) : ''}</span>
      ${isRestricted(r.docId, r.start, r.end) ? '<span class="badge red" title="Exclu des exports de citations">non citable</span>' : ''}
      ${opts.sansSource && (!opts.pinned || opts.nom) ? '' : pin}</div>
    <blockquote>${esc(t.length > 900 && !opts.full ? t.slice(0, 900) + '…' : t)}</blockquote>
    ${r.comment ? `<div class="rcom">✎ ${esc(r.comment)}</div>` : ''}${opts.sansSource ? `<div class="ract">${opts.pinned && !opts.nom ? '' : pin}` : ''}<button class="ctxb" data-ctx="${r.docId}|${r.start}|${r.end}" title="Afficher le paragraphe précédent et suivant">± contexte</button><button class="ctxb" data-cite="${r.id}" title="Copier la citation et sa note de bas de page">❝ citer</button>${opts.sansSource ? '</div>' : ''}</div>`;
}
/* la minute écrite au début du paragraphe, sans les zéros inutiles (« 4:12 ») ; rien si la transcription n'est pas minutée */
function minuteAt(d, pos) {
  const p = paras(d)[paraIndexAt(d, pos)], m = p && new RegExp(TS_RE.source).exec(d.text.slice(p.start, Math.min(p.end, p.start + 80)));
  return m ? m[1].replace(/^0+:(?=\d+:)/, '').replace(/^0(?=\d)/, '') : '';
}
function contextHtml(docId, start, end) {
  const d = docById(docId); const ps = paras(d); const a = paraIndexAt(d, start), b = paraIndexAt(d, Math.max(start, end - 1));
  const pre = a > 0 ? d.text.slice(ps[a - 1].start, ps[a - 1].end) : '', post = b < ps.length - 1 ? d.text.slice(ps[b + 1].start, ps[b + 1].end) : '';
  return `${pre ? `<div class="ctxp">§ ${a} — ${esc(pre)}</div>` : ''}<div class="ctxm">${esc(d.text.slice(ps[a].start, ps[b].end))}</div>${post ? `<div class="ctxp">§ ${b + 2} — ${esc(post)}</div>` : ''}`;
}
function passageCard(p, extra = '') {
  const d = docById(p.docId); if (!d) return '';
  return `<div class="ref" data-goto-doc="${p.docId}" data-s="${p.start}" data-e="${p.end}"><div class="rmeta"><span class="src">${esc(d.name)} · § ${paraIndexAt(d, p.start) + 1}</span>${extra}</div><blockquote>${esc(d.text.slice(p.start, p.end).slice(0, 1200))}</blockquote><button class="ctxb" data-ctx="${p.docId}|${p.start}|${p.end}">± contexte</button></div>`;
}
function renderInspector() {
  const I0 = UI.insp; const nextAct = I0?.type === 'refs' && (I0.ids || []).length ? ((I0.ids || []).includes(UI.activeRef) ? UI.activeRef : (I0.ids.length === 1 ? I0.ids[0] : null)) : null;
  if (nextAct !== (UI.activeRef || null)) { const old = P.refs.find(x => x.id === UI.activeRef); UI.activeRef = nextAct; const nw = P.refs.find(x => x.id === nextAct); if (UI.view === 'code') { if (old) rerenderRange(old.docId, old.start, old.end); if (nw) rerenderRange(nw.docId, nw.start, nw.end); } }
  syncAct(); renderInspector0();
  $$('#right .isec').forEach(s => { const h = s.querySelector(':scope > h4'); if (h && h.firstChild) s.dataset.fold = (UI.insp?.type || '') + ':' + h.firstChild.textContent.trim().slice(0, 30); });
  applyFolds($('#right'));
}
function renderInspector0() {
  const R = $('#right'); const I = UI.insp;
  if (!I) { R.innerHTML = firstStepsHtml() || `<div class="insp-empty"><p>L’inspecteur affiche ici les propriétés de la source, du code, du cas, du mémo ou des passages sélectionnés.</p></div>`; return; }
  if (I.type === 'doc') return renderDocInspector(R, docById(I.id));
  if (I.type === 'code') return renderCodeInspector(R, codeById(I.id));
  if (I.type === 'refs') return renderRefsInspector(R, I);
  if (I.type === 'case') return renderCaseInspector(R, caseById(I.id));
  if (I.type === 'memo') return renderMemoInspector(R, memoById(I.id));
  if (I.type === 'list') return renderPassageList(R, I);
}
function attrInput(a, v, data = 'attr') {
  if (a.type === 'choice') { const opts = [...a.options]; if (v && !opts.includes(v)) opts.push(v); return `<select data-${data}="${a.id}"><option value=""></option>${opts.map(o => `<option${o === v ? ' selected' : ''}>${esc(o)}</option>`).join('')}<option value="__new">＋ autre valeur…</option></select>`; }
  if (a.type === 'date') return `<input type="date" data-${data}="${a.id}" value="${esc(v || '')}">`;
  if (a.type === 'number') return `<input type="number" data-${data}="${a.id}" value="${esc(v || '')}" placeholder="Ajouter…">`;
  return `<input data-${data}="${a.id}" value="${esc(v || '')}" placeholder="Ajouter…">`;
}
function bindAttrInputs(R, list, target, data = 'attr', after) {
  $$(`[data-${data}]`, R).forEach(el => el.onchange = () => {
    const a = list.find(x => x.id === el.dataset[data]); let v = el.value;
    if (v === '__new') { askText(`Nouvelle valeur pour « ${a.name} »`).then(x => { x = (x || '').trim(); if (x && !a.options.includes(x)) a.options.push(x); target.attrs = target.attrs || {}; if (x) target.attrs[a.id] = x; touch(); if (after) after(); }); return; }
    target.attrs = target.attrs || {}; target.attrs[a.id] = v; touch();
    // une date se saisit en plusieurs morceaux (jour, mois, année) et « change » à chaque morceau ; pendant le passage
    // d'un morceau à l'autre, Chromium rend même brièvement la main au document. On enregistre donc tout de suite,
    // mais on ne redessine l'inspecteur qu'une fois le champ réellement quitté.
    if (el.type === 'date') { el._dirty = true; return; }
    if (after) after();
  });
  $$(`input[type="date"][data-${data}]`, R).forEach(el => {
    el.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); el.blur(); } });
    el.addEventListener('blur', () => setTimeout(() => { if (P && el._dirty && document.activeElement !== el && el.isConnected) { el._dirty = false; if (after) after(); } }, 0));
  });
}
function renderDocInspector(R, d) {
  if (!d) { UI.insp = null; return renderInspector(); }
  const rs = P.refs.filter(r => r.docId === d.id && !r.orphan);
  const orph = [...P.refs.filter(r => r.docId === d.id && r.orphan), ...P.caseLinks.filter(l => l.docId === d.id && l.orphan)];
  const byCode = new Map(); for (const r of rs) byCode.set(r.codeId, (byCode.get(r.codeId) || 0) + 1);
  const spk = Object.entries(d.speakers || {});
  const caseOpts = P.cases.items.filter(k => !d.caseIds.includes(k.id)).sort((a, b) => collator.compare(a.name, b.name)).map(k => [k.id, k.name]);
  const allCases = P.cases.items.map(k => [k.id, k.name]).sort((a, b) => collator.compare(a[1], b[1]));
  const memos = memosLinkedTo('doc', d.id);
  R.innerHTML = `
    <div class="ihead"><input class="title-in" id="docName" aria-label="Nom de la source" value="${esc(d.name)}">
      <div class="dstrow">${[['', 'À traiter'], ['wip', WIPI + ' En cours'], ['done', '✓ Traitée']].map(([k, l]) => `<button class="${(d.status || '') === k ? 'on' : ''}${k === 'done' ? ' okb' : ''}" data-dstset="${k}">${l}</button>`).join('')}</div>${folderLineHtml(d)}</div>
    <div class="isec"><h4>Attributs <button class="lnk" data-act="attrs">Gérer…</button></h4>
      <div class="attrs">${P.attributes.map(a => `<label><span>${esc(a.name)}</span>${attrInput(a, d.attrs?.[a.id])}</label>`).join('')}
        <label><span>Zotero</span><span class="zrow"><input id="docKey" placeholder="Ajouter…" title="Clé de citation Zotero (citekey Better BibTeX)" value="${esc(d.citekey || '')}">${d.citekey ? `<a class="lnk" href="zotero://select/items/@${encodeURIComponent(d.citekey)}" title="Ouvrir dans Zotero (Better BibTeX)">↗</a>` : ''}</span></label></div></div>
    <div class="isec"><h4>Cas rattachés à toute la source</h4>
      <div class="chips">${d.caseIds.map(id => caseById(id) ? `<span class="kpill" data-case="${id}">◆ ${esc(caseById(id).name)} <button class="x" data-unlinkdoc="${id}">×</button></span>` : '').join('') || '<span class="muted small">aucun</span>'}</div>
      ${P.cases.items.length ? `<select id="docAddCase">${optList(caseOpts, '', '＋ Rattacher un cas…')}</select>` : '<p class="muted small">Créez des cas dans l’onglet Cas.</p>'}</div>
    ${spk.length ? `<div class="isec"><h4>Locuteurs <span class="muted">${spk.length}</span> <button class="lnk" data-act="speakers">Attribuer…</button> <button class="lnk spk-redetect" data-act="redetect" title="Relire les « Nom : » en début de paragraphe">Redétecter</button></h4>
      ${d.rolesDevines ? '<p class="muted small spkdev"><span>Rôles devinés d’après les questions posées : à vérifier.</span><button class="btn sm" data-spkok="1">C’est juste</button></p>' : ''}
      <div class="spk-list">${spk.map(([lab, s]) => `<div class="spk-b"><div class="spk-n" title="${esc(lab)}">${esc(lab)}<button class="x spk-x" data-spkdel="${esc(lab)}" title="Retirer ce locuteur : ses paragraphes ne sont plus traités comme des tours de parole (le texte n’est pas modifié)" aria-label="Retirer ${esc(lab)}">×</button></div>
        <div class="spk-g"><label>Rôle<select data-spkrole="${esc(lab)}">${optList(Object.entries(ROLES).filter(([k]) => k), s.role)}</select></label>
        <label>Cas<select data-spkcase="${esc(lab)}">${optList(allCases, s.caseId, '—')}</select></label>
        <label>Pseudonyme<input data-spkpseudo="${esc(lab)}" value="${esc(s.pseudonym || '')}" placeholder="Ajouter…"></label></div></div>`).join('')}</div>
      <p class="muted small">Le rôle permet de limiter recherches, analyses et exports à la parole des enquêtés.${d.spkIgnore?.length ? ` ${d.spkIgnore.length} retiré${d.spkIgnore.length > 1 ? 's' : ''} (${d.spkIgnore.map(esc).join(', ')}) · <button class="lnk" data-spkrestore="1">rétablir</button>` : ''}</p></div>`
      : d.tr ? '<div class="isec"><h4>Locuteurs</h4><p class="muted small">Ils apparaîtront ici avec le texte.</p></div>' : `<div class="isec"><h4>Locuteurs</h4><p class="muted small">Aucun tour de parole détecté (format attendu : « Nom : … » en début de paragraphe, ou « M. X. — … » pour des débats). <button class="lnk" data-act="redetect">relancer</button></p>${d.transcript || d.kind === 'txt' ? '<button class="btn sm" data-act="speakers">Attribuer les tours de parole…</button><p class="muted small">Pour une transcription automatique (Whisper) : indiquez qui parle, paragraphe par paragraphe, au clavier.</p>' : ''}</div>`}
    ${ficheHtml(d)}
    <div class="isec"><h4>Confidentialité</h4>
      <div class="attrs"><label><span>Statut</span><select id="docPriv">${optList([['normal', 'Citable normalement'], ['pseudo', 'Pseudonymiser dans les exports'], ['nocite', 'Ne jamais citer (exclue des exports)']], d.privacy)}</select></label>
      ${d.privacy === 'pseudo' ? `<label><span>Pseudonyme</span><input id="docPseudo" value="${esc(d.pseudonym || '')}" placeholder="ex. Enquêté A"></label>` : ''}</div>
      <p class="muted small">${pl(P.restricted.filter(x => x.docId === d.id && !x.orphan).length, 'passage(s) marqué(s) non citable(s)')}.</p>
      ${NATIVE ? `<label class="chk"><input type="checkbox" id="docAi"${d.aiExclude || d.privacy === 'nocite' ? '' : ' checked'}${d.privacy === 'nocite' ? ' disabled' : ''}> Claude peut lire cette source${P.settings.ai ? '' : ' <span class="muted small">(Claude est désactivé pour ce projet)</span>'}</label>` : ''}</div>
    <div class="isec"><h4>Média</h4>
      ${multi(d) ? partiesFiche(d) : d.media ? `<p class="small">♪ ${esc(d.media.name)}${d.tr ? '' : ' <button class="lnk" data-act="unmedia">retirer</button>'}</p>` : '<p class="muted small">Associez l’enregistrement : les horodatages [00:12:34] de la transcription deviendront cliquables.</p>'}
      <div class="partb"${d.tr ? ' hidden' : ''}><label class="btn sm"${multi(d) ? ' style="display:none"' : ''}>${d.media ? 'Remplacer' : 'Associer'} un fichier audio/vidéo…<input type="file" id="docMedia" accept="audio/*,video/*" hidden></label>
      ${d.media ? '<label class="btn sm" title="L’entretien a été enregistré en plusieurs fichiers">Ajouter la suite…<input type="file" id="docSuite" accept="audio/*,video/*" hidden></label>' : ''}${multi(d) && d.media ? '<button class="btn sm" data-act="unmedia">Retirer les enregistrements</button>' : ''}</div></div>
    <div class="isec"><h4>Mémo de la source</h4><textarea id="docMemo" rows="4" placeholder="Contexte, conditions de l’entretien, impressions…">${esc(d.memo || '')}</textarea>
      ${memos.length ? `<div class="chips">${memos.map(m => `<span class="mpill" data-memo="${m.id}">✎ ${esc(m.title)}</span>`).join('')}</div>` : ''}</div>
    <div class="isec"><h4>Codage</h4><p class="muted">${pl(rs.length, 'passage(s)')} · ${pl(byCode.size, 'code(s)')} · ${words(d.text).toLocaleString('fr-FR')} mots</p>
      <div class="cbars">${[...byCode.entries()].sort((a, b) => b[1] - a[1]).slice(0, 12).map(([id, n]) => { const c = codeById(id); return c ? `<div class="cbar" data-code="${id}"><span>${esc(c.name)}</span><b>${n}</b><i style="background:${c.color};width:${Math.max(6, 100 * n / Math.max(...byCode.values()))}%"></i></div>` : ''; }).join('')}</div></div>
    ${orph.length ? `<div class="isec warnbox"><h4>${pl(orph.length, 'rattachement(s)')} à reprendre</h4><p class="muted small">Ces passages n’ont pas été retrouvés après la mise à jour de la source.</p>
      ${orph.map(r => `<div class="ref"><div class="rmeta"><span class="tag" style="--c:${r.codeId ? codeById(r.codeId)?.color : '#7b4b94'}">${esc(r.codeId ? codeById(r.codeId)?.name : '◆ ' + (caseById(r.caseId)?.name || ''))}</span></div><blockquote>${esc(r.orphanText || '')}</blockquote><button class="lnk" data-delorphan="${r.id}">retirer</button></div>`).join('')}</div>` : ''}
    <div class="isec meta"><p>${d.kind.toUpperCase()} · importée le ${fmtDate(d.importedAt)}${d.ocr ? ` · texte obtenu par OCR (confiance ${d.ocr.confidence} %)` : ''}${d.transcript ? ` · ${d.transcript.glose ? `transcrite sur cet ordinateur (Whisper ${esc(d.transcript.glose)})` : `transcription ${d.transcript.format.toUpperCase()} (${d.transcript.segments} segments${d.transcript.timed ? ', horodatée' : ''})`}${d.transcript.propre?.n || d.transcript.propre?.ponct ? ` · mise au propre dans Glose : ${[d.transcript.propre.n ? proCompte(d.transcript.propre) : '', d.transcript.propre.ponct ? 'ponctuation rétablie' : ''].filter(Boolean).join(', ')}` : ''}${d.transcript.claude ? ` · nettoyée avec Claude : ${pl(d.transcript.claude.c, 'correction(s)')} et ${d.transcript.claude.t} tours de parole acceptés, ${d.transcript.claude.non} refusés` : ''}${d.transcript.relue ? ` · relue le ${fmtDate(d.transcript.relue)}` : ''}` : ''}${d.edited ? ` · <b>texte modifié dans Glose</b> (${d.edited.n} fois, dernière le ${fmtDate(d.edited.last)})` : ''}${d.path ? `<br><code>${esc(d.path)}</code>` : d.tr || d.transcript?.glose ? '' : '<br>copie importée (hors du dossier du projet)'}</p>
      ${d.path && FS.mode === 'fs' && !multi(d) ? '<button class="btn sm" data-act="reimport">Relire la source</button>' : ''}
      ${d.path && FS.dir?.native ? '<button class="btn sm" data-act="opensrc">Ouvrir le fichier</button>' : ''}
      ${d.kind === 'pdf' && d.path && NATIVE ? `<button class="btn sm" data-act="ocr" title="Refaire la lecture du PDF par reconnaissance de caractères (pour les scans ou les PDF mal lus)">${d.ocr ? 'Refaire l’OCR' : 'Lire par OCR'}</button>` : ''}
      <button class="btn sm danger" data-act="deldoc">Retirer du projet</button>
      <p class="muted small">Corriger une coquille : clic droit sur le paragraphe › Modifier ce paragraphe.</p></div>`;
  $('#docName').onchange = e => { const v = e.target.value.trim(); if (v && v !== d.name) { log(`Source renommée : « ${d.name} » → « ${v} »`); d.name = v; touch(); renderLeft(); if (UI.view === 'code') rerenderViewerKeep(); } };
  $('#docKey').onchange = e => { d.citekey = e.target.value.trim().replace(/^@/, ''); touch(); renderDocInspector(R, d); };
  $('#docMemo').oninput = debounce(e => { d.memo = e.target.value; touch(); }, 400);
  bindAttrInputs(R, P.attributes, d, 'attr', () => { renderDocInspector(R, d); renderLeft(); });
  const ac = $('#docAddCase'); if (ac) ac.onchange = () => { if (ac.value) { pushUndo(); d.caseIds.push(ac.value); log(`Source « ${d.name} » rattachée au cas « ${caseById(ac.value).name} »`); touch(); renderDocInspector(R, d); renderLeft(); } };
  $$('[data-unlinkdoc]', R).forEach(b => b.onclick = e => { e.stopPropagation(); pushUndo(); d.caseIds = d.caseIds.filter(x => x !== b.dataset.unlinkdoc); touch(); renderDocInspector(R, d); });
  $$('[data-spkdel]', R).forEach(b => b.onclick = () => {
    const lab = b.dataset.spkdel; pushUndo([d.id]); d.spkIgnore = [...new Set([...(d.spkIgnore || []), lab])]; delete d.speakers[lab];
    log(`Locuteur retiré de « ${d.name} » : ${lab}`); touch(); if (UI.view === 'code') rerenderViewerKeep(); renderInspector(); toastUndo(`« ${lab} » n’est plus traité comme un locuteur`);
  });
  $$('[data-spkrestore]', R).forEach(b => b.onclick = () => { pushUndo([d.id]); d.spkIgnore = []; d.speakers = detectSpeakers(d, d.speakers || {}); touch(); if (UI.view === 'code') rerenderViewerKeep(); renderInspector(); });
  $$('[data-spkrole]', R).forEach(s => s.onchange = () => { d.speakers[s.dataset.spkrole].role = s.value; if (d.rolesDevines) { trRolesVus(d); $('.spkdev', R)?.remove(); } touch(); rerenderIfCode(); });
  $$('[data-spkcase]', R).forEach(s => s.onchange = () => { d.speakers[s.dataset.spkcase].caseId = s.value; touch(); });
  $$('[data-spkpseudo]', R).forEach(s => s.onchange = () => { d.speakers[s.dataset.spkpseudo].pseudonym = s.value.trim(); touch(); });
  $('#docPriv').onchange = e => { d.privacy = e.target.value; log(`Confidentialité de « ${d.name} » : ${e.target.selectedOptions[0].text}`); touch(); renderDocInspector(R, d); renderLeft(); rerenderIfCode(); };
  const ps = $('#docPseudo'); if (ps) ps.onchange = () => { d.pseudonym = ps.value.trim(); touch(); };
  $$('[data-dstset]', R).forEach(b => b.onclick = () => setDocStatus(d, b.dataset.dstset || null)); bindFiche(d, R);
  const ai = $('#docAi'); if (ai) ai.onchange = () => setAiExclude(d, !ai.checked);
  if ($('#docSuite')) $('#docSuite').onchange = async e => { const f = e.target.files[0]; if (!f) return; try { toast('Copie du média…'); await ajouterPartie(d, f); renderDocInspector(R, d); rerenderIfCode(); toast('Enregistrement ajouté à la suite'); } catch (err) { toast('Impossible d’ajouter l’enregistrement : ' + err.message, 'err'); } };
  $$('[data-part]').forEach(i => i.onchange = async e => { const f = e.target.files[0], k = +i.dataset.part; if (!f) return; try { toast('Copie du média…'); await associerPartie(d, k, f); renderDocInspector(R, d); renderLeft(); rerenderIfCode(); toast('Média associé'); } catch (err) { toast('Impossible d’associer le média : ' + err.message, 'err'); } });
  $('#docMedia').onchange = async e => { const f = e.target.files[0]; if (!f) return; try { toast('Copie du média…'); await attachMedia(d, f); renderDocInspector(R, d); renderLeft(); rerenderIfCode(); toast('Média associé'); } catch (err) { toast('Impossible d’associer le média : ' + err.message, 'err'); } };
}
function renderCodeInspector(R, c) {
  if (!c) { UI.insp = null; return renderInspector(); }
  const agg = UI.inclSub !== false; const ids = agg ? descendants(c.id) : [c.id];
  const role = UI.codeRole || '';
  const rs = refsFor(ids, role ? r => roleAt(docById(r.docId), r.start) === role : null); const nd = new Set(rs.map(r => r.docId)).size;
  const opts = codesInTreeOrder().filter(x => !descendants(c.id).includes(x.code.id)).map(x => [x.code.id, ' '.repeat(x.depth) + x.code.name]);
  const ex = c.exampleRefId && P.refs.find(r => r.id === c.exampleRefId);
  const memos = memosLinkedTo('code', c.id);
  // la fiche montre la définition et les passages ; couleurs, critères vides et rangement s'ouvrent à la demande
  const F = UI.fiche?.id === c.id ? UI.fiche : (UI.fiche = { id: c.id });
  const crit = (id, titre, aide, v) => v || F.crit ? `<h4 class="sub">${titre}</h4><textarea id="${id}" rows="1" placeholder="${aide}">${esc(v || '')}</textarea>` : '';
  const parSource = new Map(); for (const r of rs) parSource.set(r.docId, (parSource.get(r.docId) || 0) + 1);
  // les passages hors de l'écran ne sont pas mis en page (relief.css) ; redessinée, la fiche garde les hauteurs connues et ne saute pas
  const hauteurs = new Map(R._fiche === c.id ? $$('.fpass .ref', R).map(e => [e.dataset.open, e.getBoundingClientRect().height]) : []), defile = hauteurs.size ? R.scrollTop : 0; R._fiche = c.id;
  let src = null;
  const cartes = rs.map(r => { const tete = r.docId !== src ? `<div class="rsrc"><span>${esc(docById(r.docId)?.name || '')}</span><b>${parSource.get(r.docId)}</b></div>` : ''; src = r.docId; return tete + refCard(r, { showCode: r.codeId !== c.id, sansSource: true, pin: true, pinned: r.id === c.exampleRefId }); }).join('');
  R.innerHTML = `
    <div class="ihead fcode">
      <div class="crow"><button class="cpast" id="codePast" style="--c:${c.color}" title="Changer la couleur" aria-label="Changer la couleur du code" aria-expanded="${!!F.sw}"></button><input class="title-in" id="codeName" value="${esc(c.name)}" aria-label="Nom du code"><button class="icon" data-act="codemenu" title="Actions sur ce code" aria-label="Actions sur ce code">⋯</button></div>
      ${c.parentId ? `<p class="muted path">${esc(codePath(c.parentId))} ›</p>` : ''}
      <div class="fcoul"${F.sw ? '' : ' hidden'}><div class="swatches${c.parentId ? '' : ' many'}" role="radiogroup" aria-label="Couleur du code">${(() => {
        // teintes déjà prises par un autre code de premier niveau : estompées, avec son nom au survol
        const taken = new Map(c.parentId ? [] : P.codes.filter(x => !x.parentId && x.id !== c.id).map(x => [String(x.color).toLowerCase(), x.name]));
        return (c.parentId ? NUANCES.map((_, k) => nuance(codeById(c.parentId)?.color || c.color, k)).slice(0, 6) : PALETTE).map((h, i) => { const nm = c.parentId ? 'Nuance ' + (i + 1) : PALETTE_NAMES[i], by = taken.get(h.toLowerCase()); return `<button class="sw${h.toLowerCase() === String(c.color).toLowerCase() ? ' on' : ''}${by ? ' taken' : ''}" data-sw="${h}" style="--c:${h}" title="${esc(nm + (by ? ' — déjà prise par « ' + by + ' »' : ''))}" aria-label="${esc(nm + (by ? ', déjà prise' : ''))}"></button>`; }).join('');
      })()}</div><label class="fautre"><input type="color" id="codeColor" value="${c.color}"> Autre couleur…</label></div></div>
    <div class="isec tools frange"${F.range ? '' : ' hidden'}>
      <label>Parent <select id="codeParent">${optList(opts, c.parentId, '— racine —')}</select></label>
      <label>Fusionner dans <select id="codeMerge">${optList(opts, '', '…')}</select></label>
    </div>
    <div class="isec fdef"><h4>Définition</h4><textarea id="codeMemo" rows="1" placeholder="Ce que recouvre le code, définition opératoire…">${esc(c.memo || '')}</textarea>
      ${crit('codeIncl', 'Critères d’inclusion', 'Coder quand…', c.incl)}${crit('codeExcl', 'Critères d’exclusion', 'Ne pas coder quand… (voir plutôt tel code)', c.excl)}
      ${ex ? `<h4 class="sub">Exemple type</h4><div class="parsrc exemple">${refCard(ex, { showCode: false, sansSource: true, nom: true, pin: true, pinned: true })}</div>` : F.crit ? '<h4 class="sub">Exemple type</h4><p class="muted small">Cliquez ☆ sur un passage ci-dessous pour en faire l’exemple type.</p>' : ''}
      ${!F.crit && !(c.incl && c.excl && ex) ? `<button class="lnk fcrit" id="codeCrit">${c.incl || c.excl || ex ? 'Compléter les critères ou l’exemple type' : 'Ajouter des critères ou un exemple type'}</button>` : ''}
      ${memos.length ? `<div class="chips">${memos.map(m => `<span class="mpill" data-memo="${m.id}">✎ ${esc(m.title)}</span>`).join('')}</div>` : ''}</div>
    <div class="isec fpass"><h4>Passages <span class="muted">${rs.length} dans ${pl(nd, 'source(s)')}</span></h4>
      <div class="inline-opts">${childrenOf(c.id).length ? `<label class="chk"><input type="checkbox" id="inclSub"${agg ? ' checked' : ''}> Avec les sous-codes</label>` : ''}
      <label class="fparole">Parole <select id="codeRole">${optList([['', 'toutes'], ['enquete', 'enquêtés'], ['enqueteur', 'enquêteur'], ['autre', 'autres']], role)}</select></label></div>
      <div class="reflist parsrc">${cartes || '<p class="muted">Aucun passage codé.</p>'}</div></div>`;
  // jamais affiché : hauteur estimée d'après la longueur du passage (une trentaine de signes par ligne), pour que la barre de défilement dise vrai
  const fiches = $$('.fpass .ref', R), cs = fiches[0] && getComputedStyle(fiches[0]), bords = cs ? ['paddingTop', 'paddingBottom', 'borderTopWidth', 'borderBottomWidth'].reduce((n, k) => n + (parseFloat(cs[k]) || 0), 0) : 0;   // la hauteur déclarée est celle du contenu
  fiches.forEach((e, i) => { const r = rs[i], n = Math.min(900, r.end - r.start), h = hauteurs.get(r.id); e.style.containIntrinsicSize = `auto ${h ? h - bords : Math.ceil(n / 31) * 22.5 + (r.codeId !== c.id ? 44 : 25)}px`; });
  $$('.fdef textarea', R).forEach(t => { const h = () => { t.style.height = 'auto'; t.style.height = t.scrollHeight + 'px'; }; h(); t.addEventListener('input', h); });
  if (defile) R.scrollTop = defile;
  $('#codePast').onclick = () => { F.sw = !F.sw; $('.fcoul', R).hidden = !F.sw; $('#codePast').setAttribute('aria-expanded', F.sw); };
  if ($('#codeCrit')) $('#codeCrit').onclick = () => { F.crit = true; renderInspector(); $('#codeIncl')?.focus(); };
  const tx = (id, key, label) => { if (!$(id)) return; $(id).oninput = debounce(e => { c[key] = e.target.value; touch(); }, 400); $(id).onchange = () => log(`${label} modifiée : « ${c.name} »`); };
  $('#codeName').onchange = e => { const v = e.target.value.trim(); if (v && v !== c.name) { pushUndo(); log(`Code renommé : « ${c.name} » → « ${v} »`); c.name = v; touch(); renderLeft(); rerenderIfCode(); } };
  // couleur : une teinte de la palette (ou une nuance du parent) ; les sous-codes suivent en nuances
  const setColor = h => { pushUndo(); c.color = h; const down = p => childrenOf(p.id).forEach((k, i) => { k.color = nuance(p.color, i); down(k); }); down(c); touch(); renderLeft(); renderInspector(); rerenderIfCode(); };
  $('#codeColor').onchange = e => setColor(e.target.value);
  $$('[data-sw]').forEach(b => b.onclick = () => setColor(b.dataset.sw));
  tx('#codeMemo', 'memo', 'Définition'); tx('#codeIncl', 'incl', 'Critères d’inclusion'); tx('#codeExcl', 'excl', 'Critères d’exclusion');
  $('#codeParent').onchange = e => moveCode(c.id, e.target.value || null);
  $('#codeMerge').onchange = e => mergeCode(c.id, e.target.value);
  const s = $('#inclSub'); if (s) s.onchange = () => { UI.inclSub = s.checked; renderCodeInspector(R, c); };
  $('#codeRole').onchange = e => { UI.codeRole = e.target.value; renderCodeInspector(R, c); };
}
function rerenderIfCode() { if (UI.view === 'code') rerenderViewerKeep(); }
function renderRefsInspector(R, I) {
  const rs = (I.ids || []).map(id => P.refs.find(r => r.id === id)).filter(Boolean);
  const ls = (I.links || []).map(id => P.caseLinks.find(l => l.id === id)).filter(Boolean);
  const xs = (I.rx || []).map(id => P.restricted.find(x => x.id === id)).filter(Boolean);
  if (!rs.length && !ls.length && !xs.length) { UI.insp = UI.docId ? { type: 'doc', id: UI.docId } : null; return renderInspector(); }
  R.innerHTML = `<div class="ihead"><span class="eyebrow">À cet endroit</span><h2>${[rs.length && pl(rs.length, 'codage(s)'), ls.length && ls.length + ' cas', xs.length && 'passage non citable'].filter(Boolean).join(' · ')}</h2></div>
    ${rs.map(r => { const c = codeById(r.codeId); const d = docById(r.docId); return `
      <div class="isec refedit" style="--c:${c.color}">
        <div class="rmeta"><span class="tag" style="--c:${c.color}" data-code="${c.id}" title="${esc(codePath(c.id))}">${codeTagHtml(c.id)}</span><span class="src" title="Paragraphe ${paraIndexAt(d, r.start) + 1}">§ ${paraIndexAt(d, r.start) + 1}</span><button class="btn sm danger" data-delref="${r.id}" title="Décoder ce passage" aria-label="Décoder ce passage">${lu('eraser')}</button></div>
        <blockquote>${esc(refText(r))}</blockquote>
        ${boundsHtml(r)}
        <textarea data-com="${r.id}" rows="2" placeholder="Annotation sur ce passage…">${esc(r.comment || '')}</textarea>
        <div class="btnrow"><select data-recode="${r.id}">${codeOptions('', 'Déplacer vers…')}</select>
          <button class="btn sm" data-extend="${r.id}" title="Étendre ce codage au tour de parole entier">↔ Tour</button>
          <button class="btn sm" data-cite="${r.id}" title="Copier la citation et sa note (${MOD}⇧C)">❝ Citer</button>
          <button class="btn sm" data-xlfrom="${r.id}" title="Relier ce passage à un passage d’un autre entretien">⇄ Relier</button></div>
      </div>`; }).join('')}
    ${ls.map(l => `<div class="isec refedit"><div class="rmeta"><span class="kpill" data-case="${l.caseId}">◆ ${esc(caseById(l.caseId)?.name || '')}</span></div><blockquote>${esc(docById(l.docId).text.slice(l.start, l.end))}</blockquote><div class="btnrow"><button class="btn sm danger" data-dellink="${l.id}">Détacher du cas</button></div></div>`).join('')}
    ${xs.map(x => `<div class="isec refedit"><div class="rmeta"><span class="badge red">non citable</span></div><blockquote>${esc(docById(x.docId).text.slice(x.start, x.end))}</blockquote><input data-rxnote="${x.id}" placeholder="Motif (ex. propos off, demande de l’enquêté)" value="${esc(x.note || '')}"><div class="btnrow"><button class="btn sm" data-delrx="${x.id}">Rendre citable</button></div></div>`).join('')}`;
  $$('[data-com]', R).forEach(t => { t.oninput = debounce(() => { const r = P.refs.find(x => x.id === t.dataset.com); if (r) { r.comment = t.value; touch(); } }, 400); t.onblur = () => { const r = P.refs.find(x => x.id === t.dataset.com); if (r && UI.view === 'code' && P.settings.margin === 'labels') rerenderRange(r.docId, r.start, r.end); }; });
  $$('[data-rxnote]', R).forEach(t => t.onchange = () => { const x = P.restricted.find(y => y.id === t.dataset.rxnote); if (x) { x.note = t.value; touch(); } });
  $$('[data-recode]', R).forEach(s => s.onchange = () => {
    const r = P.refs.find(x => x.id === s.dataset.recode); if (!r || !s.value) return;
    pushUndo(); P.refs = P.refs.filter(x => x !== r);
    const n = addRef(r.docId, s.value, r.start, r.end, { noUndo: true }); if (n && r.comment) n.comment = r.comment;
    UI.insp = { type: 'refs', ids: I.ids.map(id => id === r.id ? n.id : id), links: I.links, rx: I.rx }; if (UI.activeRef === r.id) UI.activeRef = n.id;
    renderLeft(); if (UI.view === 'code') rerenderRange(r.docId, n.start, n.end); renderInspector();
  });
}
function deleteRef(id) {
  const r = P.refs.find(x => x.id === id);
  pushUndo(); P.refs = P.refs.filter(r => r.id !== id); touch();
  if (UI.insp?.type === 'refs') UI.insp.ids = (UI.insp.ids || []).filter(x => x !== id);
  if (UI.activeRef === id) UI.activeRef = null;
  renderLeft(); if (r && UI.view === 'code') rerenderRange(r.docId, r.start, r.end); else if (UI.view === 'code') rerenderViewerKeep(); renderInspector(); toastUndo('Codage retiré');
}
function renderCaseInspector(R, k) {
  if (!k) { UI.insp = null; return renderInspector(); }
  const t = caseTypeById(k.typeId);
  const docs = P.documents.filter(d => d.caseIds.includes(k.id));
  const spk = []; for (const d of P.documents) for (const [lab, s] of Object.entries(d.speakers || {})) if (s.caseId === k.id) spk.push({ d, lab });
  const links = P.caseLinks.filter(l => l.caseId === k.id && !l.orphan);
  const inCase = P.refs.filter(r => !r.orphan && casesOfRange(r.docId, r.start, r.end).includes(k.id));
  const byCode = new Map(); for (const r of inCase) byCode.set(r.codeId, (byCode.get(r.codeId) || 0) + 1);
  const memos = memosLinkedTo('case', k.id);
  R.innerHTML = `<div class="ihead"><span class="eyebrow">Cas · ${esc(t?.name || '')}</span><input class="title-in" id="caseName" value="${esc(k.name)}"></div>
    <div class="isec"><h4>Attributs <button class="lnk" data-act="casetypes">Gérer…</button></h4>
      <div class="attrs">${(t?.attrs || []).map(a => `<label><span>${esc(a.name)}</span>${attrInput(a, k.attrs?.[a.id], 'kattr')}</label>`).join('') || '<p class="muted small">Ce type de cas n’a pas encore d’attributs.</p>'}
      <label><span>Type</span><select id="caseType">${optList(P.cases.types.map(x => [x.id, x.name]), k.typeId)}</select></label></div></div>
    <div class="isec"><h4>Mémo</h4><textarea id="caseMemo" rows="3">${esc(k.memo || '')}</textarea>
      ${memos.length ? `<div class="chips">${memos.map(m => `<span class="mpill" data-memo="${m.id}">✎ ${esc(m.title)}</span>`).join('')}</div>` : ''}</div>
    <div class="isec"><h4>Rattachements</h4>
      ${docs.length ? `<p class="small">Sources entières : ${docs.map(d => `<a class="lnk" data-doc="${d.id}">${esc(d.name)}</a>`).join(', ')}</p>` : ''}
      ${spk.length ? `<p class="small">Locuteur : ${spk.map(x => `${esc(x.lab)} <span class="muted">(${esc(x.d.name)})</span>`).join(', ')}</p>` : ''}
      <div class="reflist">${links.map(l => passageCard(l)).join('') || (docs.length || spk.length ? '' : '<p class="muted small">Sélectionnez un passage puis « Rattacher à un cas ».</p>')}</div></div>
    <div class="isec"><h4>Codes dans ce cas <span class="muted">${pl(inCase.length, 'passage(s)')}</span></h4>
      <div class="cbars">${[...byCode.entries()].sort((a, b) => b[1] - a[1]).map(([id, n]) => { const c = codeById(id); return c ? `<div class="cbar" data-casecode="${id}"><span>${esc(c.name)}</span><b>${n}</b><i style="background:${c.color};width:${Math.max(6, 100 * n / Math.max(...byCode.values()))}%"></i></div>` : ''; }).join('') || '<p class="muted small">Aucun passage codé rattaché.</p>'}</div></div>
    <div class="isec"><div class="btnrow"><button class="btn sm" data-act="memocase">✎ Mémo</button><button class="btn sm danger" data-act="delcase">Supprimer le cas</button></div></div>`;
  $('#caseName').onchange = e => { const v = e.target.value.trim(); if (v) { k.name = v; touch(); renderLeft(); } };
  $('#caseMemo').oninput = debounce(e => { k.memo = e.target.value; touch(); }, 400);
  $('#caseType').onchange = e => { k.typeId = e.target.value; touch(); renderCaseInspector(R, k); renderLeft(); };
  bindAttrInputs(R, t?.attrs || [], k, 'kattr', () => renderCaseInspector(R, k));
  $$('[data-casecode]', R).forEach(b => b.onclick = () => { const items = inCase.filter(r => r.codeId === b.dataset.casecode); UI.insp = { type: 'list', title: `${codeById(b.dataset.casecode).name} — ${k.name}`, items }; renderInspector(); });
}
async function deleteCase(id) {
  const k = caseById(id);
  pushUndo(P.documents.filter(d => d.caseIds?.includes(id) || Object.values(d.speakers || {}).some(s => s.caseId === id)).map(d => d.id)); log(`Cas supprimé : « ${k.name} »`);
  P.cases.items = P.cases.items.filter(x => x.id !== id); P.caseLinks = P.caseLinks.filter(l => l.caseId !== id);
  for (const d of P.documents) { d.caseIds = d.caseIds.filter(x => x !== id); for (const s of Object.values(d.speakers || {})) if (s.caseId === id) s.caseId = ''; }
  UI.caseId = null; UI.insp = null; touch(); renderAll(); toastUndo(`Cas « ${k.name} » supprimé`);
}
function renderMemoInspector(R, m) {
  if (!m) { UI.insp = null; return renderInspector(); }
  R.innerHTML = `<div class="ihead"><span class="eyebrow">Mémo · modifié le ${fmtDate(m.modified)}</span><input class="title-in" id="memoTitle" value="${esc(m.title)}"></div>
    <div class="isec"><textarea id="memoText" rows="16" placeholder="Réflexion analytique, hypothèse, piste… (Markdown accepté)">${esc(m.text)}</textarea></div>
    <div class="isec"><h4>Liens</h4><div class="chips">${m.links.map((l, i) => { const lab = linkLabel(l); return lab ? `<span class="lpill" data-mlink="${i}">${esc(lab)} <button class="x" data-unmlink="${i}">×</button></span>` : ''; }).join('') || '<span class="muted small">aucun</span>'}</div>
      <div class="btnrow">${UI.docId ? '<button class="btn sm" data-mlinkadd="doc">＋ source ouverte</button>' : ''}${UI.codeId ? '<button class="btn sm" data-mlinkadd="code">＋ code sélectionné</button>' : ''}${UI.caseId ? '<button class="btn sm" data-mlinkadd="case">＋ cas sélectionné</button>' : ''}</div></div>
    <div class="isec"><button class="btn sm danger" data-act="delmemo">Supprimer le mémo</button></div>`;
  const up = () => { m.modified = Date.now(); touch(); };
  $('#memoTitle').onchange = e => { m.title = e.target.value.trim() || 'Sans titre'; up(); renderLeft(); };
  $('#memoText').oninput = debounce(e => { m.text = e.target.value; up(); }, 400);
  $$('[data-unmlink]', R).forEach(b => b.onclick = e => { e.stopPropagation(); m.links.splice(+b.dataset.unmlink, 1); up(); renderMemoInspector(R, m); });
  $$('[data-mlinkadd]', R).forEach(b => b.onclick = () => { const t = b.dataset.mlinkadd; const id = t === 'doc' ? UI.docId : t === 'code' ? UI.codeId : UI.caseId; if (!m.links.some(l => l.t === t && l.id === id)) m.links.push({ t, id }); up(); renderMemoInspector(R, m); });
  $$('[data-mlink]', R).forEach(b => b.onclick = () => { const l = m.links[+b.dataset.mlink]; if (l.t === 'doc') openDoc(l.id); else if (l.t === 'pos') { const keep = UI.insp; openDoc(l.id, l); UI.insp = keep; renderInspector(); } else if (l.t === 'code') { UI.codeId = l.id; UI.leftTab = 'codes'; renderLeft(); } else if (l.t === 'case') { UI.caseId = l.id; UI.leftTab = 'cases'; renderLeft(); } });
}

/* ---------- gestion des attributs des sources ---------- */
function attrManagerHtml(list, title) {
  return `<p class="muted">${title}</p>
    <div class="attrmgr">${list.map(a => `
      <div class="arow" data-aid="${a.id}">
        <input class="an" value="${esc(a.name)}">
        <select class="at">${optList([['choice', 'liste'], ['text', 'texte'], ['date', 'date'], ['number', 'nombre']], a.type)}</select>
        <textarea class="ao" rows="2" placeholder="une valeur par ligne" ${a.type !== 'choice' ? 'disabled' : ''}>${esc((a.options || []).join('\n'))}</textarea>
        ${a.id === 'a_type' ? '<span></span>' : `<button class="icon danger" data-adel="${a.id}" title="Supprimer">✕</button>`}
      </div>`).join('')}</div>
    <button class="btn sm" id="addAttr">＋ Ajouter un attribut</button>`;
}
function bindAttrManager(m, list, refresh, onDelete) {
  $$('.arow', m).forEach(row => {
    const a = list.find(x => x.id === row.dataset.aid);
    row.querySelector('.an').onchange = e => { a.name = e.target.value.trim() || a.name; touch(); };
    row.querySelector('.at').onchange = e => { a.type = e.target.value; a.options = a.options || []; touch(); refresh(); };
    row.querySelector('.ao').onchange = e => { a.options = e.target.value.split('\n').map(s => s.trim()).filter(Boolean); touch(); };
  });
  $$('[data-adel]', m).forEach(b => b.onclick = async () => { if (!(await askConfirm('Supprimer cet attribut ?', 'Toutes ses valeurs seront effacées.', { ok: 'Supprimer', danger: true }))) return; const i = list.findIndex(a => a.id === b.dataset.adel); list.splice(i, 1); onDelete(b.dataset.adel); touch(); refresh(); });
  $('#addAttr', m).onclick = () => { list.push({ id: 'a_' + uid(), name: 'Nouvel attribut', type: 'text', options: [] }); touch(); refresh(); };
}
function manageAttributes() {
  const html = () => attrManagerHtml(P.attributes, 'Les attributs décrivent vos sources (enquêté, institution, date…) et servent de colonnes ou de filtres dans les analyses. L’attribut « Type » sert à regrouper les sources.');
  openModal('Attributs des sources', html(), m => {
    const refresh = () => { $('.mbody', m).innerHTML = html(); bind(); };
    const bind = () => bindAttrManager(m, P.attributes, refresh, id => { for (const d of P.documents) delete d.attrs?.[id]; });
    bind();
  }, () => { renderInspector(); renderLeft(); });
}

/* ---------- modale générique ---------- */
function openModal(title, html, onOpen, onClose, wide) {
  const M = $('#modal');
  // 4.2 : vraie fenêtre de dialogue pour les lecteurs d'écran ; le focus y entre, puis revient où il était
  if (M.style.display !== 'flex') M._back = document.activeElement;
  M.innerHTML = `<div class="mbox${wide ? ' wide' : ''}" role="dialog" aria-modal="true" aria-labelledby="mTitle" tabindex="-1"><div class="mhead"><h2 id="mTitle">${esc(title)}</h2><button class="icon" data-mclose aria-label="Fermer">✕</button></div><div class="mbody">${html}</div></div>`;
  M.style.display = 'flex'; M._onClose = onClose;
  if (onOpen) onOpen(M);
  const box = M.querySelector('.mbox'); if (box && !box.contains(document.activeElement)) box.focus({ preventScroll: true });
}
function closeModal() {
  const M = $('#modal'); M.style.display = 'none'; const f = M._onClose; M._onClose = null;
  const b = M._back; M._back = null; if (b && b.isConnected && typeof b.focus === 'function') { try { b.focus({ preventScroll: true }); } catch { } }
  if (f) f();
}
/* titre de la fenêtre ouverte, quand son état change */
function setModalTitle(t) { const h = document.getElementById('mTitle'); if (h) h.textContent = t; }
