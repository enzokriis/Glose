/* Glose — © Enzo Jadot. Logiciel libre sous licence CeCILL v2.1 (voir LICENCE à la racine du dépôt). */
/* ---------- mémos dans la marge ---------- */
function posMemos(docId) {
  const out = [];
  for (const m of P.memos || []) for (const l of m.links || []) if (l.t === 'pos' && l.id === docId) out.push({ id: m.id, title: m.title, start: l.start, end: l.end, by: m.by });
  return out.sort((a, b) => a.start - b.start);
}
function memoChipHtml(x) {
  const t = (x.title || 'Mémo').replace(/^Mémo — .*? § \d+$/, 'Mémo');
  return `<button class="chip mmchip" data-mmemo="${x.id}" title="Mémo : ${esc(x.title || 'Sans titre')} — cliquer pour le lire ou le modifier">${ICO.memo}<span>${esc(t)}</span></button>`;
}
const memoSig = docId => posMemos(docId).map(x => x.id + ':' + x.start + ':' + x.title).join('|');
function stampMemoSig() { for (const a of $$('article.docview')) a.dataset.msig = memoSig(a.dataset.doc); }
on('change', () => {
  if (!P || UI.view !== 'code') return;
  for (const a of $$('article.docview')) if (a.dataset.msig !== memoSig(a.dataset.doc)) { if ($('#mmpop')?.contains(document.activeElement)) { refreshMemoChips(a); continue; } rerenderViewerKeep(); return; }
});
/* pendant la saisie dans la bulle, on met seulement à jour l'étiquette (pas de réaffichage du texte) */
function refreshMemoChips(art) { for (const x of posMemos(art.dataset.doc)) { const c = $(`.mmchip[data-mmemo="${x.id}"] span`, art); if (c) c.textContent = (x.title || 'Mémo').replace(/^Mémo — .*? § \d+$/, 'Mémo'); } art.dataset.msig = memoSig(art.dataset.doc); }

let MEMO_POP = null;
function closeMemoPop() { if (!MEMO_POP) return; const el = MEMO_POP.el; MEMO_POP.flush(); MEMO_POP = null; el.classList.remove('on'); setTimeout(() => el.remove(), 160); $$('.mmchip.on').forEach(c => c.classList.remove('on')); }
function openMemoPop(memoId, anchor) {
  const m = memoById(memoId); if (!m) return;
  if (MEMO_POP?.id === memoId) { closeMemoPop(); return; }
  closeMemoPop();
  const pos = (m.links || []).find(l => l.t === 'pos'); const d = pos && docById(pos.id);
  const el = document.createElement('div'); el.id = 'mmpop'; el.className = 'mmpop'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', 'Mémo');
  el.innerHTML = `<div class="mm-head"><span class="mm-ico">${ICO.memo}</span><input class="mm-title" value="${esc(m.title || '')}" placeholder="Titre du mémo" aria-label="Titre du mémo"><button class="mb-btn mm-x" title="Fermer (Échap)" aria-label="Fermer">${ICO.close}</button></div>
    <textarea class="mm-text" placeholder="Écrivez ici : hypothèse, lien avec d’autres entretiens, idée de plan…" aria-label="Texte du mémo">${esc(m.text || '')}</textarea>
    <div class="mm-foot"><span class="mm-meta">${d ? esc(d.name) + ' · § ' + (paraIndexAt(d, pos.start) + 1) : ''}${m.by === 'claude' ? ' · proposé par Claude' : ''}</span><span class="mm-saved" aria-live="polite"></span><button class="lnk" data-mmopen>Ouvrir dans l’inspecteur</button></div>`;
  document.body.appendChild(el);
  const ta = $('.mm-text', el), ti = $('.mm-title', el), saved = $('.mm-saved', el);
  const grow = () => { ta.style.height = 'auto'; ta.style.height = Math.min(320, Math.max(96, ta.scrollHeight + 2)) + 'px'; };
  let tmr = null, dirty = false;
  const commit = () => { if (!dirty) return; dirty = false; m.text = ta.value; m.title = ti.value.trim() || 'Sans titre'; m.modified = Date.now(); touch(); if (UI.leftTab === 'memos') renderLeft(); saved.textContent = 'Enregistré'; saved.classList.add('on'); clearTimeout(saved._t); saved._t = setTimeout(() => saved.classList.remove('on'), 1400); };
  const sched = () => { dirty = true; clearTimeout(tmr); tmr = setTimeout(commit, 450); };
  ta.addEventListener('input', () => { grow(); sched(); }); ti.addEventListener('input', sched);
  ti.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); ta.focus(); } });
  el.addEventListener('keydown', e => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); closeMemoPop(); anchor?.focus?.(); } });
  $('.mm-x', el).onclick = () => closeMemoPop();
  $('[data-mmopen]', el).onclick = () => { closeMemoPop(); UI.insp = { type: 'memo', id: m.id }; showInspector(); renderInspector(); };
  MEMO_POP = { id: memoId, el, flush: () => { clearTimeout(tmr); commit(); } };
  anchor?.classList.add('on');
  // placement : à gauche de la marge, par-dessus le texte, sans sortir de la fenêtre
  grow();
  const r = anchor.getBoundingClientRect(); const W = 360, H = el.offsetHeight;
  let x = r.left - W - 10; if (x < 12) x = Math.min(innerWidth - W - 12, r.right + 10);
  let y = r.top - 14; y = Math.max(64, Math.min(innerHeight - H - 12, y));
  el.style.left = x + 'px'; el.style.top = y + 'px';
  requestAnimationFrame(() => el.classList.add('on'));
}
document.addEventListener('click', e => {
  const c = e.target.closest('[data-mmemo]'); if (c) { e.stopPropagation(); openMemoPop(c.dataset.mmemo, c); return; }
}, true);
document.addEventListener('mousedown', e => { if (MEMO_POP && !e.target.closest('#mmpop, [data-mmemo]')) closeMemoPop(); });
on('close', () => closeMemoPop());

