/* Glose — © Enzo Jadot. Logiciel libre sous licence CeCILL v2.1 (voir LICENCE à la racine du dépôt). */
/* ---------- lecteur audio / vidéo ---------- */
const MEDIA = new Map();                      // une balise média par source, conservée d'un affichage à l'autre
const MP = {
  min: localStorage.getItem('glose:mpMin') === '1',
  follow: localStorage.getItem('glose:mpFollow') === '1',
  vid: localStorage.getItem('glose:mpVid') !== '0',
  vsize: +(localStorage.getItem('glose:mpVsize') || 1),
  vpos: (() => { try { return JSON.parse(localStorage.getItem('glose:mpVpos') || 'null'); } catch { return null; } })(),
  scrolledAt: 0,
};
const RATES = [0.75, 1, 1.25, 1.5, 1.75, 2];
const VSIZES = [240, 340, 480];
const mpSave = () => { try { localStorage.setItem('glose:mpMin', MP.min ? '1' : '0'); localStorage.setItem('glose:mpFollow', MP.follow ? '1' : '0'); localStorage.setItem('glose:mpVid', MP.vid ? '1' : '0'); localStorage.setItem('glose:mpVsize', String(MP.vsize)); localStorage.setItem('glose:mpVpos', JSON.stringify(MP.vpos)); } catch { } };
const fmtT = s => { if (!isFinite(s)) return '–:––'; s = Math.max(0, Math.floor(s)); const h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), x = s % 60; return (h ? h + ':' + String(m).padStart(2, '0') : m) + ':' + String(x).padStart(2, '0'); };
const fmtRate = r => String(r).replace('.', ',') + '×';
const isVideo = d => !multi(d) && ((d.media?.type || '').startsWith('video') || /\.(mp4|m4v|mov|webm|mkv)$/i.test(d.media?.name || ''));

function mbarHtml(d, slot) {
  const v = isVideo(d), hasTs = tsIndex(d).length > 0;
  return `<div class="mbar${MP.min ? ' min' : ''}" data-slot="${slot}" data-doc="${d.id}" role="region" aria-label="Lecteur ${v ? 'vidéo' : 'audio'}">
    <div class="mb-full">
      <button class="mb-btn mb-play" data-mb="play" title="Lecture / pause (${PLAY_KEY})" aria-label="Lecture">${ICO.play}</button>
      <button class="mb-btn" data-mb="back" title="Reculer de 5 s (${ALT_KEY}←)" aria-label="Reculer de 5 secondes">${ICO.back}</button>
      <button class="mb-btn" data-mb="fwd" title="Avancer de 5 s (${ALT_KEY}→)" aria-label="Avancer de 5 secondes">${ICO.fwd}</button>
      <span class="mb-time mb-cur">0:00</span>
      <div class="mb-track" role="slider" tabindex="0" aria-label="Position de lecture" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0"><div class="mb-rail"><div class="mb-buf"></div><div class="mb-fill"></div>${partiesRail(d)}</div><div class="mb-knob"></div><div class="mb-tip"></div></div>
      <span class="mb-time mb-dur">–:––</span>
      <button class="mb-rate" data-mb="rate" title="Vitesse de lecture (cliquer pour changer)">${fmtRate(UI.rate || 1)}</button>
      ${hasTs ? `<button class="mb-btn${MP.follow ? ' on' : ''}" data-mb="follow" aria-pressed="${MP.follow}" title="Suivre la lecture dans le texte">${ICO.follow}</button>` : ''}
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
/* horodatages de la transcription → paragraphe en cours de lecture */
const TSIDX = new WeakMap();
function tsIndex(d) {
  if (!d || !d.media) return [];
  const c = TSIDX.get(d); if (c && c.text === d.text) return c.list;
  const list = []; let m; TS_RE.lastIndex = 0;
  while ((m = TS_RE.exec(d.text))) { const sec = tsToSec(m[1]); if (isFinite(sec)) list.push({ sec, i: paraIndexAt(d, m.index) }); }
  TSIDX.set(d, { text: d.text, list }); return list;
}
function paraAtTime(d, t) { const L = tsIndex(d); let best = -1; for (const x of L) { if (x.sec <= t + 0.2) best = x.i; else if (best >= 0) break; } return best; }

function mediaOublier(d) {
  if (!d) return; const m = MEDIA.get(d.id); if (m) { MEDIA.delete(d.id); try { m.pause(); m.removeAttribute('src'); m.load(); } catch { } }
  for (const k of [...mediaURLs.keys()]) if (k === d.id || k.startsWith(d.id + '~')) mediaURLs.delete(k);
}
async function mediaEl(d) {
  if (!d?.media) { mediaOublier(d); return null; }
  if (MEDIA.get(d.id) && MEDIA.get(d.id)._cle !== mediaCle(d)) mediaOublier(d);   // enregistrement remplacé, ajouté ou retiré
  if (MEDIA.has(d.id)) return MEDIA.get(d.id);
  const cle = mediaCle(d), us = multi(d) ? await Promise.all(d.parties.map((p, k) => p.media ? mediaURL(partieDoc(d, k)) : null)) : [await mediaURL(d)]; if (!us.some(Boolean)) return null;
  if (MEDIA.has(d.id)) return MEDIA.get(d.id);
  const m = multi(d) ? new PartAudio(d, us) : document.createElement(isVideo(d) ? 'video' : 'audio');
  if (!multi(d)) { m.preload = 'metadata'; m.src = us[0]; }
  m._cle = cle; m.className = 'media'; m.playbackRate = UI.rate || 1; m.playsInline = true;
  m._doc = d.id; MEDIA.set(d.id, m);
  for (const ev of ['timeupdate', 'play', 'pause', 'loadedmetadata', 'durationchange', 'progress', 'ratechange', 'ended']) m.addEventListener(ev, () => updateBars(d.id));
  m.addEventListener('error', () => { for (const b of $$(`.mbar[data-doc="${d.id}"]`)) { $('.mb-name', b).textContent = 'fichier média introuvable'; b.classList.add('err'); } });
  if (m.tagName === 'VIDEO') m.addEventListener('click', () => mpToggle(d.id));
  return m;
}
function mbarFor(docId) { return $$(`.mbar[data-doc="${docId}"]`); }
function updateBars(docId) {
  const m = MEDIA.get(docId); if (!m) return;
  const dur = m.duration, cur = m.currentTime, f = isFinite(dur) && dur > 0 ? cur / dur : 0;
  let buf = 0; try { if (m.buffered.length && isFinite(dur)) buf = m.buffered.end(m.buffered.length - 1) / dur; } catch { }
  for (const b of mbarFor(docId)) {
    $$('.mb-play', b).forEach(p => { p.innerHTML = m.paused ? ICO.play : ICO.pause; p.setAttribute('aria-label', m.paused ? 'Lecture' : 'Pause'); });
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
  markPlaying(docId, cur, !m.paused);
}
function markPlaying(docId, t, playing) {
  const d = docById(docId); const art = $(`article.docview[data-doc="${docId}"]`); if (!d || !art) return;
  const i = !playing && t < 0.3 ? -1 : paraAtTime(d, t);   // rien n'est signalé avant la première lecture
  const old = $('.para.playing', art);
  if (old && +old.dataset.i === i) return;
  old?.classList.remove('playing');
  if (i < 0) return;
  const el = $(`.para[data-i="${i}"]`, art); if (!el) return;
  el.classList.add('playing');
  if (MP.follow && playing && Date.now() - MP.scrolledAt > 4000) el.scrollIntoView({ block: 'center', behavior: motionOK() ? 'smooth' : 'auto' });
}
function mpToggle(docId) { const m = MEDIA.get(docId); if (!m) return; if (m.paused) m.play().catch(err => toast('Lecture impossible : ' + err.message, 'err')); else m.pause(); }
function mpSkip(docId, s) { const m = MEDIA.get(docId); if (!m) return; m.currentTime = Math.max(0, Math.min((m.duration || 1e9) - 0.1, m.currentTime + s)); }
/* la source affichée qui a un média (le volet gauche d'abord) */
function shownMediaDoc() { for (const id of [UI.docId, UI.docId2]) { const d = id && docById(id); if (d?.media && $(`.mbar[data-doc="${id}"]`)) return d; } return null; }


function mountPlayers() {
  for (const pane of $$('.pane-doc')) {
    const slot = +pane.dataset.slot; const d = docById(slot === 2 ? UI.docId2 : UI.docId);
    if (!d?.media) continue;
    pane.insertAdjacentHTML('beforeend', mbarHtml(d, slot));
    if (isVideo(d)) pane.insertAdjacentHTML('beforeend', mvidHtml(slot));
    const place = m => { if (!m) { const b = $(`.mbar[data-slot="${slot}"]`, pane); if (b) { $('.mb-name', b).textContent = 'fichier média introuvable'; b.classList.add('err'); } return; }
      m.dataset.slot = slot; const host = $('.mvid .mv-host', pane); if (host && m.tagName === 'VIDEO') host.appendChild(m); updateBars(d.id); };
    if (MEDIA.has(d.id) && MEDIA.get(d.id)._cle === mediaCle(d)) place(MEDIA.get(d.id)); else mediaEl(d).then(place);   // synchrone si déjà chargée : la lecture continue
    const sc = $('.docscroll', pane); if (sc) for (const ev of ['wheel', 'touchmove']) sc.addEventListener(ev, () => { MP.scrolledAt = Date.now(); }, { passive: true });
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
    if (k === 'min' || k === 'max') { MP.min = k === 'min'; mpSave(); $$('.mbar').forEach(x => x.classList.toggle('min', MP.min)); return; }
    if (k === 'follow') { MP.follow = !MP.follow; mpSave(); $$('[data-mb="follow"]').forEach(x => { x.classList.toggle('on', MP.follow); x.setAttribute('aria-pressed', MP.follow); }); if (MP.follow) { MP.scrolledAt = 0; const art = $(`article.docview[data-doc="${id}"]`); $('.para.playing', art)?.scrollIntoView({ block: 'center', behavior: 'smooth' }); } toast(MP.follow ? 'Le texte suit la lecture' : 'Le texte ne suit plus la lecture'); return; }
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

