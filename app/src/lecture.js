/* Glose — © Enzo Jadot. Logiciel libre sous licence CeCILL v2.1 (voir LICENCE à la racine du dépôt). */
/* ---------- position de lecture : chaque source rouvre là où on l'avait laissée (texte et média) ----------
   Gardée sur cet ordinateur (localStorage), par projet et par source : c'est un état personnel de lecture,
   il ne voyage pas avec le dossier du projet (deux codeurs d'un même projet ont chacun la leur).
   Le texte est repéré par le décalage du premier paragraphe visible (et non en pixels) : la position
   survit à un changement de taille de police, de largeur de fenêtre ou à une mise à jour de la source.
   Au lancement, rien ne s'ouvre tout seul : la page d'accueil propose seulement de reprendre. */
const LP = { mem: new Map(), told: new Set() };   // mem : projet d'exemple (rien n'est écrit) ; told : toast déjà montré
const lpKey = () => 'glose:lecture:' + P.id;
function lpAll() {
  if (!P) return {};
  if (FS.mode === 'demo') return LP.mem.get(P.id) || {};
  try { return JSON.parse(localStorage.getItem(lpKey()) || '{}') || {}; } catch { return {}; }
}
function lpPut(docId, patch) {
  if (!P || !docById(docId)) return;
  const all = lpAll(); const cur = { ...(all[docId] || {}), ...patch, w: Date.now() };
  for (const k of Object.keys(cur)) if (cur[k] == null) delete cur[k];
  if (cur.o == null && cur.t == null) delete all[docId]; else all[docId] = cur;
  for (const id of Object.keys(all)) if (!docById(id)) delete all[id];   // sources retirées du projet
  if (FS.mode === 'demo') { LP.mem.set(P.id, all); return; }
  try { localStorage.setItem(lpKey(), JSON.stringify(all)); } catch { }
}
const lpGet = docId => (P && lpAll()[docId]) || null;

/* texte : premier paragraphe visible, enregistré pendant le défilement */
function lpSaveText(sc) {
  const art = $('article.docview', sc); const d = art && docById(art.dataset.doc); if (!d) return;
  if (sc.scrollHeight <= sc.clientHeight + 4) return;   // tout tient à l'écran (fenêtre agrandie…) : ne pas effacer la position
  const a = viewAnchor(sc); if (!a) return;
  const el = $(`.para[data-i="${a.i}"]`, art); if (!el) return;
  const o = +el.dataset.start;
  if (a.i === 0 && a.dy > -8) lpPut(d.id, { o: null, dy: null, n: null });   // en haut de la source : rien à retenir
  else lpPut(d.id, { o, dy: Math.round(a.dy), n: lpShown(sc, a) });
}
/* numéro du paragraphe que l'on lit vraiment : celui du haut s'il est encore bien visible, sinon le suivant */
function lpShown(sc, a = viewAnchor(sc)) {
  if (!a) return 1; const el = $(`.para[data-i="${a.i}"]`, sc);
  const nx = el && el.nextElementSibling?.classList.contains('para') ? el.nextElementSibling : null;
  return (nx && a.dy < -Math.min(60, el.offsetHeight / 2) ? +nx.dataset.i : a.i) + 1;
}
function lpWatch(sc) {
  if (!sc || sc._lp) return; sc._lp = true; let t = 0;
  sc.addEventListener('scroll', () => { clearTimeout(t); t = setTimeout(() => lpSaveText(sc), 350); }, { passive: true });
}
function lpRestoreText(sc, art, d) {
  const s = lpGet(d.id); if (!s || s.o == null) return false;
  const i = paraIndexAt(d, Math.min(s.o, d.text.length));
  const anc = { i, dy: Math.max(-4000, Math.min(0, s.dy || 0)) };
  // les paragraphes hors écran n'ont qu'une hauteur estimée (content-visibility) : la source paraît plus courte
  // qu'elle n'est et la vue butait avant la position. On met en page ceux qui précèdent (et un écran après) ;
  // leur hauteur réelle reste ensuite mémorisée par le navigateur (contain-intrinsic-size: auto).
  const ps = [...art.querySelectorAll('.para')].filter(p => +p.dataset.i <= i + 40 && !p.classList.contains('peek'));
  for (const p of ps) p.classList.add('peek'); void art.offsetHeight;
  const ok = restoreAnchor(sc, art, anc);
  // on rend la main au navigateur après qu'une image a été peinte : la hauteur réelle est alors mémorisée
  requestAnimationFrame(() => requestAnimationFrame(() => { for (const p of ps) p.classList.remove('peek'); }));
  return ok ? i : false;
}
{
  const rv = renderViewer;
  renderViewer = function () {
    if (!P) return rv.apply(this, arguments);
    // la source affichée jusqu'ici : sa position est notée tout de suite (le défilement n'est noté qu'après une pause)
    for (const s of ['#docscroll', '#docscroll2']) { const sc = $(s); if (sc?._lp) try { lpSaveText(sc); } catch { } }
    // une source qui n'était pas affichée est replacée par paragraphe : la mémoire en pixels de la vue (_scrollKeep)
    // ne vaut rien ici, les paragraphes hors écran n'ayant encore qu'une hauteur estimée
    const sel = [[UI.docId, '#doc', '#docscroll'], [UI.docId2, '#doc2', '#docscroll2']].map(([id, a, s]) => ({ id, fresh: !!id && $(a)?.dataset.doc !== id, a, s }));
    const flash = !!UI.flash;
    const r = rv.apply(this, arguments);
    sel.forEach((x, k) => {
      const sc = $(x.s), art = $(x.a), d = x.id && docById(x.id); if (!sc || !art || !d) return;
      lpWatch(sc);
      if (!x.fresh || (k === 0 && flash)) return;
      const i = lpRestoreText(sc, art, d);
      if (i !== false && k === 0 && !LP.told.has(d.id)) { LP.told.add(d.id); const t = lpGet(d.id)?.t; toast(`Reprise au § ${lpShown(sc)}${d.media && t ? ' · ' + fmtT(t) : ''}, là où la lecture s’était arrêtée`, '', 2600); }
    });
    if (!docById(UI.docId)) lpResumeLink();
    return r;
  };
}

/* média : le temps de lecture, restauré quand le lecteur se charge (quelques secondes en arrière pour retrouver le fil) */
const LP_BACK = 2;
{
  const me = mediaEl;
  mediaEl = async function (d) {
    const m = await me.apply(this, arguments);
    if (!m || m._lp) return m; m._lp = true;
    const s = lpGet(d.id); let pending = s && s.t > 1 ? Math.max(0, s.t - LP_BACK) : 0;
    if (pending && m.currentTime < 0.5) m.currentTime = pending;
    m.addEventListener('loadedmetadata', () => { if (pending && m.currentTime < 0.5 && isFinite(m.duration) && pending < m.duration - 1) m.currentTime = pending; pending = 0; });
    let last = 0;
    const save = force => {
      if (!P || !m.getAttribute('src') || m.readyState === 0 || !docById(d.id)) return;   // fermeture : la balise est vidée, ne pas écraser
      const now = Date.now(); if (!force && now - last < 1000) return; last = now;
      const t = m.currentTime, dur = m.duration;
      lpPut(d.id, { t: t < 1 || (isFinite(dur) && t > dur - 3) ? null : Math.round(t * 10) / 10 });   // fin d'écoute : on repartira du début
    };
    m.addEventListener('timeupdate', () => save(false));
    for (const ev of ['pause', 'seeked']) m.addEventListener(ev, () => save(true));
    m.addEventListener('ended', () => lpPut(d.id, { t: null }));
    return m;
  };
}
/* le projet se ferme : on note la position du texte affiché (le média est noté au fil de l'écoute) */
on('close', () => { for (const s of ['#docscroll', '#docscroll2']) { const sc = $(s); if (sc) try { lpSaveText(sc); } catch { } } LP.told.clear(); });

/* page d'accueil du projet : proposer de reprendre la dernière lecture, sans rien ouvrir d'office */
function lpResumeLink() {
  const box = $('#center .empty-center'); if (!box || $('.lp-resume', box)) return;
  const all = lpAll(); let best = null;
  for (const [id, s] of Object.entries(all)) if (docById(id) && (!best || s.w > best.s.w)) best = { id, s };
  if (!best) return;
  const d = docById(best.id), s = best.s;
  const where = [s.o != null ? '§ ' + (s.n || paraIndexAt(d, Math.min(s.o, d.text.length)) + 1) : '', d.media && s.t ? fmtT(s.t) : ''].filter(Boolean).join(' · ');
  const b = document.createElement('button'); b.className = 'btn lp-resume';
  b.title = d.name;
  b.innerHTML = `<span>Reprendre la lecture&nbsp;:</span><b>${esc(d.name)}</b>${where ? `<span class="muted">${where}</span>` : ''}`;
  b.onclick = () => openDoc(d.id);
  box.appendChild(b);
}
