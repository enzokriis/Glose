/* Glose — © Enzo Jadot. Logiciel libre sous licence CeCILL v2.1 (voir LICENCE à la racine du dépôt). */
/* ---------- clignotement de la couleur du code ---------- */
{ const ar = addRef; addRef = function (docId, codeId, s, e, o) { const r = ar.apply(this, arguments); if (r && !o?.noUndo) { const col = codeById(codeId)?.color; requestAnimationFrame(() => flashRange(docId, r.start, r.end, col)); } return r; }; }

/* ---------- bandes de codage à la hauteur du passage ---------- */
function rangeInPara(spans, s, e) {
  let a = null, b = null;
  for (const sp of spans) { const x = +sp.dataset.s, y = x + sp.textContent.length; if (!a && y > s) a = [sp.firstChild, Math.max(0, s - x)]; if (x < e) b = [sp.firstChild, Math.min(sp.textContent.length, e - x)]; }
  if (!a || !b || !a[0] || !b[0]) return null; const r = new Range(); try { r.setStart(a[0], Math.min(a[1], a[0].length)); r.setEnd(b[0], Math.min(b[1], b[0].length)); } catch { return null; } return r;
}
/* mode « étiquettes » : chaque code s'écrit dans la marge à la hauteur de la ligne où son passage commence */
function fitGlose(para) {
  const box = para.querySelector('.mextra.glose'); if (!box || !box.children.length) return;
  const spans = [...para.querySelectorAll('.ptext span[data-s]')]; const top0 = box.getBoundingClientRect().top; let y = 0;
  for (const c of box.children) {
    let t = y; const s = c.dataset.s;
    if (s != null) { const r = rangeInPara(spans, +s, +s + 1); const x = r && [...r.getClientRects()].find(q => q.height); if (x) t = x.top - top0 + 4; }
    t = Math.max(t, y); c.style.top = t + 'px'; y = t + c.offsetHeight + 5;
  }
  box.style.minHeight = y + 'px';
}
function fitStripes(para) {
  fitGlose(para);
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
/* la largeur du texte change avec la fenêtre, mais aussi quand on ouvre ou ferme un panneau latéral : on recale les bandes et les gloses une fois le mouvement fini */
{ let t; const refit = () => { clearTimeout(t); t = setTimeout(() => { for (const p of $$('article.docview .para[data-fit]')) { delete p.dataset.fit; } for (const p of $$('article.docview .para')) { const r = p.getBoundingClientRect(); if (r.bottom > 0 && r.top < innerHeight + 400) fitStripes(p); } }, 150); }; window.addEventListener('resize', refit); const C = $('#center'); if (C && 'ResizeObserver' in window) { let w0 = 0; new ResizeObserver(es => { const w = Math.round(es[0].contentRect.width); if (w !== w0) { w0 = w; refit(); } }).observe(C); } }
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

