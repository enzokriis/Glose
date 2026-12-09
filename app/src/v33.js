/* Glose — © Enzo Jadot. Logiciel libre sous licence CeCILL v2.1 (voir LICENCE à la racine du dépôt). */
/* ===================== Glose 3.3 : dossiers, fiche d'entretien, renommer, comparer et relier les entretiens, table des pseudonymes ===================== */

/* ---------- renommer une source ---------- */
async function renameDoc(d) {
  if (!d) return;
  const n = await askText('Renommer la source', d.name, 'Le nom change dans Glose seulement : le fichier sur le disque garde le sien.');
  if (!n || !n.trim() || n.trim() === d.name) return;
  log(`Source renommée : « ${d.name} » → « ${n.trim()} »`); d.name = n.trim(); touch(); renderAll();
}
/* double-clic robuste : la liste est redessinée entre les deux clics, l'événement dblclick natif se perd */
{ let last = { id: null, t: 0 }; document.addEventListener('click', e => { const di = e.target.closest('#left .ditem'); if (!di || !P || e.button !== 0 || e.target.closest('.dst')) { last.id = null; return; } const now = performance.now(); if (last.id === di.dataset.doc && now - last.t < 450) { last.id = null; const d = docById(di.dataset.doc); if (d) setTimeout(() => renameDoc(d), 0); return; } last = { id: di.dataset.doc, t: now }; }, true); }
document.addEventListener('keydown', e => {
  if (e.key !== 'F2' || !P || e.target.closest('input, textarea, select')) return;
  if (document.activeElement?.closest('.cnode')) return;   // F2 sur un code : renommer le code
  const d = docById(UI.docId); if (d && (UI.view === 'code' || document.activeElement?.closest('#left'))) { e.preventDefault(); renameDoc(d); }
});

/* ---------- fiche de l'entretien (discrète : section repliée de l'inspecteur) ---------- */
const FICHE = [
  ['duree', 'Durée', 'text', '1 h 15'], ['mode', 'Mode', 'choice', ['', 'présentiel', 'visioconférence', 'téléphone', 'écrit']],
  ['enreg', 'Enregistrement', 'choice', ['', 'oui', 'partiel', 'non (notes)']], ['consent', 'Consentement, citation', 'text', 'accord oral, citer sous pseudonyme…'],
  ['presents', 'Personnes présentes', 'text', 'collaborateur, attaché de presse…'], ['contact', 'Prise de contact', 'text', 'par courriel, via…'],
];
function tsDuration(d) { let max = 0, m; TS_RE.lastIndex = 0; while ((m = TS_RE.exec(d.text))) max = Math.max(max, tsToSec(m[1])); if (!max) return ''; const h = Math.floor(max / 3600), mn = Math.round(max % 3600 / 60); return h ? `${h} h ${String(mn).padStart(2, '0')}` : `${mn} min`; }
function ficheHtml(d) {
  const f = d.fiche || {}; const guess = tsDuration(d);
  return `<div class="isec fiche"><h4>Fiche de l’entretien${Object.values(f).some(Boolean) ? '' : ' <span class="muted small">vide</span>'}</h4>
    <p class="muted small">Date, enquêté, fonction et lieu sont dans les attributs ci-dessus. Ici : les conditions de réalisation.</p>
    <div class="attrs">${FICHE.map(([k, l, t, o]) => `<label><span>${l}</span>${t === 'choice' ? `<select data-fiche="${k}">${o.map(v => `<option value="${esc(v)}"${(f[k] || '') === v ? ' selected' : ''}>${esc(v || '—')}</option>`).join('')}</select>` : `<input data-fiche="${k}" value="${esc(f[k] || '')}" placeholder="${esc(k === 'duree' && guess ? '≈ ' + guess + ' (transcription)' : o)}">`}</label>`).join('')}</div>
    <textarea data-fiche="notes" rows="3" placeholder="Notes : ambiance, incidents, relances, impressions à chaud…">${esc(f.notes || '')}</textarea></div>`;
}
function bindFiche(d, R) {
  $$('[data-fiche]', R).forEach(el => el.onchange = () => { d.fiche = { ...(d.fiche || {}), [el.dataset.fiche]: el.value.trim() }; if (!d.fiche[el.dataset.fiche]) delete d.fiche[el.dataset.fiche]; touch(); });
}
if (!localStorage.getItem('glose:fold:fiche')) { const f = foldState(); f.add('doc:Fiche de l’entretien'); localStorage.setItem('glose:fold', JSON.stringify([...f])); localStorage.setItem('glose:fold:fiche', '1'); }

/* ---------- clignotement de la couleur du code ---------- */
{ const ar = addRef; addRef = function (docId, codeId, s, e, o) { const r = ar.apply(this, arguments); if (r && !o?.noUndo) { const col = codeById(codeId)?.color; requestAnimationFrame(() => flashRange(docId, r.start, r.end, col)); } return r; }; }

/* ---------- bandes de codage à la hauteur du passage ---------- */
function rangeInPara(spans, s, e) {
  let a = null, b = null;
  for (const sp of spans) { const x = +sp.dataset.s, y = x + sp.textContent.length; if (!a && y > s) a = [sp.firstChild, Math.max(0, s - x)]; if (x < e) b = [sp.firstChild, Math.min(sp.textContent.length, e - x)]; }
  if (!a || !b || !a[0] || !b[0]) return null; const r = new Range(); try { r.setStart(a[0], Math.min(a[1], a[0].length)); r.setEnd(b[0], Math.min(b[1], b[0].length)); } catch { return null; } return r;
}
function fitStripes(para) {
  const segs = para.querySelectorAll('.st .seg'); if (!segs.length) { para.dataset.fit = '1'; return; }
  const spans = [...para.querySelectorAll('.ptext span[data-s]')]; const box = para.querySelector('.stripes'); if (!box) return;
  const top0 = box.getBoundingClientRect().top; const pr = para.getBoundingClientRect();
  const ps = +para.dataset.start, pe = +para.dataset.end;
  for (const g of segs) {
    const s = +g.dataset.s, e = +g.dataset.e;
    const r = rangeInPara(spans, s, e); if (!r) continue;
    let t = Infinity, b = -Infinity; for (const x of r.getClientRects()) { if (!x.height) continue; t = Math.min(t, x.top); b = Math.max(b, x.bottom); }
    if (!(t < b)) continue;
    // un même passage qui se poursuit au paragraphe voisin : la barre franchit le saut de ligne
    const up = s < ps, down = e > pe;
    if (up) t = pr.top; if (down) b = pr.bottom;
    g.classList.toggle('cu', up); g.classList.toggle('cd', down);
    g.style.top = (t - top0) + 'px'; g.style.height = (b - t) + 'px'; g.style.bottom = 'auto';
  }
  para.dataset.fit = '1';
}
const FIT_IO = 'IntersectionObserver' in window ? new IntersectionObserver(es => { for (const en of es) if (en.isIntersecting && en.target.dataset.fit !== '1') fitStripes(en.target); }, { rootMargin: '400px 0px' }) : null;
function observeParas() { if (!FIT_IO) return; for (const p of $$('article.docview .para:not([data-obs])')) { p.dataset.obs = '1'; FIT_IO.observe(p); } }
{ const rv = renderViewer; renderViewer = function () { const r = rv.apply(this, arguments); observeParas(); return r; }; }
{ const rr = rerenderRange; rerenderRange = function () { const r = rr.apply(this, arguments); observeParas(); return r; }; }
{ let t; window.addEventListener('resize', () => { clearTimeout(t); t = setTimeout(() => { for (const p of $$('article.docview .para[data-fit]')) { delete p.dataset.fit; } for (const p of $$('article.docview .para')) { const r = p.getBoundingClientRect(); if (r.bottom > 0 && r.top < innerHeight + 400) fitStripes(p); } }, 150); }); }
/* Bandes de codage : chaque passage a sa barre, de la couleur de son code. Les passages qui se
   chevauchent prennent des colonnes voisines (attribution gloutonne par début croissant) ; un passage
   garde la même colonne d'un paragraphe à l'autre. Aucun plafond de nombre de codes. */
function stripeLanes(doc, show) {
  // attribution par « grappe » de passages qui se chevauchent : modifier un passage ne déplace que les barres de sa grappe
  const refs = P.refs.filter(r => r.docId === doc.id && !r.orphan && (!show || show(r.codeId)) && codeById(r.codeId)).sort((a, b) => a.start - b.start || b.end - a.end);
  const lane = new Map(), ranges = new Map(); let ends = [], reach = -1, n = 0;
  for (const r of refs) {
    if (r.start >= reach) ends = [];                  // nouvelle grappe
    let k = ends.findIndex(e => e <= r.start); if (k < 0) { k = ends.length; ends.push(0); }
    ends[k] = r.end; reach = Math.max(reach, r.end); lane.set(r.id, k); ranges.set(r.id, [r.start, r.end]); n = Math.max(n, ends.length);
  }
  return { lane, ranges, n };
}
function laneCells(ctx, inP) {
  const L = ctx.lanes; if (!L || !L.n || !inP.length) return '';
  let n = 0; for (const r of inP) { const k = L.lane.get(r.id); if (k != null && k + 1 > n) n = k + 1; }
  const cells = [];
  for (let k = 0; k < n; k++) {
    const mine = inP.filter(r => L.lane.get(r.id) === k);
    cells.push(mine.length ? `<span class="st on">${mine.map(r => { const c = codeById(r.codeId); return `<i class="seg" data-s="${r.start}" data-e="${r.end}" data-stcode="${c.id}" title="${esc(codePath(c.id))}" style="background:${c.color}"></i>`; }).join('')}</span>` : '<span class="st"></span>');
  }
  return cells.join('');
}
function stripeCell(id, inP) {
  const c = codeById(id); const mine = inP.filter(r => r.codeId === id);
  if (!mine.length) return '<span class="st"></span>';
  return `<span class="st on" data-stcode="${id}" title="${esc(codePath(id))}">${mine.map(r => `<i class="seg" data-s="${r.start}" data-e="${r.end}" data-stcode="${id}" style="background:${c.color}"></i>`).join('')}</span>`;
}

/* ---------- dossiers (arbre, une source peut être dans plusieurs) ---------- */
const folderById = id => (P.folders || []).find(f => f.id === id);
const folderKids = pid => (P.folders || []).filter(f => (f.parentId || null) === (pid || null)).sort((a, b) => (a.order ?? 0) - (b.order ?? 0) || collator.compare(a.name, b.name));
function folderDesc(id) { const out = [id]; for (const k of folderKids(id)) out.push(...folderDesc(k.id)); return out; }
function folderPath(id) { const p = []; let f = folderById(id); while (f) { p.unshift(f.name); f = folderById(f.parentId); } return p.join(' › '); }
function docsInFolder(id, deep) { const ids = new Set(); for (const fid of deep ? folderDesc(id) : [id]) for (const d of folderById(fid)?.docIds || []) ids.add(d); return ids; }
const foldersOfDoc = d => (P.folders || []).filter(f => f.docIds.includes(d.id));
const srcModeFolders = () => (UI.srcMode || localStorage.getItem('glose:srcMode') || (P.folders?.length ? 'folders' : 'type')) === 'folders';
function srcModeHtml() {
  const f = srcModeFolders();
  return `<div class="srcmode"><div class="dstf">${[['type', 'Par type'], ['folders', 'Par dossier']].map(([k, l]) => `<button class="${(k === 'folders') === f ? 'on' : ''}" data-srcmode="${k}">${l}</button>`).join('')}</div>${f ? '<button class="icon" id="newFolder" title="Nouveau dossier">＋</button>' : ''}</div>`;
}
function ditemHtml(d, refCount, depth = 0, folderId = '') {
  return `<div class="ditem${d.id === UI.docId ? ' on' : ''}${d.status === 'done' ? ' isdone' : ''}" data-doc="${d.id}"${folderId ? ` data-infolder="${folderId}"` : ''} draggable="true" title="${esc(d.path || d.name)}" style="padding-left:${14 + depth * 14}px">
    ${statusHtml(d)}<span class="kind ${d.kind}">${d.kind}</span><span class="dn">${esc(d.name)}</span>
    ${d.media ? '<span class="ico i-media" title="Média associé">♪</span>' : ''}${d.privacy !== 'normal' ? `<span class="ico ${d.privacy === 'pseudo' ? 'i-pseudo' : 'i-noncit'}" title="${d.privacy === 'pseudo' ? 'Pseudonymisée' : 'Non citable'}">⊘</span>` : ''}${d.aiExclude && P.settings.ai ? '<span class="ico i-noai" title="Exclue de Claude">✳̸</span>' : ''}
    ${changedDocs.has(d.id) ? '<span class="dot-warn" title="Source modifiée depuis l’import">●</span>' : ''}
    <span class="cnt">${refCount.get(d.id) || ''}</span></div>`;
}
function foldersHtml(docs, refCount) {
  const vis = new Set(docs.map(d => d.id)); const coll = UI.foldColl || (UI.foldColl = new Set());
  const rows = [];
  const walk = (pid, depth) => {
    for (const f of folderKids(pid)) {
      const all = [...docsInFolder(f.id, true)].filter(id => vis.has(id));
      const open = !coll.has(f.id);
      rows.push(`<div class="fold" data-folder="${f.id}" draggable="true" style="padding-left:${10 + depth * 14}px"><span class="tw">${folderKids(f.id).length || f.docIds.length ? (open ? '▾' : '▸') : ''}</span><span class="fic"></span><span class="fn">${esc(f.name)}</span><span class="cnt">${all.length || ''}</span></div>`);
      if (!open) continue;
      walk(f.id, depth + 1);
      for (const d of f.docIds.map(docById).filter(d => d && vis.has(d.id)).sort((a, b) => collator.compare(a.name, b.name))) rows.push(ditemHtml(d, refCount, depth + 1, f.id));
    }
  };
  walk(null, 0);
  const loose = docs.filter(d => !foldersOfDoc(d).length).sort((a, b) => collator.compare(a.name, b.name));
  if (!(P.folders || []).length) rows.push('<p class="muted small pad1">Créez un dossier avec ＋, puis glissez-y des sources. Une source peut être rangée dans plusieurs dossiers.</p>');
  if (loose.length) rows.push(`<div class="grp rootfold">Sans dossier <span>${loose.length}</span></div>` + loose.map(d => ditemHtml(d, refCount)).join(''));
  return rows.join('');
}
function createFolder(parentId) {
  askText(parentId ? `Nouveau sous-dossier de « ${folderById(parentId).name} »` : 'Nouveau dossier', '', 'Par exemple : Assemblée nationale, Entretiens 2025, À relire…').then(n => {
    if (!n || !n.trim()) return; pushUndo();
    P.folders.push({ id: 'f_' + uid(), name: n.trim(), parentId: parentId || null, order: Date.now(), docIds: [] });
    if (parentId) UI.foldColl?.delete(parentId);
    log(`Dossier créé : « ${n.trim()} »`); UI.srcMode = 'folders'; touch(); renderLeft();
  });
}
function addDocToFolder(docId, fid) { const f = folderById(fid); if (!f || f.docIds.includes(docId)) return false; pushUndo(); f.docIds.push(docId); touch(); renderLeft(); toast(`Ajoutée au dossier « ${f.name} »`); return true; }
function removeDocFromFolder(docId, fid) { const f = folderById(fid); if (!f) return; pushUndo(); f.docIds = f.docIds.filter(x => x !== docId); touch(); renderLeft(); toastUndo(`Retirée du dossier « ${f.name} »`); }
function moveFolder(id, newParent) {
  if (id === newParent || (newParent && folderDesc(id).includes(newParent))) { toast('Impossible de ranger un dossier dans lui-même'); return; }
  pushUndo(); folderById(id).parentId = newParent || null; touch(); renderLeft();
}
function deleteFolder(id) {
  const f = folderById(id); pushUndo();
  for (const k of folderKids(id)) k.parentId = f.parentId || null;
  P.folders = P.folders.filter(x => x.id !== id); log(`Dossier supprimé : « ${f.name} » (les sources restent dans le projet)`);
  touch(); renderLeft(); toastUndo(`Dossier « ${f.name} » supprimé — ses sources restent dans le projet`);
}
function folderMenu(f, x, y) {
  ctxMenu(x, y, [
    { head: f.name },
    { label: 'Nouveau sous-dossier…', icon: '＋', run: () => createFolder(f.id) },
    { label: 'Renommer…', icon: '✎', run: async () => { const n = await askText('Renommer le dossier', f.name); if (n && n.trim()) { pushUndo(); f.name = n.trim(); touch(); renderLeft(); } } },
    { label: 'Analyser ce dossier', icon: '▦', run: () => { A.scope.folder = f.id; A.scope._open = false; setView('ana'); } },
    { label: 'Rechercher dans ce dossier', icon: '⌕', run: () => { UI.search.scope.folder = f.id; setView('search'); } },
    '-',
    { label: 'Ranger à la racine', icon: '↖', disabled: !f.parentId, run: () => moveFolder(f.id, null) },
    { label: 'Supprimer le dossier', icon: '✕', danger: true, run: () => deleteFolder(f.id) },
  ]);
}
function pickFolders(d) {
  const sel = new Set(foldersOfDoc(d).map(f => f.id));
  const rows = []; const walk = (pid, depth) => { for (const f of folderKids(pid)) { rows.push(`<label class="chk" style="padding-left:${depth * 18}px"><input type="checkbox" data-pf="${f.id}"${sel.has(f.id) ? ' checked' : ''}> ${esc(f.name)}</label>`); walk(f.id, depth + 1); } }; walk(null, 0);
  openModal(`Dossiers de « ${d.name} »`, `${rows.length ? `<div class="ilist">${rows.join('')}</div>` : '<p class="muted">Aucun dossier pour l’instant.</p>'}
    <div class="btnrow"><button class="btn primary" id="pfOk">Enregistrer</button><button class="btn" id="pfNew">＋ Nouveau dossier</button><button class="btn ghost" data-mclose>Annuler</button></div>`, m => {
    $('#pfOk', m).onclick = () => { pushUndo(); for (const f of P.folders) { const on = $(`[data-pf="${f.id}"]`, m)?.checked; f.docIds = f.docIds.filter(x => x !== d.id); if (on) f.docIds.push(d.id); } touch(); closeModal(); renderLeft(); renderInspector(); };
    $('#pfNew', m).onclick = () => { closeModal(); createFolder(null); };
  });
}
document.addEventListener('click', e => {
  if (!P) return;
  const m = e.target.closest('[data-srcmode]'); if (m) { UI.srcMode = m.dataset.srcmode; localStorage.setItem('glose:srcMode', UI.srcMode); renderLeft(); return; }
  if (e.target.closest('#newFolder')) { createFolder(null); return; }
  const fo = e.target.closest('#left .fold'); if (fo) { const c = UI.foldColl || (UI.foldColl = new Set()); c.has(fo.dataset.folder) ? c.delete(fo.dataset.folder) : c.add(fo.dataset.folder); renderLeft(); return; }
  if (e.target.closest('[data-act="docfolders"]')) { pickFolders(docById(UI.insp?.id || UI.docId)); }
}, true);
document.addEventListener('contextmenu', e => {
  const fo = e.target.closest?.('#left .fold'); if (fo && P) { e.preventDefault(); e.stopPropagation(); folderMenu(folderById(fo.dataset.folder), e.clientX, e.clientY); }
}, true);
/* glisser une source sur un dossier (l'y ajoute), un dossier sur un dossier (l'y range) */
let DRAG = null;
document.addEventListener('dragstart', e => {
  const di = e.target.closest?.('#left .ditem'), fo = e.target.closest?.('#left .fold');
  if (di) { DRAG = { doc: di.dataset.doc }; e.dataTransfer.setData('text/x-glose-doc', di.dataset.doc); e.dataTransfer.effectAllowed = 'copy'; }
  else if (fo) { DRAG = { folder: fo.dataset.folder }; e.dataTransfer.setData('text/x-glose-folder', fo.dataset.folder); e.dataTransfer.effectAllowed = 'move'; }
});
document.addEventListener('dragover', e => {
  if (!DRAG) return; const t = e.target.closest?.('#left .fold, #left .rootfold'); $$('.fold.dropon, .rootfold.dropon').forEach(x => x !== t && x.classList.remove('dropon'));
  if (t && !(DRAG.doc && t.classList.contains('rootfold'))) { e.preventDefault(); t.classList.add('dropon'); }
});
document.addEventListener('drop', e => {
  if (!DRAG) return; const t = e.target.closest?.('#left .fold, #left .rootfold'); const g = DRAG; DRAG = null; $$('.dropon').forEach(x => x.classList.remove('dropon'));
  if (!t) return; e.preventDefault();
  if (g.doc && t.dataset.folder) addDocToFolder(g.doc, t.dataset.folder);
  if (g.folder) moveFolder(g.folder, t.dataset.folder || null);
});
document.addEventListener('dragend', () => { DRAG = null; $$('.dropon').forEach(x => x.classList.remove('dropon')); });
function folderLineHtml(d) {
  const fs = foldersOfDoc(d);
  return `<div class="dfolders"><span class="fic"></span>${fs.length ? fs.map(f => `<span class="fchip" title="${esc(folderPath(f.id))}">${esc(f.name)}</span>`).join('') : '<span class="muted small">aucun dossier</span>'} <button class="lnk small" data-act="docfolders">modifier</button></div>`;
}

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
  $$('[data-xlset]', R).forEach(btn => btn.onclick = () => { pushUndo(); l.type = btn.dataset.xlset; touch(); renderInspector(); if (UI.view === 'code') rerenderViewerKeep(); });
  $('#xlEdit', R).onchange = e => { l.note = e.target.value.trim(); touch(); };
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
    ${big ? '<p class="muted">Plus de 40 sources : la carte de chaleur est masquée ; utilisez la liste ci-dessus ou réduisez la portée (dossier, attribut).</p>' : `<h4>Carte de proximité</h4><div class="mwrap"><table class="matrix prox"><tr><th></th>${docs.map(d => `<th class="vh"><span>${esc(short(d.name))}</span></th>`).join('')}</tr>${docs.map(a => `<tr><th class="rh" title="${esc(a.name)}">${esc(short(a.name))}</th>${docs.map(b => { if (a === b) return '<td class="diag"></td>'; const s = S(a, b); return `<td data-pair="${a.id}|${b.id}" style="${heat(Math.round(s * 100), 100)}" title="${esc(a.name)} ⇄ ${esc(b.name)}">${Math.round(s * 100)}</td>`; }).join('')}</tr>`).join('')}</table></div><p class="muted small">Cliquez une case pour voir les codes partagés et ceux propres à chaque source.</p>`}`;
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
  return linksInScope().map(({ l, ends: [a, b] }) => [xlType(l.type)[1], docDisplayName(docById(a.docId), conf), paraIndexAt(docById(a.docId), a.start) + 1, cell(a), docDisplayName(docById(b.docId), conf), paraIndexAt(docById(b.docId), b.start) + 1, cell(b), l.note || '', l.by === 'claude' ? 'Claude (validé)' : '', new Date(l.created).toLocaleDateString('fr-FR')]);
}
async function exportLinksXlsx() {
  const rows = linkRows(true); if (!rows.length) { toast('Aucune correspondance à exporter'); return; }
  await saveXlsx([['Correspondances', [['Type', 'Source A', '§ A', 'Passage A', 'Source B', '§ B', 'Passage B', 'Note', 'Proposée par', 'Créée le'], ...rows], [16, 24, 6, 60, 24, 6, 60, 30, 14, 12]]], `Correspondances — ${safeName(P.name)}.xlsx`);
}
async function exportLinksDocx() {
  const rows = linkRows(true); if (!rows.length) { toast('Aucune correspondance à exporter'); return; }
  const { Paragraph, TextRun, HeadingLevel, Packer, Table, TableRow, TableCell, WidthType, ShadingType } = docx;
  const cell = (t, w, head) => new TableCell({ width: { size: w, type: WidthType.PERCENTAGE }, shading: head ? { type: ShadingType.CLEAR, fill: 'E8E4DC' } : undefined, children: [new Paragraph({ children: [new TextRun({ text: String(t), size: 18, bold: !!head })] })] });
  const trs = [new TableRow({ tableHeader: true, children: [cell('Passage A', 38, 1), cell('Lien', 14, 1), cell('Passage B', 38, 1), cell('Note', 10, 1)] })];
  for (const r of rows) trs.push(new TableRow({ children: [cell(`${r[1]}, § ${r[2]}\n« ${r[3]} »`, 38), cell(r[0], 14), cell(`${r[4]}, § ${r[5]}\n« ${r[6]} »`, 38), cell(r[7], 10)] }));
  const ch = [new Paragraph({ heading: HeadingLevel.TITLE, children: [new TextRun(`Correspondances entre passages — ${P.name}`)] }), new Table({ width: { size: 100, type: WidthType.PERCENTAGE }, rows: trs })];
  await saveBlob(await Packer.toBlob(docxDoc(ch, true)), `Correspondances — ${safeName(P.name)}.docx`, 'Document Word', DOCX_MIME);
}
async function exportCompareDocx() {
  const C = A.cmp; const code = codeById(C.code); if (!code) return;
  const ids = C.sub2 ? descendants(code.id) : [code.id]; const pred = scopePred(A.scope); const docs = cmpDocs();
  const refsOf = d => P.refs.filter(r => r.docId === d.id && !r.orphan && ids.includes(r.codeId) && (!pred || pred(r))).sort((a, b) => a.start - b.start);
  const chosen = C.docs ? docs.filter(d => C.docs.includes(d.id)) : docs.filter(d => refsOf(d).length).slice(0, 6);
  const { Paragraph, TextRun, HeadingLevel, Packer, Table, TableRow, TableCell, WidthType, ShadingType } = docx;
  const w = Math.floor(100 / Math.max(1, chosen.length));
  const txt = r => { const d = docById(r.docId); if (d.privacy === 'nocite' || isRestricted(d.id, r.start, r.end)) return '[non citable]'; return pseudonymize(d.text.slice(r.start, r.end).replace(/\s*\n\s*/g, ' '), d); };
  const head = new TableRow({ tableHeader: true, children: chosen.map(d => new TableCell({ width: { size: w, type: WidthType.PERCENTAGE }, shading: { type: ShadingType.CLEAR, fill: 'E8E4DC' }, children: [new Paragraph({ children: [new TextRun({ text: docDisplayName(d, true), bold: true, size: 18 })] })] })) });
  const body = new TableRow({ children: chosen.map(d => { const rs = refsOf(d); return new TableCell({ width: { size: w, type: WidthType.PERCENTAGE }, children: rs.length ? rs.flatMap(r => [new Paragraph({ children: [new TextRun({ text: `§ ${paraIndexAt(d, r.start) + 1}`, size: 16, color: '777777' })] }), new Paragraph({ children: [new TextRun({ text: `« ${txt(r)} »`, size: 18 })] })]) : [new Paragraph({ children: [new TextRun({ text: '— rien sur ce thème —', italics: true, size: 18, color: '999999' })] })] }); }) });
  const ch = [new Paragraph({ heading: HeadingLevel.TITLE, children: [new TextRun(`${codePath(code.id)} — tableau comparatif`)] }), new Paragraph({ children: [new TextRun({ text: `${P.name} · ${new Date().toLocaleDateString('fr-FR')}`, italics: true, size: 18 })] }), new Table({ width: { size: 100, type: WidthType.PERCENTAGE }, rows: [head, body] })];
  await saveBlob(await Packer.toBlob(docxDoc(ch, true)), `Comparatif — ${safeName(code.name)}.docx`, 'Document Word', DOCX_MIME);
}
async function exportPseudoTable() {
  const ok = await askConfirm('Exporter la table des enquêtés et de leurs pseudonymes ?', 'Ce fichier associe les noms réels aux pseudonymes : il lève l’anonymat de vos enquêtés. Conservez-le à part du manuscrit et des exports, dans un emplacement protégé (dossier chiffré, FileVault ou BitLocker), et ne le transmettez pas.', { ok: 'Exporter quand même', danger: true });
  if (!ok) return;
  const nameAttr = P.attributes.find(a => /enqu|auteur|nom/i.test(a.name));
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
{ const ac = aiContext; aiContext = function () {
  const ctx = ac.apply(this, arguments); const ok = new Set(ctx.sources.map(s => s.id));
  ctx.correspondances = (P.xlinks || []).map(l => { const [a, b] = xlEnds(l.id); if (!a || !b || !ok.has(a.docId) || !ok.has(b.docId)) return null; const da = docById(a.docId), db = docById(b.docId); return { type: xlType(l.type)[1], a: { source: a.docId, paragraphe: paraIndexAt(da, a.start) + 1, citation: aiSlice(da, a.start, a.end).slice(0, 500) }, b: { source: b.docId, paragraphe: paraIndexAt(db, b.start) + 1, citation: aiSlice(db, b.start, b.end).slice(0, 500) }, note: l.note || '' }; }).filter(Boolean);
  ctx.dossiers = (P.folders || []).map(f => ({ nom: folderPath(f.id), sources: f.docIds.filter(id => ok.has(id)) }));
  return ctx;
}; }
function aiLinkSugHtml(x, k) {
  const it = x.it; const da = aiFindDoc(it.source_a), db = aiFindDoc(it.source_b);
  const la = da ? aiLocate(da, it.citation_a, it.paragraphe_a) : { err: 'source A inconnue' }, lb = db ? aiLocate(db, it.citation_b, it.paragraphe_b) : { err: 'source B inconnue' };
  x._a = da && !la.err ? { docId: da.id, start: la.start, end: la.end } : null; x._b = db && !lb.err ? { docId: db.id, start: lb.start, end: lb.end } : null;
  const t = xlType(XL_TYPES.some(z => z[0] === it.type) ? it.type : (XL_TYPES.find(z => norm(z[1]) === norm(it.type || ''))?.[0] || 'autre'));
  x._type = t[0];
  return `<div class="sug" data-sug="${k}"><div class="rmeta"><span class="eyebrow">Correspondance proposée</span><span class="xlb" style="--c:${t[2]}">⇄ ${esc(t[1])}</span>${la.err || lb.err ? `<span class="badge red">${esc(la.err || lb.err)}</span>` : ''}</div>
    <div class="xlpair small"><div><b>${esc(da?.name || it.source_a)}</b>${it.paragraphe_a ? ' · § ' + it.paragraphe_a : ''}<blockquote>${esc(it.citation_a || '')}</blockquote></div><div class="xlmid">⇄</div><div><b>${esc(db?.name || it.source_b)}</b>${it.paragraphe_b ? ' · § ' + it.paragraphe_b : ''}<blockquote>${esc(it.citation_b || '')}</blockquote></div></div>
    ${it.justification ? `<p class="small muted">✳ ${esc(it.justification)}</p>` : ''}
    <div class="btnrow"><button class="btn sm primary" data-sok="${k}"${x._a && x._b ? '' : ' disabled'}>Relier</button><button class="btn sm ghost" data-sno="${k}">Refuser</button></div></div>`;
}
{ const sh = aiSugHtml; aiSugHtml = function (x, k) { return x.type === 'correspondances' ? aiLinkSugHtml(x, k) : sh.apply(this, arguments); }; }
on('open', () => { P.folders ||= []; P.xlinks ||= []; P.xends ||= []; cleanLinks(); UI.linkFrom = null; });
