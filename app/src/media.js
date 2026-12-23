/* Glose — © Enzo Jadot. Logiciel libre sous licence CeCILL v2.1 (voir LICENCE à la racine du dépôt). */
/* ---------- lecteur audio / vidéo ---------- */
const MEDIA = new Map();                      // une balise média par source, conservée d'un affichage à l'autre
const MP = {
  min: localStorage.getItem('glose:mpMin') === '1',
  follow: localStorage.getItem('glose:mpSuivi') !== '0',          // suivi de la lecture (suivi.js) : actif d'office
  vid: localStorage.getItem('glose:mpVid') !== '0',
  vsize: +(localStorage.getItem('glose:mpVsize') || 1),
  vpos: (() => { try { return JSON.parse(localStorage.getItem('glose:mpVpos') || 'null'); } catch { return null; } })(),
};
const RATES = [0.75, 1, 1.25, 1.5, 1.75, 2];
const VSIZES = [240, 340, 480];
const mpSave = () => { try { localStorage.setItem('glose:mpMin', MP.min ? '1' : '0'); localStorage.setItem('glose:mpSuivi', MP.follow ? '1' : '0'); localStorage.setItem('glose:mpVid', MP.vid ? '1' : '0'); localStorage.setItem('glose:mpVsize', String(MP.vsize)); localStorage.setItem('glose:mpVpos', JSON.stringify(MP.vpos)); } catch { } };
const fmtT = s => { if (!isFinite(s)) return '–:––'; s = Math.max(0, Math.floor(s)); const h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), x = s % 60; return (h ? h + ':' + String(m).padStart(2, '0') : m) + ':' + String(x).padStart(2, '0'); };
const fmtRate = r => String(r).replace('.', ',') + '×';
const isVideo = d => !multi(d) && ((d.media?.type || '').startsWith('video') || /\.(mp4|m4v|mov|webm|mkv)$/i.test(d.media?.name || ''));

function mbarHtml(d, slot) {
  const v = isVideo(d), suivi = motsDe(d).length > 0;
  return `<div class="mbar${MP.min ? ' min' : ''}" data-slot="${slot}" data-doc="${d.id}" role="region" aria-label="Lecteur ${v ? 'vidéo' : 'audio'}">
    <div class="mb-full">
      <button class="mb-btn mb-play" data-mb="play" title="Lecture / pause (${PLAY_KEY})" aria-label="Lecture">${ICO.play}</button>
      <button class="mb-btn" data-mb="back" title="Reculer de 5 s (${ALT_KEY}←)" aria-label="Reculer de 5 secondes">${ICO.back}</button>
      <button class="mb-btn" data-mb="fwd" title="Avancer de 5 s (${ALT_KEY}→)" aria-label="Avancer de 5 secondes">${ICO.fwd}</button>
      <span class="mb-time mb-cur">0:00</span>
      <div class="mb-track" role="slider" tabindex="0" aria-label="Position de lecture" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0"><div class="mb-rail"><div class="mb-buf"></div><div class="mb-fill"></div>${partiesRail(d)}</div><div class="mb-knob"></div><div class="mb-tip"></div></div>
      <span class="mb-time mb-dur">–:––</span>
      <button class="mb-rate" data-mb="rate" title="Vitesse de lecture (cliquer pour changer)">${fmtRate(UI.rate || 1)}</button>
      ${suivi ? `<button class="mb-btn${MP.follow ? ' on' : ''}" data-mb="follow" aria-pressed="${MP.follow}" title="Suivre la lecture : souligne la phrase entendue et fait défiler le texte" aria-label="Suivre la lecture dans le texte">${ICO.follow}</button>` : ''}
      ${v ? `<button class="mb-btn${MP.vid ? ' on' : ''}" data-mb="vid" aria-pressed="${MP.vid}" title="Afficher la vidéo">${ICO.video}</button>` : ''}
      <span class="mb-name" title="${esc(d.media.name)}">${esc(d.media.name)}</span>
      <button class="mb-btn" data-mb="min" title="Réduire le lecteur" aria-label="Réduire le lecteur">${ICO.down}</button>
    </div>
    <div class="mb-pill"><button class="mb-btn mb-play" data-mb="play" title="Lecture / pause (${PLAY_KEY})" aria-label="Lecture">${ICO.play}</button><button class="mb-open" data-mb="max" title="Afficher le lecteur">${ICO.note}<span class="mb-cur">0:00</span></button></div>
  </div>`;
}
function mvidHtml(slot) {
  const w = VSIZES[MP.vsize] || 340;
  const pos = MP.vpos ? `left:${MP.vpos.x}px;top:${MP.vpos.y}px;` : '';
  return `<div class="mvid${MP.vid ? '' : ' hide'}${MP.vpos ? ' placed' : ''}" data-slot="${slot}" style="width:${w}px;${pos}"><div class="mv-host"></div>
    <div class="mv-bar"><span class="mv-grip" title="Glisser pour déplacer"></span><button class="mb-btn" data-mv="size" title="Changer la taille">${ICO.size}</button><button class="mb-btn" data-mv="hide" title="Masquer la vidéo (le son continue)">${ICO.close}</button></div></div>`;
}
function mediaOublier(d) {
  if (!d) return; const m = MEDIA.get(d.id); if (m) { MEDIA.delete(d.id); try { m.pause(); m.removeAttribute('src'); m.load(); } catch { } }
  for (const k of [...mediaURLs.keys()]) if (k === d.id || k.startsWith(d.id + '~')) mediaURLs.delete(k);
}
async function mediaEl(d) {
  if (!d?.media) { mediaOublier(d); return null; }
  if (MEDIA.get(d.id) && MEDIA.get(d.id)._cle !== mediaCle(d)) mediaOublier(d);   // enregistrement remplacé, ajouté ou retiré
  if (MEDIA.get(d.id)?._err) mediaOublier(d);   // illisible tout à l'heure (pas encore téléchargé, disque débranché) : on réessaie
  if (MEDIA.has(d.id)) return MEDIA.get(d.id);
  const cle = mediaCle(d), us = multi(d) ? await Promise.all(d.parties.map((p, k) => p.media ? mediaURL(partieDoc(d, k)) : null)) : [await mediaURL(d)]; if (!us.some(Boolean)) return null;
  if (MEDIA.has(d.id)) return MEDIA.get(d.id);
  const m = multi(d) ? new PartAudio(d, us) : document.createElement(isVideo(d) ? 'video' : 'audio');
  if (!multi(d)) { m.preload = 'metadata'; m.src = us[0]; }
  m._cle = cle; m.className = 'media'; m.playbackRate = UI.rate || 1; m.playsInline = true;
  m._doc = d.id; MEDIA.set(d.id, m);
  for (const ev of ['timeupdate', 'play', 'pause', 'loadedmetadata', 'durationchange', 'progress', 'ratechange', 'ended']) m.addEventListener(ev, () => updateBars(d.id));
  for (const ev of ['play', 'pause', 'durationchange', 'ratechange', 'seeked']) m.addEventListener(ev, () => sonEtat(d.id, m));
  m.addEventListener('error', async () => {
    m._err = true; const p = (multi(d) ? d.parties.map(x => x.media?.path) : [d.media?.path]).find(Boolean);
    const la = NATIVE && p && FS.dir?.native && await NATIVE.stat(pjoin(FS.dir.path, p)).catch(() => null); if (MEDIA.get(d.id) !== m) return;
    for (const b of $$(`.mbar[data-doc="${d.id}"]`)) {
      const e = $('.mb-name', b); e.textContent = la ? 'enregistrement illisible pour l’instant' : 'fichier média introuvable'; b.classList.add('err');
      if (la) e.title = `Le fichier est bien dans le dossier. S’il est resté en ligne (iCloud, par exemple), téléchargez-le dans ${FINDER}, puis rouvrez la source.`;
    }
  });
  if (m.tagName === 'VIDEO') m.addEventListener('click', () => mpToggle(d.id));
  return m;
}
function mbarFor(docId) { return $$(`.mbar[data-doc="${docId}"]`); }
function updateBars(docId) {
  const m = MEDIA.get(docId); if (!m) return;
  const dur = m.duration, cur = m.currentTime, f = isFinite(dur) && dur > 0 ? cur / dur : 0;
  let buf = 0; try { if (m.buffered.length && isFinite(dur)) buf = m.buffered.end(m.buffered.length - 1) / dur; } catch { }
  for (const b of mbarFor(docId)) {
    $$('.mb-play', b).forEach(p => { const l = m.paused ? 'Lecture' : 'Pause'; if (p.getAttribute('aria-label') === l) return; p.innerHTML = m.paused ? ICO.play : ICO.pause; p.setAttribute('aria-label', l);      // seulement quand l'état change
      if (motionOK()) p.firstElementChild?.animate([{ opacity: 0, transform: 'scale(.6)' }, { opacity: 1, transform: 'none' }], { duration: 180, easing: 'cubic-bezier(.2,.7,.2,1)' }); });
    b.classList.toggle('playing', !m.paused);
    $$('.mb-cur', b).forEach(x => x.textContent = fmtT(cur));
    $('.mb-dur', b).textContent = isFinite(dur) ? '−' + fmtT(dur - cur) : '–:––';
    $('.mb-dur', b).title = isFinite(dur) ? 'Durée totale : ' + fmtT(dur) : '';
    if (!b._drag) { $('.mb-fill', b).style.width = (f * 100) + '%'; $('.mb-knob', b).style.left = (f * 100) + '%'; }
    $('.mb-buf', b).style.width = (buf * 100) + '%';
    const tr = $('.mb-track', b); tr.setAttribute('aria-valuenow', Math.round(f * 100)); tr.setAttribute('aria-valuetext', fmtT(cur));
    $('.mb-rate', b).textContent = fmtRate(m.playbackRate);
    const d = docById(docId); if (multi(d)) { const n = `Partie ${partieA(d, cur) + 1} sur ${d.parties.length}`, x = $('.mb-name', b); if (x.textContent !== n) { x.textContent = n; x.title = partieNom(d.parties[partieA(d, cur)]); } }
  }
  suiviMaj(docId, m);
}
function mpToggle(docId) { const m = MEDIA.get(docId); if (!m) return; if (m.paused) m.play().catch(err => toast('Lecture impossible : ' + err.message, 'err')); else m.pause(); }
function mpSkip(docId, s) { const m = MEDIA.get(docId); if (!m) return; m.currentTime = Math.max(0, Math.min((m.duration || 1e9) - 0.1, m.currentTime + s)); }
/* la source affichée qui a un média (le volet gauche d'abord) */
function shownMediaDoc() { for (const id of [UI.docId, UI.docId2]) { const d = id && docById(id); if (d?.media && $(`.mbar[data-doc="${id}"]`)) return d; } return null; }


/* ---------- commandes de son du système : barre des menus, centre de contrôle, écran verrouillé, touches du clavier, écouteurs ----------
   Le logo de Glose et un titre neutre, posés d'avance : sans eux le système affiche le titre de la fenêtre, donc le nom du projet.
   Ni source ni projet n'y sont jamais nommés : l'écran verrouillé se lit sans mot de passe. */
const SON = { id: null, repos: 0, delai: 30000 };      // la dernière source écoutée
/* Le lecteur ne reste dans la barre des menus du Mac que si un son joue (demande d'Enzo). Une courte pause le garde 30 s, le temps de
   reprendre avec la touche lecture du clavier ; ensuite Glose le rend au système, sans toucher à la position de lecture. */
const sonJoue = () => [...MEDIA.values()].some(m => !m.paused);
function sonRepos() {
  clearTimeout(SON.repos); if (typeof NATIVE === 'undefined' || !NATIVE?.sonRendre || sonJoue()) return;
  SON.repos = setTimeout(() => { if (!sonJoue()) NATIVE.sonRendre().catch(() => { }); }, SON.delai);
}
function sonMedia() { const d = SON.id && mbarFor(SON.id).length ? docById(SON.id) : shownMediaDoc(); return d ? [d.id, MEDIA.get(d.id)] : []; }
function sonEtat(docId, m) {
  sonRepos();
  if (!m.paused) SON.id = docId; if (!navigator.mediaSession || SON.id !== docId) return;
  navigator.mediaSession.playbackState = m.paused ? 'paused' : 'playing';
  // la durée et la position de l'entretien entier, même en plusieurs enregistrements
  const D = m.duration; if (isFinite(D) && D > 0) navigator.mediaSession.setPositionState({ duration: D, position: Math.max(0, Math.min(D, m.currentTime)), playbackRate: m.playbackRate || 1 });
}
if (navigator.mediaSession) {
  navigator.mediaSession.metadata = new MediaMetadata({ title: 'Entretien', artist: 'Glose', artwork: [{ src: window.__POCHETTE, sizes: '512x512', type: 'image/png' }] });
  const sur = (a, f) => { try { navigator.mediaSession.setActionHandler(a, x => { const [id, m] = sonMedia(); if (m) f(id, m, x); }); } catch { } };      // action inconnue du système : on s'en passe
  sur('play', (id, m) => { if (m.paused) mpToggle(id); }); sur('pause', (id, m) => m.pause());
  for (const a of ['seekbackward', 'previoustrack']) sur(a, id => mpSkip(id, -5));          // « piste précédente » (F7, écouteurs) : 5 s, comme dans Glose
  for (const a of ['seekforward', 'nexttrack']) sur(a, id => mpSkip(id, 5));
  sur('seekto', (id, m, x) => { m.currentTime = x.seekTime; });
}

/* La pastille s'étire en barre, et la barre se replie en pastille : même objet, même bouton rouge qui voyage avec le bord gauche.
   Le temps du geste, la barre flotte au-dessus du texte : rien d'autre ne bouge. */
function mbPlier(bar, min) {
  if (bar.classList.contains('min') === min) return;
  const pose = () => { bar.classList.toggle('min', min); };
  if (!motionOK() || !bar.offsetWidth) return pose();
  const zone = bar.parentElement.getBoundingClientRect(), boite = () => { const r = bar.getBoundingClientRect(); return { left: r.left - zone.left + 'px', top: r.top - zone.top + 'px', width: r.width + 'px', height: r.height + 'px' }; }, rond = parseFloat(getComputedStyle(bar).borderTopLeftRadius);
  const bouton = () => { const b = bar.getBoundingClientRect(), p = $(bar.classList.contains('anim') || !bar.classList.contains('min') ? '.mb-full .mb-play' : '.mb-pill .mb-play', bar).getBoundingClientRect(); return { x: p.left - b.left, y: p.top - b.top + p.height / 2 - b.height / 2, w: p.width }; };
  const a = boite(), pa = bouton(); for (const x of bar._pli || []) x.cancel(); bar.classList.remove('anim');
  pose(); const z = boite(), pz = bouton(); bar.classList.add('anim');
  const o = { duration: 320, easing: 'cubic-bezier(.2,.7,.2,1)', fill: 'both' }, jeu = $('.mb-full .mb-play', bar), base = bouton();
  const place = p => ({ transform: `translate(${p.x - base.x - (base.w - p.w) / 2}px,${p.y}px) scale(${p.w / base.w})` });
  const r = parseFloat((min ? z : a).height) / 2 + 'px', r0 = Math.min(rond, parseFloat(a.height) / 2) + 'px';        // les coins : ronds presque tout le long, droits seulement contre les bords
  const L = bar._pli = [bar.animate([a, z], o), bar.animate(min ? [{ borderRadius: r0 }, { borderRadius: r, offset: .3 }, { borderRadius: r }] : [{ borderRadius: r0 }, { borderRadius: r, offset: .5 }, { borderRadius: '0px' }], { ...o, easing: 'linear' }), jeu.animate([place(pa), place(pz)], o)];
  for (const e of $('.mb-full', bar).children) if (e !== jeu) L.push(e.animate(min ? [{ opacity: 1 }, { opacity: 0, offset: .45 }, { opacity: 0 }] : [{ opacity: 0 }, { opacity: 0, offset: .3 }, { opacity: 1 }], o));
  L.push($('.mb-open', bar).animate(min ? [{ opacity: 0 }, { opacity: 0, offset: .5 }, { opacity: 1 }] : [{ opacity: 1 }, { opacity: 0, offset: .3 }, { opacity: 0 }], o));
  L[0].onfinish = () => { bar.classList.remove('anim'); for (const x of L) x.cancel(); bar._pli = null; };
}
function mountPlayers() {
  for (const pane of $$('.pane-doc')) {
    const slot = +pane.dataset.slot; const d = docById(slot === 2 ? UI.docId2 : UI.docId);
    if (!d?.media) continue;
    pane.insertAdjacentHTML('beforeend', mbarHtml(d, slot));
    if (isVideo(d)) pane.insertAdjacentHTML('beforeend', mvidHtml(slot));
    const place = m => { if (!m) { const b = $(`.mbar[data-slot="${slot}"]`, pane); if (b) { $('.mb-name', b).textContent = 'fichier média introuvable'; b.classList.add('err'); } return; }
      m.dataset.slot = slot; const host = $('.mvid .mv-host', pane); if (host && m.tagName === 'VIDEO') host.appendChild(m); updateBars(d.id); };
    if (MEDIA.has(d.id) && !MEDIA.get(d.id)._err && MEDIA.get(d.id)._cle === mediaCle(d)) place(MEDIA.get(d.id)); else mediaEl(d).then(place);   // synchrone si déjà chargée : la lecture continue
  }
  // une source qui n'est plus affichée cesse de jouer
  const shown = new Set([UI.docId, UI.docId2].filter(Boolean));
  for (const [id, m] of MEDIA) if (!shown.has(id) && !m.paused) m.pause();
}
{ const rv = renderViewer; renderViewer = function () { const r = rv.apply(this, arguments); if (UI.view === 'code' || $('.pane-doc')) { mountPlayers(); fitLegends(); stampMemoSig(); } return r; }; }
on('close', () => { for (const [, m] of MEDIA) { try { m.pause(); m.removeAttribute('src'); m.load(); } catch { } } MEDIA.clear(); });

document.addEventListener('click', e => {
  const b = e.target.closest('[data-mb]'); if (b) {
    const bar = b.closest('.mbar'); const id = bar.dataset.doc; const m = MEDIA.get(id); const k = b.dataset.mb;
    if (k === 'min' || k === 'max') { MP.min = k === 'min'; mpSave(); $$('.mbar').forEach(x => mbPlier(x, MP.min)); return; }
    if (k === 'follow') { MP.follow = !MP.follow; mpSave(); $$('[data-mb="follow"]').forEach(x => { x.classList.toggle('on', MP.follow); x.setAttribute('aria-pressed', MP.follow); }); suiviBasculer(); toast(MP.follow ? 'Le texte suit la lecture' : 'Le texte ne suit plus la lecture'); return; }
    if (k === 'vid') { MP.vid = !MP.vid; mpSave(); $$('.mvid').forEach(x => x.classList.toggle('hide', !MP.vid)); $$('[data-mb="vid"]').forEach(x => { x.classList.toggle('on', MP.vid); x.setAttribute('aria-pressed', MP.vid); }); return; }
    if (!m) return toast('Le média n’est pas encore chargé');
    if (k === 'play') mpToggle(id);
    else if (k === 'back') mpSkip(id, -5);
    else if (k === 'fwd') mpSkip(id, 5);
    else if (k === 'rate') { const i = RATES.indexOf(m.playbackRate); UI.rate = RATES[(i + 1) % RATES.length]; for (const [, x] of MEDIA) x.playbackRate = UI.rate; updateBars(id); }
    return;
  }
  const v = e.target.closest('[data-mv]'); if (v) {
    const box = v.closest('.mvid');
    if (v.dataset.mv === 'hide') { MP.vid = false; mpSave(); $$('.mvid').forEach(x => x.classList.add('hide')); $$('[data-mb="vid"]').forEach(x => { x.classList.remove('on'); x.setAttribute('aria-pressed', false); }); }
    else { MP.vsize = (MP.vsize + 1) % VSIZES.length; mpSave(); $$('.mvid').forEach(x => { x.style.width = VSIZES[MP.vsize] + 'px'; clampVid(x); }); }
  }
});
/* barre de progression : clic, glisser, flèches */
document.addEventListener('pointerdown', e => {
  const tr = e.target.closest('.mb-track'); if (!tr || e.button !== 0) return;
  const bar = tr.closest('.mbar'); const m = MEDIA.get(bar.dataset.doc); if (!m || !isFinite(m.duration)) return;
  e.preventDefault(); tr.setPointerCapture(e.pointerId); bar._drag = true; bar.classList.add('drag');
  const at = ev => { const r = tr.getBoundingClientRect(); return Math.max(0, Math.min(1, (ev.clientX - r.left) / r.width)); };
  const show = f => { $('.mb-fill', bar).style.width = f * 100 + '%'; $('.mb-knob', bar).style.left = f * 100 + '%'; $$('.mb-cur', bar).forEach(x => x.textContent = fmtT(f * m.duration)); };
  let f = at(e); show(f);
  const mv = ev => { f = at(ev); show(f); };
  const up = () => { tr.removeEventListener('pointermove', mv); tr.removeEventListener('pointerup', up); tr.removeEventListener('pointercancel', up); bar._drag = false; bar.classList.remove('drag'); m.currentTime = f * m.duration; updateBars(bar.dataset.doc); };
  tr.addEventListener('pointermove', mv); tr.addEventListener('pointerup', up); tr.addEventListener('pointercancel', up);
});
document.addEventListener('pointermove', e => {
  const tr = e.target.closest?.('.mb-track'); if (!tr) return;
  const bar = tr.closest('.mbar'); const m = MEDIA.get(bar.dataset.doc); const tip = $('.mb-tip', tr); if (!m || !isFinite(m.duration)) return;
  const r = tr.getBoundingClientRect(); const f = Math.max(0, Math.min(1, (e.clientX - r.left) / r.width));
  tip.textContent = fmtT(f * m.duration); tip.style.left = f * 100 + '%';
});
document.addEventListener('keydown', e => {
  const tr = e.target.closest?.('.mb-track'); if (tr && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) { e.preventDefault(); mpSkip(tr.closest('.mbar').dataset.doc, e.key === 'ArrowLeft' ? -5 : 5); return; }
  if (!P || e.target.closest('input, textarea, select, [contenteditable]')) return;
  const d = shownMediaDoc(); if (!d) return;
  if (e.code === 'Space' && (e.altKey || e.ctrlKey) && !e.metaKey) { e.preventDefault(); e.stopPropagation(); mediaEl(d).then(m => m && mpToggle(d.id)); }
  else if (e.altKey && !e.metaKey && !e.ctrlKey && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) { e.preventDefault(); e.stopPropagation(); mpSkip(d.id, e.key === 'ArrowLeft' ? -5 : 5); }
}, true);
/* fenêtre vidéo flottante : on la déplace par sa poignée (ou n'importe où hors des boutons) */
function clampVid(box) {
  const pane = box.closest('.pane-doc'); if (!pane || !box.classList.contains('placed')) return;
  const pr = pane.getBoundingClientRect(); const w = box.offsetWidth, h = box.offsetHeight;
  const x = Math.max(8, Math.min(pr.width - w - 8, parseFloat(box.style.left) || 0)), y = Math.max(8, Math.min(pr.height - h - 8, parseFloat(box.style.top) || 0));
  box.style.left = x + 'px'; box.style.top = y + 'px';
}
document.addEventListener('pointerdown', e => {
  const box = e.target.closest('.mvid'); if (!box || e.button !== 0 || e.target.closest('button') || e.target.tagName === 'VIDEO') return;
  e.preventDefault(); const pane = box.closest('.pane-doc'); const pr = pane.getBoundingClientRect(); const br = box.getBoundingClientRect();
  const dx = e.clientX - br.left, dy = e.clientY - br.top; box.classList.add('placed', 'moving');
  const mv = ev => { box.style.left = (ev.clientX - pr.left - dx) + 'px'; box.style.top = (ev.clientY - pr.top - dy) + 'px'; box.style.right = box.style.bottom = 'auto'; clampVid(box); };
  const up = () => { document.removeEventListener('pointermove', mv); document.removeEventListener('pointerup', up); box.classList.remove('moving'); MP.vpos = { x: parseFloat(box.style.left), y: parseFloat(box.style.top) }; mpSave(); };
  mv(e); document.addEventListener('pointermove', mv); document.addEventListener('pointerup', up);
});

