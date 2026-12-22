/* Glose — © Enzo Jadot. Logiciel libre sous licence CeCILL v2.1 (voir LICENCE à la racine du dépôt). */
/* ---------- suivi de lecture : la phrase entendue se souligne au rythme de la voix, la page défile avec le son ----------
   Seulement pour une source dont on connaît l'heure de chaque mot (motsDe, core.js) ; sinon rien ne s'affiche.
   Le trait est posé par-dessus le texte (un élément par ligne, dans le paragraphe, hors de .ptext) : le texte, les codages
   et la sélection ne sont pas touchés.
   Défilement : la ligne lue reste à hauteur constante. Dès que l'utilisateur prend la main (molette, barre, recherche,
   sélection, fenêtre de codage), la page ne bouge plus. Elle repart d'elle-même si la ligne lue est encore visible ;
   sinon « Revenir à la lecture » le propose. */
const SUIVI = new Map();
const SUI = { silence: 2.5, phrase: 90, virgule: 45, pause: .7, haut: .12, bas: .6, repos: .36, inertie: 70, glisse: 110, attente: 1200 };

/* ---------- phrases : ce qui se lit d'un souffle ---------- */
const SUIVI_PH = new WeakMap();
function suiviPhrases(d, W) {
  const c = SUIVI_PH.get(W); if (c) return c;
  const L = [], de = new Int32Array(W.length); let a = 0;
  const fin = k => /[.!?…]["»”)]*$/.test(k) && !/^(M|MM|Mme|Mlle|Dr|Me|St|Ste|art|cf|p|n)\.$/i.test(k);
  W.forEach((w, i) => {
    de[i] = L.length; const n = W[i + 1]; if (!n) { L.push([a, i]); return; }
    const mot = d.text.slice(w.s, w.e), entre = d.text.slice(w.e, n.s), t = (mot + entre).trim(), long = w.e - W[a].s;
    let coupe = entre.includes('\n') || n.t0 - w.t1 >= SUI.pause || fin(t) || /[;:]$/.test(t) || (/,$/.test(t) && long >= SUI.virgule);
    if (!coupe && long >= SUI.phrase) { const m = /[.!?…;:,\n]/.exec(d.text.slice(w.e, w.e + 25)); coupe = !m; }       // la phrase finit tout de suite : on la laisse entière
    if (coupe) { L.push([a, i]); a = i + 1; }
  });
  const r = { L, de }; SUIVI_PH.set(W, r); return r;
}

/* ---------- mesure : où passe le trait ---------- */
/* lignes (repère du paragraphe) et avancée du trait au début et à la fin de chaque mot, en pixels mis bout à bout */
function suiviMesure(d, para, W, a, b) {
  const nus = $$('.ptext span[data-s]', para).filter(x => x.firstChild?.nodeType === 3).map(x => [+x.dataset.s, x.firstChild]), o = para.getBoundingClientRect(), L = [], U = [], r = document.createRange();
  for (let i = a; i <= b; i++) {
    let { s, e } = W[i];                                           // le trait ne passe ni sous le guillemet ouvrant ni sous le point final
    if (i === a) while (s < e - 1 && !/[\p{L}\p{N}]/u.test(d.text[s])) s++; if (i === b) while (e > s + 1 && !/[\p{L}\p{N}]/u.test(d.text[e - 1])) e--;
    let u0 = null, u1 = null;
    for (const [q, n] of nus) {
      const x = Math.max(0, s - q), y = Math.min(n.length, e - q); if (x >= y) continue;
      r.setStart(n, x); r.setEnd(n, y);
      for (const c of r.getClientRects()) {
        if (c.width < .5) continue; let l = L[L.length - 1];
        if (!l || c.top > l.y + l.h * .5) { l = { x: c.left - o.left, y: c.top, h: c.height, u: l ? l.u + l.w : 0, w: 0 }; L.push(l); }
        u0 ??= l.u + c.left - o.left - l.x; l.w = Math.max(l.w, c.right - o.left - l.x); u1 = l.u + l.w;
      }
    }
    const p = U.length ? U[U.length - 1][1] : 0; U.push([u0 ?? p, u1 ?? p]);
  }
  for (const l of L) l.y -= o.top;
  return { L, U };
}
function suiviOter(S, tout) {
  if (!S.el) return; const el = S.el; S.el = S.geo = S.qui = null; S.ph = -1;
  if (tout) { el.remove(); return; } el.classList.add('fini'); setTimeout(() => el.remove(), motionOK() ? 340 : 0);
}
function suiviPoser(S, d, art, W, k, ph) {
  const [a, b] = ph.L[k], para = $(`.para[data-i="${paraIndexAt(d, W[a].s)}"]`, art); if (!para) { suiviOter(S, true); return false; }
  const cle = para.offsetWidth + 'x' + para.offsetHeight, qui = `${W[a].s}@${W[a].t0}+${b - a}`;      // qui : la phrase, même si les heures ont été relues entre-temps (texte qui arrive pendant l'écoute)
  if (S.el?.isConnected && S.para === para && S.qui === qui && S.cle === cle) { S.ph = k; S.W = W; return true; }
  const suite = S.qui === qui;                          // même phrase, page remise en forme : on remesure sans fondu
  if (S.geo && S.W === W && k === S.ph + 1) for (const t of S.traits) t.style.transform = 'scaleX(1)';     // le trait précédent va au bout avant de s'effacer
  suiviOter(S, suite || !S.para?.isConnected);
  const geo = suiviMesure(d, para, W, a, b); if (!geo.L.length) return false;
  const el = document.createElement('div'); el.className = 'suivi'; el.setAttribute('aria-hidden', 'true');
  el.innerHTML = geo.L.map(l => `<i style="left:${l.x.toFixed(2)}px;top:${(l.y + l.h * .84).toFixed(2)}px;width:${l.w.toFixed(2)}px"></i>`).join('');
  para.appendChild(el); Object.assign(S, { el, geo, para, ph: k, qui, W, cle, traits: [...el.children] }); if (!suite) S.u = 0; return true;
}

/* ---------- une image ---------- */
function suiviOccupe(S) { return S.appui || $('#pop').style.display === 'block' || $('#modal').style.display === 'flex' || $('#dlg').style.display === 'flex' || !!$('.ctxmenu') || (() => { const s = getSelection(); return s.rangeCount > 0 && !s.isCollapsed && !!s.anchorNode?.parentElement?.closest('article.docview'); })(); }
/* la page reprend le fil : la ligne lue garde la hauteur où elle est, ramenée dans la partie confortable de la page */
function suiviReprendre(S) { S.libre = false; S.ancre = null; }
function suiviImage(S, m, now) {
  const d = docById(S.id), art = $(`article.docview[data-doc="${S.id}"]`), W = MP.follow && d ? motsDe(d) : [], sc = art?.closest('.docscroll');
  if (!W.length || !sc) { suiviOter(S, true); suiviBouton(S, null); return false; }
  if (!m.paused && !S.joue) { suiviReprendre(S); S.now = S.t = S.vu = null; }                          // lecture relancée : la page revient à ce qu'on entend
  const t = m.currentTime, dt = S.now == null ? 16 : Math.min(200, now - S.now), attendu = S.t == null ? t : S.t + (S.joue ? (now - (S.now ?? now)) / 1000 * m.playbackRate : 0);
  const saut = S.t != null && Math.abs(t - attendu) > .35; S.t = t; S.now = now; S.joue = !m.paused; if (S.joue) S.ecoute = true;
  if (saut) suiviReprendre(S);
  let i = motRang(W, t); const w = W[i];
  if (!w || (m.paused && t < .3) || t > w.t1 + SUI.silence) { suiviOter(S); suiviBouton(S, null); return false; }        // rien avant la première écoute, ni dans un passage dont on n'a pas les heures
  const ph = suiviPhrases(d, W), k = ph.de[i], a = ph.L[k][0]; if (!suiviPoser(S, d, art, W, k, ph)) return false;
  const G = S.geo, [u0, u1] = G.U[i - a], p0 = i > a ? G.U[i - a - 1][1] : u0, f = Math.min(1, (t - w.t0) / Math.max(.01, Math.min(w.t1, W[i + 1]?.t0 ?? w.t1) - w.t0));
  const total = G.U[G.U.length - 1][1], but = motionOK() ? p0 + (u1 - p0) * f : total;
  S.u = saut || !motionOK() || !S.u && i > a ? but : S.u + (but - S.u) * (1 - Math.exp(-dt / SUI.inertie)); if (Math.abs(but - S.u) < .3) S.u = but;
  S.traits.forEach((x, j) => { const l = G.L[j]; x.style.transform = `scaleX(${Math.max(0, Math.min(1, (S.u - l.u) / (l.w || 1))).toFixed(4)})`; });
  const calme = suiviDefiler(S, sc, G.L.findLast(l => but >= l.u + .5) || G.L[0], dt, now);
  return S.joue || S.u !== but || !calme;
}
/* défilement ; rend vrai quand la page est en place */
function suiviDefiler(S, sc, l, dt, now) {
  const R = sc.getBoundingClientRect(), H = sc.clientHeight, vu = S.vu;
  // quelqu'un d'autre a fait défiler la page (molette, barre, clavier, recherche, saut vers un passage) : on lui laisse la main
  if (vu?.para.isConnected && vu.sc === sc) { if (Math.abs(sc.scrollTop - vu.top) > 2 && Math.abs(vu.para.getBoundingClientRect().top - vu.y) > 2) { S.libre = true; S.depuis = now; } }
  else if (vu && vu.sc !== sc && S.ancre != null && Math.abs(S.para.getBoundingClientRect().top + l.y - R.top - S.ancre * H) > l.h * 3) { S.libre = true; S.depuis = now; }
  if (suiviOccupe(S)) { S.libre = true; S.depuis = now; }
  let y = S.para.getBoundingClientRect().top + l.y - R.top; const visible = y > -l.h * .5 && y + l.h < H;
  if (S.libre && visible && now - S.depuis > SUI.attente) suiviReprendre(S);
  suiviBouton(S, S.libre && S.joue && !visible ? sc : null, y < 0);
  let calme = true;
  if (!S.libre && S.ecoute) {
    const max = sc.scrollHeight - H; let q = y / H;
    if (S.ancre == null) S.ancre = q < SUI.haut || q > 1 ? SUI.repos : Math.min(q, SUI.bas);
    if (!motionOK()) S.ancre = q > .78 || q < 0 ? .2 : q;        // sans animation : par pages, pas ligne à ligne
    const ecart = y - S.ancre * H, top = S.top != null && Math.abs(S.top - sc.scrollTop) < 1.5 ? S.top : sc.scrollTop;
    const reste = Math.max(0, Math.min(max, top + ecart)) - top;
    if (Math.abs(reste) > .5) {
      const pas = !motionOK() || Math.abs(reste) > H * 1.5 ? reste : Math.sign(reste) * Math.min(Math.abs(reste), Math.max(.4, Math.abs(reste) * (1 - Math.exp(-dt / SUI.glisse))));
      S.top = top + pas; sc.scrollTop = S.top; calme = pas === reste && motionOK();
    }
  }
  S.vu = { sc, para: S.para, top: sc.scrollTop, y: S.para.getBoundingClientRect().top }; return calme;
}
function suiviBouton(S, sc, haut) {
  let b = sc && sc.parentElement.querySelector('.suiret'); if (S.bouton && S.bouton !== b) { S.bouton.classList.remove('vu'); S.bouton = null; }
  if (!sc) return;
  if (!b) { b = document.createElement('div'); b.className = 'suiret'; b.innerHTML = `<button data-suivi="${S.id}">${ICO.down}Revenir à la lecture</button>`; sc.after(b); void b.offsetWidth; }
  b.classList.toggle('haut', !!haut); b.classList.add('vu'); S.bouton = b;
}

/* ---------- branchements ---------- */
/* appelé par le lecteur à chaque événement du média (lecture, pause, déplacement) */
function suiviMaj(docId, m) {
  let S = SUIVI.get(docId); if (!S || S.m !== m) { if (S?.raf) cancelAnimationFrame(S.raf); if (S) suiviOter(S, true); S = { id: docId, m, ph: -1, u: 0, libre: false, ancre: null, joue: false }; SUIVI.set(docId, S); }
  if (S.raf) return;
  const tour = now => { S.raf = 0; if (MEDIA.get(docId) !== m) { suiviOter(S, true); suiviBouton(S, null); SUIVI.delete(docId); return; } if (suiviImage(S, m, now) || !m.paused) S.raf = requestAnimationFrame(tour); else { S.now = null; S.vu = null; } };
  S.raf = requestAnimationFrame(tour);
}
function suiviBasculer() { for (const S of SUIVI.values()) { suiviReprendre(S); suiviMaj(S.id, S.m); } }
/* page redessinée pendant une pause : le trait est reposé */
{ const rv = renderViewer; renderViewer = function () { const r = rv.apply(this, arguments); for (const S of SUIVI.values()) if (MEDIA.get(S.id) === S.m) suiviMaj(S.id, S.m); return r; }; }
{ const rr = rerenderRange; rerenderRange = function (id) { const r = rr.apply(this, arguments), S = SUIVI.get(id); if (S && MEDIA.get(id) === S.m) suiviMaj(id, S.m); return r; }; }
document.addEventListener('click', e => { const b = e.target.closest('[data-suivi]'), S = b && SUIVI.get(b.dataset.suivi); if (S) { getSelection().removeAllRanges(); suiviReprendre(S); S.vu = null; b.blur(); } });
/* bouton de la souris enfoncé dans le texte : une sélection commence, la page ne doit pas glisser dessous */
document.addEventListener('pointerdown', e => { const a = e.button === 0 && e.target.closest?.('.docscroll'); if (a) for (const S of SUIVI.values()) S.appui = true; }, true);
for (const ev of ['pointerup', 'pointercancel', 'blur']) window.addEventListener(ev, () => { for (const S of SUIVI.values()) S.appui = false; }, true);
on('close', () => { for (const S of SUIVI.values()) { if (S.raf) cancelAnimationFrame(S.raf); suiviOter(S, true); } SUIVI.clear(); });
