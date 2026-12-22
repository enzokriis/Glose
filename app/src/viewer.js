/* Glose — © Enzo Jadot. Logiciel libre sous licence CeCILL v2.1 (voir LICENCE à la racine du dépôt). */
/* ===================== Visionneuse et codage (v3) ===================== */

function activeCodeFilter() {
  if (UI.hlMode === 'none') return () => false;
  if (UI.hlMode === 'focus' && UI.codeId) { const s = new Set(descendants(UI.codeId)); return id => s.has(id); }
  return () => true;
}
/* colonnes des bandes de codage : codes présents dans la source, dans l'ordre de l'arbre */
function stripeCols(doc) {
  const show = activeCodeFilter();
  const present = new Set(P.refs.filter(r => r.docId === doc.id && !r.orphan && show(r.codeId)).map(r => r.codeId));
  return codesInTreeOrder().map(x => x.code.id).filter(id => present.has(id));
}
function paneCtx(doc) {
  const show = activeCodeFilter();
  return {
    doc, show, refs: P.refs.filter(r => r.docId === doc.id && !r.orphan).sort((a, b) => a.start - b.start),
    links: P.caseLinks.filter(l => l.docId === doc.id && !l.orphan), rx: P.restricted.filter(x => x.docId === doc.id && !x.orphan), xe: (P.xends || []).filter(x => x.docId === doc.id && !x.orphan),
    pr: relVisibles(doc), dt: relDoutes(doc),
    marks: [...(doc.marks || [])].sort((a, b) => a.s - b.s), turns: speakerTurns(doc), ps: paras(doc),
    pages: new Map((doc.pageStarts || []).map((s, i) => [s, i + 1])), media: !!doc.media, mm: posMemos(doc.id), parts: partiesMarques(doc),
    cols: marginMode() === 'labels' ? null : stripeCols(doc),
    lanes: marginMode() === 'labels' ? null : stripeLanes(doc, show),
  };
}
/* « ? », « ! », « ; », « : » et les guillemets ne passent jamais seuls à la ligne. À l'affichage seulement, un caractère pour un autre :
   le texte enregistré garde ses espaces, et aucune position ne bouge. */
const insecable = (t, a, e) => (t.slice(a, e) + (t[e] || '')).replace(/ (?=[?!:;»])/g, '\u00A0').replace(/« /g, '«\u00A0').slice(0, e - a);
function paraHtml(ctx, i) {
  const { doc, show, ps, turns } = ctx; const p = ps[i];
  let html = ctx.pages.has(p.start) ? `<div class="pagemark">page ${ctx.pages.get(p.start)}</div>` : ''; html += ctx.parts.get(i) || '';
  const inP = ctx.refs.filter(r => r.start < p.end && r.end > p.start && show(r.codeId));
  const lP = ctx.links.filter(l => l.start < p.end && l.end > p.start);
  const xP = ctx.rx.filter(x => x.start < p.end && x.end > p.start);
  const mP = ctx.marks.filter(m => m.s < p.end && m.e > p.start);
  const bounds = new Set([p.start, p.end]);
  const addB = (s, e) => { bounds.add(Math.max(s, p.start)); bounds.add(Math.min(e, p.end)); };
  const eP = (ctx.xe || []).filter(x => x.start < p.end && x.end > p.start); eP.forEach(x => addB(x.start, x.end));
  inP.forEach(r => addB(r.start, r.end)); lP.forEach(l => addB(l.start, l.end)); xP.forEach(x => addB(x.start, x.end)); mP.forEach(m => addB(m.s, m.e));
  const pP = ctx.pr.filter(x => x.s < p.end && x.e > p.start || x.s === p.start), dP = ctx.dt.filter(x => x.s < p.end && x.e > p.start);
  pP.forEach(x => addB(x.s, x.k === 't' ? x.s : x.e)); dP.forEach(x => addB(x.s, x.e));
  const act = UI.activeRef ? ctx.refs.find(r => r.id === UI.activeRef) : null; const actIn = act && act.start < p.end && act.end > p.start;
  if (actIn) addB(act.start, act.end);
  const turn = turns[i]; const spkEnd = turn && turn.labelEnd > 0 ? turn.labelEnd : -1;
  if (spkEnd > 0) bounds.add(spkEnd);
  const tsP = [];
  // horodatages : cliquables avec un média ; sinon, seuls ceux entre crochets ou parenthèses sont mis en retrait (gris)
  { const t = doc.text.slice(p.start, p.end); let m; TS_RE.lastIndex = 0; while ((m = TS_RE.exec(t))) { if (!ctx.media && !/^[\[(].*[\])]$/.test(m[0])) continue; tsP.push({ s: p.start + m.index, e: p.start + m.index + m[0].length, sec: ctx.media ? tsToSec(m[1]) : null }); addB(p.start + m.index, p.start + m.index + m[0].length); } }
  const b = [...bounds].sort((x, y) => x - y);
  let inner = '';
  for (let k = 0; k < b.length - 1; k++) {
    const a = b[k], e = b[k + 1]; if (e <= a) continue;
    const cov = inP.filter(r => r.start < e && r.end > a);
    const cls = [];
    if (a < spkEnd) cls.push('spk', 'r-' + (doc.speakers[turn.label]?.role || 'x'));
    for (const m of mP) if (m.s < e && m.e > a) cls.push('m-' + m.t);
    if (lP.some(l => l.start < e && l.end > a)) cls.push('kl');
    if (xP.some(x => x.start < e && x.end > a)) cls.push('rx');
    if (eP.some(x => x.start < e && x.end > a)) cls.push('xl');
    const ts = tsP.find(t => t.s <= a && t.e >= e); if (ts) cls.push('ts');
    let style = '';
    if (cov.length) {
      cls.push('hl');
      const cols = [...new Set(cov.map(r => codeById(r.codeId)?.color || '#999'))];
      const sh = cols.slice(0, 4).map((c, j) => `inset 0 -${2 * (j + 1)}px 0 ${c}`).join(',');
      style = ` style="--hc:${cols[0]};background-color:${hexA(cols[0], .23)};box-shadow:${sh};padding-bottom:${2 * Math.min(cols.length, 4) - 1}px"`;
    }
    if (actIn && a === act.start) inner += '<span class="hdl hs" data-hdl="s" title="Glisser pour déplacer le début"></span>';
    if (actIn && act.start < e && act.end > a) cls.push('act');
    const pa = relSpan(pP, dP, a, e, p, spkEnd, cls);
    inner += relTourSeul(pP, a, p);
    inner += `<span data-s="${a}" class="${cls.join(' ')}"${cov.length ? ` data-cr="${[...new Set(cov.map(r => r.codeId))].map(esc).join(' ')}"` : ''}${pa}${ts && ts.sec != null ? ` data-t="${ts.sec}"` : ''}${style}>${esc(insecable(doc.text, a, e))}</span>`;
    if (actIn && e === act.end) inner += '<span class="hdl he" data-hdl="e" title="Glisser pour déplacer la fin"></span>';
  }
  let margin = '';
  const extra = [];
  for (const m of (ctx.mm || []).filter(m => m.start >= p.start && m.start < p.end)) extra.push(memoChipHtml(m));
  for (const l of lP.filter(l => l.start >= p.start)) { const k = caseById(l.caseId); if (k) extra.push(`<button class="chip kchip" data-link="${l.id}" title="Cas : ${esc(k.name)}">◆ ${esc(k.name)}</button>`); }
  for (const x of eP.filter(x => x.start >= p.start)) { const l = (P.xlinks || []).find(k => k.id === x.linkId); const o = xlOther(x); if (l && o) extra.push(`<button class="chip xlchip" data-xend="${x.id}" style="--c:${xlType(l.type)[2]}" title="${esc(xlType(l.type)[1])} — ${esc(docById(o.docId)?.name || '')}, § ${paraIndexAt(docById(o.docId), o.start) + 1}${l.note ? ' — ' + esc(l.note) : ''}">⇄ ${esc(xlType(l.type)[1])}</button>`); }
  for (const x of xP.filter(x => x.start >= p.start)) extra.push(`<button class="chip xchip" data-rx="${x.id}" title="${esc(x.note || 'Passage non citable')}">⊘ Non citable</button>`);
  if (ctx.cols) {
    const cells = laneCells(ctx, inP);
    margin = `<div class="stripes">${cells}</div><div class="mextra">${extra.join('')}</div>`;
  } else {
    const chips = inP.filter(r => r.start >= p.start).map(r => { const c = codeById(r.codeId); return c ? `<button class="chip" data-ref="${r.id}" data-cr="${esc(c.id)}" data-s="${r.start}" title="${esc(codePath(c.id))}${r.comment ? ' — ' + esc(r.comment) : ''}"><i style="background:${c.color}"></i>${esc(c.name)}${r.comment ? ' ✎' : ''}</button>` : ''; });
    margin = `<div class="mextra glose">${chips.join('')}${extra.join('')}</div>`;
  }
  const pt = doc.ptypes?.[i] || '';
  const role = turn ? (doc.speakers[turn.label]?.role || '') : '';
  return html + `<div class="para ${pt ? 'pt-' + pt : ''}" data-i="${i}" data-start="${p.start}" data-end="${p.end}"><span class="pn${role ? ' role-' + role : ''}" title="${turn ? esc(turn.label) + (role ? ' · ' + ROLES[role] : '') : ''}">${i + 1}</span><p class="ptext">${inner || '&nbsp;'}</p><div class="margin">${margin}</div></div>`;
}
/* marge : « étiquettes » (la glose), « bandes », ou « auto » (nouveaux projets) : la glose quand la fenêtre est assez large et qu'une seule source est ouverte */
function marginMode() { const m = P?.settings.margin; if (m === 'labels' || m === 'stripes') return m; return m === 'auto' && innerWidth >= 1280 && !UI.docId2 ? 'labels' : 'stripes'; }
{ let t; window.addEventListener('resize', () => { clearTimeout(t); t = setTimeout(() => { if (P?.settings.margin === 'auto' && UI.view === 'code' && UI.mm && marginMode() !== UI.mm) rerenderViewerKeep(); }, 200); }); }
function paneHtml(doc, slot) {
  UI.mm = marginMode();
  const ctx = paneCtx(doc); doc._cols = ctx.cols ? ctx.cols.join(',') : null; doc._lanes = ctx.lanes;
  let body = ''; for (let i = 0; i < ctx.ps.length; i++) body += paraHtml(ctx, i);
  const changed = changedDocs.has(doc.id);
  const privacyBadge = doc.privacy === 'pseudo' ? '<span class="badge">pseudonymisée</span>' : doc.privacy === 'nocite' ? '<span class="badge red">non citable</span>' : '';
  const legend = legendHtml(ctx, slot);
  return `<div class="pane-doc" data-slot="${slot}">
    <div class="docbar">
      <div class="docttl"><span class="kind ${doc.kind}">${doc.kind}</span><h1 title="${esc(doc.name)}">${esc(doc.name)}</h1>${privacyBadge}${relStatutHtml(doc)}</div>
      <div class="docbar-r">
        ${changed && slot === 1 ? '<button class="btn warn sm" data-act="reimport">Source modifiée — mettre à jour</button>' : ''}
        ${legend}
        <div class="docgrp">${slot === 1 ? `<button class="icon" data-act="margin" title="Marge : bandes de codage ou étiquettes">${marginMode() === 'labels' ? '≡' : '⦀'}</button>
          ${UI.docId2 ? '' : '<button class="icon" data-act="split" title="Comparer avec une autre source">◫</button>'}` : '<button class="icon" data-act="unsplit" title="Fermer la comparaison">✕</button>'}</div>
      </div>
    </div>
    ${slot === 1 && FIND.open ? findBarHtml() : ''}
    ${trPiedHtml(doc)}<div class="docscroll" id="${slot === 1 ? 'docscroll' : 'docscroll2'}"><article class="docview ${doc.kind}${P.settings.justify ? ' just' : ''}" lang="fr" id="${slot === 1 ? 'doc' : 'doc2'}" data-doc="${doc.id}" style="--rs:${P.settings.readSize}px;--rw:${P.settings.readWidth}px"${doc.tr ? ' aria-busy="true"' : ''}>${doc.tr && !doc.text ? '' : body}</article>${doc.tr ? trSuiteHtml(doc) : ''}
    ${slot === 1 && !P.refs.length && !doc.tr ? '<div class="hint">Sélectionnez un passage pour le coder (touches 1–9 : favoris, R : répéter) · glissez une sélection sur un code · cliquez un passage surligné pour le modifier</div>' : ''}</div></div>`;
}
function renderViewer() {
  syncAct();
  const c = $('#center');
  const doc = docById(UI.docId);
  if (!doc) {
    c.innerHTML = `<div class="empty-center"><div class="glyph">§</div>
      <h2>${P.documents.length ? 'Choisissez une source à coder' : 'Commencez par importer vos sources'}</h2>
      <p>${P.documents.length ? 'Sélectionnez une source dans la colonne de gauche, ou ' + MOD + 'P pour la chercher.' : 'Entretiens transcrits (.docx), archives (.pdf, y compris scannées), notes Markdown/Obsidian (.md), texte brut (.txt) et transcriptions Whisper (.json de préférence, .srt, .vtt, .txt).' + (trDispo() ? ' Glose transcrit aussi vos enregistrements : glissez-les ici.' : '')}</p>
      ${P.documents.length ? '' : '<button class="btn primary" data-act="import">Importer des sources</button>'}</div>`;
    return;
  }
  const doc2 = UI.docId2 && UI.docId2 !== UI.docId ? docById(UI.docId2) : null;
  const keep = UI._scrollKeep && UI._scrollKeep.doc === doc.id ? UI._scrollKeep.top : 0;
  const keep2 = UI._scrollKeep2 && doc2 && UI._scrollKeep2.doc === doc2.id ? UI._scrollKeep2.top : 0;
  const same1 = $('#doc')?.dataset.doc === doc.id, same2 = doc2 && $('#doc2')?.dataset.doc === doc2.id;
  const anc1 = same1 ? viewAnchor($('#docscroll')) : null, anc2 = same2 ? viewAnchor($('#docscroll2')) : null;
  const h1 = same1 ? paraHeights($('#doc')) : null, h2 = same2 ? paraHeights($('#doc2')) : null;
  c.innerHTML = `<div class="panes${doc2 ? ' split' : ''}">${paneHtml(doc, 1)}${doc2 ? paneHtml(doc2, 2) : ''}</div>`;
  if (h1) applyParaHeights($('#doc'), h1); if (h2) applyParaHeights($('#doc2'), h2);
  const sc = $('#docscroll'), sc2 = $('#docscroll2');
  if (UI.flash) {
    const f = UI.flash; UI.flash = null;
    const el = $(`#doc .para[data-i="${f.p}"]`);
    if (el) { el.scrollIntoView({ block: 'center' }); markPara(el); }
    if (f.start != null) selectOffsets(f.start, f.end, doc.id);
  } else if (!restoreAnchor(sc, $('#doc'), anc1)) sc.scrollTop = keep;
  if (sc2 && !restoreAnchor(sc2, $('#doc2'), anc2)) sc2.scrollTop = keep2;
  if (FIND.open) { if (FIND.docId !== doc.id) { FIND.docId = doc.id; findRun(true); } else findPaint(false); bindFind(); }
  sc.addEventListener('scroll', () => { UI._scrollKeep = { doc: doc.id, top: sc.scrollTop }; }, { passive: true });
  if (sc2) sc2.addEventListener('scroll', () => { UI._scrollKeep2 = { doc: doc2.id, top: sc2.scrollTop }; }, { passive: true });

}
/* rendu incrémental : seuls les paragraphes touchés sont redessinés */
function rerenderRange(docId, start, end) {
  const d = docById(docId); if (!d) return;
  const ctx = paneCtx(d);
  if (ctx.lanes) {
    // les barres dont la colonne a changé (ou qui ont disparu) sont redessinées avec le passage modifié
    const old = d._lanes;
    if (old) { for (const [id, k] of ctx.lanes.lane) if (old.lane.get(id) !== k) { const [s, e] = ctx.lanes.ranges.get(id); start = Math.min(start, s); end = Math.max(end, e); }
      for (const [id, [s, e]] of old.ranges) if (!ctx.lanes.lane.has(id)) { start = Math.min(start, s); end = Math.max(end, e); } }
    d._lanes = ctx.lanes;
  }
  const cols = ctx.cols ? ctx.cols.join(',') : null;
  if (cols !== d._cols) { d._cols = cols; if (!$$('.legpill').some(l => ((+l.dataset.slot === 2) ? UI.docId2 : UI.docId) === docId)) { rerenderViewerKeep(); return; } for (const l of $$('.legpill')) { const slot = +l.dataset.slot; if ((slot === 2 ? UI.docId2 : UI.docId) === docId) l.outerHTML = legendHtml(ctx, slot); } if (typeof fitLegends === 'function') fitLegends(); }
  const a = paraIndexAt(d, start), b = paraIndexAt(d, Math.max(start, end - 1));
  if (b - a > 400) { rerenderViewerKeep(); return; }
  for (const art of $$(`article.docview[data-doc="${docId}"]`)) {
    for (let i = a; i <= b; i++) {
      const el = $(`.para[data-i="${i}"]`, art); if (!el) continue;
      const tmp = document.createElement('div'); tmp.innerHTML = paraHtml(ctx, i);
      const np = tmp.querySelector('.para'); el.replaceWith(np);
    }
  }
  if (FIND.open && FIND.docId === docId) findPaint(false);
}
function seekMedia(sec, slot = 1) {
  const d = docById(+slot === 2 ? UI.docId2 : UI.docId) || shownMediaDoc(); if (!d?.media) return toast('Pas de média associé à cette source');
  mediaEl(d).then(m => { if (!m) return toast('Le fichier média est introuvable'); m.currentTime = sec; m.play().catch(() => { }); });
}
function rerenderViewerKeep() {
  const sc = $('#docscroll'); if (sc) UI._scrollKeep = { doc: UI.docId, top: sc.scrollTop };
  const sc2 = $('#docscroll2'); if (sc2) UI._scrollKeep2 = { doc: UI.docId2, top: sc2.scrollTop };
  renderViewer();
}
function openDoc(id, at) {
  if (typeof navPush === 'function') navPush();
  if (UI.docId2 === id && UI.view === 'code' && !at) { UI.docId2 = UI.docId; }
  UI.docId = id; UI.view = 'code';
  if (at) { const d = docById(id); UI.flash = { p: paraIndexAt(d, at.start), start: at.start, end: at.end }; }
  if (!at || !['code', 'case', 'memo', 'list'].includes(UI.insp?.type)) UI.insp = { type: 'doc', id };
  renderAll();
}
function selectOffsets(s, e, docId = UI.docId) {
  const art = $(`article.docview[data-doc="${docId}"]`); if (!art) return;
  const spans = $$('.ptext span[data-s]', art);
  const find = off => { let best = null; for (const sp of spans) { const a = +sp.dataset.s; const l = sp.textContent.length; if (off >= a && off <= a + l) { best = [sp.firstChild, off - a]; if (off < a + l) break; } } return best; };
  const A1 = find(s), B1 = find(e); if (!A1 || !B1 || !A1[0] || !B1[0]) return;
  const r = document.createRange(); r.setStart(A1[0], A1[1]); r.setEnd(B1[0], B1[1]);
  const sel = getSelection(); sel.removeAllRanges(); sel.addRange(r);
}
function firstText(n) { if (n.nodeType === 3) return n; const w = document.createTreeWalker(n, NodeFilter.SHOW_TEXT); return w.nextNode(); }
function lastText(n) { if (n.nodeType === 3) return n; const w = document.createTreeWalker(n, NodeFilter.SHOW_TEXT); let t = null, x; while ((x = w.nextNode())) t = x; return t; }
function pointToOffset(node, off, isEnd) {
  if (node.nodeType === 3) {
    const sp = node.parentElement.closest('span[data-s]');
    if (sp && sp.closest('.ptext')) return +sp.dataset.s + off;
    const para = node.parentElement.closest('.para');
    if (para) return +para.dataset.start;
    return null;
  }
  const el = node;
  if (el.classList && el.classList.contains('para')) return isEnd && off > 0 ? +el.dataset.end : +el.dataset.start;
  if (off < el.childNodes.length) { const t = firstText(el.childNodes[off]); if (t) return pointToOffset(t, 0, isEnd); }
  const t = lastText(el); if (t) return pointToOffset(t, t.length, isEnd);
  return null;
}
const WORDCH = /[\p{L}\p{N}’'-]/u;
function currentSelectionOffsets(noSnap) {
  const sel = getSelection(); if (!sel.rangeCount || sel.isCollapsed) return null;
  const r = sel.getRangeAt(0);
  const art = (r.commonAncestorContainer.nodeType === 1 ? r.commonAncestorContainer : r.commonAncestorContainer.parentElement).closest('article.docview');
  if (!art) return null;
  const d = docById(art.dataset.doc);
  let s = pointToOffset(r.startContainer, r.startOffset, false), e = pointToOffset(r.endContainer, r.endOffset, true);
  if (s == null || e == null) return null; if (e < s) [s, e] = [e, s];
  while (s < e && /\s/.test(d.text[s])) s++; while (e > s && /\s/.test(d.text[e - 1])) e--;
  if (e <= s) return null;
  // ajustement au mot entier (désactivé en maintenant Alt)
  if (!noSnap && P.settings.snapWords !== false) {
    while (s > 0 && WORDCH.test(d.text[s - 1]) && WORDCH.test(d.text[s]) && d.text[s - 1] !== '\n') s--;
    while (e < d.text.length && WORDCH.test(d.text[e]) && WORDCH.test(d.text[e - 1])) e++;
  }
  [s, e] = trimTimestamps(d.text, s, e); if (e <= s) return null;
  // fin de la sélection (là où se trouve la souris) : sert à placer la fenêtre de codage quand la sélection dépasse l'écran
  let focusRect = null;
  try { const f = document.createRange(); f.setStart(sel.focusNode, sel.focusOffset); f.collapse(true); const rs = f.getClientRects(); focusRect = rs.length ? rs[rs.length - 1] : null; if (focusRect && !focusRect.height) focusRect = null; } catch {}
  return { docId: d.id, start: s, end: e, rect: r.getBoundingClientRect(), focusRect, scrollTop: art.closest('.docscroll')?.scrollTop };
}

/* ---------- codes rapides : favoris 1–9, répétition ---------- */
function quickCodes() {
  const fav = P.codes.filter(c => c.fav).sort((a, b) => (a.favOrder ?? 0) - (b.favOrder ?? 0)).map(c => c.id);
  const out = [...fav]; for (const id of UI.recent) if (out.length < 9 && !out.includes(id) && codeById(id)) out.push(id);
  return out.slice(0, 9);
}
function codeSelectionWith(codeId) {
  const sel = currentSelectionOffsets(UI._altSel); if (!sel || !codeById(codeId)) return false;
  const ref = addRef(sel.docId, codeId, sel.start, sel.end);
  getSelection().removeAllRanges(); rerenderRange(sel.docId, sel.start, sel.end); renderLeft();
  if (UI.insp?.type === 'doc' || UI.insp?.type === 'code') renderInspector();
  if (ref) toast('Codé sous « ' + codeById(codeId).name + ' »');
  return true;
}

/* ---------- fenêtre de codage ---------- */
let popState = null;
function openCodePopover(sel, mode = 'code') {
  popState = { ...sel, hi: 0, mode };
  // le passage reste marqué sur la page tant que la fenêtre est ouverte (la sélection du système, elle, peut disparaître)
  markPending();
  const pop = $('#pop');
  pop.innerHTML = `
    <div class="pop-prev"><span class="pq"></span><span class="pop-acts"><button class="lnk" data-pop="rx" title="Non citable : exclure ce passage des exports de citations" aria-label="Non citable">⊘</button><button class="lnk" data-pop="memo" title="Écrire un mémo sur ce passage" aria-label="Mémo">✎</button></span></div>
    <div class="pop-tabs"><button data-pmode="code" class="${mode === 'code' ? 'on' : ''}">Coder</button><button data-pmode="case" class="${mode === 'case' ? 'on' : ''}">Rattacher à un cas</button><span class="pop-k" title="Tab : passer de « Coder » à « Rattacher à un cas » (⇧ Tab quand un code est mis en avant)">⇥ Tab</span></div>
    <input id="popq" autocomplete="off">
    <div id="poplist"></div>
    <div class="pop-foot">
      <span class="ext"><span class="pf-l">Étendre</span><button class="lnk" data-pop="sent">Phrase</button><button class="lnk" data-pop="para">Paragraphe</button><button class="lnk" data-pop="turn">Tour de parole</button></span>
    </div>`;
  pop.style.display = 'block'; popState.side = null; $('#poplist').style.maxHeight = '';
  // zone de lecture de la sélection et son défilement à l'ouverture : la fenêtre suit le texte quand on fait défiler.
  // Si le texte a défilé depuis la lecture de la sélection (ex. via le menu contextuel), on recale son rectangle d'autant.
  const sc = popState.rect && popBounds(popState.rect).scroller;
  if (sc && sel.scrollTop != null && sc.scrollTop !== sel.scrollTop) {
    const d = sc.scrollTop - sel.scrollTop, mv = r => r && new DOMRect(r.left, r.top - d, r.width, r.height);
    popState.rect = mv(popState.rect); popState.focusRect = mv(popState.focusRect);
  }
  popState.scroller = sc || null; popState.scrollTop = sc ? sc.scrollTop : 0;
  updatePopPreview(); setPopMode(mode); placePop();
}
/* place la fenêtre de codage d'après sa vraie hauteur : sous la sélection s'il y a la place, sinon au-dessus ; toujours
   entière dans la zone de lecture visible, sans couvrir le lecteur audio. Quand la sélection est plus haute que la place
   disponible (longue sélection), la fenêtre se cale sur l'endroit où la sélection s'arrête (là où est la souris), quitte à
   couvrir une partie du texte sélectionné. Recalculé dès que sa taille change, sans changer de côté sans nécessité. */
const POP_GAP = 10, POP_MARGIN = 12;
function popBounds(r) {
  // zone utile : la zone de lecture qui contient la sélection (à défaut, la fenêtre)
  const vh = window.innerHeight, cx = r.left + r.width / 2;
  const sc = $$('.docscroll').map(el => ({ el, b: el.getBoundingClientRect() })).find(o => o.b.width && cx >= o.b.left && cx <= o.b.right);
  let top = POP_MARGIN, bottom = vh - POP_MARGIN;
  if (sc) { top = Math.max(top, sc.b.top + 4); bottom = Math.min(bottom, sc.b.bottom - 4); }
  return { top, bottom, pane: sc?.el.parentElement || null, scroller: sc?.el || null };
}
function placePop() {
  const pop = $('#pop'); if (!popState || pop.style.display !== 'block' || !popState.rect) return;
  const r = popState.rect, vw = window.innerWidth, list = $('#poplist');
  const W = pop.offsetWidth || 380;
  const left = Math.round(Math.min(vw - W - POP_MARGIN, Math.max(POP_MARGIN, r.left + r.width / 2 - W / 2)));
  pop.style.left = left + 'px';
  const bd = popBounds(r);
  // le lecteur audio réduit flotte en bas de la zone de lecture : la fenêtre s'arrête au-dessus s'ils se chevauchent en largeur
  const mr = bd.pane && $('.mbar.min', bd.pane)?.getBoundingClientRect();
  if (mr && mr.width && mr.left < left + W && mr.right > left) bd.bottom = Math.min(bd.bottom, mr.top - 8);
  const room0 = Math.max(0, bd.bottom - bd.top);
  // fenêtre large et gloses en marge : la fenêtre de codage se pose dans la marge, à hauteur du passage, et la suite de la phrase reste lisible
  const mg = vw >= 1200 && !$('.panes.split') && marginMode() === 'labels' && bd.pane && $('.para .margin', bd.pane)?.getBoundingClientRect();
  pop.classList.toggle('enmarge', !!mg);
  if (mg) {
    if (list) list.style.maxHeight = '';
    const t = r.bottom - r.top > room0 / 2 && popState.focusRect ? popState.focusRect.top : r.top;
    if (pop.offsetHeight > room0 && list) list.style.maxHeight = Math.max(72, list.offsetHeight - (pop.offsetHeight - room0)) + 'px';
    pop.style.left = Math.round(Math.min(vw - W - POP_MARGIN, mg.left + 2)) + 'px';
    pop.style.top = Math.round(Math.max(bd.top, Math.min(t - 14, bd.bottom - pop.offsetHeight))) + 'px';
    pop.classList.remove('above'); popState.side = null; return;
  }
  // hauteur « naturelle » : la liste à sa taille habituelle
  if (list) list.style.maxHeight = '';
  const H = pop.offsetHeight, need = Math.min(H, room0);
  // seule la partie visible de la sélection compte ; si elle ne laisse la place ni dessous ni dessus, on se cale sur sa fin
  const clip = x => { const t = Math.min(Math.max(x.top, bd.top), bd.bottom), b = Math.min(Math.max(x.bottom, t), bd.bottom); return { top: t, bottom: b }; };
  const fits = x => Math.max(bd.bottom - x.bottom - POP_GAP, x.top - POP_GAP - bd.top) >= need;
  let a = clip(r);
  if (!fits(a)) {
    a = popState.focusRect ? clip(popState.focusRect) : { top: a.bottom, bottom: a.bottom };
    if (!popState.anchored) { popState.anchored = true; popState.side = null; }
  }
  const below = bd.bottom - a.bottom - POP_GAP, above = a.top - POP_GAP - bd.top;
  let side = popState.side;
  if (!side || (side === 'below' ? H > below && above > below : H > above && below > above)) side = H <= below ? 'below' : H <= above ? 'above' : below >= above ? 'below' : 'above';
  popState.side = side;
  // trop haute pour le côté choisi : la liste défile ; si ça ne suffit pas, la fenêtre recouvre la sélection plutôt que de sortir
  const room = Math.max(side === 'below' ? below : above, need);
  if (H > room && list) list.style.maxHeight = Math.max(72, list.offsetHeight - (H - room)) + 'px';
  const h = pop.offsetHeight;
  let top = side === 'below' ? a.bottom + POP_GAP : a.top - POP_GAP - h;
  top = Math.max(bd.top, Math.min(top, bd.bottom - h));
  pop.style.top = Math.round(Math.max(POP_MARGIN, top)) + 'px';
  pop.classList.toggle('above', side === 'above');
}
if (typeof ResizeObserver === 'function') { let busy = false; new ResizeObserver(() => { if (busy) return; busy = true; requestAnimationFrame(() => { placePop(); busy = false; }); }).observe(document.getElementById('pop') || document.body); }
window.addEventListener('resize', () => placePop());
/* la fenêtre de codage accompagne le passage quand le texte défile (molette, barre de défilement, recherche) ; si le passage
   sort de la zone de lecture, elle reste calée au bord le plus proche, entière et utilisable */
function followPopScroll(e) {
  const sc = popState?.scroller; if (!sc || e.target !== sc || !popState.rect) return;
  const d = sc.scrollTop - popState.scrollTop; if (!d) return;
  popState.scrollTop = sc.scrollTop;
  const mv = r => r && new DOMRect(r.left, r.top - d, r.width, r.height);
  popState.rect = mv(popState.rect); popState.focusRect = mv(popState.focusRect);
  // un seul placement par image, même si le défilement émet plusieurs événements
  if (!popState.raf) popState.raf = requestAnimationFrame(() => { if (popState) { popState.raf = 0; placePop(); } });
}
document.addEventListener('scroll', followPopScroll, { capture: true, passive: true });
function setPopMode(mode) {
  popState.mode = mode; popState.hi = 0;
  $$('.pop-tabs button').forEach(b => b.classList.toggle('on', b.dataset.pmode === mode));
  const q = $('#popq'); q.value = ''; q.placeholder = mode === 'code' ? 'Chercher ou créer un code…' : 'Cas… (chercher ou créer un cas)';
  q.focus();
  q.oninput = () => { popState.hi = 0; renderPopList(); };
  q.onkeydown = e => {
    const items = $$('#poplist .pi[data-code], #poplist .pi[data-new], #poplist .pi[data-case], #poplist .pi[data-newcase]');
    if (e.key === 'ArrowDown') { popState.hi = Math.min(items.length - 1, popState.hi + 1); renderPopList(); e.preventDefault(); }
    else if (e.key === 'ArrowUp') { popState.hi = Math.max(0, popState.hi - 1); renderPopList(); e.preventDefault(); }
    else if (e.key === 'Enter') { items[popState.hi]?.click(); e.preventDefault(); }
    else if (e.key === 'Escape') closePop();
    else if (e.key === 'Tab') {
      e.preventDefault();
      // Tab applique le code mis en avant par l'assistance, s'il y en a un ; sinon (ou ⇧ Tab) passe de « Coder » à « Rattacher à un cas »
      const sg = !e.shiftKey && popState.mode === 'code' && !q.value.trim() && (popState.sug || []).find(s => s.t === 'code');
      if (sg) popAction({ dataset: { code: sg.id, sug: '1' } }); else setPopMode(popState.mode === 'code' ? 'case' : 'code');
    }
    else if (popState.mode === 'code' && !q.value && /^[1-9]$/.test(e.key)) { const id = quickCodes()[+e.key - 1]; if (id) { e.preventDefault(); popAction({ dataset: { code: id } }); } }
  };
  renderPopList();
}
function updatePopPreview() {
  const d = docById(popState.docId); const t = d.text.slice(popState.start, popState.end);
  $('.pop-prev .pq').textContent = '« ' + (t.length > 160 ? t.slice(0, 160) + '…' : t) + ' »';
}
function renderPopList() {
  const q = ($('#popq')?.value || '').trim(); const list = $('#poplist'); const nq = norm(q);
  let html = '';
  if (popState.mode === 'code') {
    let items = []; const qc = quickCodes();
    if (!q) {
      const ids = [...new Set([...(UI.codeId && !qc.includes(UI.codeId) ? [UI.codeId] : []), ...qc])];
      items = ids.map(id => ({ t: 'code', id, label: qc.includes(id) ? String(qc.indexOf(id) + 1) : 'sélectionné' }));
      for (const { code } of codesInTreeOrder()) if (!ids.includes(code.id) && items.length < 18) items.push({ t: 'code', id: code.id });
    } else {
      const m = P.codes.filter(c => norm(c.name).includes(nq)).sort((a, b) => norm(a.name).indexOf(nq) - norm(b.name).indexOf(nq) || collator.compare(a.name, b.name));
      items = m.slice(0, 10).map(c => ({ t: 'code', id: c.id }));
      // « Parent › Nom » (ou « Parent > Nom ») : créer directement sous un code existant
      const pm = /^(.+?)\s*[›>]\s*(.+)$/.exec(q);
      const par = pm ? (P.codes.find(c => norm(c.name) === norm(pm[1])) || P.codes.find(c => norm(c.name).startsWith(norm(pm[1])))) : null;
      if (par) { const nm = pm[2].trim(); items = P.codes.filter(c => c.parentId === par.id && norm(c.name).includes(norm(nm))).slice(0, 6).map(c => ({ t: 'code', id: c.id })); if (!P.codes.some(c => c.parentId === par.id && norm(c.name) === norm(nm))) items.push({ t: 'new', name: nm, parent: par.id }); }
      else if (!P.codes.some(c => norm(c.name) === nq)) { items.push({ t: 'new', name: q, parent: null }); if (UI.codeId) items.push({ t: 'new', name: q, parent: UI.codeId }); }
    }
    html = items.map((it, i) => {
      if (it.t === 'code') { const c = codeById(it.id); const path = c.parentId ? codePath(c.parentId) : ''; return `<div class="pi${i === popState.hi ? ' hi' : ''}" data-code="${c.id}"><i style="background:${c.color}"></i><span class="pp">${esc(path)}</span><span class="pn2">${esc(c.name)}</span>${it.label ? `<em class="${/^\d$/.test(it.label) ? 'num' : ''}">${it.label}</em>` : ''}</div>`; }
      return `<div class="pi new${i === popState.hi ? ' hi' : ''}" data-new="${esc(it.name)}" data-parent="${it.parent || ''}">＋ Créer « ${esc(it.name)} » <span class="pp">${it.parent ? 'sous ' + esc(codeById(it.parent).name) : 'à la racine'}</span></div>`;
    }).join('') || '<div class="pi muted">Aucun code — tapez un nom pour créer le premier</div>';
    // les numéros suivent les favoris puis les codes employés récemment (touches 1 à 9), pas l'ordre de l'arbre : on le dit
    if (!q && qc.length) html = `<div class="pi-h">${P.codes.some(c => c.fav) ? 'Favoris et récents' : 'Récents'} · touches 1 à ${Math.min(9, qc.length)}</div>` + html;
  } else {
    let items = []; const pool = P.cases.items;
    if (!q) { const ids = [...new Set([UI.caseId, ...UI.recentCases].filter(id => id && caseById(id)))]; items = ids.map(id => ({ t: 'case', id })); for (const k of [...pool].sort((a, b) => collator.compare(a.name, b.name))) if (!ids.includes(k.id) && items.length < 16) items.push({ t: 'case', id: k.id }); }
    else { items = pool.filter(k => norm(k.name).includes(nq)).slice(0, 10).map(k => ({ t: 'case', id: k.id })); if (!pool.some(k => norm(k.name) === nq)) for (const ty of (P.cases.types.length ? P.cases.types : [{ id: '', name: 'Personne' }])) items.push({ t: 'newcase', name: q, type: ty }); }
    html = items.map((it, i) => it.t === 'case'
      ? `<div class="pi${i === popState.hi ? ' hi' : ''}" data-case="${it.id}"><span class="kd">◆</span><span class="pn2">${esc(caseById(it.id).name)}</span><em>${esc(caseTypeById(caseById(it.id).typeId)?.name || '')}</em></div>`
      : `<div class="pi new${i === popState.hi ? ' hi' : ''}" data-newcase="${esc(it.name)}" data-type="${it.type.id}">＋ Créer le cas « ${esc(it.name)} » <span class="pp">${esc(it.type.name)}</span></div>`).join('')
      || '<div class="pi muted">Aucun cas — tapez un nom pour en créer un (ou importez un tableau dans l’espace Cas)</div>';
  }
  list.innerHTML = html;
  $('#poplist .pi.hi')?.scrollIntoView({ block: 'nearest' });
}
// surlignage « en attente » du passage visé par la fenêtre de codage (suit l'extension paragraphe/phrase/tour)
function markPending() {
  try { const ws = getSelection(); if (window.Highlight && CSS.highlights && ws.rangeCount && !ws.isCollapsed && ws.anchorNode?.parentElement?.closest('article.docview')) CSS.highlights.set('glose-attente', new Highlight(ws.getRangeAt(0).cloneRange())); } catch { }
}
function closePop() { $('#pop').style.display = 'none'; popState = null; try { CSS.highlights?.delete('glose-attente'); } catch { } }
function popAction(target) {
  if (!popState) return;
  const d = docById(popState.docId);
  if (target.dataset.pmode) { setPopMode(target.dataset.pmode); return; }
  const ext = target.dataset.pop;
  if (ext === 'para' || ext === 'sent' || ext === 'turn') {
    let s = popState.start, e = popState.end;
    if (ext === 'para') { const ps = paras(d); s = ps[paraIndexAt(d, s)].start; e = ps[paraIndexAt(d, e - 1)].end; }
    if (ext === 'sent') [s, e] = sentenceAround(d, s, e);
    if (ext === 'turn') { const a = turnRange(d, s), b = turnRange(d, e - 1); s = a[0]; e = b[1]; }
    popState.start = s; popState.end = e; selectOffsets(s, e, d.id); markPending(); updatePopPreview(); $('#popq').focus(); return;
  }
  const { start, end } = popState;
  if (ext === 'rx') {
    pushUndo(); P.restricted.push({ id: 'x_' + uid(), docId: d.id, start, end, note: '' });
    log(`Passage marqué non citable dans « ${d.name} » (§ ${paraIndexAt(d, start) + 1})`);
    touch(); closePop(); getSelection().removeAllRanges(); rerenderRange(d.id, start, end); toast('Passage marqué non citable : il sera exclu des exports de citations'); return;
  }
  if (ext === 'memo') {
    const m = newMemo('Mémo — ' + d.name + ' § ' + (paraIndexAt(d, start) + 1), [{ t: 'pos', id: d.id, start, end }]);
    m.text = '> « ' + d.text.slice(start, end) + ' »\n\n';
    closePop(); getSelection().removeAllRanges(); UI.insp = { type: 'memo', id: m.id }; showInspector(); renderLeft(); renderInspector(); setTimeout(() => { const t = $('#memoText'); if (t) { t.focus(); t.setSelectionRange(t.value.length, t.value.length); } }, 30); return;
  }
  if (target.dataset.case || target.dataset.newcase != null) {
    let caseId = target.dataset.case;
    if (!caseId) caseId = createCase(target.dataset.newcase, target.dataset.type || null).id;
    addCaseLink(d.id, caseId, start, end);
    closePop(); getSelection().removeAllRanges(); rerenderRange(d.id, start, end); renderLeft();
    toast('Rattaché au cas « ' + caseById(caseId).name + ' »'); return;
  }
  let codeId = target.dataset.code;
  if (target.dataset.new != null) { const c = createCode(target.dataset.new, target.dataset.parent || null); codeId = c.id; }
  if (!codeId) return;
  const ref = addRef(d.id, codeId, start, end);
  closePop(); getSelection().removeAllRanges();
  rerenderRange(d.id, start, end); renderLeft(); if (UI.insp?.type !== 'memo') renderInspector();
  if (ref) toast('Codé sous « ' + codeById(codeId).name + ' »');
}
function sentenceAround(d, s, e) {
  const ps = paras(d)[paraIndexAt(d, s)], pe = paras(d)[paraIndexAt(d, Math.max(s, e - 1))];
  let a = s; while (a > ps.start && !/[.!?…]\s/.test(d.text.slice(a - 2, a))) a--;
  let b = e; while (b < pe.end && !/[.!?…]/.test(d.text[b - 1] || '')) b++;
  while (b < pe.end && /[»"”)\]]/.test(d.text[b])) b++;
  while (a < b && /[\s—–-]/.test(d.text[a])) a++;
  const turn = speakerTurns(d)[paraIndexAt(d, a)]; if (turn && turn.labelEnd > a) a = turn.labelEnd;
  return [a, b];
}
function refsAtOffset(docId, off) { return P.refs.filter(r => r.docId === docId && !r.orphan && r.start <= off && r.end > off); }
