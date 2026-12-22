/* Glose — © Enzo Jadot. Logiciel libre sous licence CeCILL v2.1 (voir LICENCE à la racine du dépôt). */
/* ---------- un entretien enregistré en plusieurs fichiers ----------
   d.parties = [{ media, debut, duree, pos, path }] : l'enregistrement de chaque partie, son début sur le minutage continu de
   l'entretien (secondes), sa durée et la position du texte où elle commence. Une source à un seul fichier n'a pas de parties.
   d.media reste renseigné (premier enregistrement) : c'est lui qui dit partout « cette source a un son ». */
const multi = d => (d?.parties?.length || 0) > 1;
const partieA = (d, t) => { let k = 0; while (k + 1 < d.parties.length && t >= d.parties[k + 1].debut) k++; return k; };
const partiesTotal = d => { const x = d.parties[d.parties.length - 1]; return x.debut + (x.duree || 0); };
const partieDoc = (d, k) => ({ id: d.id + '~' + k, name: d.name, media: d.parties[k].media });      // vue d'une partie comme une source à un fichier (mediaURL, attachMedia)
const mediaCle = d => JSON.stringify([d.media, multi(d) ? d.parties.map(p => [p.media, p.debut, p.duree]) : 0]);
const fmtDur = s => { const m = Math.max(1, Math.round((s || 0) / 60)); return m < 60 ? m + ' min' : `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, '0')}`; };

/* plusieurs fichiers joués comme un seul : même interface qu'une balise audio, sur le minutage continu */
class PartAudio extends EventTarget {
  constructor(d, urls) {
    super(); this.d = d; this.k = 0; this.joue = false; this.dataset = {}; this.tagName = 'AUDIO'; this.vise = null;
    this.els = d.parties.map((p, k) => {
      if (!urls[k]) return null;
      const m = document.createElement('audio'); m.preload = 'metadata'; m.src = urls[k];
      for (const ev of ['timeupdate', 'loadedmetadata', 'durationchange', 'progress', 'ratechange', 'seeked']) m.addEventListener(ev, () => { if (k === this.k) this.emet(ev); });
      m.addEventListener('timeupdate', () => { if (k === this.k && this.joue && k + 1 < this.els.length && m.currentTime >= this.long(k)) this.suite(); });
      m.addEventListener('ended', () => { if (k === this.k) this.suite(); });
      m.addEventListener('error', () => { this.els[k] = null; if (!this.els.some(Boolean)) this.emet('error'); else if (k === this.k && this.joue) this.suite(); });
      return m;
    });
    if (!this.els[0]) this.k = Math.max(0, this.els.findIndex(Boolean));
  }
  emet(ev) { this.dispatchEvent(new Event(ev)); }
  long(k) { const P = this.d.parties; return k + 1 < P.length ? P[k + 1].debut - P[k].debut : Infinity; }   // place de la partie sur le minutage
  get el() { return this.els[this.k]; }
  get src() { return this.el?.src || ''; }
  get paused() { return !this.joue; }
  get readyState() { return this.el?.readyState || 0; }
  get duration() { const k = this.els.length - 1, x = this.els[k]?.duration; return this.d.parties[k].debut + (isFinite(x) ? x : this.d.parties[k].duree || 0); }
  get buffered() { const b = this.el?.buffered, o = this.d.parties[this.k].debut; return { length: b?.length || 0, end: i => o + b.end(i) }; }
  get playbackRate() { return this._rate || 1; }
  set playbackRate(v) { this._rate = v; for (const e of this.els) if (e) e.playbackRate = v; }
  get currentTime() { return this.vise ?? this.d.parties[this.k].debut + Math.min(this.el?.currentTime || 0, this.long(this.k)); }
  set currentTime(t) {
    t = Math.max(0, t); let k = partieA(this.d, t), loc = t - this.d.parties[k].debut;
    if (!this.els[k]) { const n = this.els.findIndex((e, i) => i > k && e); if (n < 0) return; k = n; loc = 0; }       // partie sans enregistrement : la suivante
    if (k !== this.k) { this.el?.pause(); this.k = k; }
    const m = this.el; if (isFinite(m.duration)) loc = Math.min(loc, Math.max(0, m.duration - .05));
    if (m.readyState >= 1) { this.vise = null; m.currentTime = loc; }
    else { this.vise = t; m.addEventListener('loadedmetadata', () => { if (this.vise === t) { this.vise = null; if (this.el === m) m.currentTime = loc; } }, { once: true }); }
    if (this.joue) m.play().catch(() => { }); this.emet('timeupdate');
  }
  play() { if (!this.el) return Promise.reject(new Error('enregistrement introuvable')); this.joue = true; const r = this.el.play(); this.emet('play'); return r.catch(e => { if (e.name !== 'AbortError') { this.joue = false; this.emet('pause'); throw e; } }); }
  pause() { if (!this.joue) return; this.joue = false; this.el?.pause(); this.emet('pause'); }
  suite() {
    const n = this.els.findIndex((e, i) => i > this.k && e);
    if (n < 0) { this.joue = false; this.el?.pause(); this.emet('pause'); this.emet('ended'); return; }
    this.el?.pause(); this.k = n; this.el.currentTime = 0; if (this.joue) this.el.play().catch(() => { }); this.emet('timeupdate');
  }
  getAttribute(a) { return this.el?.getAttribute(a); }
  removeAttribute(a) { for (const e of this.els) e?.removeAttribute(a); }
  load() { for (const e of this.els) e?.load(); }
}

/* durée d'un enregistrement ; null si le fichier est illisible ou ne la donne pas */
async function dureeMedia(x) {
  const u = x.media && await mediaURL(x).catch(() => null); if (!u) return null;
  return new Promise(res => {
    const a = document.createElement('audio'); a.preload = 'metadata'; const fin = v => { clearTimeout(t); a.removeAttribute('src'); res(v); };
    const t = setTimeout(() => fin(null), 8000);
    a.onloadedmetadata = () => fin(isFinite(a.duration) ? a.duration : null); a.onerror = () => fin(null); a.src = u;
  });
}
/* fin de la transcription, quand l'enregistrement manque : dernier instant connu */
const finTexte = d => { let t = d.transcript?.fin || 0; for (const m of d.text.matchAll(/[\[(]((?:\d{1,2}:)?\d{1,2}:\d{2})[\])]/g)) t = Math.max(t, tsToSec(m[1]) + 1); if (d.temps?.length) t = Math.max(t, d.temps[d.temps.length - 1][1] + 1); return t; };
async function partiesDe(d) { return multi(d) ? d.parties.map(p => ({ ...p })) : [{ ...(d.media ? { media: d.media } : {}), ...(d.path ? { path: d.path } : {}), debut: 0, duree: Math.max(await dureeMedia(d) || 0, finTexte(d)), pos: 0 }]; }

/* horodatages d'une source décalés de n secondes. Seuls ceux entre crochets ou parenthèses : « à 14:30 » dans la parole n'en est pas un. */
function decalerTemps(d, n) {
  const L = [...d.text.matchAll(/([\[(])((?:\d{1,2}:)?\d{1,2}:\d{2})([\])])/g)].reverse();
  motsEnLot(d, () => { for (const m of L) { const s = tsToSec(m[2]) + n, v = m[2].split(':').length === 3 || s >= 3600 ? fmtTs(s) : fmtT(s).padStart(5, '0'); if (v !== m[2]) applyTextEdit(d, m.index + 1, m.index + 1 + m[2].length, v, false); } });
  const W = motsDe(d); if (W.length) motsPoser(d, W.map(w => ({ ...w, t0: w.t0 + n, t1: w.t1 + n })));
  if (d.temps) d.temps = d.temps.map(([o, t]) => [o, Math.round((t + n) * 100) / 100]);
}
const joignable = d => d.kind !== 'pdf' && !d.pageStarts && !d.tr;
/* met la source b à la suite de a : textes bout à bout, minutage continu, tout ce qui est ancré dans b suit */
async function joindre(a, b, o = {}) {
  const A = await partiesDe(a), B = await partiesDe(b);
  const der = A[A.length - 1], base = Math.ceil(der.debut + (der.duree || 0));
  if (!o.muet) { pushUndo([a.id, b.id], true); backup('avant-reunion'); }
  // les libellés donnés par la machine (« Voix 1 », « Locuteur 1 ») recommencent à chaque fichier : rien ne dit que c'est la même personne
  const labels = d => paras(d).map(p => speakerLabelOf(d.text.slice(p.start, p.end))?.label), dans = new Set(labels(a)), neuf = l => `${l} (partie ${A.length + 1})`;
  const gen = new Set(labels(b).filter(l => l && /^(?:Voix|Locuteur) \d+$/.test(l) && dans.has(l)));
  if (gen.size) {
    const connu = b.speakers || {}; b.speakers = Object.fromEntries(Object.entries(connu).map(([l, s]) => [gen.has(l) ? neuf(l) : l, s]));
    for (const l of gen) b.speakers[neuf(l)] ||= { role: 'enquete', caseId: '', pseudonym: '' };
    a.speakers ||= {}; for (const l of gen) a.speakers[l] ||= { role: 'enquete', caseId: '', pseudonym: '' };      // une seule intervention dans une partie : le libellé compte quand même
    motsEnLot(b, () => { for (const p of [...paras(b)].reverse()) { const l = speakerLabelOf(b.text.slice(p.start, p.end)); if (l && gen.has(l.label)) applyTextEdit(b, p.start, p.start + l.label.length, neuf(l.label), false); } });
  }
  if (base) decalerTemps(b, base);
  const off = a.text.length + 1, np = paras(a).length;
  for (const k of ['refs', 'caseLinks', 'restricted', 'xends']) for (const r of P[k] || []) if (r.docId === b.id) { r.docId = a.id; if (r.start != null) { r.start += off; r.end += off; } }
  for (const m of P.memos || []) for (const l of m.links || []) if (l.id === b.id) { l.id = a.id; if (l.t === 'pos') { l.start += off; l.end += off; } }
  for (const f of P.folders || []) f.docIds = f.docIds.filter(x => x !== b.id);
  const cells = P.framework?.cells || {}; for (const [k, v] of Object.entries(cells)) if (v && k.startsWith(b.id + '|')) { const c = a.id + k.slice(b.id.length); if (!(cells[c] || '').includes(v)) cells[c] = cells[c] ? cells[c] + '\n' + v : v; }
  a.marks = [...(a.marks || []), ...(b.marks || []).map(m => ({ ...m, s: m.s + off, e: m.e + off }))];
  a.ptypes = { ...(a.ptypes || {}), ...Object.fromEntries(Object.entries(b.ptypes || {}).map(([i, t]) => [+i + np, t])) };
  const heures = [...motsDe(a), ...motsDe(b).map(w => ({ ...w, s: w.s + off, e: w.e + off }))];
  a.text += '\n' + b.text; resetDocCaches(a); motsPoser(a, heures);
  if (a.temps || b.temps) a.temps = [...(a.temps || []), ...(b.temps || []).map(([o2, t]) => [o2 + off, t])];
  for (const k of ['douteux', 'props']) if (a[k] || b[k]) a[k] = [...(a[k] || []), ...(b[k] || []).map(x => ({ ...x, s: x.s + off, e: x.e + off }))];
  a.parties = [...A, ...B.map(p => ({ ...p, debut: p.debut + base, pos: p.pos + off }))];
  a.media = a.parties.find(p => p.media)?.media; if (!a.media) delete a.media;
  for (const x of P.attributes) if (!a.attrs[x.id] && b.attrs?.[x.id]) a.attrs[x.id] = b.attrs[x.id];
  a.caseIds = [...new Set([...(a.caseIds || []), ...(b.caseIds || [])])]; if (b.memo) a.memo = [a.memo, b.memo].filter(Boolean).join('\n\n');
  if (b.transcript) a.transcript = a.transcript ? { ...a.transcript, segments: (a.transcript.segments || 0) + (b.transcript.segments || 0), ...(a.transcript.perdu || b.transcript.perdu ? { perdu: (a.transcript.perdu || 0) + (b.transcript.perdu || 0) } : {}), timed: a.transcript.timed || b.transcript.timed, ...(a.transcript.relue && b.transcript.relue ? {} : a.transcript.relue !== undefined || b.transcript.relue !== undefined ? { relue: false } : {}) } : { ...b.transcript };
  // la confidentialité la plus stricte des deux l'emporte
  const rang = ['normal', 'pseudo', 'nocite']; if (rang.indexOf(b.privacy) > rang.indexOf(a.privacy)) { a.privacy = b.privacy; a.pseudonym = a.pseudonym || b.pseudonym; } if (b.aiExclude) a.aiExclude = true;
  a.speakers = detectSpeakers(a, { ...(b.speakers || {}), ...(a.speakers || {}) });
  P.documents = P.documents.filter(x => x !== b); if (UI.docId === b.id) UI.docId = a.id; if (UI.docId2 === b.id || UI.docId2 === UI.docId) UI.docId2 = null; if (UI.insp?.id === b.id) UI.insp = { type: 'doc', id: a.id };
  log(`Sources réunies : « ${b.name} » mise à la suite de « ${a.name} » (partie ${a.parties.length}${base ? `, à partir de ${fmtTs(base)}` : ''})`); touch();
}
/* enregistrement ajouté à la suite, sans texte : la transcription couvre déjà tout l'entretien */
async function ajouterPartie(d, file) {
  const L = await partiesDe(d), der = L[L.length - 1], dur = !multi(d) && d.media ? await dureeMedia(d) : null; if (dur) der.duree = dur;
  const debut = Math.ceil(der.debut + (der.duree || 0)), x = { id: d.id + '~' + uid(), name: d.name };
  await attachMedia(x, file); const duree = await dureeMedia(x) || 0;
  pushUndo([d.id]); const t = d.temps?.find(y => y[1] >= debut - 1)?.[0] ?? [...d.text.matchAll(/[\[(]((?:\d{1,2}:)?\d{1,2}:\d{2})[\])]/g)].find(m => tsToSec(m[1]) >= debut - 1)?.index;
  d.parties = [...L, { media: x.media, debut, duree, pos: t == null ? d.text.length : paras(d)[paraIndexAt(d, t)].start }]; d.media ||= x.media; touch();
}

/* ---------- affichage ---------- */
const partieNom = p => p.media?.name || p.path?.split('/').pop() || 'sans enregistrement';
function partiesMarques(d) { const m = new Map(); if (multi(d)) d.parties.forEach((p, k) => { if (k && p.pos < d.text.length) m.set(paraIndexAt(d, p.pos), `<div class="partmark"><b>Partie ${k + 1}</b><span>${esc(partieNom(p))}${p.duree ? ' · ' + fmtDur(p.duree) : ''}</span></div>`); }); return m; }
/* coupures sur la barre de lecture */
function partiesRail(d) { if (!multi(d)) return ''; const T = partiesTotal(d); return T ? d.parties.slice(1).map(p => `<i class="mb-cut" style="left:${(p.debut / T * 100).toFixed(3)}%"></i>`).join('') : ''; }
function partiesFiche(d) {
  return `<ol class="partl">${d.parties.map((p, k) => `<li><span class="pk">${k + 1}</span><span class="pf" title="${esc(partieNom(p))}">${esc(partieNom(p))}</span><span class="pd">${p.duree ? fmtDur(p.duree) : ''}</span>${p.media ? '' : `<label class="btn sm">Associer…<input type="file" data-part="${k}" accept="audio/*,video/*" hidden></label>`}</li>`).join('')}</ol>`;
}
/* réunir deux sources déjà importées */
const SUITE = /^(.*?\d)(?:[ _.-]?([a-h])|[ _]*[(_][ _]*(\d{1,2})\)?|[ _.-]+(?:partie|part|pt)[ _.-]*(\d{1,2}|[a-h]))$/i, SUITE2 = /^(.*?)[ _.-]+()()(?:partie|part|pt)[ _.-]*(\d{1,2}|[a-h])$/i;
/* « entretien-07a », « Entretien 07_2 », « Entretien 07 (2) », « Mme X partie 2 » → base et rang. « Entretien 07 » seul n'est pas une partie. */
function nomSuite(n) {
  const m = SUITE.exec(n) || SUITE2.exec(n); if (!m) return null; const r = m[2] || m[3] || m[4]; if (m[3] && /\d{4}[-_.]\d{1,2}$/.test(m[1])) return null;      // 2026_12_21 est une date
  return { base: m[1].trim(), rang: /\d/.test(r) ? +r : r.toLowerCase().charCodeAt(0) - 96 };
}
/* suites reconnues dans une liste de noms : [[indices…]…], chacune commence à 1 (ou a) et se suit */
function groupesSuite(noms) {
  const g = new Map(); noms.forEach((n, i) => { const x = nomSuite(n.replace(/\.[^.\/]+$/, '')); if (!x) return; const k = norm(x.base) + '|' + n.split('.').pop().toLowerCase(); if (!g.has(k)) g.set(k, []); g.get(k).push([x.rang, i]); });
  return [...g.values()].map(L => L.sort((a, b) => a[0] - b[0])).filter(L => L.length > 1 && L.every(([r], k) => r === k + 1)).map(L => L.map(x => x[1]));
}
const nomEntretien = n => nomSuite(n)?.base.replace(/[ _.,;:(\[-]+$/, '') || n;
function reunirDialogue(d) {
  if (trBloque(d)) return;
  const L = P.documents.filter(x => x !== d && joignable(x)).sort((a, b) => collator.compare(a.name, b.name)), s = nomSuite(d.name);
  if (!joignable(d) || !L.length) { toast(joignable(d) ? 'Il faut au moins deux sources de texte dans le projet' : 'Un PDF ne peut pas être réuni avec une autre source'); return; }
  const pre = s && L.find(x => { const y = nomSuite(x.name); return y && norm(y.base) === norm(s.base) && y.rang === s.rang + 1; });
  openModal(`Mettre à la suite de « ${d.name} »`, `
    <p>Un même entretien enregistré en plusieurs fois devient une seule source. Les horodatages continuent, et les codages, cas et mémos suivent.</p>
    <div class="ilist reul" role="radiogroup" aria-label="Source à mettre à la suite">${L.map(x => `<label class="chk"><input type="radio" name="reu" value="${x.id}"${x === pre ? ' checked' : ''}>${esc(x.name)}${x.media ? ' <span class="muted">· avec enregistrement</span>' : ''}</label>`).join('')}</div>
    <div class="btnrow"><button class="btn primary" id="reuOk"${pre ? '' : ' disabled'}>Réunir</button><button class="btn ghost" data-mclose>Annuler</button></div>`, m => {
    m.addEventListener('change', () => { $('#reuOk', m).disabled = !$('[name=reu]:checked', m); });
    $('#reuOk', m).onclick = async e => {
      const b = docById($('[name=reu]:checked', m).value); e.currentTarget.disabled = true; const nom = b.name;
      try { await joindre(d, b); closeModal(); openDoc(d.id); toastUndo(`« ${nom} » est maintenant la partie ${d.parties.length} de « ${d.name} »`); } catch (err) { console.error(err); toast('Impossible de réunir ces sources : ' + err.message, 'err'); }
    };
  });
}
/* l'enregistrement d'une partie qui n'en avait pas ; sa place sur le minutage ne change pas (elle a été réglée sur sa transcription) */
async function associerPartie(d, k, file) {
  const x = { id: d.id + '~' + uid(), name: d.name }; await attachMedia(x, file); const dur = await dureeMedia(x);
  pushUndo([d.id]); d.parties = d.parties.map((p, i) => i === k ? { ...p, media: x.media, duree: i + 1 === d.parties.length && dur ? dur : p.duree } : p); d.media = d.parties.find(p => p.media)?.media; touch();
}
