/* Glose — © Enzo Jadot. Logiciel libre sous licence CeCILL v2.1 (voir LICENCE à la racine du dépôt). */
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
  if (trBloque(d)) return;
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
      const cur = paras(d)[i], avant = d.text.slice(cur.start, cur.end); pushUndo([d.id]);
      if (!v) { if (!last) applyTextEdit(d, cur.start, cur.end + 1, '', 'paragraphe supprimé'); else if (cur.start > 0) applyTextEdit(d, cur.start - 1, cur.end, '', 'paragraphe supprimé'); else applyTextEdit(d, cur.start, cur.end, '', 'paragraphe supprimé'); }
      else if (!replaceRangeMinimal(d, cur.start, cur.end, v) && v === d.text.slice(cur.start, cur.end)) { closeModal(); return; }
      closeModal(); afterTextEdit(d); if (!nomAilleurs(avant, v)) toast('Paragraphe modifié');
    };
    const j = $('#edJoin', m); if (j) j.onclick = () => { const cur = paras(d)[i]; pushUndo([d.id]); applyTextEdit(d, cur.end, cur.end + 1, ' ', 'paragraphes fusionnés'); closeModal(); afterTextEdit(d); toast('Paragraphes fusionnés'); };
  }, null, true);
}
function editWholeText(d) {
  if (trBloque(d)) return;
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

