/* Glose — © Enzo Jadot. Logiciel libre sous licence CeCILL v2.1 (voir LICENCE à la racine du dépôt). */
/* ===================== Glose 3.1 : menus contextuels, statut, recherche locale, bornes, édition, locuteurs, citation, suppression ===================== */

/* ---------- menu contextuel générique ---------- */
function closeCtx() { const m = $('#ctxmenu'); if (m) m.remove(); document.removeEventListener('mousedown', ctxOutside, true); }
function ctxOutside(e) { if (!e.target.closest('#ctxmenu')) closeCtx(); }
/* place le menu au point cliqué, entier dans la fenêtre avec 6 px de marge. offsetWidth et offsetHeight donnent sa vraie
   taille ; getBoundingClientRect la donnerait réduite par l'animation d'ouverture (échelle .96), et le menu dépasserait
   en bas et à droite. À rappeler quand une ligne s'ajoute à un menu déjà ouvert. Plus haut que la fenêtre, il défile (CSS). */
function placeCtx(m) {
  const w = m.offsetWidth, h = m.offsetHeight, x = Math.max(6, Math.min(m._x, innerWidth - w - 6)), y = Math.max(6, Math.min(m._y, innerHeight - h - 6));
  m.style.left = x + 'px'; m.style.top = y + 'px';
  m.style.transformOrigin = `${Math.round(Math.max(0, Math.min(m._x - x, w)))}px ${Math.round(Math.max(0, Math.min(m._y - y, h)))}px`;   // il naît du point cliqué
}
function ctxMenu(x, y, items) {
  closeCtx();
  const list = items.filter(Boolean);
  if (!list.length) return;
  const m = document.createElement('div'); m.id = 'ctxmenu'; m.className = 'ctxmenu'; m.setAttribute('role', 'menu');
  m.innerHTML = list.map((it, i) => it === '-' ? '<div class="csep"></div>' : it.head ? `<div class="chead">${esc(it.head)}</div>` :
    `<button class="ci${it.danger ? ' danger' : ''}${it.on ? ' on' : ''}" data-ci="${i}"${it.disabled ? ' disabled' : ''} role="menuitem"><span class="cic">${it.icon || ''}</span><span class="cil">${esc(it.label)}</span>${it.key ? `<kbd>${esc(it.key)}</kbd>` : ''}</button>`).join('');
  document.body.appendChild(m); m._t = Date.now();
  m._x = x; m._y = y; placeCtx(m);
  m.onclick = e => { const b = e.target.closest('[data-ci]'); if (!b || b.disabled) return; const it = list[+b.dataset.ci]; closeCtx(); it.run && it.run(); };
  m.onkeydown = e => {
    const bs = $$('.ci:not([disabled])', m); let i = bs.indexOf(document.activeElement);
    if (e.key === 'ArrowDown') { e.preventDefault(); bs[(i + 1) % bs.length].focus(); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); bs[(i - 1 + bs.length) % bs.length].focus(); }
    else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); closeCtx(); }
  };
  setTimeout(() => document.addEventListener('mousedown', ctxOutside, true), 0);
  $('.ci:not([disabled])', m)?.focus({ preventScroll: true });
}
/* menu ouvert par un bouton : posé juste dessous, aligné sur lui */
function menuSous(act, items) { const r = $(`[data-act="${act}"]`)?.getBoundingClientRect(); if (!r) return; typeof items === 'function' ? items(r.left, r.bottom + 4) : ctxMenu(r.left, r.bottom + 4, items); }
window.addEventListener('blur', closeCtx);
window.addEventListener('resize', closeCtx);
document.addEventListener('scroll', e => { const m = $('#ctxmenu'); if (m && Date.now() - m._t > 250 && !m.contains(e.target)) closeCtx(); }, true);

/* ---------- statut des sources ---------- */
const WIPI = '<span class="wipi"></span>';
const STATUS = { done: { l: 'Traitée', ic: '✓' }, wip: { l: 'En cours', ic: '' } };
function setDocStatus(d, st) {
  if ((d.status || '') === (st || '')) return;
  if (st) d.status = st; else delete d.status;
  d.statusAt = Date.now();
  log(`Source « ${d.name} » : ${st ? 'marquée « ' + STATUS[st].l.toLowerCase() + ' »' : 'statut retiré'}`);
  touch(); renderLeft(); if (st === 'done') $(`[data-dst="${d.id}"]`)?.classList.add('justdone');
  const b = $('#dstBtn'); if (b && UI.docId === d.id) { b.classList.toggle('on', st === 'done'); b.title = st === 'done' ? 'Source traitée — cliquer pour retirer' : 'Marquer la source comme traitée'; }
  if (UI.insp?.type === 'doc' && UI.insp.id === d.id) renderInspector();
}
function statusHtml(d) {
  const s = d.status;
  return `<span class="dst${s ? ' ' + s : ''}" data-dst="${d.id}" title="${s ? STATUS[s].l + ' — cliquer pour changer' : 'Marquer comme traitée'}">${s ? STATUS[s].ic : ''}</span>`;
}
function docStatusPass(d) { const f = UI.docStatus || ''; return !f || (f === 'done' ? d.status === 'done' : d.status !== 'done'); }
function statusFilterHtml() {
  if (!P.documents.some(d => d.status)) return '';
  const n = P.documents.filter(d => d.status === 'done').length;
  const f = UI.docStatus || '';
  return `<div class="stfilter"><div class="dstf">${[['', 'Toutes', 'Toutes les sources'], ['todo', `À traiter ${P.documents.length - n}`, 'Sources à traiter ou en cours'], ['done', `✓ ${n}`, 'Sources traitées']].map(([k, l, t]) => `<button class="${f === k ? 'on' : ''}" data-dstf="${k}" title="${t}">${l}</button>`).join('')}</div></div>`;
}

/* ---------- menu contextuel des sources ---------- */
function docMenu(d, x, y, inFolder) {
  const native = FS.dir?.native && d.path; const fold = inFolder ? folderById(inFolder) : null;
  ctxMenu(x, y, [
    { head: d.name },
    { label: 'Ouvrir', icon: '▤', run: () => openDoc(d.id) },
    { label: 'Renommer…', icon: '✎', key: 'F2', run: () => renameDoc(d) },
    d.id !== UI.docId && UI.docId ? { label: 'Ouvrir à côté (comparer)', icon: '◫', run: () => { UI.docId2 = d.id; UI.view = 'code'; renderAll(); } } : null,
    { label: 'Rechercher dans cette source', icon: '⌕', key: MOD + 'F', run: () => { if (UI.docId !== d.id) openDoc(d.id); setTimeout(openFind, 30); } },
    '-',
    d.status === 'done' ? { label: 'Marquer comme non traitée', icon: '○', run: () => setDocStatus(d, null) } : { label: 'Marquer comme traitée', icon: '<b class="ok">✓</b>', run: () => setDocStatus(d, 'done') },
    d.status === 'wip' ? { label: 'Retirer « en cours »', icon: '○', run: () => setDocStatus(d, null) } : { label: 'Marquer « en cours »', icon: WIPI, run: () => setDocStatus(d, 'wip') },
    '-',
    { label: 'Dossiers…', icon: '▭', run: () => pickFolders(d) },
    fold ? { label: `Retirer du dossier « ${fold.name} »`, icon: '−', run: () => removeDocFromFolder(d.id, fold.id) } : null,
    { label: 'Attribuer les tours de parole…', icon: '☰', run: () => assignSpeakers(d) },
    joignable(d) && P.documents.length > 1 ? { label: 'Réunir avec sa suite…', icon: '♪', run: () => reunirDialogue(d) } : null,
    d.media || multi(d) ? null : { label: 'Associer un enregistrement…', icon: '♪', run: () => { openDoc(d.id); setTimeout(() => $('#docMedia')?.click(), 60); } },
    NATIVE ? (d.privacy === 'nocite' ? { label: 'Jamais transmise à Claude (non citable)', icon: '⊘', disabled: true } : d.aiExclude ? { label: 'Autoriser Claude à lire cette source', icon: '✳', run: () => setAiExclude(d, false) } : { label: 'Exclure de Claude', icon: '⊘', run: () => setAiExclude(d, true) }) : null,
    native ? { label: 'Afficher dans ' + FINDER, icon: '↗', run: () => NATIVE.showItem(pjoin(FS.dir.path, d.path)) } : null,
    '-',
    { label: 'Corriger un nom partout…', icon: '⇢', run: () => nomDialogue() },
    { label: 'Modifier le texte…', icon: '✎', run: () => editWholeText(d) },
    { label: 'Retirer du projet…', icon: '✕', danger: true, run: () => { UI.docId = d.id; doAct('deldoc'); } },
  ]);
}

/* ---------- menu contextuel dans le texte ---------- */
function textMenu(e) {
  const art = e.target.closest('article.docview'); if (!art) return false;
  const d = docById(art.dataset.doc); const para = e.target.closest('.para');
  const sel = currentSelectionOffsets(true);
  const pi = para ? +para.dataset.i : null;
  let off = null; if (!sel) { const cp = caretAt(e.clientX, e.clientY); if (cp) off = pointToOffset(cp.node, cp.offset); }
  const here = sel ? [] : off != null ? refsAtOffset(d.id, off) : [];
  ctxMenu(e.clientX, e.clientY, [
    sel ? { label: 'Coder la sélection…', icon: '◉', key: MOD + 'K', run: () => { selectOffsets(sel.start, sel.end, sel.docId); openCodePopover(sel); } } : null,
    sel ? { label: 'Citer…', icon: '❝', key: '⇧' + MOD + 'C', run: () => openCite(sel) } : null,
    sel ? { label: 'Relier à un autre passage…', icon: '⇄', run: () => startLink(sel) } : null,
    ...(!sel && off != null ? (P.xends || []).filter(x => x.docId === d.id && !x.orphan && x.start <= off && x.end > off).map(x => ({ label: `Voir la correspondance « ${xlType((P.xlinks.find(l => l.id === x.linkId) || {}).type)[1]} »`, icon: '⇄', run: () => { UI.insp = { type: 'xlink', id: x.linkId }; showInspector(); renderInspector(); } })) : []),
    sel ? { label: 'Copier', icon: '⧉', run: () => copyRich({ text: d.text.slice(sel.start, sel.end) }).then(() => toast('Copié')) } : null,
    ...here.map(r => ({ label: `Citer le passage « ${codeById(r.codeId)?.name} »…`, icon: '❝', run: () => openCite(r) })),
    ...here.slice(0, 2).map(r => ({ label: `Relier le passage « ${codeById(r.codeId)?.name} »…`, icon: '⇄', run: () => startLink(r) })),
    ...here.slice(0, 3).map(r => ({ label: `Ajuster les bornes « ${codeById(r.codeId)?.name} »`, icon: '↔', run: () => { UI.insp = { type: 'refs', ids: [r.id] }; UI.activeRef = r.id; showInspector(); renderInspector(); rerenderRange(r.docId, r.start, r.end); } })),
    (sel || here.length) ? '-' : null,
    { label: 'Rechercher dans cette source', icon: '⌕', key: MOD + 'F', run: () => openFind(sel ? d.text.slice(sel.start, sel.end).slice(0, 80) : '') },
    ...(sel ? [] : vxMenu(d, off, pi)),
    para ? { label: 'Attribuer les tours de parole…', icon: '☰', run: () => assignSpeakers(d, pi) } : null,
    para ? '-' : null,
    para ? { label: 'Modifier ce paragraphe…', icon: '✎', run: () => editParagraph(d, pi) } : null,
    nomMenu(d, sel, off),
  ]);
  return true;
}
function caretAt(x, y) {
  if (document.caretPositionFromPoint) { const p = document.caretPositionFromPoint(x, y); if (p) return { node: p.offsetNode, offset: p.offset }; }
  if (document.caretRangeFromPoint) { const r = document.caretRangeFromPoint(x, y); if (r) return { node: r.startContainer, offset: r.startOffset }; }
  return null;
}
document.addEventListener('contextmenu', e => {
  if (!P) {
    const rc = e.target.closest('[data-recent]'); if (rc && NATIVE) { e.preventDefault(); recentMenu(+rc.dataset.recent, e.clientX, e.clientY); }
    return;
  }
  if (e.target.closest('input, textarea, select')) return;
  const di = e.target.closest('.ditem'); if (di) { e.preventDefault(); docMenu(docById(di.dataset.doc), e.clientX, e.clientY, di.dataset.infolder); return; }
  const cn = e.target.closest('.cnode'); if (cn) { e.preventDefault(); codeMenu(codeById(cn.dataset.code), e.clientX, e.clientY); return; }
  if (e.target.closest('article.docview')) { e.preventDefault(); textMenu(e); }
});
function codeMenu(c, x, y) {
  if (!c) return;
  ctxMenu(x, y, [
    { head: c.name },
    { label: 'Renommer', icon: '✎', key: 'F2', run: () => startRename(c.id) },
    { label: 'Nouveau sous-code', icon: '＋', run: () => newCodeInline(c.id) },
    { label: c.fav ? 'Retirer des favoris' : 'Ajouter aux favoris', icon: c.fav ? '★' : '☆', run: () => { c.fav = !c.fav; if (c.fav) c.favOrder = Math.max(0, ...P.codes.filter(x => x.fav && x !== c).map(x => x.favOrder ?? 0)) + 1; touch(); renderLeft(); } },
    { label: 'Surligner seulement ce code', icon: '◎', run: () => { UI.codeId = c.id; UI.hlMode = 'focus'; renderLeft(); if (UI.view === 'code') rerenderViewerKeep(); } },
    { label: 'Mémo sur ce code', icon: '✎', run: () => { UI.insp = { type: 'code', id: c.id }; doAct('memocode'); } },
    { label: 'Changer de parent ou fusionner…', icon: '⇄', run: () => { UI.codeId = c.id; UI.insp = { type: 'code', id: c.id }; UI.fiche = { ...(UI.fiche?.id === c.id ? UI.fiche : {}), id: c.id, range: true }; showInspector(); renderLeft(); renderInspector(); $('#codeParent')?.focus(); } },
    '-',
    { label: 'Supprimer…', icon: '✕', danger: true, run: () => deleteCode(c.id) },
  ]);
}
function recentMenu(i, x, y) {
  const r = recentList()[i]; if (!r) return;
  ctxMenu(x, y, [
    { head: r.name },
    { label: 'Ouvrir', icon: '▤', run: () => $(`[data-recent="${i}"]`)?.click() },
    { label: 'Afficher dans ' + FINDER, icon: '↗', run: () => NATIVE.showItem(pjoin(r.path, PROJECT_FILE)) },
    { label: 'Retirer de la liste', icon: '−', run: () => { localStorage.setItem('glose:recent', JSON.stringify(recentList().filter(x => x.path !== r.path))); showStart(); } },
    '-',
    { label: 'Supprimer le projet…', icon: '✕', danger: true, run: () => deleteProjectDialog(r.path, r.name) },
  ]);
}

