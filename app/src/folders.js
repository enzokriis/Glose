/* Glose — © Enzo Jadot. Logiciel libre sous licence CeCILL v2.1 (voir LICENCE à la racine du dépôt). */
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
// dans un groupe « Entretien », « Entretien — député B » s'affiche « député B » : le groupe le dit déjà
function shortDocName(name, grp) { if (!grp) return name; const m = new RegExp('^' + grp.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\s*[—–:-]\\s+', 'i').exec(name); if (!m || name.length <= m[0].length) return name; const r = name.slice(m[0].length); return r[0].toLocaleUpperCase('fr') + r.slice(1); }
function ditemHtml(d, refCount, depth = 0, folderId = '', grp = '') {
  return `<div class="ditem${d.id === UI.docId ? ' on' : ''}${d.status === 'done' ? ' isdone' : ''}${d.tr ? ' trenc' + (/erreur|perdue/.test(trPhase(d)) ? ' trko' : '') : ''}" data-doc="${d.id}"${folderId ? ` data-infolder="${folderId}"` : ''} draggable="true" title="${esc(d.path || d.name)}" style="padding-left:${14 + depth * 14}px">
    ${statusHtml(d)}<span class="kind ${d.kind}">${d.kind}</span><span class="dn">${esc(shortDocName(d.name, grp))}</span>
    ${d.media ? '<span class="ico i-media" title="Média associé">♪</span>' : ''}${d.privacy !== 'normal' ? `<span class="ico ${d.privacy === 'pseudo' ? 'i-pseudo' : 'i-noncit'}" title="${d.privacy === 'pseudo' ? 'Pseudonymisée' : 'Non citable'}">⊘</span>` : ''}${d.aiExclude && P.settings.ai ? '<span class="ico i-noai" title="Exclue de Claude">✳̸</span>' : ''}
    ${changedDocs.has(d.id) ? '<span class="dot-warn" title="Source modifiée depuis l’import">●</span>' : ''}
    ${d.tr ? trCntHtml(d) : `<span class="cnt">${refCount.get(d.id) || ''}</span>`}</div>`;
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
  return `<div class="dfolders"><span class="fic"></span>${fs.length ? fs.map(f => `<span class="fchip" title="${esc(folderPath(f.id))}">${esc(f.name)}</span>`).join('') : '<span class="muted small">aucun dossier</span>'} <button class="lnk small" data-act="docfolders">Modifier</button></div>`;
}

