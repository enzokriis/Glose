/* Glose — © Enzo Jadot. Logiciel libre sous licence CeCILL v2.1 (voir LICENCE à la racine du dépôt). */
/* =====================================================================
   Glose 3.4.2 — icônes dessinées à la place des symboles typographiques
   (menus, flèches de dépliage, pastilles de marge, statuts, boutons).
   Un observateur remplace, dans les seuls éléments d'interface (boutons,
   pastilles, menus…), le symbole placé en tête par son icône : le texte
   des sources n'est jamais touché.
   ===================================================================== */
const GI_PATH = {
  '▸': '<path d="M9.5 6l6 6-6 6"/>', '▾': '<path d="M6 9.5l6 6 6-6"/>', '◂': '<path d="M14.5 6l-6 6 6 6"/>', '▴': '<path d="M6 14.5l6-6 6 6"/>',
  '✎': '<path d="M15.2 4.8l4 4L9 19H5v-4z"/><path d="M13.4 6.6l4 4"/>',
  '✓': '<path d="M5.5 12.6l4.3 4.3 8.7-9.4"/>',
  '✕': '<path d="M6.5 6.5l11 11M17.5 6.5l-11 11"/>', '×': '<path d="M6.5 6.5l11 11M17.5 6.5l-11 11"/>',
  '＋': '<path d="M12 5v14M5 12h14"/>', '−': '<path d="M5 12h14"/>',
  '⇄': '<path d="M5 8.5h13l-3.5-3.5M19 15.5H6l3.5 3.5"/>', '↔': '<path d="M4.5 12h15M8 8.5L4.5 12 8 15.5M16 8.5l3.5 3.5-3.5 3.5"/>',
  '❝': '<path d="M10 7.5c-2.8.6-4.5 2.6-4.5 5.6V17h4.3v-4.3H7.2"/><path d="M18.5 7.5c-2.8.6-4.5 2.6-4.5 5.6V17h4.3v-4.3h-2.6"/>',
  '◆': '<path d="M12 3.8l8.2 8.2-8.2 8.2L3.8 12z"/>',
  '⊘': '<circle cx="12" cy="12" r="8"/><path d="M6.4 6.4l11.2 11.2"/>',
  '★': '<path d="M12 4l2.5 5.1 5.6.8-4.1 4 1 5.6L12 16.8l-5 2.7 1-5.6-4.1-4 5.6-.8z" fill="currentColor"/>',
  '☆': '<path d="M12 4l2.5 5.1 5.6.8-4.1 4 1 5.6L12 16.8l-5 2.7 1-5.6-4.1-4 5.6-.8z"/>',
  '▤': '<path d="M6.5 3.5h7.6l4.4 4.4v12.6h-12z"/><path d="M14 3.5v4.5h4.5M9.2 12.5h5.6M9.2 16h5.6"/>',
  '♪': '<path d="M9 17.5V6.2l10-2.2v11.3"/><circle cx="6.6" cy="17.6" r="2.4"/><circle cx="16.6" cy="15.4" r="2.4"/>',
  '▭': '<path d="M3.5 7.5a2 2 0 0 1 2-2h4l2 2.2h7a2 2 0 0 1 2 2V17a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2z"/>',
  '☰': '<path d="M5 7h14M5 12h14M5 17h14"/>',
  '↗': '<path d="M8 16l8.5-8.5M9.5 7.5h7v7"/>',
  '⧉': '<rect x="8.5" y="8.5" width="11" height="11" rx="2"/><path d="M15.5 8.5V6a1.5 1.5 0 0 0-1.5-1.5H6A1.5 1.5 0 0 0 4.5 6v8A1.5 1.5 0 0 0 6 15.5h2.5"/>',
  '⌕': '<circle cx="10.8" cy="10.8" r="6"/><path d="M15.3 15.3l4.4 4.4"/>',
  '◫': '<rect x="3.5" y="5" width="17" height="14" rx="2.2"/><path d="M12 5v14"/>',
  '◎': '<circle cx="12" cy="12" r="7.5"/><circle cx="12" cy="12" r="3"/>',
  '⏻': '<path d="M12 4v7.5"/><path d="M7.2 7a7 7 0 1 0 9.6 0"/>',
  '⚙': '<circle cx="12" cy="12" r="3"/><path d="M19.4 13.5a7.6 7.6 0 0 0 0-3l2-1.6-2-3.4-2.4 1a7.6 7.6 0 0 0-2.6-1.5L14 2.5h-4l-.4 2.5a7.6 7.6 0 0 0-2.6 1.5l-2.4-1-2 3.4 2 1.6a7.6 7.6 0 0 0 0 3l-2 1.6 2 3.4 2.4-1a7.6 7.6 0 0 0 2.6 1.5l.4 2.5h4l.4-2.5a7.6 7.6 0 0 0 2.6-1.5l2.4 1 2-3.4z"/>',
  '⟳': '<path d="M19 12a7 7 0 1 1-2.1-5"/><path d="M19.5 4.5v4h-4"/>',
  '⛓': '<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>',
  '▦': '<rect x="4" y="4" width="16" height="16" rx="2"/><path d="M4 9.5h16M4 14.5h16M9.5 4v16M14.5 4v16"/>',
  '↖': '<path d="M16.5 16.5L7.5 7.5M7.5 14.5v-7h7"/>',
  '⇅': '<path d="M8 4.5v15M4.5 8L8 4.5 11.5 8M16 19.5v-15M12.5 16l3.5 3.5 3.5-3.5"/>',
  '⊞': '<rect x="4" y="4" width="16" height="16" rx="2.5"/><path d="M12 8v8M8 12h8"/>',
  '⊟': '<rect x="4" y="4" width="16" height="16" rx="2.5"/><path d="M8 12h8"/>',
  '⦀': '<path d="M7.5 5v14M12 5v14M16.5 5v14"/>', '≡': '<path d="M5 7h14M5 12h14M5 17h9"/>',
};
const GI_RE = new RegExp('^\\s*([' + Object.keys(GI_PATH).join('').replace(/[\]\\^-]/g, '\\$&') + '])(?=$|[\\s ])');
const gi = (ch, cls = '') => GI_PATH[ch] ? `<svg class="gi${cls ? ' ' + cls : ''}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${GI_PATH[ch]}</svg>` : ch;
const GI_SCOPE = 'button, label.btn, .cic, .car, .tw, .dst, .chip, .lnk, .pi .pic, .tabs2 button, .dstf button';
const GI_SKIP = '.ptext, textarea, input, select, [contenteditable], .mm-text, blockquote, .rq, .quote, kbd, code';
function iconizeEl(el) {
  if (el.closest(GI_SKIP)) return;
  const t = el.firstChild; if (!t || t.nodeType !== 3) return;
  const m = GI_RE.exec(t.data); if (!m) return;
  const rest = t.data.slice(m[0].length);
  const wrap = document.createElement('span'); wrap.className = 'giw'; wrap.innerHTML = gi(m[1]);
  t.data = rest.replace(/^[\s ]+/, rest && rest.trim() ? ' ' : '');
  el.insertBefore(wrap.firstChild, t);
  if (!t.data) t.remove();
  if (!el.getAttribute('aria-label') && !el.textContent.trim() && el.title) el.setAttribute('aria-label', el.title);
}
function iconize(root) {
  if (!root || root.nodeType !== 1) return;
  if (root.matches?.(GI_SCOPE)) iconizeEl(root);
  root.querySelectorAll?.(GI_SCOPE).forEach(iconizeEl);
}
{
  // traité dans le rappel de l'observateur (avant l'affichage) : pas de clignotement du symbole
  new MutationObserver(ms => {
    const queue = new Set();
    for (const m of ms) {
      if (m.type === 'characterData') { const p = m.target.parentElement; if (p) queue.add(p); continue; }
      for (const n of m.addedNodes) if (n.nodeType === 1) queue.add(n); else if (n.nodeType === 3 && n.parentElement) queue.add(n.parentElement);
    }
    for (const n of queue) if (n.isConnected) iconize(n);
  }).observe(document.documentElement, { childList: true, subtree: true, characterData: true });
  if (document.readyState !== 'loading') iconize(document.body); else document.addEventListener('DOMContentLoaded', () => iconize(document.body));
}
