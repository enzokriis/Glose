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

/* ---------- 2. la pastille des sélecteurs glisse (composant commun) ----------
   Règle (design/REGLES-INTERFACE.md, « sélecteurs à pastille ») : TOUT sélecteur dont l'élément choisi porte
   une pastille fait glisser cette pastille vers le nouveau choix, de la même façon partout. Aucune liste à
   tenir : est un sélecteur à pastille tout conteneur dont les boutons enfants directs ont exactement un
   bouton « on » (classe .on, ou aria-selected / aria-pressed / aria-checked="true") dont le fond ou l'ombre
   le distingue de ses voisins. Un nouveau sélecteur l'a donc d'office. Pour s'en exclure (interrupteurs
   indépendants, nuancier…) : data-noglide sur le conteneur.
   Déroulé : au clic (souris ou clavier), on relève la pastille sur l'ancien choix ; le sélecteur est souvent
   redessiné, on le retrouve après (même identifiant, ou même rang parmi ceux de même classe) ; une pastille
   fantôme fait le trajet sous les libellés, horizontal ou vertical, en GLIDE_MS ; les boutons ne font aucun
   fondu pendant ce temps ; à l'arrivée la vraie pastille reprend sa place sans transition. */
const GLIDE_MS = 190, GLIDE_EASE = 'cubic-bezier(.2,.7,.2,1)';
const isOnBtn = k => k.classList.contains('on') || ['aria-selected', 'aria-pressed', 'aria-checked'].some(a => k.getAttribute(a) === 'true');
const glideKids = g => [...g.children].filter(k => k.tagName === 'BUTTON' || /^(tab|radio)$/.test(k.getAttribute('role') || ''));
const glideOn = g => { const on = glideKids(g).filter(isOnBtn); return on.length === 1 ? on[0] : null; };
const glideLook = e => { const cs = getComputedStyle(e); return { bg: cs.backgroundColor, sh: cs.boxShadow, rad: cs.borderRadius }; };
// un sélecteur à pastille : plusieurs boutons, un seul choisi, et ce choix se voit par son fond ou son ombre
function glideGroup(b) {
  const g = b?.parentElement; if (!g || g.closest('[data-noglide]') || g.classList.contains('swatches')) return null;
  const kids = glideKids(g); if (kids.length < 2 || !kids.includes(b) || kids.some(k => k.classList.contains('tgl'))) return null;
  const from = glideOn(g); if (!from) return null;
  const off = kids.find(k => k !== from), lf = glideLook(from), lo = glideLook(off);
  const seen = c => c && c !== 'none' && c !== 'rgba(0, 0, 0, 0)' && c !== 'transparent';
  if (!(seen(lf.bg) && lf.bg !== lo.bg) && !(seen(lf.sh) && lf.sh !== lo.sh)) return null;
  return { g, from, look: lf };
}
const glideKey = g => {
  if (g.id) return '#' + g.id;
  const sel = g.tagName.toLowerCase() + [...g.classList].filter(c => c !== 'gliding' && c !== 'glide-rel').map(c => '.' + CSS.escape(c)).join('');
  return [sel, $$(sel).indexOf(g)];
};
const glideFind = k => !k ? null : typeof k === 'string' ? $(k) : $$(k[0])[k[1]] || null;
let glideFrom = null;
const glideNote = b => {
  const x = glideGroup(b); if (!x || x.from === b) return null;
  return { key: glideKey(x.g), fromEl: x.from, r: x.from.getBoundingClientRect(), ...x.look };
};
document.addEventListener('pointerdown', e => {
  glideFrom = null;
  if (e.button !== 0 || !motionOK()) return;
  glideFrom = glideNote(e.target.closest?.('button,[role=tab],[role=radio]'));
}, true);
document.addEventListener('click', e => {
  // clic au clavier (Entrée, Espace) : pas de pointerdown, on relève ici, avant les gestionnaires de l'application
  let s = glideFrom; glideFrom = null;
  if (!s && e.detail === 0 && motionOK()) s = glideNote(e.target.closest?.('button,[role=tab],[role=radio]'));
  if (s) requestAnimationFrame(() => glideRun(s));
}, true);
function glideRun(s) {
  const g = glideFind(s.key); const to = g && glideOn(g); if (!to) return;
  if (s.fromEl.isConnected && s.fromEl !== to && isOnBtn(s.fromEl)) return; // interrupteurs : l'ancien est resté choisi
  const tr = to.getBoundingClientRect(); if (!tr.width || (Math.abs(tr.left - s.r.left) < 1 && Math.abs(tr.top - s.r.top) < 1)) return;
  const horiz = Math.abs(tr.top - s.r.top) < tr.height / 2, vert = Math.abs(tr.left - s.r.left) < tr.width / 2;
  if (!horiz && !vert) return; // passé à la ligne : pas de trajet en diagonale
  const gr = g.getBoundingClientRect();
  const ghost = document.createElement('i'); ghost.className = 'glide'; ghost.setAttribute('aria-hidden', 'true');
  Object.assign(ghost.style, {
    left: (tr.left - gr.left - g.clientLeft + g.scrollLeft) + 'px', top: (tr.top - gr.top - g.clientTop + g.scrollTop) + 'px', width: tr.width + 'px', height: tr.height + 'px',
    borderRadius: s.rad, background: s.bg, boxShadow: s.sh
  });
  if (getComputedStyle(g).position === 'static') g.classList.add('glide-rel');
  // transitions coupées d'abord : l'aspect final du nouveau choix se lit alors sans fondu (pastille d'une autre
  // couleur, comme « Traitée » en vert) ; la pastille fantôme passe d'un aspect à l'autre en route
  g.classList.add('gliding'); const end1 = glideLook(to);
  // au repos, la fantôme a l'aspect d'arrivée : si la fin de l'animation précède d'une image son retrait, rien ne clignote
  Object.assign(ghost.style, { background: end1.bg, boxShadow: end1.sh });
  to.classList.add('glide-to'); g.prepend(ghost);
  let done = false;
  const end = () => {
    if (done) return; done = true;
    to.classList.remove('glide-to'); void to.offsetWidth; // la vraie pastille revient d'un coup, sans transition
    ghost.remove(); requestAnimationFrame(() => g.classList.remove('gliding', 'glide-rel'));
  };
  const a = ghost.animate([
    { transform: `translate(${s.r.left - tr.left}px,${s.r.top - tr.top}px)`, width: s.r.width + 'px', height: s.r.height + 'px', background: s.bg, boxShadow: s.sh },
    { transform: 'none', width: tr.width + 'px', height: tr.height + 'px', background: end1.bg, boxShadow: end1.sh }], { duration: GLIDE_MS, easing: GLIDE_EASE, fill: 'forwards' });
  a.onfinish = a.oncancel = end; setTimeout(end, GLIDE_MS + 250);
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
