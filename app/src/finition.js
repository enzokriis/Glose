/* Glose — © Enzo Jadot. Logiciel libre sous licence CeCILL v2.1 (voir LICENCE à la racine du dépôt). */
/* ===================== finition (décembre 2026) : gestes de détail =====================
   Règles dans design/REGLES-INTERFACE.md. Quatre gestes, tous coupés quand les animations le sont
   (motionOK) : un menu naît du point cliqué, la pastille d'un sélecteur glisse vers son nouvel onglet,
   un bouton « Copier » dit « Copiée » sur place, un bouton qui lance un travail long devient sa
   propre barre de progression (et ne peut plus être cliqué deux fois). Le texte des sources ne bouge jamais. */

const clampN = (v, a, b) => Math.max(a, Math.min(b, v));

/* ---------- 1. les menus naissent du point cliqué ---------- */
{
  const base = ctxMenu;
  ctxMenu = function (x, y, items) {
    base.apply(this, arguments);
    const m = $('#ctxmenu'); if (!m) return;
    const r = m.getBoundingClientRect();
    m.style.transformOrigin = `${Math.round(clampN(x - r.left, 0, r.width))}px ${Math.round(clampN(y - r.top, 0, r.height))}px`;
  };
}
{
  // la fenêtre de codage grandit depuis la sélection : milieu de la sélection, bord tourné vers elle
  const base = placePop;
  placePop = function () {
    base.apply(this, arguments);
    const pop = $('#pop'); if (!popState?.rect || pop.style.display !== 'block') return;
    const r = popState.rect, left = parseFloat(pop.style.left) || 0;
    const x = clampN(r.left + r.width / 2 - left, 16, pop.offsetWidth - 16);
    pop.style.transformOrigin = `${Math.round(x)}px ${pop.classList.contains('above') ? '100%' : '0'}`;
  };
}

/* ---------- 2. la pastille des sélecteurs glisse ----------
   Les sélecteurs sont souvent redessinés au clic : on relève la pastille avant, on retrouve le
   sélecteur après (même identifiant, ou même rang parmi ceux de sa classe), et une pastille
   fantôme fait le trajet sous les libellés. */
const GLIDE_SEL = ['#nav', '.dstf', '.ltabs', '.pop-tabs', '.tabs2', '.seg3', '.seg'];
const glideKey = g => {
  if (g.id) return '#' + g.id;
  const c = GLIDE_SEL.find(s => s[0] === '.' && g.classList.contains(s.slice(1)));
  return c ? [c, $$(c).indexOf(g)] : null;
};
const glideFind = k => !k ? null : typeof k === 'string' ? $(k) : $$(k[0])[k[1]] || null;
let glideFrom = null;
document.addEventListener('pointerdown', e => {
  glideFrom = null;
  if (e.button !== 0 || !motionOK()) return;
  const b = e.target.closest?.('button'), g = b?.parentElement;
  if (!g || !GLIDE_SEL.some(s => g.matches(s))) return;
  const from = $(':scope > button.on', g); if (!from || from === b) return;
  // l'aspect de la pastille se relève ici, sur l'ancien onglet : le nouveau est encore en pleine transition
  // de fond (#nav : transition .18s) et donnerait une pastille presque transparente
  const cs = getComputedStyle(from);
  glideFrom = { key: glideKey(g), r: from.getBoundingClientRect(), bg: cs.backgroundColor, sh: cs.boxShadow, rad: cs.borderRadius };
}, true);
document.addEventListener('click', () => {
  const s = glideFrom; glideFrom = null; if (!s) return;
  requestAnimationFrame(() => glideRun(s));
}, true);
function glideRun(s) {
  const g = glideFind(s.key); const to = g && $(':scope > button.on', g); if (!to) return;
  const tr = to.getBoundingClientRect(); if (!tr.width || (Math.abs(tr.left - s.r.left) < 1 && Math.abs(tr.top - s.r.top) < 1)) return;
  if (Math.abs(tr.top - s.r.top) > tr.height) return; // passé à la ligne : pas de trajet en diagonale
  const gr = g.getBoundingClientRect();
  const ghost = document.createElement('i'); ghost.className = 'glide'; ghost.setAttribute('aria-hidden', 'true');
  Object.assign(ghost.style, {
    left: (tr.left - gr.left - g.clientLeft) + 'px', top: (tr.top - gr.top - g.clientTop) + 'px', width: tr.width + 'px', height: tr.height + 'px',
    borderRadius: s.rad, background: s.bg, boxShadow: s.sh
  });
  // pendant le trajet, aucun fondu des onglets eux-mêmes : seule la pastille fantôme bouge
  g.classList.add('gliding'); to.classList.add('glide-to'); g.prepend(ghost);
  let done = false;
  const end = () => {
    if (done) return; done = true;
    to.classList.remove('glide-to'); void to.offsetWidth; // la vraie pastille revient d'un coup, sans transition
    ghost.remove(); requestAnimationFrame(() => g.classList.remove('gliding'));
  };
  const a = ghost.animate([{ transform: `translateX(${s.r.left - tr.left}px)`, width: s.r.width + 'px' }, { transform: 'none', width: tr.width + 'px' }],
    { duration: 190, easing: 'cubic-bezier(.2,.7,.2,1)' });
  a.onfinish = a.oncancel = end; setTimeout(end, 400);
}

/* ---------- 3. « Copiée » sur place ----------
   Le libellé du bouton s'efface dans un léger flou et revient changé : on voit que la copie a eu lieu
   à l'endroit où l'on a cliqué. La largeur du bouton ne bouge pas. */
const CHECK_SVG = '<svg class="gi" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 6 9 17l-5-5"/></svg>';
function copiedSwap(btn, label = 'Copié') {
  if (!btn) return;
  if (!btn._orig) btn._orig = btn.innerHTML;
  const orig = btn._orig;
  btn.style.minWidth = btn.getBoundingClientRect().width + 'px';
  const swap = (html, on) => {
    const set = () => { btn.innerHTML = html; btn.classList.toggle('copied', on); };
    if (!motionOK() || !btn.animate) { set(); return; }
    const out = btn.animate([{ filter: 'blur(0)', opacity: 1 }, { filter: 'blur(3px)', opacity: 0 }], { duration: 90, easing: 'ease-in', fill: 'forwards' });
    out.onfinish = () => { set(); out.cancel(); btn.animate([{ filter: 'blur(3px)', opacity: 0 }, { filter: 'blur(0)', opacity: 1 }], { duration: 160, easing: 'cubic-bezier(.2,.7,.2,1)' }); };
  };
  swap(`${CHECK_SVG} ${esc(label)}`, true);
  clearTimeout(btn._copied);
  btn._copied = setTimeout(() => { if (!btn.isConnected) return; swap(orig, false); setTimeout(() => { btn.style.minWidth = ''; btn._orig = null; }, 300); }, 1800);
}

/* ---------- 4. le bouton devient la barre de progression ----------
   Pour un travail de plusieurs secondes lancé par un bouton (import) : le bouton se désactive,
   se remplit à mesure et garde un libellé lisible ; aria-busy pour les lecteurs d'écran. */
function btnProgress(btn, label) {
  if (!btn) return { set() { }, done() { } };
  const orig = btn.innerHTML;
  btn.style.minWidth = btn.getBoundingClientRect().width + 'px';
  btn.classList.add('prog'); btn.setAttribute('aria-busy', 'true');
  if ('disabled' in btn) btn.disabled = true;
  const txt = t => { btn.innerHTML = `<span class="progt">${esc(t)}</span>`; };
  if (label) txt(label);
  return {
    set(frac, t) { btn.style.setProperty('--p', clampN(frac, 0, 1)); if (t) txt(t); },
    done() { if (!btn.isConnected) return; btn.classList.remove('prog'); btn.removeAttribute('aria-busy'); btn.style.removeProperty('--p'); btn.style.minWidth = ''; btn.innerHTML = orig; if ('disabled' in btn) btn.disabled = false; }
  };
}
