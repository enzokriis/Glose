/* Glose — © Enzo Jadot. Logiciel libre sous licence CeCILL v2.1 (voir LICENCE à la racine du dépôt). */
/* =====================================================================
   Glose 3.4.2 — icônes dessinées à la place des symboles typographiques
   (Glose 4 : jeu d'icônes Lucide, licence ISC, au trait fin accordé à SF Pro)
   (menus, flèches de dépliage, pastilles de marge, statuts, boutons).
   Un observateur remplace, dans les seuls éléments d'interface (boutons,
   pastilles, menus…), le symbole placé en tête par son icône : le texte
   des sources n'est jamais touché.
   ===================================================================== */
const GI_PATH = {
  '▸': "<path d='m9 18 6-6-6-6'/>",
  '▾': "<path d='m6 9 6 6 6-6'/>",
  '◂': "<path d='m15 18-6-6 6-6'/>",
  '▴': "<path d='m18 15-6-6-6 6'/>",
  '✎': "<path d='M13 21h8'/> <path d='m15 5 4 4'/> <path d='M21.174 6.812a1 1 0 0 0-3.986-3.987L3.842 16.174a2 2 0 0 0-.5.83l-1.321 4.352a.5.5 0 0 0 .623.622l4.353-1.32a2 2 0 0 0 .83-.497z'/>",
  '✓': "<path d='M20 6 9 17l-5-5'/>",
  '✕': "<path d='M18 6 6 18'/> <path d='m6 6 12 12'/>",
  '×': "<path d='M18 6 6 18'/> <path d='m6 6 12 12'/>",
  '＋': "<path d='M5 12h14'/> <path d='M12 5v14'/>",
  '−': "<path d='M5 12h14'/>",
  '⇄': "<path d='M8 3 4 7l4 4'/> <path d='M4 7h16'/> <path d='m16 21 4-4-4-4'/> <path d='M20 17H4'/>",
  '↔': "<path d='m18 8 4 4-4 4'/> <path d='M2 12h20'/> <path d='m6 8-4 4 4 4'/>",
  '❝': "<path d='M16 3a2 2 0 0 0-2 2v6a2 2 0 0 0 2 2 1 1 0 0 1 1 1v1a2 2 0 0 1-2 2 1 1 0 0 0-1 1v2a1 1 0 0 0 1 1 6 6 0 0 0 6-6V5a2 2 0 0 0-2-2z'/> <path d='M5 3a2 2 0 0 0-2 2v6a2 2 0 0 0 2 2 1 1 0 0 1 1 1v1a2 2 0 0 1-2 2 1 1 0 0 0-1 1v2a1 1 0 0 0 1 1 6 6 0 0 0 6-6V5a2 2 0 0 0-2-2z'/>",
  '◆': "<path d='M2.7 10.3a2.41 2.41 0 0 0 0 3.41l7.59 7.59a2.41 2.41 0 0 0 3.41 0l7.59-7.59a2.41 2.41 0 0 0 0-3.41L13.7 2.71a2.41 2.41 0 0 0-3.41 0Z'/>",
  '⊘': "<circle cx='12' cy='12' r='10'/> <path d='M4.929 4.929 19.07 19.071'/>",
  '★': "<path fill='currentColor' d='M11.525 2.295a.53.53 0 0 1 .95 0l2.31 4.679a2.12 2.12 0 0 0 1.595 1.16l5.166.756a.53.53 0 0 1 .294.904l-3.736 3.638a2.12 2.12 0 0 0-.611 1.878l.882 5.14a.53.53 0 0 1-.771.56l-4.618-2.428a2.12 2.12 0 0 0-1.973 0L6.396 21.01a.53.53 0 0 1-.77-.56l.881-5.139a2.12 2.12 0 0 0-.611-1.879L2.16 9.795a.53.53 0 0 1 .294-.906l5.165-.755a2.12 2.12 0 0 0 1.597-1.16z'/>",
  '☆': "<path d='M11.525 2.295a.53.53 0 0 1 .95 0l2.31 4.679a2.12 2.12 0 0 0 1.595 1.16l5.166.756a.53.53 0 0 1 .294.904l-3.736 3.638a2.12 2.12 0 0 0-.611 1.878l.882 5.14a.53.53 0 0 1-.771.56l-4.618-2.428a2.12 2.12 0 0 0-1.973 0L6.396 21.01a.53.53 0 0 1-.77-.56l.881-5.139a2.12 2.12 0 0 0-.611-1.879L2.16 9.795a.53.53 0 0 1 .294-.906l5.165-.755a2.12 2.12 0 0 0 1.597-1.16z'/>",
  '▤': "<path d='M6 22a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h8a2.4 2.4 0 0 1 1.704.706l3.588 3.588A2.4 2.4 0 0 1 20 8v12a2 2 0 0 1-2 2z'/> <path d='M14 2v5a1 1 0 0 0 1 1h5'/> <path d='M10 9H8'/> <path d='M16 13H8'/> <path d='M16 17H8'/>",
  '♪': "<path d='M2 10v3'/> <path d='M6 6v11'/> <path d='M10 3v18'/> <path d='M14 8v7'/> <path d='M18 5v13'/> <path d='M22 10v3'/>",
  '▭': "<path d='M20 20a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.9a2 2 0 0 1-1.69-.9L9.6 3.9A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2Z'/>",
  '☰': "<path d='M4 5h16'/> <path d='M4 12h16'/> <path d='M4 19h16'/>",
  '↗': "<path d='M7 7h10v10'/> <path d='M7 17 17 7'/>",
  '⧉': "<rect width='14' height='14' x='8' y='8' rx='2' ry='2'/> <path d='M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2'/>",
  '⌕': "<path d='m21 21-4.34-4.34'/> <circle cx='11' cy='11' r='8'/>",
  '◫': "<rect width='18' height='18' x='3' y='3' rx='2'/> <path d='M12 3v18'/>",
  '◎': "<circle cx='12' cy='12' r='1'/> <circle cx='12' cy='12' r='10'/>",
  '⏻': "<path d='M12 2v10'/> <path d='M18.4 6.6a9 9 0 1 1-12.77.04'/>",
  '⚙': "<path d='M9.671 4.136a2.34 2.34 0 0 1 4.659 0 2.34 2.34 0 0 0 3.319 1.915 2.34 2.34 0 0 1 2.33 4.033 2.34 2.34 0 0 0 0 3.831 2.34 2.34 0 0 1-2.33 4.033 2.34 2.34 0 0 0-3.319 1.915 2.34 2.34 0 0 1-4.659 0 2.34 2.34 0 0 0-3.32-1.915 2.34 2.34 0 0 1-2.33-4.033 2.34 2.34 0 0 0 0-3.831A2.34 2.34 0 0 1 6.35 6.051a2.34 2.34 0 0 0 3.319-1.915'/> <circle cx='12' cy='12' r='3'/>",
  '⟳': "<path d='M21 12a9 9 0 1 1-9-9c2.52 0 4.93 1 6.74 2.74L21 8'/> <path d='M21 3v5h-5'/>",
  '⛓': "<path d='M9 17H7A5 5 0 0 1 7 7h2'/> <path d='M15 7h2a5 5 0 1 1 0 10h-2'/> <line x1='8' x2='16' y1='12' y2='12'/>",
  '▦': "<path d='M12 3v18'/> <rect width='18' height='18' x='3' y='3' rx='2'/> <path d='M3 9h18'/> <path d='M3 15h18'/>",
  '↖': "<path d='M7 17V7h10'/> <path d='M17 17 7 7'/>",
  '⋯': "<circle cx='5' cy='12' r='1'/> <circle cx='12' cy='12' r='1'/> <circle cx='19' cy='12' r='1'/>",
  '⇅': "<path d='m21 16-4 4-4-4'/> <path d='M17 20V4'/> <path d='m3 8 4-4 4 4'/> <path d='M7 4v16'/>",
  '⊞': "<rect width='18' height='18' x='3' y='3' rx='2'/> <path d='M8 12h8'/> <path d='M12 8v8'/>",
  '⊟': "<rect width='18' height='18' x='3' y='3' rx='2'/> <path d='M8 12h8'/>",
  '⦀': "<rect width='18' height='18' x='3' y='3' rx='2'/> <path d='M9 3v18'/> <path d='M15 3v18'/>",
  '≡': "<path d='M21 5H3'/> <path d='M15 12H3'/> <path d='M17 19H3'/>",
};
/* icônes nommées (même jeu, Lucide) pour les éléments qui ne partent pas d'un symbole */
const LU_PATH = {
  'eraser': "<path d='M21 21H8a2 2 0 0 1-1.42-.587l-3.994-3.999a2 2 0 0 1 0-2.828l10-10a2 2 0 0 1 2.829 0l5.999 6a2 2 0 0 1 0 2.828L12.834 21'/> <path d='m5.082 11.09 8.828 8.828'/>",
  'panel-left': "<rect width='18' height='18' x='3' y='3' rx='2'/> <path d='M9 3v18'/>",
  'panel-right': "<rect width='18' height='18' x='3' y='3' rx='2'/> <path d='M15 3v18'/>",
  'circle-help': "<circle cx='12' cy='12' r='10'/> <path d='M9 9.5a3 2.5 0 0 1 6 0c0 2-2 2-3 3.5'/> <path d='M12 17h.01'/>",
  'folder-x': "<path d='M20 20a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.9a2 2 0 0 1-1.69-.9L9.6 3.9A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2Z'/> <path d='m9.5 10.5 5 5'/> <path d='m14.5 10.5-5 5'/>",
  'book-open': "<path d='M12 7v14'/><path d='M3 18a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h5a4 4 0 0 1 4 4 4 4 0 0 1 4-4h5a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1h-6a3 3 0 0 0-3 3 3 3 0 0 0-3-3z'/>",
  'sparkles': "<path d='M11.017 2.814a1 1 0 0 1 1.966 0l1.051 5.558a2 2 0 0 0 1.594 1.594l5.558 1.051a1 1 0 0 1 0 1.966l-5.558 1.051a2 2 0 0 0-1.594 1.594l-1.051 5.558a1 1 0 0 1-1.966 0l-1.051-5.558a2 2 0 0 0-1.594-1.594l-5.558-1.051a1 1 0 0 1 0-1.966l5.558-1.051a2 2 0 0 0 1.594-1.594z'/> <path d='M20 2v4'/> <path d='M22 4h-4'/> <circle cx='4' cy='20' r='2'/>",
  'history': "<path d='M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8'/> <path d='M3 3v5h5'/> <path d='M12 7v5l4 2'/>",
  'folder-open': "<path d='m6 14 1.5-2.9A2 2 0 0 1 9.24 10H20a2 2 0 0 1 1.94 2.5l-1.54 6a2 2 0 0 1-1.95 1.5H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h3.9a2 2 0 0 1 1.69.9l.81 1.2a2 2 0 0 0 1.67.9H18a2 2 0 0 1 2 2v2'/>",
  'file-plus-2': "<path d='M11.35 22H6a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h8a2.4 2.4 0 0 1 1.706.706l3.588 3.588A2.4 2.4 0 0 1 20 8v5.35'/> <path d='M14 2v5a1 1 0 0 0 1 1h5'/> <path d='M14 19h6'/> <path d='M17 16v6'/>",
  'chevron-down': "<path d='m6 9 6 6 6-6'/>",
  'search': "<path d='m21 21-4.34-4.34'/> <circle cx='11' cy='11' r='8'/>",
  'chevron-left': "<path d='m15 18-6-6 6-6'/>",
  'chevron-right': "<path d='m9 18 6-6-6-6'/>",
  'settings': "<path d='M9.671 4.136a2.34 2.34 0 0 1 4.659 0 2.34 2.34 0 0 0 3.319 1.915 2.34 2.34 0 0 1 2.33 4.033 2.34 2.34 0 0 0 0 3.831 2.34 2.34 0 0 1-2.33 4.033 2.34 2.34 0 0 0-3.319 1.915 2.34 2.34 0 0 1-4.659 0 2.34 2.34 0 0 0-3.32-1.915 2.34 2.34 0 0 1-2.33-4.033 2.34 2.34 0 0 0 0-3.831A2.34 2.34 0 0 1 6.35 6.051a2.34 2.34 0 0 0 3.319-1.915'/> <circle cx='12' cy='12' r='3'/>",
  'ban': "<circle cx='12' cy='12' r='10'/> <path d='M4.929 4.929 19.07 19.071'/>",
  'pencil-line': "<path d='M13 21h8'/> <path d='m15 5 4 4'/> <path d='M21.174 6.812a1 1 0 0 0-3.986-3.987L3.842 16.174a2 2 0 0 0-.5.83l-1.321 4.352a.5.5 0 0 0 .623.622l4.353-1.32a2 2 0 0 0 .83-.497z'/>",
  'move-horizontal': "<path d='m18 8 4 4-4 4'/> <path d='M2 12h20'/> <path d='m6 8-4 4 4 4'/>",
  'quote': "<path d='M16 3a2 2 0 0 0-2 2v6a2 2 0 0 0 2 2 1 1 0 0 1 1 1v1a2 2 0 0 1-2 2 1 1 0 0 0-1 1v2a1 1 0 0 0 1 1 6 6 0 0 0 6-6V5a2 2 0 0 0-2-2z'/> <path d='M5 3a2 2 0 0 0-2 2v6a2 2 0 0 0 2 2 1 1 0 0 1 1 1v1a2 2 0 0 1-2 2 1 1 0 0 0-1 1v2a1 1 0 0 0 1 1 6 6 0 0 0 6-6V5a2 2 0 0 0-2-2z'/>",
  'link-2': "<path d='M9 17H7A5 5 0 0 1 7 7h2'/> <path d='M15 7h2a5 5 0 1 1 0 10h-2'/> <line x1='8' x2='16' y1='12' y2='12'/>",
  'columns-3': "<rect width='18' height='18' x='3' y='3' rx='2'/> <path d='M9 3v18'/> <path d='M15 3v18'/>",
  'columns-2': "<rect width='18' height='18' x='3' y='3' rx='2'/> <path d='M12 3v18'/>",
  'plus': "<path d='M5 12h14'/> <path d='M12 5v14'/>",
  'chevrons-down-up': "<path d='m7 20 5-5 5 5'/> <path d='m7 4 5 5 5-5'/>",
  'chevrons-up-down': "<path d='m7 15 5 5 5-5'/> <path d='m7 9 5-5 5 5'/>",
  'star': "<path d='M11.525 2.295a.53.53 0 0 1 .95 0l2.31 4.679a2.12 2.12 0 0 0 1.595 1.16l5.166.756a.53.53 0 0 1 .294.904l-3.736 3.638a2.12 2.12 0 0 0-.611 1.878l.882 5.14a.53.53 0 0 1-.771.56l-4.618-2.428a2.12 2.12 0 0 0-1.973 0L6.396 21.01a.53.53 0 0 1-.77-.56l.881-5.139a2.12 2.12 0 0 0-.611-1.879L2.16 9.795a.53.53 0 0 1 .294-.906l5.165-.755a2.12 2.12 0 0 0 1.597-1.16z'/>",
};
const lu = (n, cls = 'gi') => LU_PATH[n] ? `<svg class="${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${LU_PATH[n]}</svg>` : '';
const GI_RE = new RegExp('^\\s*([' + Object.keys(GI_PATH).join('').replace(/[\]\\^-]/g, '\\$&') + '])(?=$|[\\s ])');
const gi = (ch, cls = '') => GI_PATH[ch] ? `<svg class="gi${cls ? ' ' + cls : ''}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${GI_PATH[ch]}</svg>` : ch;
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
