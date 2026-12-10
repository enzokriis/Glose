/* Glose — © Enzo Jadot. Logiciel libre sous licence CeCILL v2.1 (voir LICENCE à la racine du dépôt). */
/* ---------- légende des codes (Glose 4) : une pastille dans la barre de la source, qui ouvre le choix du surlignage ---------- */
/* codes présents dans la source, quel que soit le surlignage ou l'affichage de la marge (bandes ou étiquettes) */
function legCodes(ctx) {
  if (ctx.cols && ctx.cols.length) return ctx.cols;
  const seen = []; for (const r of ctx.refs) if (!seen.includes(r.codeId) && codeById(r.codeId)) seen.push(r.codeId);
  return codesInTreeOrder().map(x => x.code.id).filter(id => seen.includes(id));
}
function legendHtml(ctx, slot) {
  const cols = legCodes(ctx); if (!cols.length) return '';
  const foc = UI.hlMode === 'focus' && UI.codeId && codeById(UI.codeId);
  const dots = (foc ? [UI.codeId] : cols).slice(0, 4).map(id => { const c = codeById(id); return c ? `<i style="background:${c.color}"></i>` : ''; }).join('');
  const label = UI.hlMode === 'none' ? 'Surlignage masqué' : foc ? esc(codeById(UI.codeId).name) : pl(cols.length, 'code(s)');
  return `<button class="legpill${foc ? ' focus' : ''}" data-legpop="${slot}" data-slot="${slot}" title="Codes présents dans cette source, et ce qu’on surligne" aria-haspopup="true"><span class="dots">${dots}</span>${label}${gi('▾')}</button>`;
}
function fitLegends() { }
function closeLegPop() { $('.legpop')?.remove(); }
function openLegPop(btn) {
  if ($('.legpop')) { closeLegPop(); return; }
  const slot = +btn.dataset.slot, doc = docById(slot === 2 ? UI.docId2 : UI.docId); if (!doc) return;
  const ctx = paneCtx(doc), n = new Map(); for (const r of ctx.refs) n.set(r.codeId, (n.get(r.codeId) || 0) + 1);
  const foc = UI.hlMode === 'focus' && UI.codeId && codeById(UI.codeId);
  const seg = [['all', 'Tous'], ['focus', 'Code choisi'], ['none', 'Aucun']].map(([k, l]) => `<button class="${UI.hlMode === k ? 'on' : ''}" data-hl="${k}"${k === 'focus' && !UI.codeId ? ' disabled title="Choisissez d’abord un code"' : ''}>${l}</button>`).join('');
  const rows = legCodes(ctx).map(id => { const c = codeById(id); return c ? `<button class="lrow${foc && UI.codeId === id ? ' on' : ''}" data-lgcode="${id}" title="${esc(codePath(id))}"><i style="background:${c.color}"></i>${esc(c.name)}<em>${n.get(id) || ''}</em></button>` : ''; }).join('');
  const d = document.createElement('div'); d.className = 'legpop'; d.setAttribute('role', 'dialog');
  d.innerHTML = `<h5>Surlignage</h5><div class="seg3">${seg}</div><h5>Dans cette source</h5>${rows}<div class="lfoot">Cliquez un code pour ne surligner que lui ; recliquez pour tout réafficher.</div>`;
  document.body.appendChild(d);
  const r = btn.getBoundingClientRect(); d.style.top = (r.bottom + 8) + 'px'; d.style.left = Math.max(12, Math.min(innerWidth - d.offsetWidth - 12, r.right - d.offsetWidth)) + 'px';
  d.addEventListener('click', e => {
    const h = e.target.closest('[data-hl]'); if (h && !h.disabled) { UI.hlMode = h.dataset.hl; closeLegPop(); rerenderViewerKeep(); return; }
    if (e.target.closest('[data-lgcode]')) setTimeout(closeLegPop, 0);
  });
}
document.addEventListener('click', e => { const b = e.target.closest('[data-legpop]'); if (b) { e.preventDefault(); openLegPop(b); return; } if (!e.target.closest('.legpop')) closeLegPop(); }, true);
document.addEventListener('keydown', e => { if (e.key === 'Escape' && $('.legpop')) { closeLegPop(); e.stopPropagation(); } }, true);

