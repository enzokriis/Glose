/* Glose — © Enzo Jadot. Logiciel libre sous licence CeCILL v2.1 (voir LICENCE à la racine du dépôt). */
/* ===================== Glose 3.1 : menus contextuels, statut, recherche locale, bornes, édition, locuteurs, citation, suppression ===================== */

/* ---------- menu contextuel générique ---------- */
function closeCtx() { const m = $('#ctxmenu'); if (m) m.remove(); document.removeEventListener('mousedown', ctxOutside, true); }
function ctxOutside(e) { if (!e.target.closest('#ctxmenu')) closeCtx(); }
function ctxMenu(x, y, items) {
  closeCtx();
  const list = items.filter(Boolean);
  if (!list.length) return;
  const m = document.createElement('div'); m.id = 'ctxmenu'; m.className = 'ctxmenu'; m.setAttribute('role', 'menu');
  m.innerHTML = list.map((it, i) => it === '-' ? '<div class="csep"></div>' : it.head ? `<div class="chead">${esc(it.head)}</div>` :
    `<button class="ci${it.danger ? ' danger' : ''}${it.on ? ' on' : ''}" data-ci="${i}"${it.disabled ? ' disabled' : ''} role="menuitem"><span class="cic">${it.icon || ''}</span><span class="cil">${esc(it.label)}</span>${it.key ? `<kbd>${esc(it.key)}</kbd>` : ''}</button>`).join('');
  document.body.appendChild(m); m._t = Date.now();
  const r = m.getBoundingClientRect();
  m.style.left = Math.max(6, Math.min(x, innerWidth - r.width - 6)) + 'px';
  m.style.top = Math.max(6, Math.min(y, innerHeight - r.height - 6)) + 'px';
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
    d.media ? null : { label: 'Associer un enregistrement…', icon: '♪', run: () => { openDoc(d.id); setTimeout(() => $('#docMedia')?.click(), 60); } },
    NATIVE ? (d.privacy === 'nocite' ? { label: 'Jamais transmise à Claude (non citable)', icon: '⊘', disabled: true } : d.aiExclude ? { label: 'Autoriser Claude à lire cette source', icon: '✳', run: () => setAiExclude(d, false) } : { label: 'Exclure de Claude', icon: '⊘', run: () => setAiExclude(d, true) }) : null,
    native ? { label: 'Afficher dans ' + FINDER, icon: '↗', run: () => NATIVE.showItem(pjoin(FS.dir.path, d.path)) } : null,
    '-',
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
    para ? { label: 'Attribuer les tours de parole…', icon: '☰', run: () => assignSpeakers(d, pi) } : null,
    para ? '-' : null,
    para ? { label: 'Modifier ce paragraphe…', icon: '✎', run: () => editParagraph(d, pi) } : null,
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

/* ---------- recherche dans la source ouverte (⌘F) ---------- */
const FIND = { open: false, q: '', hits: [], i: -1, docId: null, caseS: false };
function openFind(q) {
  if (!P) return;
  if (UI.view !== 'code' || !docById(UI.docId)) { setView('search'); setTimeout(() => { const s = $('#sq'); if (s) { if (q) s.value = q; s.focus(); s.select(); } }, 0); return; }
  FIND.open = true; if (q != null && q !== '') FIND.q = q;
  if (!$('#findbar')) { const pane = $('.pane-doc[data-slot="1"]'); const sc = $('#docscroll', pane); sc.insertAdjacentHTML('beforebegin', findBarHtml()); bindFind(); }
  const inp = $('#findq'); inp.value = FIND.q; inp.focus(); inp.select(); findRun(true);
}
function findBarHtml() {
  return `<div class="findbar" id="findbar"><span class="fico">⌕</span><input id="findq" placeholder="Rechercher dans cette source…" autocomplete="off" spellcheck="false" value="${esc(FIND.q)}">
    <span class="fcount" id="fcount"></span><button class="icon" id="fprev" title="Précédente (⇧↵ ou ⇧${MOD}G)">↑</button><button class="icon" id="fnext" title="Suivante (↵ ou ${MOD}G)">↓</button>
    <label class="chk small" title="Respecter majuscules et minuscules"><input type="checkbox" id="fcase"${FIND.caseS ? ' checked' : ''}>Aa</label>
    <button class="lnk small" id="fcorpus" title="Chercher dans tout le corpus (⇧${MOD}F)">dans tout le corpus</button><button class="icon" id="fclose" title="Fermer (Échap)">✕</button></div>`;
}
function bindFind() {
  const inp = $('#findq');
  inp.oninput = debounce(() => { FIND.q = inp.value; findRun(true); }, 120);
  inp.onkeydown = e => {
    if (e.key === 'Enter') { e.preventDefault(); FIND.q = inp.value; if (!FIND.hits.length || FIND.docId !== UI.docId) findRun(true); else findStep(e.shiftKey ? -1 : 1); }
    else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); closeFind(); }
  };
  $('#fprev').onclick = () => findStep(-1); $('#fnext').onclick = () => findStep(1);
  $('#fcase').onchange = e => { FIND.caseS = e.target.checked; findRun(true); };
  $('#fclose').onclick = closeFind;
  $('#fcorpus').onclick = () => { const q = FIND.q; closeFind(); setView('search'); setTimeout(() => { const s = $('#sq'); if (s) { s.value = q; s.dispatchEvent(new Event('input', { bubbles: true })); s.focus(); } }, 0); };
}
function closeFind() { FIND.open = false; FIND.hits = []; $('#findbar')?.remove(); try { CSS.highlights?.delete('glose-find'); CSS.highlights?.delete('glose-find-cur'); } catch { } }
function findRun(keepPos) {
  const d = docById(UI.docId); if (!d) return;
  const q = FIND.q.trim(); FIND.hits = []; FIND.docId = d.id;
  if (q) {
    const hay = foldedText(d, true, FIND.caseS);
    const fq = foldStr(q, true, FIND.caseS).replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/\s+/g, '\\s+');
    const re = new RegExp(fq, 'gu'); let m;
    while ((m = re.exec(hay))) { if (!m[0].length) { re.lastIndex++; continue; } FIND.hits.push([m.index, m.index + m[0].length]); if (FIND.hits.length > 5000) break; }
  }
  if (keepPos) {
    // première occurrence après le haut de la zone visible
    const sc = $('#docscroll'); const anc = sc ? viewAnchor(sc) : null; const from = anc ? paras(d)[anc.i]?.start || 0 : 0;
    FIND.i = FIND.hits.length ? Math.max(0, FIND.hits.findIndex(h => h[0] >= from)) : -1;
  }
  findPaint(true);
}
function findStep(k) { if (!FIND.hits.length) return; FIND.i = (FIND.i + k + FIND.hits.length) % FIND.hits.length; findPaint(true); }
function rangeFor(art, s, e) {
  const sp = $$('.ptext span[data-s]', art);
  const at = off => { let lo = 0, hi = sp.length - 1, best = -1; while (lo <= hi) { const mid = (lo + hi) >> 1; if (+sp[mid].dataset.s <= off) { best = mid; lo = mid + 1; } else hi = mid - 1; } return best; };
  const pt = (off, isEnd) => { let k = at(off); if (k < 0) return null; let el = sp[k]; let rel = off - +el.dataset.s; if (isEnd && rel === 0 && k > 0) { el = sp[k - 1]; rel = el.textContent.length; } if (!el.firstChild) return null; return [el.firstChild, Math.min(rel, el.firstChild.length)]; };
  const a = pt(s, false), b = pt(e, true); if (!a || !b) return null;
  const r = new Range(); try { r.setStart(a[0], a[1]); r.setEnd(b[0], b[1]); } catch { return null; } return r;
}
function findPaint(scroll) {
  const c = $('#fcount'); const art = $('#doc');
  if (c) c.textContent = FIND.q.trim() ? (FIND.hits.length ? `${FIND.i + 1} / ${FIND.hits.length}` : 'aucune') : '';
  $('#findbar')?.classList.toggle('none', !!FIND.q.trim() && !FIND.hits.length);
  if (!art || !window.CSS?.highlights) return;
  const all = [], cur = [];
  FIND.hits.forEach(([s, e], k) => { const r = rangeFor(art, s, e); if (r) (k === FIND.i ? cur : all).push(r); });
  CSS.highlights.set('glose-find', new Highlight(...all)); CSS.highlights.set('glose-find-cur', new Highlight(...cur));
  if (scroll && cur[0]) { const sc = $('#docscroll'); const rr = cur[0].getBoundingClientRect(), sr = sc.getBoundingClientRect(); if (rr.top < sr.top + 40 || rr.bottom > sr.bottom - 40) sc.scrollTo({ top: sc.scrollTop + rr.top - sr.top - sr.height / 3, behavior: document.documentElement.classList.contains('nomotion') ? 'auto' : 'smooth' }); }
}

/* ---------- ancrage de la vue : le texte ne bouge plus lors des modifications ---------- */
function viewAnchor(sc) {
  if (!sc) return null; const top = sc.getBoundingClientRect().top; const ps = sc.querySelectorAll('.para'); if (!ps.length) return null;
  let lo = 0, hi = ps.length - 1, best = 0;
  while (lo <= hi) { const mid = (lo + hi) >> 1; if (ps[mid].getBoundingClientRect().bottom > top + 1) { best = mid; hi = mid - 1; } else lo = mid + 1; }
  return { i: +ps[best].dataset.i, dy: ps[best].getBoundingClientRect().top - top };
}
function restoreAnchor(sc, art, anc) {
  if (!sc || !anc) return false; const el = $(`.para[data-i="${anc.i}"]`, art); if (!el) return false;
  sc.scrollTop += el.getBoundingClientRect().top - sc.getBoundingClientRect().top - anc.dy; return true;
}

/* ---------- bornes d'un codage : étendre / rétrécir ---------- */
const isW = ch => ch != null && WORDCH.test(ch);
const isP = ch => ch != null && !isW(ch) && !/\s/.test(ch);
function wordLeft(t, p) { let i = p; while (i > 0 && /\s/.test(t[i - 1]) && t[i - 1] !== '\n') i--; while (i > 0 && isP(t[i - 1])) i--; while (i > 0 && isW(t[i - 1])) i--; while (i > 0 && isP(t[i - 1]) && !/[.!?…,;:]/.test(t[i - 1])) i--; return i; }
function wordRight(t, p) { let i = p; while (i < t.length && /\s/.test(t[i]) && t[i] !== '\n') i++; while (i < t.length && isP(t[i]) && !/[«“(\[]/.test(t[i])) i++; while (i < t.length && isW(t[i])) i++; while (i < t.length && isP(t[i]) && !/[«“(\[]/.test(t[i])) i++; return i; }
function sentLeft(d, p) { const ps = paras(d)[paraIndexAt(d, Math.max(0, p - 1))]; let a = p - 1; while (a > ps.start && /\s/.test(d.text[a - 1])) a--; while (a > ps.start && !/[.!?…]["»”]?\s/.test(d.text.slice(a - 3, a))) a--; while (/\s/.test(d.text[a] || '')) a++; return Math.max(ps.start, a); }
function sentRight(d, p) { const ps = paras(d)[paraIndexAt(d, Math.min(d.text.length - 1, p))]; let b = p; while (b < ps.end && /\s/.test(d.text[b])) b++; b++; while (b < ps.end && !/[.!?…]/.test(d.text[b - 1])) b++; while (b < ps.end && /[»"”)\]]/.test(d.text[b])) b++; return Math.min(ps.end, b); }
function moveBound(r, side, dir, sentence) {
  const d = docById(r.docId); const t = d.text; let s = r.start, e = r.end;
  if (side === 's') { if (dir < 0) s = sentence ? sentLeft(d, s) : wordLeft(t, s); else { s = sentence ? sentRight(d, s) : wordRight(t, s); while (s < e && /\s/.test(t[s])) s++; } }
  else { if (dir > 0) e = sentence ? sentRight(d, e) : wordRight(t, e); else { e = sentence ? sentLeft(d, e) : wordLeft(t, e); while (e > s && /\s/.test(t[e - 1])) e--; } }
  if (e - s < 1) { toast('Le passage ne peut pas être plus court'); return; }
  setRefBounds(r, s, e);
}
function setRefBounds(r, s, e) {
  const d = docById(r.docId); if (!d) return;
  s = Math.max(0, Math.min(s, d.text.length)); e = Math.max(0, Math.min(e, d.text.length)); if (e < s) [s, e] = [e, s];
  while (s < e && /\s/.test(d.text[s])) s++; while (e > s && /\s/.test(d.text[e - 1])) e--;
  if (e <= s || (s === r.start && e === r.end)) return;
  pushUndo();
  const o0 = r.start, o1 = r.end; r.start = s; r.end = e; r.modified = Date.now();
  const same = P.refs.filter(x => x !== r && x.docId === r.docId && x.codeId === r.codeId && !x.orphan && x.start <= r.end && x.end >= r.start);
  for (const x of same) { r.start = Math.min(r.start, x.start); r.end = Math.max(r.end, x.end); if (x.comment) r.comment = (r.comment ? r.comment + '\n' : '') + x.comment; }
  if (same.length) { P.refs = P.refs.filter(x => !same.includes(x)); if (UI.insp?.ids) UI.insp.ids = UI.insp.ids.filter(id => !same.some(x => x.id === id)); toast('Fusionné avec un passage voisin du même code'); }
  touch();
  if (UI.view === 'code') rerenderRange(r.docId, Math.min(o0, r.start), Math.max(o1, r.end));
  renderInspector();
}
function boundsHtml(r) {
  return `<div class="bounds" title="Maj-clic : par phrase · vous pouvez aussi faire glisser les poignées dans le texte">
    <span>Début</span><span class="bpair"><button class="bb" data-bd="${r.id}|s|-1" title="Étendre au mot précédent">◂</button><button class="bb" data-bd="${r.id}|s|1" title="Retirer le premier mot">▸</button></span>
    <span>Fin</span><span class="bpair"><button class="bb" data-bd="${r.id}|e|-1" title="Retirer le dernier mot">◂</button><button class="bb" data-bd="${r.id}|e|1" title="Étendre au mot suivant">▸</button></span>
    <button class="bb wide" data-bd="${r.id}|x|sent" title="Étendre aux phrases entières">Phrase</button>
    <button class="bb wide" data-bd="${r.id}|x|sel" title="Remplacer par la sélection faite dans le texte">Sélection</button></div>`;
}
function boundAction(spec, shift) {
  const [id, side, v] = spec.split('|'); const r = P.refs.find(x => x.id === id); if (!r) return;
  UI.activeRef = r.id;
  if (side === 'x' && v === 'sent') { const d = docById(r.docId); const [a] = sentenceAround(d, r.start, r.start + 1); const [, b] = sentenceAround(d, Math.max(r.start, r.end - 1), r.end); setRefBounds(r, Math.min(a, r.start), Math.max(b, r.end)); return; }
  if (side === 'x' && v === 'sel') { const s = UI._lastSel; if (!s || s.docId !== r.docId) { toast('Sélectionnez d’abord dans le texte le nouveau passage'); return; } setRefBounds(r, s.start, s.end); getSelection().removeAllRanges(); return; }
  moveBound(r, side, +v, shift);
}
/* poignées de glissement */
let HDL = null;
document.addEventListener('mousedown', e => {
  const h = e.target.closest('.hdl'); if (!h || !P) return;
  const r = P.refs.find(x => x.id === UI.activeRef); if (!r) return;
  e.preventDefault(); e.stopPropagation();
  HDL = { r, side: h.dataset.hdl, s: r.start, e: r.end, alt: e.altKey }; document.body.classList.add('hdldrag');
}, true);
document.addEventListener('mousemove', e => {
  if (!HDL) return; const cp = caretAt(e.clientX, e.clientY); if (!cp) return;
  const art = (cp.node.nodeType === 1 ? cp.node : cp.node.parentElement)?.closest('article.docview'); if (!art || art.dataset.doc !== HDL.r.docId) return;
  let off = pointToOffset(cp.node, cp.offset); if (off == null) return;
  const t = docById(HDL.r.docId).text;
  if (!e.altKey && P.settings.snapWords !== false) { if (HDL.side === 's') { while (off > 0 && isW(t[off - 1]) && isW(t[off])) off--; } else { while (off < t.length && isW(t[off]) && isW(t[off - 1])) off++; } }
  if (HDL.side === 's') HDL.s = Math.min(off, HDL.r.end - 1); else HDL.e = Math.max(off, HDL.r.start + 1);
  selectOffsets(HDL.s, HDL.e, HDL.r.docId);
});
window.addEventListener('mouseup', () => {
  if (!HDL) return; const h = HDL; HDL = null; document.body.classList.remove('hdldrag');
  UI._hdlJust = true; setTimeout(() => { UI._hdlJust = false; }, 80);
  getSelection().removeAllRanges(); setRefBounds(h.r, h.s, h.e);
}, true);
// « Sélection » (remplacer les bornes d'un codage) n'apparaît que lorsqu'un passage est sélectionné dans le texte
document.addEventListener('selectionchange', () => { const g = getSelection(); document.body.classList.toggle('hassel', !!(g && !g.isCollapsed && g.anchorNode?.parentElement?.closest('article.docview'))); });
document.addEventListener('selectionchange', () => { if (!P || UI.view !== 'code') return; const s = currentSelectionOffsets(true); if (s) UI._lastSel = s; });

/* ---------- correction du texte dans Glose ---------- */
const EDIT_WARN = '<div class="notebox small"><b>À savoir.</b> Le texte de Glose ne correspondra plus exactement au fichier d’origine. Les codages, cas, passages non citables et mises en forme sont recalés automatiquement ; chaque modification est notée dans le journal et peut être annulée (' + MOD + 'Z).</div>';
function afterTextEdit(d) {
  d.speakers = detectSpeakers(d, d.speakers || {}); touch();
  if (UI.view === 'code') rerenderViewerKeep(); renderLeft(); renderInspector();
  if (FIND.open) findRun(false);
}
function editParagraph(d, i) {
  const p = paras(d)[i]; if (!p) return;
  const last = i === paras(d).length - 1;
  openModal(`Modifier le paragraphe ${i + 1}`, `${d.edited ? '' : EDIT_WARN}
    <textarea id="edP" class="edtext" rows="8" spellcheck="true" lang="fr">${esc(d.text.slice(p.start, p.end))}</textarea>
    <p class="muted small">Un retour à la ligne coupe le paragraphe en deux. Laisser vide supprime le paragraphe.</p>
    <div class="btnrow"><button class="btn primary" id="edSave">Enregistrer</button>${last ? '' : '<button class="btn" id="edJoin">Fusionner avec le paragraphe suivant</button>'}<button class="btn ghost" data-mclose>Annuler</button></div>`, m => {
    const ta = $('#edP', m); ta.focus(); ta.style.height = Math.min(innerHeight * .55, ta.scrollHeight + 8) + 'px';
    ta.onkeydown = e => { if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) { e.preventDefault(); $('#edSave', m).click(); } };
    $('#edSave', m).onclick = () => {
      const v = ta.value.replace(/\r/g, '').replace(/[ \t]+\n/g, '\n').replace(/\n{2,}/g, '\n').replace(/^\n+|\n+$/g, '');
      const cur = paras(d)[i]; pushUndo([d.id]);
      if (!v) { if (!last) applyTextEdit(d, cur.start, cur.end + 1, '', 'paragraphe supprimé'); else if (cur.start > 0) applyTextEdit(d, cur.start - 1, cur.end, '', 'paragraphe supprimé'); else applyTextEdit(d, cur.start, cur.end, '', 'paragraphe supprimé'); }
      else if (!replaceRangeMinimal(d, cur.start, cur.end, v) && v === d.text.slice(cur.start, cur.end)) { closeModal(); return; }
      closeModal(); afterTextEdit(d); toast('Paragraphe modifié');
    };
    const j = $('#edJoin', m); if (j) j.onclick = () => { const cur = paras(d)[i]; pushUndo([d.id]); applyTextEdit(d, cur.end, cur.end + 1, ' ', 'paragraphes fusionnés'); closeModal(); afterTextEdit(d); toast('Paragraphes fusionnés'); };
  }, null, true);
}
function editWholeText(d) {
  openModal(`Modifier le texte — ${d.name}`, `${EDIT_WARN}
    <textarea id="edAll" class="edtext big" spellcheck="true" lang="fr">${esc(d.text)}</textarea>
    <p class="muted small">Une ligne = un paragraphe. Pour une correction ponctuelle, préférez le clic droit sur le paragraphe concerné.</p>
    <div class="btnrow"><button class="btn primary" id="edSaveAll">Enregistrer les modifications</button><button class="btn ghost" data-mclose>Annuler</button></div>`, m => {
    $('#edSaveAll', m).onclick = () => {
      const v = $('#edAll', m).value.replace(/\r/g, '').replace(/[ \t]+\n/g, '\n').replace(/\n{2,}/g, '\n').replace(/^\n+|\n+$/g, '');
      if (v === d.text) { closeModal(); return; }
      pushUndo([d.id]); backup('avant-modification-texte');
      const n = applyParagraphDiff(d, v); closeModal(); afterTextEdit(d); toast(`${pl(n, 'paragraphe(s) modifié(s)')}`);
    };
  }, null, true);
}
function applyParagraphDiff(d, v) {
  const oldP = d.text.split('\n'), newP = v.split('\n'); let n = 0;
  if (oldP.length === newP.length) {
    for (let i = oldP.length - 1; i >= 0; i--) if (oldP[i] !== newP[i]) { const p = paras(d)[i]; replaceRangeMinimal(d, p.start, p.end, newP[i]); n++; }
    return n;
  }
  let a = 0; while (a < oldP.length && a < newP.length && oldP[a] === newP[a]) a++;
  let b = 0; while (b < oldP.length - a && b < newP.length - a && oldP[oldP.length - 1 - b] === newP[newP.length - 1 - b]) b++;
  const ps = paras(d); const s = a < ps.length ? ps[a].start : d.text.length; const e = oldP.length - b - 1 >= a ? ps[oldP.length - b - 1].end : s;
  replaceRangeMinimal(d, s, e, newP.slice(a, newP.length - b).join('\n'));
  return Math.max(oldP.length - a - b, newP.length - a - b);
}

/* ---------- attribution des tours de parole (transcriptions Whisper) ---------- */
function assignSpeakers(d, startAt = 0) {
  const ps = paras(d); const known = new Set(Object.keys(d.speakers || {}));
  const labels = Object.keys(d.speakers || {}).length ? Object.entries(d.speakers).map(([l, s]) => ({ from: l, name: l, role: s.role || '' }))
    : [{ from: null, name: 'Enquêteur', role: 'enqueteur' }, { from: null, name: 'Enquêté', role: 'enquete' }];
  const explicit = ps.map(p => { const sl = speakerLabelOf(d.text.slice(p.start, p.end)); return sl && known.has(sl.label) ? sl : null; });
  const A = explicit.map(sl => sl ? labels.findIndex(x => x.from === sl.label) : -1);
  let cur = Math.min(startAt, ps.length - 1);
  const preview = i => { let t = d.text.slice(ps[i].start, ps[i].end); if (explicit[i]) t = t.slice(explicit[i].len); return esc(t.slice(0, 260)) + (t.length > 260 ? '…' : ''); };
  const inherited = i => { for (let k = i; k >= 0; k--) if (A[k] >= 0) return k === i ? null : A[k]; return null; };
  const rowHtml = i => { const inh = A[i] < 0 ? inherited(i) : null; return `<div class="asrow${i === cur ? ' cur' : ''}" data-as="${i}"><span class="asn">${i + 1}</span><span class="aslab">${A[i] >= 0 ? `<b class="spkc c${A[i] % 6}">${esc(labels[A[i]].name)}</b>` : inh != null ? `<i class="muted">${esc(labels[inh].name)} (suite)</i>` : '<i class="muted">—</i>'}</span><span class="astx">${preview(i)}</span></div>`; };
  const labHtml = () => labels.map((l, k) => `<div class="aslabel"><kbd>${k + 1}</kbd><input data-lname="${k}" value="${esc(l.name)}"><select data-lrole="${k}">${optList(Object.entries(ROLES).filter(([x]) => x), l.role)}</select></div>`).join('');
  openModal(`Tours de parole — ${d.name}`, `<div class="asgrid">
      <div class="asside"><h4>Locuteurs</h4><div id="asLabels">${labHtml()}</div><button class="btn sm" id="asAdd">＋ locuteur</button>
        <p class="muted small">Cliquez un paragraphe puis tapez <kbd>1</kbd>, <kbd>2</kbd>… pour l’attribuer (le suivant est sélectionné), <kbd>0</kbd> pour « suite du tour précédent », <kbd>↑</kbd> <kbd>↓</kbd> pour naviguer.</p>
        <button class="btn sm" id="asAlt" title="Attribue alternativement les locuteurs 1 et 2 aux paragraphes suivants, à partir du paragraphe sélectionné">Alterner 1 / 2 à partir d’ici</button>
        <p class="muted small">Renommer un locuteur (par exemple « Locuteur 1 » → « Enquêteur ») met à jour tout le texte. Un paragraphe qui mélange deux personnes peut être coupé : clic droit › Modifier ce paragraphe.</p></div>
      <div class="aslist" id="asList" tabindex="0">${ps.map((_, i) => rowHtml(i)).join('')}</div></div>
    <div class="btnrow"><button class="btn primary" id="asApply">Appliquer</button><button class="btn ghost" data-mclose>Annuler</button></div>`, m => {
    const list = $('#asList', m);
    const redraw = i => { const el = $(`[data-as="${i}"]`, list); if (el) el.outerHTML = rowHtml(i); };
    const redrawFrom = i => { for (let k = i; k < ps.length; k++) { redraw(k); if (k > i && A[k] >= 0) break; } };
    const select = i => { const old = cur; cur = Math.max(0, Math.min(ps.length - 1, i)); $(`[data-as="${old}"]`, list)?.classList.remove('cur'); const el = $(`[data-as="${cur}"]`, list); el?.classList.add('cur'); el?.scrollIntoView({ block: 'nearest' }); };
    const bindLabels = () => {
      $$('[data-lname]', m).forEach(inp => inp.oninput = () => { let v = inp.value.trim(); labels[+inp.dataset.lname].name = v; $$('.spkc.c' + (+inp.dataset.lname % 6), list).forEach(b => b.textContent = v); });
      $$('[data-lrole]', m).forEach(s => s.onchange = () => { labels[+s.dataset.lrole].role = s.value; });
    };
    bindLabels();
    $('#asAdd', m).onclick = () => { if (labels.length >= 9) return; labels.push({ from: null, name: 'Locuteur ' + (labels.length + 1), role: 'autre' }); $('#asLabels', m).innerHTML = labHtml(); bindLabels(); };
    list.onclick = e => { const r = e.target.closest('[data-as]'); if (r) { select(+r.dataset.as); list.focus({ preventScroll: true }); } };
    list.onkeydown = e => {
      if (/^[0-9]$/.test(e.key)) { const k = +e.key - 1; if (k >= labels.length) return; e.preventDefault(); A[cur] = k; redrawFrom(cur); select(cur + 1); }
      else if (e.key === 'ArrowDown') { e.preventDefault(); select(cur + 1); } else if (e.key === 'ArrowUp') { e.preventDefault(); select(cur - 1); }
    };
    $('#asAlt', m).onclick = () => { if (labels.length < 2) return; let k = A[cur] >= 0 ? A[cur] : 0; for (let i = cur; i < ps.length; i++) { A[i] = k; k = k === 0 ? 1 : 0; } list.innerHTML = ps.map((_, i) => rowHtml(i)).join(''); };
    $('#asApply', m).onclick = () => {
      for (const l of labels) { l.name = l.name.replace(/[:\n]/g, '').trim(); if (l.name) l.name = l.name[0].toUpperCase() + l.name.slice(1); }
      if (labels.some(l => !l.name)) { toast('Chaque locuteur doit avoir un nom', 'err'); return; }
      if (new Set(labels.map(l => l.name)).size !== labels.length) { toast('Deux locuteurs portent le même nom', 'err'); return; }
      pushUndo([d.id]); backup('avant-tours-de-parole');
      let n = 0; const cps = paras(d);
      for (let i = cps.length - 1; i >= 0; i--) {
        const p = cps[i]; const ex = explicit[i]; const want = A[i] >= 0 ? labels[A[i]].name + ' : ' : '';
        const curLab = ex ? d.text.slice(p.start, p.start + ex.len) : '';
        if (curLab === want || (ex && A[i] >= 0 && labels[A[i]].from === ex.label && labels[A[i]].name === ex.label)) continue;
        applyTextEdit(d, p.start, p.start + (ex ? ex.len : 0), want, false); n++;
      }
      if (d.spkIgnore?.length) d.spkIgnore = d.spkIgnore.filter(x => !labels.some(l => l.name === x));
      const prev = d.speakers || {}; const map = {};
      for (const l of labels) map[l.name] = { ...(l.from && prev[l.from] ? prev[l.from] : {}), role: l.role };
      d.noSpeakers = false; d.speakers = detectSpeakers(d, map);
      for (const l of labels) if (d.speakers[l.name]) d.speakers[l.name].role = l.role;
      if (n) { d.edited = { n: (d.edited?.n || 0) + 1, last: Date.now() }; log(`Tours de parole attribués dans « ${d.name} » : ${pl(n, 'paragraphe(s)')} (${labels.map(l => l.name).join(', ')})`); }
      touch(); closeModal(); if (UI.view === 'code') rerenderViewerKeep(); renderInspector(); toast(n ? `${pl(n, 'tour(s)')} de parole mis à jour` : 'Aucun changement');
    };
    select(cur); list.focus({ preventScroll: true });
  }, null, true);
}

/* ---------- citer un passage (citation + note de bas de page) ---------- */
const NOTE_PRESETS = [
  'Entretien avec {Enquêté / auteur}, {Fonction}, {Date:long}.',
  'Entretien avec {Enquêté / auteur} ({Fonction}), {Lieu}, {Date:long}.',
  'Entretien avec {Enquêté / auteur}, {Date}.',
  '{document}, § {§}.',
  '[@{citekey}, § {§}]',
];
async function copyRich({ text, html }) {
  if (NATIVE?.clipWrite) return NATIVE.clipWrite({ text, html });
  try { if (html && window.ClipboardItem) { await navigator.clipboard.write([new ClipboardItem({ 'text/plain': new Blob([text], { type: 'text/plain' }), 'text/html': new Blob([html], { type: 'text/html' }) })]); return; } } catch { }
  try { await navigator.clipboard.writeText(text); } catch { const ta = document.createElement('textarea'); ta.value = text; document.body.appendChild(ta); ta.select(); document.execCommand('copy'); ta.remove(); }
}
function citeSegs(rng, pseudo) {
  const d = docById(rng.docId); let s = rng.start, e = rng.end;
  const tr = speakerTurns(d)[paraIndexAt(d, s)]; if (tr && tr.labelEnd > s && tr.labelEnd < e) s = tr.labelEnd;
  const ms = (d.marks || []).filter(m => m.s < e && m.e > s && (m.t === 'i' || m.t === 'b'));
  const b = new Set([s, e]); for (const m of ms) { b.add(Math.max(m.s, s)); b.add(Math.min(m.e, e)); }
  const pts = [...b].sort((x, y) => x - y); const out = [];
  for (let k = 0; k < pts.length - 1; k++) {
    let t = d.text.slice(pts[k], pts[k + 1]);
    t = t.replace(/\[\d{1,2}:\d{2}(?::\d{2})?(?:[.,]\d+)?\]\s*/g, '').replace(/\s*\n\s*/g, ' ').replace(/«\s*/g, '“').replace(/\s*»/g, '”');
    if (pseudo) t = pseudonymize(t, d);
    const on = ms.filter(m => m.s < pts[k + 1] && m.e > pts[k]);
    out.push({ t, i: on.some(m => m.t === 'i'), b: on.some(m => m.t === 'b') });
  }
  if (out.length) { out[0].t = out[0].t.replace(/^\s+/, ''); out[out.length - 1].t = out[out.length - 1].t.replace(/\s+$/, ''); }
  return out;
}
function citeBuild(rng, pseudo) {
  const segs = citeSegs(rng, pseudo); const NB = ' ';
  const plain = '«' + NB + segs.map(x => x.t).join('') + NB + '»';
  const html = '«' + NB + segs.map(x => { let h = esc(x.t); if (x.b) h = `<b>${h}</b>`; if (x.i) h = `<i>${h}</i>`; return h; }).join('') + NB + '»';
  return { plain, html };
}
/* si aucun des champs du modèle n'est renseigné pour cette source, on se rabat sur « source, § n » */
function noteFor(rng, tpl, pseudo) {
  const keys = [...tpl.matchAll(/\{([^}]+)\}/g)].map(m => m[1]);
  if (keys.length && !keys.some(k => { const v = citeRef(rng, '{' + k + '}', pseudo).trim(); return v && v !== '{' + k + '}'; })) return citeRef(rng, '{document}, § {§}.', pseudo);
  return citeRef(rng, tpl, pseudo);
}
function openCite(rng) {
  if (!rng) { const s = currentSelectionOffsets(UI._altSel); if (!s) { toast('Sélectionnez d’abord le passage à citer'); return; } rng = s; }
  rng = { docId: rng.docId, start: rng.start, end: rng.end };
  const d = docById(rng.docId); if (!d) return;
  const blocked = d.privacy === 'nocite' ? 'Cette source est marquée « ne jamais citer ».' : isRestricted(d.id, rng.start, rng.end) ? 'Ce passage est marqué non citable.' : '';
  let pseudo = d.privacy === 'pseudo';
  const tpl0 = P.settings.noteTpl;
  openModal('Citer', `
    ${blocked ? `<div class="warnbox"><b>${blocked}</b> <button class="lnk" id="ctForce">Citer malgré tout</button></div>` : ''}
    <div class="ctbox"><div class="cth"><h4>Citation</h4><button class="btn primary sm" id="ctQ"${blocked ? ' disabled' : ''}>Copier la citation <kbd>↵</kbd></button></div><div class="ctq" id="ctQuote"></div></div>
    <div class="ctbox"><div class="cth"><h4>Note de bas de page</h4><button class="btn sm" id="ctN"${blocked ? ' disabled' : ''}>Copier la note</button></div><div class="ctn" id="ctNote"></div>
      <details class="cttpl"><summary>Modèle de la note</summary>
        <select id="ctPre">${optList(NOTE_PRESETS.map(p => [p, p]), NOTE_PRESETS.includes(tpl0) ? tpl0 : '', 'personnalisé')}</select>
        <input id="ctTpl" value="${esc(tpl0)}" spellcheck="false">
        <p class="muted small">Champs : ${P.attributes.map(a => `<code>{${esc(a.name)}}</code>`).join(' ')} <code>{document}</code> <code>{§}</code> <code>{page}</code> <code>{locuteur}</code> <code>{citekey}</code> — <code>{Date:long}</code> écrit la date en toutes lettres. Les champs vides disparaissent.</p></details></div>
    <label class="chk"><input type="checkbox" id="ctPs"${pseudo ? ' checked' : ''}> pseudonymiser (table de pseudonymisation et pseudonymes des locuteurs)</label>
    <p class="muted small">Collez la citation dans Word (<kbd>${MOD}V</kbd>) : l’italique est conservé. Insérez ensuite la note (<kbd>${MOD}⌥F</kbd> dans Word) et collez la référence.</p>`, m => {
    const draw = () => {
      const c = citeBuild(rng, pseudo); $('#ctQuote', m).innerHTML = c.html;
      $('#ctNote', m).textContent = noteFor(rng, $('#ctTpl', m).value, pseudo) || '—';
    };
    draw();
    $('#ctPs', m).onchange = e => { pseudo = e.target.checked; draw(); };
    $('#ctTpl', m).oninput = () => { draw(); };
    $('#ctTpl', m).onchange = e => { P.settings.noteTpl = e.target.value; touch(); };
    $('#ctPre', m).onchange = e => { if (!e.target.value) return; $('#ctTpl', m).value = e.target.value; P.settings.noteTpl = e.target.value; touch(); draw(); };
    const copyQ = async () => { const c = citeBuild(rng, pseudo); await copyRich({ text: c.plain, html: c.html }); toast('Citation copiée — collez-la dans votre texte'); $('#ctN', m).focus(); };
    const copyN = async () => { const t = noteFor(rng, $('#ctTpl', m).value, pseudo); await copyRich({ text: t, html: esc(t) }); toast('Note copiée'); };
    $('#ctQ', m).onclick = copyQ; $('#ctN', m).onclick = copyN;
    const f = $('#ctForce', m); if (f) f.onclick = () => { $('#ctQ', m).disabled = false; $('#ctN', m).disabled = false; f.parentElement.classList.add('dim'); $('#ctQ', m).focus(); };
    if (!blocked) setTimeout(() => $('#ctQ', m)?.focus(), 30);
  });
}

/* ---------- supprimer un projet ---------- */
async function deleteProjectDialog(path, name) {
  const current = !path && P; if (current && FS.mode === 'demo') { toast('Le projet d’exemple n’est pas enregistré : il n’y a rien à supprimer'); return; }
  if (!current && !path) return;
  name = name || P?.name;
  const native = !!NATIVE && (current ? FS.dir?.native : true);
  const folder = current ? FS.dir?.path : path;
  if (current && FS.mode === 'idb') {
    if (!(await askConfirm(`Supprimer le projet « ${name} » ?`, 'Le projet est stocké dans ce navigateur : il sera effacé définitivement. Exportez d’abord une sauvegarde si besoin (menu Sauvegardes).', { ok: 'Supprimer définitivement', danger: true }))) return;
    const id = P.id; await closeProject(true); await idbDel('project'); await idbDel('mirror:' + id); toast('Projet supprimé'); showStart(); return;
  }
  openModal(`Supprimer le projet « ${name} »`, `
    <div class="delopts">
      <label class="radio"><input type="radio" name="delw" value="glose" checked><span><b>Le projet Glose seulement</b><br><span class="muted small">Codages, cas, mémos, journal, sauvegardes de Glose et copies des enregistrements faites par Glose. <b>Vos fichiers sources (entretiens, PDF, notes…) restent en place</b> dans le dossier.</span></span></label>
      <label class="radio"><input type="radio" name="delw" value="all"><span><b>Tout le dossier, sources comprises</b><br><span class="muted small"><code>${esc(folder || '')}</code></span></span></label>
    </div>
    ${current ? '<label class="chk"><input type="checkbox" id="delBk"> exporter d’abord une sauvegarde complète (.json)</label>' : ''}
    <p class="muted small">${native ? 'Les éléments sont placés dans la Corbeille ' + (THIS_PC === 'ce Mac' ? 'du Mac' : 'de l’ordinateur') + ' : vous pouvez les récupérer tant qu’elle n’est pas vidée.' : 'Attention : dans le navigateur, la suppression est définitive.'}</p>
    <div class="btnrow"><button class="btn danger" id="delGo">Supprimer</button><button class="btn ghost" data-mclose>Annuler</button></div>`, m => {
    $('#delGo', m).onclick = async () => {
      const all = $('[name="delw"]:checked', m).value === 'all';
      if (all && !(await askConfirm('Mettre tout le dossier à la Corbeille ?', `Le dossier « ${folder} » et tous les fichiers qu’il contient, y compris vos sources, seront placés dans la Corbeille.`, { ok: 'Tout mettre à la Corbeille', danger: true }))) return;
      try {
        if (current && $('#delBk', m)?.checked) await saveBlob(new Blob([serialize()], { type: 'application/json' }), `${safeName(P.name)}-sauvegarde-finale-${stamp()}.json`, 'Sauvegarde Glose', { 'application/json': ['.json'] });
        let id = current ? P.id : null;
        if (!id && native) { try { const f = await NATIVE.readFile(pjoin(folder, PROJECT_FILE)); if (f) id = JSON.parse(new TextDecoder().decode(f.data)).id; } catch { } }
        closeModal();
        if (current) { await closeProject(true); }
        if (native) {
          if (all) await NATIVE.trash(folder);
          else for (const x of [PROJECT_FILE, BACKUP_DIR, MEDIA_DIR, LOCK_FILE, '.glose-ia']) { const p = pjoin(folder, x); if (await NATIVE.stat(p)) await NATIVE.trash(p); }
          localStorage.setItem('glose:recent', JSON.stringify(recentList().filter(r => r.path !== folder)));
        } else if (FS.dir) {
          const dir = FS.dir; for (const x of [PROJECT_FILE, BACKUP_DIR, MEDIA_DIR, '.glose-ia']) { try { await dir.removeEntry(x, { recursive: true }); } catch { } }
          await idbDel('lastDir');
        }
        if (id) await idbDel('mirror:' + id);
        if (typeof aiForget === 'function') await aiForget(id);
        toast(native ? 'Projet placé dans la Corbeille' : 'Projet supprimé', '', 5000);
        showStart();
      } catch (e) { toast('Suppression impossible : ' + e.message, 'err', 7000); }
    };
  });
}

/* ---------- texte justifié ---------- */
function toggleJustify() { if (!P) return; P.settings.justify = !P.settings.justify; savePref('justify', P.settings.justify); touch(); if (UI.view === 'code') rerenderViewerKeep(); toast(P.settings.justify ? 'Texte justifié' : 'Texte aligné à gauche'); }

/* import : si une même transcription existe en plusieurs formats (Whisper), on ne coche que la meilleure */
const TX_RANK = { srt: 1, vtt: 2, txt: 3 };
function dupOf(f, list) {
  const ext = f.path.split('.').pop().toLowerCase(); if (!TX_RANK[ext]) return false;
  const stem = f.path.replace(/\.[^.]+$/, '');
  return list.some(g => g !== f && g.path.replace(/\.[^.]+$/, '') === stem && TX_RANK[g.path.split('.').pop().toLowerCase()] < TX_RANK[ext]);
}
/* les paragraphes hors écran ne sont pas mis en page (content-visibility) : on reporte leur hauteur connue pour que la vue ne saute pas */
function paraHeights(art) { const m = new Map(); if (art) for (const p of art.querySelectorAll('.para')) m.set(p.dataset.i, p.offsetHeight); return m; }
function applyParaHeights(art, m) { if (art) for (const p of art.querySelectorAll('.para')) { const h = m.get(p.dataset.i); if (h) p.style.containIntrinsicSize = `auto ${h}px`; } }
