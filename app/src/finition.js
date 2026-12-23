/* Glose — © Enzo Jadot. Logiciel libre sous licence CeCILL v2.1 (voir LICENCE à la racine du dépôt). */
/* ===================== finition (décembre 2026) : gestes de détail =====================
   Règles dans design/REGLES-INTERFACE.md. Six gestes, tous coupés quand les animations le sont
   (motionOK) : un menu naît du point cliqué, la pastille d'un sélecteur glisse vers son nouvel onglet,
   un bouton « Copier » dit « Copiée » sur place, un bouton qui lance un travail long devient sa
   propre barre de progression (et ne peut plus être cliqué deux fois), toute barre de progression avance
   lentement puis vite (sans jamais reculer ni mentir sur la fin), une liste redessinée fait glisser ses
   lignes au lieu de sauter, une section repliable se déplie en hauteur. Le texte des sources ne bouge jamais. */

const clampN = (v, a, b) => Math.max(a, Math.min(b, v));

/* ---------- 1. les menus naissent du point cliqué ---------- */
// menu du clic droit : placeCtx (menus.js) pose l'origine en même temps que la place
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
  let vu = 0;
  return {
    // remplissage à la courbe commune des barres (4 bis) : lent au début, rapide à la fin, jamais en arrière
    set(frac, t) { vu = Math.max(vu, progPercu(frac)); btn.style.setProperty('--p', vu); if (t) txt(t); },
    done() { if (!btn.isConnected) return; btn.classList.remove('prog'); btn.removeAttribute('aria-busy'); btn.style.removeProperty('--p'); btn.style.minWidth = ''; btn.innerHTML = orig; if ('disabled' in btn) btn.disabled = false; }
  };
}

/* ---------- 4 bis. les barres de progression paraissent plus rapides (règle d'Enzo, 21 décembre 2026) ----------
   Une barre qui avance doucement au début puis accélère vers la fin paraît plus courte qu'une barre régulière,
   pour la même durée réelle : on juge une attente surtout à sa fin (Harrison et al., « Rethinking the progress
   bar », 2007). Toutes les barres de chargement de Glose passent par ici (import, copie du projet, modèle et analyse
   de l'assistance, téléchargement d'une version complète). Garanties :
   - courbe commune progPercu : pente 0,4 au départ (la barre n'a jamais l'air figée), 1,6 à l'arrivée ;
     au milieu du travail réel, la barre est aux 35 % ;
   - 100 % seulement quand le travail est réellement fini (plafond à 99 % avant) ;
   - la barre ne recule jamais (mémoire par tâche : progAff garde le maximum affiché) ;
   - seule la longueur dessinée change : les chiffres (fichiers, Mo, %, paragraphes) et aria-valuenow restent vrais.
   Mouvement réduit : la barre glisse quand même (choix d'Enzo : toujours fluide ; mouvement petit, linéaire, sur place).
   Exception (Enzo, 22 décembre 2026) : la transcription d'un enregistrement de cinq minutes ou plus montre l'avancement réel. Sur une
   demi-heure de calcul, la courbe donne l'impression que rien n'avance.
   Ne s'applique pas à ce qui n'est pas une attente : position de lecture audio, avancée d'un test d'accord. */
const PERCU_W = .6;
const progPercu = f => { f = clampN(+f || 0, 0, 1); return f >= 1 ? 1 : Math.min(.99, (1 - PERCU_W) * f + PERCU_W * f * f); };
const PROG_VU = new Map();
// fraction affichée pour la tâche « cle » (sans clé : la courbe seule, sans mémoire)
// fidele : sans la courbe, pour un travail de plusieurs minutes (transcription d'un entretien)
function progAff(cle, f, fidele) {
  const v = fidele && f < 1 ? Math.min(.99, clampN(+f || 0, 0, 1)) : progPercu(f); if (cle == null) return v;
  const w = Math.max(PROG_VU.get(cle) || 0, v); PROG_VU.set(cle, w); return w;
}
const progOubli = cle => PROG_VU.delete(cle);   // nouvelle tâche sous la même clé : repartir de zéro
const progPc = (cle, f, fidele) => (100 * progAff(cle, f, fidele)).toFixed(1) + '%';
function progBar(fill, f, cle) { if (fill) fill.style.width = progPc(cle, f); }
// laisser voir la barre finir (le moment qu'on retient) avant de fermer sa fenêtre
const progFin = () => new Promise(r => setTimeout(r, 260));

/* ---------- 5. rien ne saute : les listes se réarrangent en glissant (FLIP) ----------
   Règle (design/REGLES-INTERFACE.md, « Rien ne saute ») : quand une liste est redessinée (sous-codes dépliés,
   dossier replié, filtre de statut qui apparaît, section de résultats repliée…), chaque ligne qui existait
   avant glisse de son ancienne place à la nouvelle, les lignes nouvelles apparaissent en fondu sur place,
   les lignes retirées se replient en accordéon sous celles qui remontent. Une seule durée (PLI_MS), pas de
   cascade. Rien ne bouge si les animations sont coupées, si l'on tape dans un filtre (la liste suit la
   frappe), si la liste est très longue, ou si rien n'est commun avant/après (changement d'onglet : c'est
   un autre contenu, pas un réarrangement).
   Usage : flipAvant(racine, sélecteur des lignes) juste avant de redessiner ; l'animation part à l'image
   suivante, une fois la mise en page finale connue. La racine doit survivre au redessin. */
const PLI_MS = 160, PLI_EASE = 'cubic-bezier(.2,.7,.2,1)';
const FLIP_ATTR = ['data-code', 'data-doc', 'data-case', 'data-memo', 'data-folder', 'data-sdoc', 'data-hitrow', 'data-smore'];
function flipKey(el) {
  for (const a of FLIP_ATTR) if (el.hasAttribute(a)) return a + '=' + el.getAttribute(a) + (el.dataset.infolder ? '@' + el.dataset.infolder : '');
  if (el.id) return '#' + el.id;
  const c = [...el.classList].filter(x => x !== 'on' && x !== 'folded').join('.');
  return el.classList.contains('grp') ? c + '=' + (el.firstChild?.textContent || '').trim() : el.tagName + '.' + c;
}
// copie inerte d'une ligne retirée : plus aucun identifiant, rien ne peut la trouver ni la cliquer
function flipMuet(c) { for (const e of [c, ...c.querySelectorAll('*')]) { e.removeAttribute('id'); for (const at of [...e.attributes]) if (at.name.startsWith('data-') || at.name === 'tabindex' || at.name === 'draggable') e.removeAttribute(at.name); } c.inert = true; c.classList.add('flip-ombre'); }
const flipHot = () => motionOK() && !document.activeElement?.matches?.('input.filter, #sq');
function flipAvant(root, sel) {
  if (!root?.isConnected || root._flip || !flipHot()) return;
  const els = $$(sel, root); if (!els.length || els.length > 700) return;
  const box = root.getBoundingClientRect(); if (!box.width) return;
  const m = new Map();
  for (const el of els) { const k = flipKey(el); if (!m.has(k)) m.set(k, { el, r: el.getBoundingClientRect() }); }
  root._flip = { sel, m };
  requestAnimationFrame(() => { const s = root._flip; root._flip = null; if (s && flipHot()) flipJouer(root, s); });
}
function flipJouer(root, { sel, m }) {
  if (!root.isConnected) return;
  const box = root.getBoundingClientRect(); if (!box.width) return;
  const vis = r => r.bottom > box.top && r.top < box.bottom;
  const now = new Map(); for (const el of $$(sel, root)) { const k = flipKey(el); if (!now.has(k)) now.set(k, el); }
  if (![...now.keys()].some(k => m.has(k))) return;
  // listes (parents) qui gardent au moins une ligne : seules elles ont un « avant » à raccorder
  const kept = new Set(); for (const [k, el] of now) if (m.has(k)) kept.add(el.parentElement);
  const moves = new Map();
  for (const [k, el] of now) {
    const o = m.get(k); if (!o) continue;
    const r = el.getBoundingClientRect(); const dx = o.r.left - r.left, dy = o.r.top - r.top;
    if (Math.abs(dx) < .5 && Math.abs(dy) < .5) continue;
    moves.set(el, { dx, dy, r, o: o.r });
  }
  // les listes défilantes rogneraient les lignes parties de plus haut ou de plus bas : on les laisse déborder
  // le temps du trajet (seulement si elles sont en haut : changer overflow perdrait la position de défilement)
  const open = new Set(); for (const el of moves.keys()) for (let a = el.parentElement; a && a !== root; a = a.parentElement) if (!open.has(a) && !a.scrollTop && /auto|scroll|hidden/.test(getComputedStyle(a).overflowY)) open.add(a);
  open.forEach(a => a.classList.add('flip-open')); if (open.size) setTimeout(() => open.forEach(a => a.classList.remove('flip-open')), PLI_MS + 30);
  // une ligne portée par une autre qui glisse (résultat dans sa section) ne refait pas le trajet
  const lift = el => { for (let a = el.parentElement; a && a !== root; a = a.parentElement) if (moves.has(a)) return moves.get(a); return null; };
  for (const [el, v] of moves) {
    const p = lift(el); const dx = v.dx - (p ? p.dx : 0), dy = v.dy - (p ? p.dy : 0);
    if ((Math.abs(dx) < .5 && Math.abs(dy) < .5) || !(vis(v.r) || vis(v.o))) continue;
    el.animate([{ transform: `translate(${dx}px,${dy}px)` }, { transform: 'none' }], { duration: PLI_MS, easing: PLI_EASE });
  }
  for (const [k, el] of now) {
    if (m.has(k)) continue;
    let anc = el.parentElement; while (anc && anc !== root && !FLIP_ATTR.some(x => anc.hasAttribute(x))) anc = anc.parentElement;
    if (!kept.has(el.parentElement) && !(anc && anc !== root && m.has(flipKey(anc)))) continue; // contenu neuf (autre onglet) : pas de fondu
    const r = el.getBoundingClientRect(); if (!vis(r)) continue;
    // ligne qui s'ouvre au-dessus d'une ligne qui descend (sous-codes dépliés) : elle se dévoile derrière
    // celle-ci, au même rythme, au lieu d'apparaître sous elle
    let nx = el.nextElementSibling; while (nx && !moves.has(nx) && !m.has(flipKey(nx))) nx = nx.nextElementSibling;
    const v = nx && moves.get(nx);
    const kf = v && v.dy < 0 ? [{ opacity: 0, clipPath: `inset(0 0 ${r.bottom - (v.r.top + v.dy)}px 0)` }, { opacity: 1, clipPath: `inset(0 0 ${r.bottom - v.r.top}px 0)` }] : [{ opacity: 0 }, { opacity: 1 }];
    el.animate(kf, { duration: PLI_MS, easing: PLI_EASE });
  }
  // lignes retirées : regroupées par suites contiguës, elles se replient en accordéon (le bas du pli suit
  // exactement les lignes qui remontent : même durée, même courbe)
  const gone = [...m].filter(([k, o]) => !now.has(k) && vis(o.r)).map(([, o]) => o).sort((a, b) => a.r.top - b.r.top);
  if (!gone.length || gone.length > 120) return;
  const home = o => { // le conteneur équivalent dans le nouveau dessin
    const path = []; let a = o.el.parentElement;
    for (; a && a !== root; a = a.parentElement) { const k = FLIP_ATTR.some(x => a.hasAttribute(x)) ? flipKey(a) : null; if (k && now.has(k)) { let h = now.get(k); for (const c of path) h = [...h.children].find(x => x.tagName === c.tagName && x.className === c.className) || h; return h; } path.unshift(a); }
    let h = root; for (const c of path) { const n = [...h.children].find(x => x.tagName === c.tagName && x.className === c.className); if (!n) break; h = n; }
    return h;
  };
  const runs = []; for (const o of gone) { const h = home(o); const last = runs[runs.length - 1]; if (last && last.h === h && o.r.top - last.bottom < 2) { last.items.push(o); last.bottom = Math.max(last.bottom, o.r.bottom); } else runs.push({ h, items: [o], top: o.r.top, bottom: o.r.bottom }); }
  for (const run of runs) {
    const h = run.h; const hr = h.getBoundingClientRect(); const carry = moves.get(h) || lift(h) || { dx: 0, dy: 0 };
    const cs = getComputedStyle(h); const rel = cs.position === 'static'; if (rel) h.classList.add('flip-rel');
    const clip = !h.scrollTop && cs.overflowY !== 'visible'; if (clip) h.classList.add('flip-open'); // une section qui rogne cacherait son propre pli
    const w = document.createElement('div'); w.className = 'flip-pli'; w.setAttribute('aria-hidden', 'true');
    const x0 = Math.min(...run.items.map(o => o.r.left)), x1 = Math.max(...run.items.map(o => o.r.right));
    Object.assign(w.style, { top: (run.top - hr.top - carry.dy - h.clientTop + h.scrollTop) + 'px', left: (x0 - hr.left - carry.dx - h.clientLeft + h.scrollLeft) + 'px', width: (x1 - x0) + 'px', height: (run.bottom - run.top) + 'px' });
    for (const o of run.items) { const c = o.el.cloneNode(true); flipMuet(c); Object.assign(c.style, { position: 'absolute', margin: 0, top: (o.r.top - run.top) + 'px', left: (o.r.left - x0) + 'px', width: o.r.width + 'px', height: o.r.height + 'px', boxSizing: 'border-box' }); w.append(c); }
    h.prepend(w);
    const a = w.animate([{ height: (run.bottom - run.top) + 'px', opacity: 1 }, { height: '0px', opacity: 0 }], { duration: PLI_MS, easing: PLI_EASE, fill: 'forwards' });
    a.onfinish = a.oncancel = () => { w.remove(); if (!h.querySelector(':scope > .flip-pli')) { if (rel) h.classList.remove('flip-rel'); if (clip) h.classList.remove('flip-open'); } };
  }
}
// colonne de gauche (sources, codes, cas, mémos) : glisse, et garde sa position de défilement (le redessin
// remplaçait tout et ramenait les listes en haut : replier un code en bas de l'arbre faisait tout sauter)
{ const base = renderLeft; renderLeft = function () {
  const L = $('#left'); const sc = L && { d: $('.dlist', L)?.scrollTop || 0, c: $('.ctree', L)?.scrollTop || 0, tab: UI.leftTab };
  if (L) flipAvant(L, '.lhead, #docFilter, .stfilter, .srcmode, .dlist > .grp, .fold, .ditem, .dlist > p, .ltabs, .ctools, .cnode, .kitem, .mitem, .ctree > .grp, .rootdrop');
  const r = base.apply(this, arguments);
  if (sc) { const d = $('.dlist', L); if (d && sc.d) d.scrollTop = sc.d; const c = $('.ctree', L); if (c && sc.c && sc.tab === UI.leftTab) c.scrollTop = sc.c; }
  return r;
}; }
// résultats de recherche : replier une source, en afficher plus, tout cocher… ne ramène plus en haut, et glisse
{ const base = renderSearch; let last = null; renderSearch = function () {
  const S = UI.search, C = $('#center'), p = $('.pane.search2', C); const same = p && last && last.res === S.results && last.q === S.q;
  const top = same ? p.scrollTop : 0;
  if (same) flipAvant(C, '.sdoc2, .hit2, .smore');
  const r = base.apply(this, arguments);
  last = { res: S.results, q: S.q };
  if (top) { const n = $('.pane.search2', C); if (n) n.scrollTop = top; }
  return r;
}; }

/* ---------- 6. les sections se déplient en douceur ----------
   plier(élément, classe, état) remplace classList.toggle pour un bloc repliable : la hauteur passe de
   l'ancienne à la nouvelle en PLI_MS (contenu rogné), le contenu fait un fondu ; à la fermeture il reste
   visible le temps du pli. Les <details> font de même en CSS (::details-content, theme.css). */
function plier(el, cls, on) {
  on = !!on;
  const h0 = el.getBoundingClientRect().height;
  const run = el._pli; if (run) { el._pli = null; run.cancel(); }
  if (el.classList.contains(cls) === on && !run) return;
  el.classList.toggle(cls, on);
  if (!motionOK() || !el.isConnected) { el.classList.remove('pliant'); return; }
  const h1 = el.getBoundingClientRect().height; if (Math.abs(h1 - h0) < 2) { el.classList.remove('pliant'); return; }
  const closing = h1 < h0; if (closing) el.classList.toggle(cls, !on); // le contenu reste là pendant le pli
  el.classList.add('pliant');
  const kids = [...el.children].slice(1);
  const a = el.animate([{ height: h0 + 'px' }, { height: h1 + 'px' }], { duration: PLI_MS, easing: PLI_EASE, fill: 'forwards' });
  const fades = kids.map(k => k.animate(closing ? [{ opacity: 1 }, { opacity: 0 }] : [{ opacity: 0 }, { opacity: 1 }], { duration: PLI_MS, easing: PLI_EASE, fill: 'forwards' }));
  el._pli = a;
  a.oncancel = () => fades.forEach(f => f.cancel());
  a.onfinish = () => { if (el._pli !== a) return; el._pli = null; el.classList.remove('pliant'); el.classList.toggle(cls, on); a.cancel(); };
}

/* ---------- 7. l'anneau du clavier ne s'allume qu'au clavier ----------
   Le navigateur montre l'anneau dès qu'une touche est enfoncée, même sur un bouton cliqué à la souris juste avant
   (Maj, une flèche, ⌘⇧4 pour une capture). La racine porte donc « souris » tant que le focus est là où un clic l'a mis ;
   Tab ou une touche qui déplace le focus montre l'anneau comme avant. */
let parSouris = false, focusVu = null;
document.addEventListener('pointerdown', () => { parSouris = true; }, true);
document.addEventListener('keydown', () => { parSouris = false; }, true);
document.addEventListener('focusin', e => { if (e.target !== focusVu) document.documentElement.classList.toggle('souris', parSouris); focusVu = e.target; }, true);
document.addEventListener('focusout', () => { if (document.hasFocus()) focusVu = null; }, true); // fenêtre quittée puis reprise : même élément, rien ne change

/* ---------- 8. un nom coupé dans la colonne de gauche se lit en entier au survol ---------- */
document.addEventListener('pointerover', e => {
  const n = e.target.closest?.('#left :is(.cn,.dn,.fn)'); if (!n || n.parentElement.title) return;
  n.title = n.scrollWidth > n.clientWidth ? n.textContent.trim() : '';
});
