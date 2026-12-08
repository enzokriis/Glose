/* Glose — © Enzo Jadot. Logiciel libre sous licence CeCILL v2.1 (voir LICENCE à la racine du dépôt). */
/* =====================================================================
   Glose 3.4 — lecteur média en bas de page, légende des codes, mémos en
   marge (bulle modifiable), retour à la source au clic, recodage des
   passages depuis les listes d'analyse.
   ===================================================================== */

const SVG = (d, extra = '') => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"${extra}>${d}</svg>`;
const ICO = {
  play: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8.5 5.8v12.4a.8.8 0 0 0 1.2.7l10-6.2a.8.8 0 0 0 0-1.4l-10-6.2a.8.8 0 0 0-1.2.7z" fill="currentColor"/></svg>',
  pause: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="6.5" y="5" width="4" height="14" rx="1.3" fill="currentColor"/><rect x="13.5" y="5" width="4" height="14" rx="1.3" fill="currentColor"/></svg>',
  back: SVG('<path d="M4.6 12.2a7.4 7.4 0 1 0 2.3-5.5"/><path d="M4.4 3.8v3.6H8"/><text x="12.3" y="15.4" font-size="7.4" font-weight="700" text-anchor="middle" fill="currentColor" stroke="none" font-family="Inter, system-ui, sans-serif">5</text>'),
  fwd: SVG('<path d="M19.4 12.2a7.4 7.4 0 1 1-2.3-5.5"/><path d="M19.6 3.8v3.6H16"/><text x="11.7" y="15.4" font-size="7.4" font-weight="700" text-anchor="middle" fill="currentColor" stroke="none" font-family="Inter, system-ui, sans-serif">5</text>'),
  follow: SVG('<path d="M4 6.5h10M4 11h16M4 15.5h10"/><path d="M17.5 14.5l3 2.2-3 2.3z" fill="currentColor" stroke="none"/>'),
  video: SVG('<rect x="3" y="6" width="12.5" height="12" rx="2.4"/><path d="M15.5 10.3l5-2.8v9l-5-2.8z"/>'),
  down: SVG('<path d="M6.5 9.5l5.5 5.5 5.5-5.5"/>'),
  note: SVG('<path d="M9 17.5V6.2l10-2.2v11.3"/><circle cx="6.6" cy="17.6" r="2.4"/><circle cx="16.6" cy="15.4" r="2.4"/>'),
  close: SVG('<path d="M6.5 6.5l11 11M17.5 6.5l-11 11"/>'),
  size: SVG('<path d="M14 4.5h5.5V10M10 19.5H4.5V14M19.5 4.5l-6 6M4.5 19.5l6-6"/>'),
  memo: SVG('<path d="M6 3.8h8.6l4.4 4.4v12H6z"/><path d="M14.4 3.8v4.6H19"/><path d="M8.8 12.6h7.4M8.8 16h5"/>'),
  swap: SVG('<path d="M5 8.5h13l-3.5-3.5M19 15.5H6l3.5 3.5"/>'),
  plus: SVG('<path d="M12 5.5v13M5.5 12h13"/>'),
  trash: SVG('<path d="M5 7h14M10 7V5h4v2M7 7l.8 12h8.4L17 7"/>'),
};
const PLAY_KEY = IS_MAC ? '⌥ Espace' : 'Ctrl+Espace';
const ALT_KEY = IS_MAC ? '⌥' : 'Alt+';

/* ---------- légende des codes (Glose 4) : une pastille dans la barre de la source, qui ouvre le choix du surlignage ---------- */
/* codes présents dans la source, quel que soit le surlignage ou l'affichage de la marge (bandes ou étiquettes) */
function legCodes(ctx) {
  if (ctx.cols && ctx.cols.length) return ctx.cols;
  const seen = []; for (const r of ctx.refs) if (!seen.includes(r.codeId) && codeById(r.codeId)) seen.push(r.codeId);
  return codesInTreeOrder().map(x => x.code.id).filter(id => seen.includes(id));
}
function legendHtml(ctx, slot) {
  const cols = legCodes(ctx); if (!cols.length) return '';
  const foc = UI.hlMode === 'focus' && UI.codeId && codeById(UI.codeId);
  const dots = (foc ? [UI.codeId] : cols).slice(0, 4).map(id => { const c = codeById(id); return c ? `<i style="background:${c.color}"></i>` : ''; }).join('');
  const label = UI.hlMode === 'none' ? 'Surlignage masqué' : foc ? esc(codeById(UI.codeId).name) : pl(cols.length, 'code(s)');
  return `<button class="legpill${foc ? ' focus' : ''}" data-legpop="${slot}" data-slot="${slot}" title="Codes présents dans cette source, et ce qu’on surligne" aria-haspopup="true"><span class="dots">${dots}</span>${label}${gi('▾')}</button>`;
}
function fitLegends() { }
function closeLegPop() { $('.legpop')?.remove(); }
function openLegPop(btn) {
  if ($('.legpop')) { closeLegPop(); return; }
  const slot = +btn.dataset.slot, doc = docById(slot === 2 ? UI.docId2 : UI.docId); if (!doc) return;
  const ctx = paneCtx(doc), n = new Map(); for (const r of ctx.refs) n.set(r.codeId, (n.get(r.codeId) || 0) + 1);
  const foc = UI.hlMode === 'focus' && UI.codeId && codeById(UI.codeId);
  const seg = [['all', 'Tous'], ['focus', 'Code choisi'], ['none', 'Aucun']].map(([k, l]) => `<button class="${UI.hlMode === k ? 'on' : ''}" data-hl="${k}"${k === 'focus' && !UI.codeId ? ' disabled title="Choisissez d’abord un code"' : ''}>${l}</button>`).join('');
  const rows = legCodes(ctx).map(id => { const c = codeById(id); return c ? `<button class="lrow${foc && UI.codeId === id ? ' on' : ''}" data-lgcode="${id}" title="${esc(codePath(id))}"><i style="background:${c.color}"></i>${esc(c.name)}<em>${n.get(id) || ''}</em></button>` : ''; }).join('');
  const d = document.createElement('div'); d.className = 'legpop'; d.setAttribute('role', 'dialog');
  d.innerHTML = `<h5>Surlignage</h5><div class="seg3">${seg}</div><h5>Dans cette source</h5>${rows}<div class="lfoot">Cliquez un code pour ne surligner que lui ; recliquez pour tout réafficher.</div>`;
  document.body.appendChild(d);
  const r = btn.getBoundingClientRect(); d.style.top = (r.bottom + 8) + 'px'; d.style.left = Math.max(12, Math.min(innerWidth - d.offsetWidth - 12, r.right - d.offsetWidth)) + 'px';
  d.addEventListener('click', e => {
    const h = e.target.closest('[data-hl]'); if (h && !h.disabled) { UI.hlMode = h.dataset.hl; closeLegPop(); rerenderViewerKeep(); return; }
    if (e.target.closest('[data-lgcode]')) setTimeout(closeLegPop, 0);
  });
}
document.addEventListener('click', e => { const b = e.target.closest('[data-legpop]'); if (b) { e.preventDefault(); openLegPop(b); return; } if (!e.target.closest('.legpop')) closeLegPop(); }, true);
document.addEventListener('keydown', e => { if (e.key === 'Escape' && $('.legpop')) { closeLegPop(); e.stopPropagation(); } }, true);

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
const isVideo = d => (d.media?.type || '').startsWith('video') || /\.(mp4|m4v|mov|webm|mkv)$/i.test(d.media?.name || '');

function mbarHtml(d, slot) {
  const v = isVideo(d), hasTs = tsIndex(d).length > 0;
  return `<div class="mbar${MP.min ? ' min' : ''}" data-slot="${slot}" data-doc="${d.id}" role="region" aria-label="Lecteur ${v ? 'vidéo' : 'audio'}">
    <div class="mb-full">
      <button class="mb-btn mb-play" data-mb="play" title="Lecture / pause (${PLAY_KEY})" aria-label="Lecture">${ICO.play}</button>
      <button class="mb-btn" data-mb="back" title="Reculer de 5 s (${ALT_KEY}←)" aria-label="Reculer de 5 secondes">${ICO.back}</button>
      <button class="mb-btn" data-mb="fwd" title="Avancer de 5 s (${ALT_KEY}→)" aria-label="Avancer de 5 secondes">${ICO.fwd}</button>
      <span class="mb-time mb-cur">0:00</span>
      <div class="mb-track" role="slider" tabindex="0" aria-label="Position de lecture" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0"><div class="mb-rail"><div class="mb-buf"></div><div class="mb-fill"></div></div><div class="mb-knob"></div><div class="mb-tip"></div></div>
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

async function mediaEl(d) {
  if (!d?.media) return null;
  if (MEDIA.has(d.id)) return MEDIA.get(d.id);
  const u = await mediaURL(d); if (!u) return null;
  if (MEDIA.has(d.id)) return MEDIA.get(d.id);
  const m = document.createElement(isVideo(d) ? 'video' : 'audio');
  m.className = 'media'; m.preload = 'metadata'; m.src = u; m.playbackRate = UI.rate || 1; m.playsInline = true;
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
  if (MP.follow && playing && Date.now() - MP.scrolledAt > 4000) el.scrollIntoView({ block: 'center', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
}
function mpToggle(docId) { const m = MEDIA.get(docId); if (!m) return; if (m.paused) m.play().catch(err => toast('Lecture impossible : ' + err.message, 'err')); else m.pause(); }
function mpSkip(docId, s) { const m = MEDIA.get(docId); if (!m) return; m.currentTime = Math.max(0, Math.min((m.duration || 1e9) - 0.1, m.currentTime + s)); }
/* la source affichée qui a un média (le volet gauche d'abord) */
function shownMediaDoc() { for (const id of [UI.docId, UI.docId2]) { const d = id && docById(id); if (d?.media && $(`.mbar[data-doc="${id}"]`)) return d; } return null; }

seekMedia = function (sec, slot = 1) {
  const d = docById(+slot === 2 ? UI.docId2 : UI.docId) || shownMediaDoc(); if (!d?.media) return toast('Pas de média associé à cette source');
  mediaEl(d).then(m => { if (!m) return toast('Le fichier média est introuvable'); m.currentTime = sec; m.play().catch(() => { }); });
};

function mountPlayers() {
  for (const pane of $$('.pane-doc')) {
    const slot = +pane.dataset.slot; const d = docById(slot === 2 ? UI.docId2 : UI.docId);
    if (!d?.media) continue;
    pane.insertAdjacentHTML('beforeend', mbarHtml(d, slot));
    if (isVideo(d)) pane.insertAdjacentHTML('beforeend', mvidHtml(slot));
    const place = m => { if (!m) { const b = $(`.mbar[data-slot="${slot}"]`, pane); if (b) { $('.mb-name', b).textContent = 'fichier média introuvable'; b.classList.add('err'); } return; }
      m.dataset.slot = slot; const host = $('.mvid .mv-host', pane); if (host && m.tagName === 'VIDEO') host.appendChild(m); updateBars(d.id); };
    if (MEDIA.has(d.id)) place(MEDIA.get(d.id)); else mediaEl(d).then(place);   // synchrone si déjà chargée : la lecture continue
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

/* ---------- clic dans le texte : retour à la fiche de la source ---------- */
function backToDoc(docId) {
  if (!docId || !docById(docId)) return;
  if (UI.insp?.type === 'doc' && UI.insp.id === docId && !UI.activeRef) return;
  UI.insp = { type: 'doc', id: docId }; renderInspector();
}
/* Échap : on quitte l'ajustement des bornes d'un passage */
document.addEventListener('keydown', e => {
  if (e.key !== 'Escape' || !P || !UI.activeRef || UI.view !== 'code') return;
  if ($('#pop')?.style.display === 'block' || $('#modal')?.style.display === 'flex' || MEMO_POP || e.target.closest('input, textarea, select')) return;
  const r = P.refs.find(x => x.id === UI.activeRef); backToDoc(r?.docId || UI.docId);
});

/* ---------- liste « Passages » : recoder sans quitter l'analyse ---------- */
const PL = { sel: new Set(), from: new Map(), key: null };
function plLive(x) { return x.codeId ? P.refs.find(r => r.id === x.id) || null : null; }
function plCardHtml(x, i) {
  const sel = PL.sel.has(i);
  if (x.codeId && !plLive(x)) {
    const c = codeById(x.codeId), d = docById(x.docId);
    return `<div class="plitem gone" data-pli="${i}"><span></span><div class="plgone">Passage retiré de « ${esc(c?.name || 'code supprimé')} »${d ? ' · ' + esc(d.name) : ''}<button class="lnk" data-plre="${i}">Rétablir</button></div></div>`;
  }
  const live = plLive(x); const card = live ? refCard(live) : passageCard(x, x.extra || '');
  if (!card) return '';
  const from = live && PL.from.get(live.id);
  const acts = live
    ? `<button data-pla="move" data-i="${i}" title="Déplacer vers un autre code">${ICO.swap}<span>Déplacer</span></button><button data-pla="add" data-i="${i}" title="Coder aussi sous un autre code">${ICO.plus}<span>Code</span></button><button data-pla="del" data-i="${i}" title="Retirer ce code du passage" aria-label="Retirer ce code du passage">${ICO.trash}</button>`
    : `<button data-pla="add" data-i="${i}" title="Coder ce passage">${ICO.plus}<span>Coder</span></button>`;
  const k = card.lastIndexOf('</div>'); const card2 = card.slice(0, k) + `<span class="placts">${acts}</span>` + card.slice(k);
  return `<div class="plitem${sel ? ' sel' : ''}" data-pli="${i}"><label class="plchk" title="Sélectionner"><input type="checkbox" data-plc="${i}"${sel ? ' checked' : ''} aria-label="Sélectionner ce passage"></label><div class="plbody">${from ? `<div class="plfrom">${ICO.swap} déplacé depuis « ${esc(from)} »</div>` : ''}${card2}</div></div>`;
}
function renderPassageList(R, I) {
  const key = I.title + '|' + I.items.length; if (PL.key !== key) { PL.key = key; PL.sel.clear(); }
  const shown = I.items.slice(0, 400); const n = PL.sel.size; const anyRef = [...PL.sel].some(i => plLive(I.items[i]));
  R.innerHTML = `<div class="ihead"><span class="eyebrow">Passages</span><h2>${esc(I.title)}</h2><p class="muted">${pl(I.items.length, 'passage(s)')} · clic : ouvrir dans la source (${MOD === '⌘' ? '⌘[' : 'Ctrl+['} pour revenir) · survol : recoder</p></div>
    <div class="plbar${n ? ' on' : ''}">
      <label class="plall"><input type="checkbox" id="plAll"${n && n === shown.length ? ' checked' : ''}> <span>${n ? `${n} sélectionné${n > 1 ? 's' : ''}` : 'Tout sélectionner'}</span></label>
      ${n ? `<div class="plbtns">${anyRef ? `<button class="btn sm" data-plb="move" title="Déplacer vers un autre code">${ICO.swap}Déplacer</button>` : ''}<button class="btn sm" data-plb="add" title="${anyRef ? 'Coder aussi sous un autre code' : 'Coder ces passages'}">${ICO.plus}${anyRef ? 'Code' : 'Coder'}</button>${anyRef ? `<button class="btn sm danger" data-plb="del" title="Retirer le code de ces passages">${ICO.trash}Retirer</button>` : ''}</div>` : ''}
    </div>
    <div class="isec"><div class="reflist pl${n ? ' selmode' : ''}">${shown.map(plCardHtml).join('')}${I.items.length > 400 ? '<p class="muted">… passages suivants non affichés</p>' : ''}</div></div>`;
  const all = $('#plAll', R); if (all) { all.indeterminate = n > 0 && n < shown.length; all.onchange = () => { if (all.checked) shown.forEach((x, i) => { if (!x.codeId || plLive(x)) PL.sel.add(i); }); else PL.sel.clear(); renderInspector(); }; }
  $$('[data-plc]', R).forEach(cb => cb.onchange = () => { const i = +cb.dataset.plc; cb.checked ? PL.sel.add(i) : PL.sel.delete(i); renderInspector(); });
  $$('[data-pla]', R).forEach(b => b.onclick = e => { e.stopPropagation(); plAction(b.dataset.pla, [+b.dataset.i], b); });
  $$('[data-plb]', R).forEach(b => b.onclick = () => plAction(b.dataset.plb, [...PL.sel], b));
  $$('[data-plre]', R).forEach(b => b.onclick = () => { const x = I.items[+b.dataset.plre]; const r = addRef(x.docId, x.codeId, x.start, x.end); if (r) { if (x.comment) r.comment = x.comment; I.items[+b.dataset.plre] = r; } afterRecode('Passage rétabli'); });
}
async function plAction(kind, idx, anchor) {
  const I = UI.insp; if (I?.type !== 'list') return;
  const items = idx.map(i => [i, I.items[i]]).filter(([, x]) => x && (!x.codeId || plLive(x)));
  const refs = items.filter(([, x]) => plLive(x));
  if (!items.length) return;
  if (kind === 'del') {
    if (!refs.length) return;
    pushUndo(); const ids = new Set(refs.map(([, x]) => x.id)); const names = new Set(refs.map(([, x]) => codeById(x.codeId)?.name));
    P.refs = P.refs.filter(r => !ids.has(r.id));
    log(`${pl(ids.size, 'passage(s) retiré(s)')} de « ${[...names].join(', ')} » depuis une liste d’analyse`);
    return afterRecode(`${ids.size} passage${ids.size > 1 ? 's' : ''} retiré${ids.size > 1 ? 's' : ''}`, true);
  }
  const cur = refs.length === 1 ? plLive(refs[0][1]).codeId : null;
  const codeId = await pickCode(anchor, { title: kind === 'move' ? 'Déplacer vers…' : 'Coder aussi sous…', exclude: kind === 'move' ? cur : null });
  if (!codeId) return; const c = codeById(codeId);
  if (kind === 'move') {
    pushUndo(); let n = 0;
    for (const [i, x] of refs) {
      const r = plLive(x); if (!r || r.codeId === codeId) continue;
      const from = codeById(r.codeId)?.name; n++;
      const clash = P.refs.some(o => o !== r && o.docId === r.docId && o.codeId === codeId && !o.orphan && o.start <= r.end && o.end >= r.start);
      if (clash) { P.refs = P.refs.filter(o => o !== r); const m = addRef(r.docId, codeId, r.start, r.end, { noUndo: true }); if (m) { if (r.comment && !(m.comment || '').includes(r.comment)) m.comment = (m.comment ? m.comment + '\n' : '') + r.comment; I.items[i] = m; PL.from.set(m.id, from); } }
      else { r.codeId = codeId; I.items[i] = r; PL.from.set(r.id, from); }
    }
    log(`${pl(n, 'passage(s) déplacé(s)')} vers « ${c.name} » depuis une liste d’analyse`);
    return afterRecode(`${n} passage${n > 1 ? 's' : ''} déplacé${n > 1 ? 's' : ''} vers « ${c.name} »`, true);
  }
  pushUndo(); let n = 0;
  for (const [, x] of items) { const r = plLive(x) || x; if (addRef(r.docId, codeId, r.start, r.end, { noUndo: true })) n++; }
  log(`${pl(n, 'passage(s) codé(s)')} sous « ${c.name} » depuis une liste d’analyse`);
  afterRecode(`${n} passage${n > 1 ? 's' : ''} codé${n > 1 ? 's' : ''} sous « ${c.name} »`, true);
}
function afterRecode(msg, undoable) {
  PL.sel.clear(); touch(); renderLeft(); renderInspector();
  if (UI.view === 'ana') renderAnalyses(); else if (UI.view === 'code') rerenderViewerKeep();
  if (undoable) toastUndo(msg); else toast(msg);
}
/* sélecteur de code compact (recherche, arbre, création) */
let CPK = null;
function pickCode(anchor, { title = 'Choisir un code', exclude = null } = {}) {
  CPK?.done(null);
  return new Promise(resolve => {
    const el = document.createElement('div'); el.className = 'cpk'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', title);
    el.innerHTML = `<div class="cpk-h">${esc(title)}</div><input class="cpk-q" placeholder="Chercher ou créer un code…" autocomplete="off" aria-label="Chercher un code"><div class="cpk-l" role="listbox"></div>`;
    document.body.appendChild(el);
    const q = $('.cpk-q', el), L = $('.cpk-l', el); let hi = 0, rows = [];
    const draw = () => {
      const s = norm(q.value.trim());
      rows = s ? P.codes.filter(c => norm(c.name).includes(s)).sort((a, b) => norm(a.name).indexOf(s) - norm(b.name).indexOf(s) || collator.compare(a.name, b.name)).slice(0, 40).map(code => ({ code, depth: 0, path: true }))
        : codesInTreeOrder().map(x => ({ ...x, path: false }));
      rows = rows.filter(x => x.code.id !== exclude);
      if (s && !P.codes.some(c => norm(c.name) === s)) rows.push({ create: q.value.trim() });
      hi = Math.min(hi, Math.max(0, rows.length - 1));
      L.innerHTML = rows.map((x, i) => x.create ? `<div class="pi new${i === hi ? ' hi' : ''}" data-k="${i}" role="option">＋ Créer « ${esc(x.create)} »</div>`
        : `<div class="pi${i === hi ? ' hi' : ''}" data-k="${i}" role="option" style="padding-left:${8 + x.depth * 14}px"><i style="background:${x.code.color}"></i>${x.path && x.code.parentId ? `<span class="pp">${esc(codePath(x.code.parentId))}</span>` : ''}<span class="pn2">${esc(x.code.name)}</span></div>`).join('') || '<div class="pi muted">Aucun code</div>';
      L.querySelector('.hi')?.scrollIntoView({ block: 'nearest' });
    };
    const pick = i => { const x = rows[i]; if (!x) return; if (x.create) { const c = createCode(x.create, null, true); done(c?.id || null); } else done(x.code.id); };
    const done = v => { if (!CPK) return; CPK = null; el.remove(); document.removeEventListener('mousedown', out, true); resolve(v); };
    const out = e => { if (!el.contains(e.target)) done(null); };
    q.oninput = () => { hi = 0; draw(); };
    q.onkeydown = e => { if (e.key === 'ArrowDown') { hi = Math.min(rows.length - 1, hi + 1); draw(); e.preventDefault(); } else if (e.key === 'ArrowUp') { hi = Math.max(0, hi - 1); draw(); e.preventDefault(); } else if (e.key === 'Enter') { e.preventDefault(); pick(hi); } else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); done(null); } };
    L.onmousedown = e => { const k = e.target.closest('[data-k]'); if (k) { e.preventDefault(); pick(+k.dataset.k); } };
    CPK = { done };
    draw();
    const r = anchor.getBoundingClientRect(); const W = 300; const H = Math.min(360, el.offsetHeight);
    let x = Math.min(innerWidth - W - 12, Math.max(12, r.right - W)); let y = r.bottom + 6; if (y + H > innerHeight - 12) y = Math.max(12, r.top - H - 6);
    el.style.left = x + 'px'; el.style.top = y + 'px'; q.focus();
    setTimeout(() => document.addEventListener('mousedown', out, true), 0);
  });
}
