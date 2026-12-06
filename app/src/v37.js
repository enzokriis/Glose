/* =====================================================================
   Glose 3.6 — assistance locale.
   Un petit modèle de « sens » (plongements multilingues) tourne sur l'ordinateur : il ne décide jamais rien,
   il met en avant. Codes proposés dans la fenêtre de codage, passages semblables, recherche par le sens,
   passages à revoir. Tout est calculé localement ; l'index (des nombres, pas du texte) est rangé dans le
   dossier du projet, sous-dossier caché « .glose-ia ».
   ===================================================================== */

const IA = { rev: 0, negRev: 0, phase: 'off', etat: {}, dim: 768, id: 'ia-2', busy: false, pid: null, gen: 0, sample: null, sampleN: 0, neg: new Map(), ok: new Set(), err: 0, done: 0, todo: 0 };
const iaAvail = () => !!(NATIVE && NATIVE.ia);
const iaPref = () => { try { return localStorage.getItem('glose:ia'); } catch { return null; } };
const iaOn = () => iaAvail() && iaPref() === 'on';
const iaReady = () => iaOn() && IA.phase === 'pret' && !!P;
const iaMarges = () => localStorage.getItem('glose:iaMarges') === '1';
const SPARK = '<svg class="spark" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2.5l1.9 5.6 5.6 1.9-5.6 1.9L12 17.5l-1.9-5.6L4.5 10l5.6-1.9z"/><path d="M18.5 15l.8 2.2 2.2.8-2.2.8-.8 2.2-.8-2.2-2.2-.8 2.2-.8z" opacity=".7"/></svg>';

/* ---------- magasin de vecteurs : entiers sur 8 bits, une échelle par vecteur ---------- */
const VS = { n: 0, cap: 0, q: new Int8Array(0), s: new Float32Array(0), slot: new Map() };
function vsGrow(need) {
  if (need <= VS.cap) return; const cap = Math.max(need, VS.cap * 2, 4096), d = IA.dim;
  const q = new Int8Array(cap * d); q.set(VS.q); const s = new Float32Array(cap); s.set(VS.s); VS.q = q; VS.s = s; VS.cap = cap;
}
function vsPut(h, q, s, k) { let i = VS.slot.get(h); if (i === undefined) { vsGrow(VS.n + 1); i = VS.n++; VS.slot.set(h, i); } const d = IA.dim; VS.q.set(q.subarray(k * d, (k + 1) * d), i * d); VS.s[i] = s[k]; return i; }
function vsDot(i, j) { const d = IA.dim, q = VS.q; let a = i * d, b = j * d, t = 0; for (let x = 0; x < d; x++) t += q[a + x] * q[b + x]; return t * VS.s[i] * VS.s[j]; }
function iaHash(t) {
  let h1 = 0x811c9dc5, h2 = 0x9747b28c ^ t.length;
  for (let i = 0; i < t.length; i++) { const c = t.charCodeAt(i); h1 = Math.imul(h1 ^ c, 16777619); h2 = Math.imul(h2 ^ c, 0x5bd1e995); h2 ^= h2 >>> 15; }
  return (h1 >>> 0).toString(16).padStart(8, '0') + (h2 >>> 0).toString(16).padStart(8, '0');
}
const iaNorm = t => String(t || '').replace(/\s+/g, ' ').trim().slice(0, 2000);

/* ---------- découpage : un paragraphe (sans le nom du locuteur), les longs en fenêtres de phrases ---------- */
const IAC = new Map();
function iaChunks(d) {
  const c = IAC.get(d.id); if (c && c.text === d.text) return c.chunks;
  const out = []; const ps = paras(d), turns = speakerTurns(d);
  ps.forEach((p, i) => {
    const tr = turns[i]; let s0 = tr && tr.labelEnd > 0 ? Math.max(p.start, tr.labelEnd) : p.start;
    const body = d.text.slice(s0, p.end); if (body.replace(/\s/g, '').length < 25) return;
    if (p.end - s0 <= 1000) { out.push({ s: s0, e: p.end, p: i, h: iaHash(iaNorm(body)) }); return; }
    const re = /[.!?…»]+\s+/g; let a = s0, last = s0, m;
    while ((m = re.exec(body))) { const end = s0 + m.index + m[0].length; if (end - a > 850 && last > a) { out.push({ s: a, e: last, p: i }); a = last; } last = end; }
    if (p.end > a) out.push({ s: a, e: p.end, p: i });
    for (const o of out) if (!o.h) o.h = iaHash(iaNorm(d.text.slice(o.s, o.e)));
  });
  IAC.set(d.id, { text: d.text, chunks: out }); return out;
}
const IAR = new Map();
function iaRefH(r) { const c = IAR.get(r.id); if (c && c.s === r.start && c.e === r.end && c.d === r.docId) return c.h; const d = docById(r.docId); if (!d) return null; const h = iaHash(iaNorm(d.text.slice(r.start, r.end))); IAR.set(r.id, { s: r.start, e: r.end, d: r.docId, h }); return h; }
const iaRefSlot = r => { const h = iaRefH(r); return h ? VS.slot.get(h) : undefined; };
const liveRefs = () => P.refs.filter(r => !r.orphan && codeById(r.codeId) && docById(r.docId));

/* ---------- calcul (dans le moteur, hors de l'interface) ---------- */
async function iaEmbedTexts(texts) { const r = await NATIVE.ia.embed(texts); if (r.dim) IA.dim = r.dim; return r; }
async function iaVec(text) {
  const t = iaNorm(text); const h = iaHash(t); let i = VS.slot.get(h);
  if (i === undefined) { const r = await iaEmbedTexts([t]); i = vsPut(h, r.q, r.s, 0); }
  return { i, h };
}
const IAQ = { refsOk: '', docOk: new Map() };
function iaNeeded(limit) {
  const want = []; const seen = new Set();
  const add = (h, t, kind, docId) => { if (want.length >= limit || seen.has(h) || VS.slot.has(h)) return; seen.add(h); want.push({ h, t, kind, docId }); };
  const sig = iaRefsSig() + ':' + P.codes.map(c => (c.memo || '').length + c.name).join('|');
  if (IAQ.refsOk !== sig) {
    for (const c of P.codes) { const t = iaNorm(iaDefText(c)); if (t) add(iaHash(t), t, 'ref'); }
    for (const r of liveRefs()) { const h = iaRefH(r); if (h) add(h, iaNorm(docById(r.docId).text.slice(r.start, r.end)), 'ref'); if (want.length >= limit) return want; }
    if (!want.length) IAQ.refsOk = sig;
  }
  const order = [...P.documents].sort((a, b) => (b.id === UI.docId) - (a.id === UI.docId) || (b.id === UI.docId2) - (a.id === UI.docId2));
  for (const d of order) {
    if (IAQ.docOk.get(d.id) === d.text) continue; const n0 = want.length;
    for (const c of iaChunks(d)) { add(c.h, iaNorm(d.text.slice(c.s, c.e)), 'chunk', d.id); if (want.length >= limit) return want; }
    if (want.length === n0) IAQ.docOk.set(d.id, d.text);
  }
  return want;
}
function iaCounts() { let n = 0, t = 0; for (const d of P.documents) for (const c of iaChunks(d)) { t++; if (VS.slot.has(c.h)) n++; } IA.done = n; IA.todo = t; return { n, t }; }
async function iaPump() {
  if (IA.busy || !iaReady()) return; IA.busy = true; const pid = P.id, gen = IA.gen;
  try {
    for (;;) {
      if (!iaReady() || !P || P.id !== pid || gen !== IA.gen) break;
      const batch = iaNeeded(12); if (!batch.length) break;
      let r; try { r = await iaEmbedTexts(batch.map(b => b.t)); } catch (e) { IA.err++; if (IA.err > 3) { console.warn('assistance locale', e); break; } await new Promise(z => setTimeout(z, 1500)); continue; }
      if (!P || P.id !== pid || gen !== IA.gen) break;
      batch.forEach((b, k) => { vsPut(b.h, r.q, r.s, k); IAF.dirty.add(b.kind === 'ref' ? 'passages' : b.docId); });
      IA.sample = null; iaSaveSoon();
      await new Promise(z => (window.requestIdleCallback ? requestIdleCallback(z, { timeout: 300 }) : setTimeout(z, 30)));
    }
  } finally { IA.busy = false; }
  if (iaReady()) { iaCounts(); iaUpdateStatus(); iaWarm(); if (iaMarges() && UI.view === 'code') iaMarginSoon(); }
}
const iaPumpSoon = debounce(() => iaPump(), 1200);

/* ---------- index rangé dans le projet (.glose-ia) ---------- */
const IAF = { dirty: new Set() };
async function iaFolder(create) { if (FS.mode !== 'fs' || !FS.dir) return null; try { return await FS.dir.getDirectoryHandle('.glose-ia', { create }); } catch { return null; } }
function iaPack(hs) {
  const d = IA.dim; const idb = new TextEncoder().encode(IA.id); const list = hs.filter(h => VS.slot.has(h));
  const hdr = 16 + idb.length + 4; const out = new Uint8Array(hdr + list.length * (12 + d)); const dv = new DataView(out.buffer);
  out.set([71, 76, 73, 65]); dv.setUint32(4, 1, true); dv.setUint32(8, d, true); dv.setUint32(12, idb.length, true); out.set(idb, 16); dv.setUint32(16 + idb.length, list.length, true);
  let o = hdr; const q8 = new Uint8Array(VS.q.buffer, VS.q.byteOffset, VS.q.byteLength);
  for (const h of list) { const i = VS.slot.get(h); dv.setUint32(o, parseInt(h.slice(0, 8), 16), true); dv.setUint32(o + 4, parseInt(h.slice(8), 16), true); dv.setFloat32(o + 8, VS.s[i], true); out.set(q8.subarray(i * d, (i + 1) * d), o + 12); o += 12 + d; }
  return out;
}
function iaUnpack(buf) {
  const u8 = new Uint8Array(buf); const dv = new DataView(buf);
  if (u8.length < 20 || u8[0] !== 71 || u8[1] !== 76 || u8[2] !== 73 || u8[3] !== 65 || dv.getUint32(4, true) !== 1) return 0;
  const d = dv.getUint32(8, true), L = dv.getUint32(12, true); const id = new TextDecoder().decode(u8.subarray(16, 16 + L));
  if (id !== IA.id || d !== IA.dim) return 0;
  let o = 16 + L; const n = dv.getUint32(o, true); o += 4; const q = new Int8Array(buf); const s1 = new Float32Array(1);
  for (let k = 0; k < n && o + 12 + d <= u8.length; k++) {
    const h = dv.getUint32(o, true).toString(16).padStart(8, '0') + dv.getUint32(o + 4, true).toString(16).padStart(8, '0'); s1[0] = dv.getFloat32(o + 8, true);
    vsPut(h, q.subarray(o + 12, o + 12 + d), s1, 0); o += 12 + d;
  }
  return n;
}
async function iaLoad() {
  const dir = await iaFolder(false); if (!dir) return;
  const pid = P?.id;
  try {
    for await (const [name, h] of dir.entries()) {
      if (P?.id !== pid) return;
      if (name.endsWith('.bin')) { try { iaUnpack(await (await h.getFile()).arrayBuffer()); } catch { } }
      if (name === 'apprentissage.json') { try { const o = JSON.parse(await (await h.getFile()).text()); IA.neg = new Map(Object.entries(o.neg || {}).map(([k, v]) => [k, new Set(v)])); IA.ok = new Set(o.ok || []); } catch { } }
    }
  } catch { }
}
async function iaSave() {
  if (!P || !IAF.dirty.size) return; const dir = await iaFolder(true); if (!dir) { IAF.dirty.clear(); return; }
  const todo = [...IAF.dirty]; IAF.dirty.clear();
  for (const k of todo) {
    try {
      if (k === 'passages') {
        const hs = new Set(liveRefs().map(iaRefH)); for (const s of IA.neg.values()) for (const h of s) hs.add(h); for (const c of P.codes) hs.add(iaHash(iaNorm(iaDefText(c))));
        await writeFile(dir, 'passages.bin', new Blob([iaPack([...hs].filter(Boolean))]));
      } else if (k === 'apprentissage') {
        await writeFile(dir, 'apprentissage.json', JSON.stringify({ neg: Object.fromEntries([...IA.neg].map(([c, s]) => [c, [...s].slice(-300)])), ok: [...IA.ok] }));
      } else { const d = docById(k); if (d) await writeFile(dir, `source-${d.id}.bin`, new Blob([iaPack(iaChunks(d).map(c => c.h))])); }
    } catch (e) { console.warn('index', e); }
  }
}
const iaSaveSoon = debounce(() => iaSave(), 8000);
async function iaPrune() {
  const dir = await iaFolder(false); if (!dir) return; const ids = new Set(P.documents.map(d => d.id));
  try { for await (const [name] of dir.entries()) { const m = name.match(/^source-(.+)\.bin$/); if (m && !ids.has(m[1])) await dir.removeEntry(name).catch(() => { }); } } catch { }
}

/* ---------- le modèle de décision ----------
   Calibré sur un corpus d'essai (8 thèmes, 64 extraits d'entretiens, 30 passages neutres) : vecteurs « centrés » sur la moyenne du corpus (ce qui est
   commun à tout le corpus ne compte plus), prototype de chaque code = ses passages + sa définition (son nom suffit
   au début) − ce que vous avez écarté, plus une part lexicale (les mots propres au code). Chaque score est ramené à
   ce qui est ordinaire pour ce code dans ce corpus : seule une proposition nettement au-dessus, et nettement devant
   la suivante, est montrée (à l'essai : une proposition pour un passage sur deux, juste 19 fois sur 20 ; sinon rien). */
const Z_SUG = 1.8, M_SUG = 0.8, Z_SIM = 2.4, LEXW_IA = 0.5;
const IAX = { mean: null, mm: 0, meanN: -1, vm: new Float32Array(0), vmN: 0, protos: null, protoKey: '', tv: new Map(), df: null, dfKey: '', dfN: 1 };
function iaAllChunks() { const out = []; for (const d of P.documents) for (const c of iaChunks(d)) { const i = VS.slot.get(c.h); if (i !== undefined) out.push({ d, c, i }); } return out; }
function iaChunkSlots() { const out = []; for (const d of P.documents) for (const c of iaChunks(d)) { const i = VS.slot.get(c.h); if (i !== undefined) out.push(i); } return out; }
function iaMean() {
  const nChunks = IA.done; if (IAX.mean && Math.abs(nChunks - IAX.meanN) <= Math.max(20, IAX.meanN * 0.03)) return IAX.mean;
  const d = IA.dim, m = new Float32Array(d); const sl = iaChunkSlots(); if (!sl.length) { IAX.mean = m; IAX.mm = 0; IAX.meanN = 0; return m; }
  for (const i of sl) { const s = VS.s[i], o = i * d; for (let x = 0; x < d; x++) m[x] += VS.q[o + x] * s; }
  let mm = 0; for (let x = 0; x < d; x++) { m[x] /= sl.length; mm += m[x] * m[x]; }
  IAX.mean = m; IAX.mm = mm; IAX.meanN = nChunks; IAX.vmN = 0; IAX.protoKey = ''; return m;
}
function dotVF(i, F) { const d = IA.dim, q = VS.q, o = i * d; let t = 0; for (let x = 0; x < d; x++) t += q[o + x] * F[x]; return t * VS.s[i]; }
function iaVm(i) {
  const m = iaMean(); if (IAX.vm.length < VS.cap) { const a = new Float32Array(VS.cap).fill(NaN); a.set(IAX.vm.subarray(0, Math.min(IAX.vm.length, VS.cap))); IAX.vm = a; }
  if (IAX.vmN === 0) { IAX.vm.fill(NaN); IAX.vmN = 1; }
  let v = IAX.vm[i]; if (v !== v) { v = IAX.vm[i] = dotVF(i, m); } return v;
}
const iaCn = i => Math.sqrt(Math.max(1e-6, 1 - 2 * iaVm(i) + IAX.mm));
function ccos(i, j) { return (vsDot(i, j) - iaVm(i) - iaVm(j) + IAX.mm) / (iaCn(i) * iaCn(j)); }
function cvecAdd(acc, i, w) { const d = IA.dim, m = iaMean(), s = VS.s[i] * w / iaCn(i), o = i * d, ww = w / iaCn(i); for (let x = 0; x < d; x++) acc[x] += VS.q[o + x] * s - m[x] * ww; }
function protoCos(i, P) { return (dotVF(i, P.v) - P.vm) / iaCn(i); }
/* part lexicale : mots (radicaux) propres à un passage, pondérés par leur rareté dans le corpus */
const IA_STOP = new Set([...STOP_FR, ...'alors aussi avoir avait avez avons cela comme dans donc elle elles encore enfin entre etre fait faire faut meme moins nous vous peut plus puis quand quelque sans sont tout toute tous tres voila vraiment chose choses effectivement justement parce etait avaient pense crois disais dire dit bien beaucoup assez autre autres depuis apres avant jamais toujours ainsi cette celui celle ceux leur leurs notre votre quoi dont deja oui voir faisait cest quil quelle'.split(' ')]);
const iaStem = w => w.replace(/(ements?|ations?|euses?|eurs?|ables?|iques?|ismes?|istes?|ites?|es|s|e)$/, '');
function iaToks(t) { const out = []; for (const w of norm(t).replace(/[’']/g, ' ').match(/[a-z]{4,}/g) || []) { if (IA_STOP.has(w)) continue; const st = iaStem(w); if (st.length >= 3) out.push(st); } return out; }
function iaDocDf(d) { const c = IAC.get(d.id); if (!c) return null; if (!c.df) { const m = new Map(); for (const x of c.chunks) for (const w of new Set(iaToks(d.text.slice(x.s, x.e)))) m.set(w, (m.get(w) || 0) + 1); c.df = m; } return c.df; }
function iaDfReady() {
  // fréquences des mots par source, préparées pendant les temps morts (voir iaWarm) ; les petites sources au besoin
  const have = P.documents.filter(d => IAC.get(d.id)?.df).length; const key = P.documents.length + ':' + IA.done + ':' + have;
  if (IAX.dfKey === key && IAX.df) return IAX.df;
  const df = new Map(); let n = 0;
  for (const d of P.documents) { const c = IAC.get(d.id); if (!c) continue; const m = c.df || (d.text.length < 200000 ? iaDocDf(d) : null); if (m) { for (const [w, k] of m) df.set(w, (df.get(w) || 0) + k); n += c.chunks.length; } }
  IAX.df = df; IAX.dfN = Math.max(1, n); IAX.dfKey = key; IAX.tv.clear(); return df;
}
function iaWarm() {
  if (!iaReady()) return; const pid = P.id; const todo = P.documents.filter(d => !IAC.get(d.id)?.df);
  const step = dl => { if (!P || P.id !== pid) return; while (todo.length && (!dl || dl.timeRemaining() > 6)) { const d = todo.shift(); iaChunks(d); iaDocDf(d); } if (todo.length) idle(step); else { try { iaProtos(); } catch { } } };
  const idle = f => (window.requestIdleCallback ? requestIdleCallback(f, { timeout: 3000 }) : setTimeout(() => f(null), 100));
  idle(step);
}
function iaTv(h, text) {
  let v = IAX.tv.get(h); if (v) return v; const df = IAX.df || new Map(); const N = IAX.dfN;
  v = new Map(); for (const w of iaToks(text)) v.set(w, (v.get(w) || 0) + Math.log((N + 1) / ((df.get(w) || 0) + 1)));
  let n = 0; for (const a of v.values()) n += a * a; n = Math.sqrt(n) || 1; for (const [k, a] of v) v.set(k, a / n);
  if (IAX.tv.size > 60000) IAX.tv.clear(); IAX.tv.set(h, v); return v;
}
function lexSim(tv, bag) { if (!bag || !bag.n) return 0; let s = 0; for (const [w, a] of tv) { const b = bag.m.get(w); if (b) s += a * b; } return s / bag.n; }
const iaDefText = c => [c.name, c.memo, c.incl].filter(Boolean).join(' : ').slice(0, 1200);
function iaRefsSig() { let h = P.refs.length; for (const r of P.refs) { if (r.orphan) continue; h = (Math.imul(h, 31) + r.start * 7 + r.end + r.codeId.length + (r.codeId.charCodeAt(r.codeId.length - 1) || 0)) | 0; } return h; }
/* prototypes des codes (mis en cache tant que rien ne change) */
function iaProtos() {
  const fk = IA.rev + ':' + IA.done + ':' + VS.n + ':' + IAX.dfKey + ':' + IAX.meanN + ':' + IA.negRev; if (IAX.protos && IAX.fastKey === fk) return IAX.protos;
  iaMean(); iaDfReady();
  let negN = 0; for (const s of IA.neg.values()) negN += s.size;
  const defKey = P.codes.map(c => iaHash(iaNorm(iaDefText(c)))).join('');
  let ready = 0; for (const r of P.refs) if (!r.orphan && iaRefSlot(r) !== undefined) ready++; for (const c of P.codes) if (VS.slot.has(iaHash(iaNorm(iaDefText(c))))) ready++;
  const key = iaRefsSig() + ':' + IAX.meanN + ':' + negN + ':' + iaHash(defKey) + ':' + ready + ':' + (IAX.dfKey || '');
  if (IAX.protoKey === key && IAX.protos) { IAX.fastKey = IA.rev + ':' + IA.done + ':' + VS.n + ':' + IAX.dfKey + ':' + IAX.meanN + ':' + IA.negRev; return IAX.protos; }
  const d = IA.dim; const M = new Map(); const tvOf = new Map();
  const groups = new Map(); for (const r of liveRefs()) { const j = iaRefSlot(r); if (j === undefined) continue; if (!groups.has(r.codeId)) groups.set(r.codeId, []); groups.get(r.codeId).push(r); }
  for (const c of P.codes) {
    const refs = groups.get(c.id) || []; const dh = iaHash(iaNorm(iaDefText(c))); const dj = VS.slot.get(dh);
    if (!refs.length && dj === undefined) continue;
    const S = new Float32Array(d); for (const r of refs) cvecAdd(S, iaRefSlot(r), 1);
    const acc = Float32Array.from(S); if (dj !== undefined) cvecAdd(acc, dj, Math.max(1, refs.length / 3));
    for (const h of IA.neg.get(c.id) || []) { const j = VS.slot.get(h); if (j !== undefined) cvecAdd(acc, j, -0.35); }
    let n = 0; for (let x = 0; x < d; x++) n += acc[x] * acc[x]; n = Math.sqrt(n) || 1; const v = new Float32Array(d); for (let x = 0; x < d; x++) v[x] = acc[x] / n;
    let vm = 0; const m = IAX.mean; for (let x = 0; x < d; x++) vm += m[x] * v[x];
    const bag = new Map(); const addTv = tv => { for (const [w, a] of tv) bag.set(w, (bag.get(w) || 0) + a); };
    for (const r of refs) { const h = iaRefH(r); const t = docById(r.docId).text.slice(r.start, r.end); addTv(iaTv(h, t)); }
    addTv(iaTv('def:' + dh, iaDefText(c)));
    let bn = 0; for (const a of bag.values()) bn += a * a;
    M.set(c.id, { id: c.id, v, vm, S, n: refs.length, refs, bag: { m: bag, n: Math.sqrt(bn) || 1 }, mu: 0, sd: 1 });
  }
  // ce qui est ordinaire pour chaque code dans ce corpus
  const all = iaAllChunks(); const k = Math.min(240, all.length); const pk = []; for (let t = 0; t < k; t++) pk.push(all[Math.floor((t + 0.5) * all.length / k)]);
  const pick = pk.map(x => x.i); const ptv = pk.map(x => iaTv(x.c.h, x.d.text.slice(x.c.s, x.c.e)));
  for (const P0 of M.values()) {
    if (pick.length < 12) { P0.mu = 0.1; P0.sd = 0.1; continue; }
    // l'ordinaire du code se mesure hors de ses propres passages
    let a = 0, b = 0, n = 0; pick.forEach((i, t) => { const x0 = pk[t]; if (P0.refs.some(r => r.docId === x0.d.id && r.start < x0.c.e && r.end > x0.c.s)) return; const x = protoCos(i, P0) + LEXW_IA * lexSim(ptv[t], P0.bag); a += x; b += x * x; n++; });
    if (n < 8) { P0.mu = 0.1; P0.sd = 0.1; continue; }
    P0.mu = a / n; P0.sd = Math.max(0.02, Math.sqrt(Math.max(0, b / n - P0.mu * P0.mu)));
  }
  IAX.protos = M; IAX.protoKey = key; IAX.fastKey = IA.rev + ':' + IA.done + ':' + VS.n + ':' + IAX.dfKey + ':' + IAX.meanN + ':' + IA.negRev; return M;
}
/* score d'un passage (vecteur i, texte t) pour chaque code, ramené à l'ordinaire du code */
function iaScores(i, h, text, { skip, loo } = {}) {
  const M = iaProtos(); const tv = iaTv(h, text); const out = [];
  for (const P0 of M.values()) {
    if (skip?.has(P0.id)) continue;
    let pc = protoCos(i, P0);
    if (loo && loo.codeId === P0.id && P0.n > 1) { // sans le passage lui-même
      const d = IA.dim; const S2 = Float32Array.from(P0.S); cvecAdd(S2, i, -1); let nn = 0; for (let x = 0; x < d; x++) nn += S2[x] * S2[x]; nn = Math.sqrt(nn) || 1;
      const pv = new Float32Array(d); let vm = 0; for (let x = 0; x < d; x++) { pv[x] = S2[x] / nn; vm += IAX.mean[x] * pv[x]; } pc = protoCos(i, { v: pv, vm });
    }
    const s = pc + LEXW_IA * lexSim(tv, P0.bag); out.push({ id: P0.id, s, z: (s - P0.mu) / P0.sd });
  }
  return out.sort((a, b) => b.z - a.z);
}
function iaNearestRef(i, codeId) { let best = null, bs = -9; for (const r of (iaProtos().get(codeId)?.refs || [])) { const j = iaRefSlot(r); if (j === undefined || j === i) continue; const x = ccos(i, j); if (x > bs) { bs = x; best = r; } } return best; }
function negClose(codeId, i) { const s = IA.neg.get(codeId); if (!s) return false; for (const h of s) { const j = VS.slot.get(h); if (j !== undefined && ccos(i, j) >= 0.9) return true; } return false; }
const famOf = id => new Set([id, ...descendants(id), ...P.codes.filter(o => descendants(o.id).includes(id)).map(o => o.id)]);
/* la décision : un code nettement au-dessus de l'ordinaire et nettement devant les autres ; un second seulement s'il est lui aussi très net */
function iaDecide(sc, i) {
  const best = sc[0]; if (!best || best.z < Z_SUG) return [];
  const fam = famOf(best.id); const rival = sc.find(x => !fam.has(x.id));
  if (rival && best.z - rival.z < M_SUG) return [];
  if (negClose(best.id, i)) return [];
  const out = [best]; const second = sc.find(x => x !== best && !fam.has(x.id) && x.z >= Z_SUG + 0.6 && !negClose(x.id, i)); if (second) out.push(second);
  return out;
}
function iaBase(v, sim = ccos) {
  const sl = iaChunkSlots(); const k = Math.min(300, sl.length); if (k < 20) return { mu: sim === ccos ? 0 : 0.8, sd: 0.1 };
  let a = 0, b = 0; for (let t = 0; t < k; t++) { const j = sl[Math.floor((t + 0.5) * sl.length / k)]; const x = sim(v, j); a += x; b += x * x; }
  const mu = a / k; return { mu, sd: Math.max(0.02, Math.sqrt(Math.max(0, b / k - mu * mu))) };
}
function iaSugFor(docId, start, end, i, h) {
  const d = docById(docId); const text = d.text.slice(start, end);
  const here = P.refs.filter(r => r.docId === docId && !r.orphan && Math.min(r.end, end) - Math.max(r.start, start) > 0.6 * (end - start));
  const sc = iaScores(i, h, text, { skip: new Set(here.map(r => r.codeId)) });
  return { sug: iaDecide(sc, i).map(x => ({ t: 'code', id: x.id, why: iaNearestRef(i, x.id), z: x.z })), best: sc[0] || null };
}
async function iaPopSuggest() {
  const st = popState; if (!st || !iaReady()) return;
  try {
    const d = docById(st.docId); const { i, h } = await iaVec(d.text.slice(st.start, st.end));
    if (popState !== st) return;
    const res = iaSugFor(st.docId, st.start, st.end, i, h); let sug = res.sug;
    if (!sug.length && st.end - st.start >= 40 && (!res.best || res.best.z < 1)) { const name = iaNameFor(d.text.slice(st.start, st.end)); if (name && !P.codes.some(c => norm(c.name) === norm(name))) sug = [{ t: 'new', name, sim: iaSimilarTo(i, { except: { docId: st.docId, start: st.start, end: st.end }, uncoded: true, max: 30, z: Z_SIM }) }]; }
    st.sug = sug; st.selH = h; st.selV = i;
    if (popState === st && sug.length && popState.mode === 'code' && !($('#popq')?.value || '').trim()) { if (!st._moved) popState.hi = sug.length; renderPopList(); }
  } catch (e) { console.warn('assistance locale', e); }
}
{ const ocp = openCodePopover; openCodePopover = function (sel, mode = 'code') { const r = ocp.apply(this, arguments); if (iaReady()) iaPopSuggest(); return r; }; }
{
  const rpl = renderPopList;
  renderPopList = function () {
    rpl.apply(this, arguments);
    const st = popState; const list = $('#poplist'); if (!st || !list) return;
    const q = ($('#popq')?.value || '').trim(); const sug = st.sug || [];
    if (st.mode !== 'code' || q || !sug.length) { iaWhy(null); return; }
    const ids = new Set(sug.filter(s => s.t === 'code').map(s => s.id));
    $$('.pi[data-code]', list).forEach(el => { if (ids.has(el.dataset.code)) el.remove(); });
    const rows = sug.map(s => {
      if (s.t === 'code') { const c = codeById(s.id); if (!c) return ''; const path = c.parentId ? codePath(c.parentId) + ' › ' : ''; return `<div class="pi sug" data-code="${c.id}" data-sug="1"><i style="background:${c.color}"></i><span class="pp">${esc(path)}</span><span class="pn2">${esc(c.name)}</span><em class="sugl">${SPARK}proposé</em></div>`; }
      return `<div class="pi sug new" data-new="${esc(s.name)}" data-parent="" data-sug="1">＋ Nouveau code « ${esc(s.name)} » <em class="sugl">${SPARK}proposé</em></div>`;
    }).join('');
    list.insertAdjacentHTML('afterbegin', rows + '<div class="pisep"></div>');
    const items = $$('#poplist .pi[data-code], #poplist .pi[data-new]'); items.forEach(x => x.classList.remove('hi'));
    const hi = items[Math.min(st.hi, items.length - 1)]; if (hi) hi.classList.add('hi');
    iaWhy(hi?.dataset.sug ? hi : null);
    list.onmouseover = e => { const p = e.target.closest('.pi'); iaWhy(p?.dataset.sug ? p : ($$('#poplist .pi.hi')[0]?.dataset.sug ? $$('#poplist .pi.hi')[0] : null)); };
  };
}
function iaWhy(row) {
  let el = $('#pop .pop-why'); const st = popState;
  if (!row || !st) { if (el) el.remove(); return; }
  if (!el) { el = document.createElement('div'); el.className = 'pop-why'; $('#pop .pop-foot')?.before(el); }
  const s = (st.sug || []).find(x => (x.t === 'code' && x.id === row.dataset.code) || (x.t === 'new' && x.name === row.dataset.new)); if (!s) { el.remove(); return; }
  if (s.t === 'code' && s.why) { const d = docById(s.why.docId); const t = iaNorm(d.text.slice(s.why.start, s.why.end)); el.innerHTML = `${SPARK}<span>Proche de « ${esc(t.length > 150 ? t.slice(0, 150) + '…' : t)} » <b>${esc(d.name)}, § ${paraIndexAt(d, s.why.start) + 1}</b></span>`; }
  else if (s.t === 'new') el.innerHTML = `${SPARK}<span>Rien dans votre grille ne correspond vraiment.${s.sim?.length ? ` <b>${s.sim.length} passage${s.sim.length > 1 ? 's' : ''} semblable${s.sim.length > 1 ? 's' : ''}</b> ailleurs dans le corpus.` : ''}</span>`;
}
{
  const sm = setPopMode;
  setPopMode = function (mode) { const r = sm.apply(this, arguments); const q = $('#popq'); if (q) { const kd = q.onkeydown; q.onkeydown = e => { if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { if (popState) popState._moved = true; } kd && kd(e); }; } return r; };
}
{
  const pa = popAction;
  popAction = function (target) {
    const st = popState; const sug = st?.sug || [];
    const chosen = target?.dataset?.code || null; const isNew = target?.dataset?.new != null;
    const fromSug = !!target?.dataset?.sug; const newSug = isNew && fromSug ? sug.find(s => s.t === 'new') : null;
    const r = pa.apply(this, arguments);
    if (st && st.selH && (chosen || isNew)) {
      // ce qui a été proposé puis écarté pour un autre code : Glose s'en souviendra pour ce passage et ses semblables
      let n = 0; for (const s of sug) if (s.t === 'code' && s.id !== chosen) { if (!IA.neg.has(s.id)) IA.neg.set(s.id, new Set()); IA.neg.get(s.id).add(st.selH); n++; IA.negRev++; }
      if (n) { IAF.dirty.add('apprentissage'); IAF.dirty.add('passages'); iaSaveSoon(); }
    }
    if (newSug && newSug.sim?.length) {
      const code = P.codes.find(c => norm(c.name) === norm(newSug.name));
      if (code) setTimeout(() => toast(`${newSug.sim.length} passage${newSug.sim.length > 1 ? 's' : ''} semblable${newSug.sim.length > 1 ? 's' : ''} pourrai${newSug.sim.length > 1 ? 'ent' : 't'} relever de « ${code.name} »`, '', 9000, { label: 'Voir', run: () => iaShowSim({ title: `Passages semblables — à coder peut-être sous « ${code.name} »`, items: newSug.sim, codeId: code.id }) }), 350);
    }
    return r;
  };
}

/* nom proposé pour un nouveau code : le ou les mots les plus propres au passage, au regard du corpus */
function iaNameFor(text) {
  const df = iaDfReady(); const N = IAX.dfN;
  const spk = new Set(P.documents.flatMap(d => Object.keys(d.speakers || {})).flatMap(l => norm(l).split(/\s+/)));
  const VERB = /(?:er|ez|ait|aient|ais|ions|iez|erai|erait|eront|era|ir|it|é|ée|és|ées|ant)$/;
  const words = (text.match(/[\p{L}][\p{L}’'-]*/gu) || []).map(w => w.replace(/^[ldjmnstcq]['’]/i, ''));
  const sc = new Map();
  for (const w of words) { const n = norm(w); if (n.length < 5 || IA_STOP.has(n) || spk.has(n) || VERB.test(n)) continue; const st = iaStem(n); const f = df.get(st) || 0; if (f < 2) continue; const v = Math.log((N + 1) / (f + 1)); const o = sc.get(n); sc.set(n, { w, v, k: (o?.k || 0) + 1 }); }
  const ranked = [...sc.values()].map(x => ({ ...x, s: Math.min(x.k, 3) * x.v })).sort((a, b) => b.s - a.s); if (!ranked.length) return null;
  const top = ranked[0]; let name = top.w;
  const second = ranked.slice(1, 4).find(x => x.s >= top.s * 0.55);
  if (second) { const esc2 = x => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); const m = text.match(new RegExp(`(${esc2(top.w)}|${esc2(second.w)})(?:[\\s’'-]+[\\p{L}]{1,3}){0,2}[\\s’'-]+(${esc2(top.w)}|${esc2(second.w)})`, 'iu')); if (m && norm(m[1]) !== norm(m[2])) name = m[0].replace(/\s+/g, ' '); }
  name = name.trim(); return name ? name[0].toUpperCase() + name.slice(1) : null;
}

/* ---------- 2. passages semblables ---------- */
const IARX = { key: '', by: new Map() };
function iaRefsByDoc() { const k = P.refs.length + ':' + IA.rev + ':' + (P.refs[P.refs.length - 1]?.id || ''); if (IARX.key !== k) { const by = new Map(); for (const r of P.refs) { if (r.orphan) continue; if (!by.has(r.docId)) by.set(r.docId, []); by.get(r.docId).push(r); } IARX.key = k; IARX.by = by; } return IARX.by; }
function iaOverlapsRef(docId, s, e) { const l = iaRefsByDoc().get(docId); if (!l) return false; for (const r of l) if (r.start < e && r.end > s && Math.min(r.end, e) - Math.max(r.start, s) > 0.4 * (e - s)) return true; return false; }
function iaSimilarTo(v, { except, uncoded, max = 25, z = Z_SIM, docPred, raw } = {}) {
  const sim = raw ? vsDot : ccos; const { mu, sd } = iaBase(v, sim); const cut = mu + z * sd; const out = [];
  for (const d of P.documents) {
    if (docPred && !docPred(d)) continue;
    for (const c of iaChunks(d)) {
      const j = VS.slot.get(c.h); if (j === undefined || j === v) continue;
      const x = sim(v, j); if (x < cut) continue;
      if (except && except.docId === d.id && c.s < except.end && c.e > except.start) continue;
      if (uncoded && iaOverlapsRef(d.id, c.s, c.e)) continue;
      out.push({ docId: d.id, start: c.s, end: c.e, score: x, z: (x - mu) / sd, h: c.h });
    }
  }
  return out.sort((a, b) => b.score - a.score).slice(0, max);
}
async function iaSimilarFrom(docId, start, end) {
  const d = docById(docId); const { i } = await iaVec(d.text.slice(start, end));
  const items = iaSimilarTo(i, { except: { docId, start, end }, max: 15, z: 1.6 });
  const t = iaNorm(d.text.slice(start, end));
  iaShowSim({ title: `Passages semblables à « ${t.length > 90 ? t.slice(0, 90) + '…' : t} »`, items, from: { docId, start, end } });
}
const SIMV = { items: [], sel: new Set() };
function iaShowSim(o) { SIMV.items = o.items || []; SIMV.sel = new Set(); UI.insp = { type: 'sim', id: 'sim' + Date.now(), title: o.title, codeId: o.codeId || null }; showInspector(); renderInspector(); }
function iaCloseness(z) { return z >= 4 ? 'très proche' : z >= 3 ? 'proche' : 'apparenté'; }
function renderSimInspector(R) {
  const I = UI.insp; const it = SIMV.items; const c = I.codeId && codeById(I.codeId);
  R.innerHTML = `<div class="ihead"><span class="eyebrow">${SPARK} Passages semblables</span><h2 class="ititle">${esc(I.title || '')}</h2>
      <p class="muted small">${it.length ? `${it.length} passage${it.length > 1 ? 's' : ''}, du plus proche au moins proche. Un clic ouvre la source.` : 'Aucun passage vraiment semblable dans le corpus.'}</p></div>
    ${it.length ? `<div class="plbar"><label class="chk"><input type="checkbox" id="simAll"> Tout sélectionner</label><span class="grow"></span>
      ${c ? `<button class="btn sm primary" id="simCode">Coder sous « ${esc(c.name)} »</button>` : ''}<button class="btn sm${c ? '' : ' primary'}" id="simPick">${c ? 'Autre code…' : 'Coder sous…'}</button></div>
    <div class="reflist">${it.map((p, k) => { const codes = [...new Set(P.refs.filter(r => r.docId === p.docId && !r.orphan && r.start < p.end && r.end > p.start).map(r => r.codeId))].map(codeById).filter(Boolean);
      return `<div class="simrow"><input type="checkbox" data-simk="${k}" aria-label="Sélectionner">${passageCard(p, `<span class="simz">${iaCloseness(p.z)}</span>${codes.map(x => `<i class="cdot" style="background:${x.color}" title="déjà codé : ${esc(x.name)}"></i>`).join('')}`)}</div>`; }).join('')}</div>` : ''}`;
  const upd = () => { const n = SIMV.sel.size; const a = $('#simAll'); if (a) { a.checked = n && n === it.length; a.indeterminate = n > 0 && n < it.length; } for (const b of ['#simCode', '#simPick']) { const x = $(b); if (x) x.disabled = false; } };
  $$('[data-simk]', R).forEach(cb => cb.onchange = () => { cb.checked ? SIMV.sel.add(+cb.dataset.simk) : SIMV.sel.delete(+cb.dataset.simk); upd(); });
  const all = $('#simAll'); if (all) all.onchange = () => { SIMV.sel = all.checked ? new Set(it.map((_, k) => k)) : new Set(); $$('[data-simk]', R).forEach(cb => cb.checked = all.checked); upd(); };
  const go = codeId => { const ks = SIMV.sel.size ? [...SIMV.sel] : it.map((_, k) => k); pushUndo(); let n = 0; for (const k of ks) { const p = it[k]; if (addRef(p.docId, codeId, p.start, p.end, { noUndo: true })) n++; }
    log(`${n} passage(s) semblable(s) codé(s) sous « ${codePath(codeId)} »`); touch(); renderLeft(); if (UI.view === 'code') rerenderViewerKeep(); toastUndo(`${n} passage${n > 1 ? 's' : ''} codé${n > 1 ? 's' : ''} sous « ${codeById(codeId).name} »`);
    SIMV.items = it.filter((_, k) => !ks.includes(k)); SIMV.sel.clear(); renderInspector(); };
  const sc = $('#simCode'); if (sc) sc.onclick = () => go(c.id);
  const sp = $('#simPick'); if (sp) sp.onclick = async () => { const id = await pickCode(sp, { title: SIMV.sel.size ? `Coder ${SIMV.sel.size} passage(s) sous…` : `Coder ces ${it.length} passages sous…` }); if (id) go(id); };
  upd();
}
{ const r0 = renderInspector0; renderInspector0 = function () { if (UI.insp?.type === 'sim') return renderSimInspector($('#right')); return r0.apply(this, arguments); }; }
for (const k of Object.keys(VIEW_INSP)) VIEW_INSP[k].push('sim');

/* clic droit : « Passages semblables » sur une sélection ou un passage codé */
document.addEventListener('contextmenu', () => {
  if (!iaReady()) return;
  setTimeout(() => {
    const m = $('#ctxmenu'); if (!m || m.querySelector('[data-iasim]')) return;
    const sel = UI.view === 'code' ? currentSelectionOffsets(true) : null; const ref = !sel && UI.activeRef ? P.refs.find(r => r.id === UI.activeRef) : null;
    const tgt = sel ? { docId: sel.docId, start: sel.start, end: sel.end } : ref ? { docId: ref.docId, start: ref.start, end: ref.end } : null; if (!tgt || tgt.end - tgt.start < 15) return;
    const b = document.createElement('button'); b.className = 'ci'; b.dataset.iasim = '1'; b.setAttribute('role', 'menuitem');
    b.innerHTML = `<span class="cic">${SPARK}</span><span class="cil">Passages semblables</span>`;
    b.onclick = () => { closeCtx(); iaSimilarFrom(tgt.docId, tgt.start, tgt.end).catch(e => toast('Assistance locale : ' + e.message, 'err')); };
    const first = m.querySelector('.csep'); first ? m.insertBefore(b, first) : m.appendChild(b);
  }, 0);
}, true);

/* ---------- 3. inspecteur d'un code : ce qui pourrait en relever, ce qui est à revoir, ce qui se recoupe ---------- */
function iaCodeInsights(c) {
  const M = iaProtos(); const P0 = M.get(c.id); if (!P0 || P0.n < 2) return null;
  const fam = famOf(c.id);
  // passages non codés qui relèveraient de ce code : pré-tri par le prototype, puis décision complète
  const cand = [];
  for (const x of iaAllChunks()) { const pc = protoCos(x.i, P0); cand.push({ x, pc }); }
  cand.sort((a, b) => b.pc - a.pc);
  const maybe = []; let checked = 0;
  for (const { x } of cand) {
    if (maybe.length >= 30 || checked >= 120) break; if (iaOverlapsRef(x.d.id, x.c.s, x.c.e)) continue; checked++;
    const sc = iaScores(x.i, x.c.h, x.d.text.slice(x.c.s, x.c.e)); const dec = iaDecide(sc, x.i);
    const hit = dec.find(y => y.id === c.id); if (!hit) continue;
    maybe.push({ docId: x.d.id, start: x.c.s, end: x.c.e, score: hit.s, z: hit.z, h: x.c.h });
  }
  // passages codés qui ressemblent nettement davantage à un autre code
  const review = [];
  for (const r of P0.refs.slice(0, 150)) {
    if (IA.ok.has(r.id)) continue; const i = iaRefSlot(r); const h = iaRefH(r);
    const sc = iaScores(i, h, docById(r.docId).text.slice(r.start, r.end), { loo: { codeId: c.id } });
    const own = sc.find(x => x.id === c.id); const other = sc.find(x => !fam.has(x.id)); if (!own || !other) continue;
    if (other.z >= Z_SUG + 0.4 && other.z - own.z >= 1 && (iaRefsByDoc().get(r.docId) || []).every(x => !(x.codeId === other.id && x.start < r.end && x.end > r.start))) review.push({ r, other: other.id, gap: other.z - own.z });
  }
  review.sort((a, b) => b.gap - a.gap);
  // codes qui se recoupent : prototypes presque confondus
  let near = null; const d = IA.dim;
  for (const Q of M.values()) { if (fam.has(Q.id) || Q.n < 2) continue; let x = 0; for (let k = 0; k < d; k++) x += P0.v[k] * Q.v[k]; if (x >= 0.8 && (!near || x > near.x)) near = { id: Q.id, x }; }
  // cohérence : les passages du code se ressemblent-ils entre eux ?
  let coh = null;
  if (P0.n >= 6) { const sl = P0.refs.slice(0, 60).map(iaRefSlot); let a = 0, n = 0; for (let p = 0; p < sl.length; p++) for (let q = p + 1; q < sl.length; q++) { a += ccos(sl[p], sl[q]); n++; } coh = a / n; }
  return { maybe, review: review.slice(0, 6), near, coh };
}
{
  const rci = renderCodeInspector;
  renderCodeInspector = function (R, c) {
    const r = rci.apply(this, arguments);
    if (!c || !iaReady()) return r;
    const box = document.createElement('div'); box.className = 'isec iasec'; box.innerHTML = '';
    const anchor = [...$$('.isec', R)].find(s => /Passages/.test($('h4', s)?.textContent || '')); if (!anchor) return r;
    anchor.before(box);
    const cid = c.id, ver = P.refs.length + ':' + VS.n;
    setTimeout(() => {
      if (UI.insp?.type !== 'code' || UI.insp.id !== cid || !box.isConnected) return;
      const ins = iaCodeInsights(c); if (!ins) { box.remove(); return; }
      const parts = [];
      if (ins.maybe.length) parts.push(`<div class="iaq"><div class="iaqh"><b>Pourrait aussi en relever</b>${ins.maybe.length > 3 ? `<button class="lnk" id="iaMaybeAll">voir les ${ins.maybe.length}</button>` : ''}</div>
        ${ins.maybe.slice(0, 3).map((p, k) => `<div class="iaitem">${passageCard(p)}<div class="iaacts"><button class="btn sm" data-iacode="${k}">＋ Coder</button><button class="lnk" data-ianot="${k}" title="Glose ne proposera plus ce passage pour ce code">pas ça</button></div></div>`).join('')}</div>`);
      if (ins.review.length) parts.push(`<div class="iaq"><div class="iaqh"><b>À revoir</b><span class="muted small">plus proche${ins.review.length > 1 ? 's' : ''} d’un autre code</span></div>
        ${ins.review.slice(0, 3).map((x, k) => { const o = codeById(x.other); return `<div class="iaitem">${passageCard(x.r, `<span class="simz">plutôt <i class="cdot" style="background:${o.color}"></i>${esc(o.name)}</span>`)}<div class="iaacts"><button class="btn sm" data-iamove="${k}">Déplacer vers « ${esc(o.name)} »</button><button class="btn sm" data-iaadd="${k}">＋ Aussi</button><button class="lnk" data-iaok="${k}">c’est bien ça</button></div></div>`; }).join('')}</div>`);
      if (ins.near) { const o = codeById(ins.near.id); parts.push(`<div class="iaq iaone">${SPARK}<span>Se recoupe beaucoup avec <a class="lnk" data-iagoto="${o.id}"><i class="cdot" style="background:${o.color}"></i>${esc(o.name)}</a> : leurs passages se ressemblent. Préciser les critères, ou les fusionner ?</span></div>`); }
      if (ins.coh != null && ins.coh < 0.12) parts.push(`<div class="iaq iaone">${SPARK}<span>Les passages de ce code sont assez divers : un ou deux sous-codes rendraient peut-être la grille plus fine.</span></div>`);
      if (!parts.length) { box.remove(); return; }
      box.innerHTML = `<h4>${SPARK} Assistance</h4>${parts.join('')}`;
      applyFolds(R);
      $('#iaMaybeAll', box)?.addEventListener('click', () => iaShowSim({ title: `À coder peut-être sous « ${c.name} »`, items: ins.maybe, codeId: c.id }));
      $$('[data-iacode]', box).forEach(b => b.onclick = () => { const p = ins.maybe[+b.dataset.iacode]; if (addRef(p.docId, c.id, p.start, p.end)) { touch(); renderLeft(); if (UI.view === 'code') rerenderRange(p.docId, p.start, p.end); toastUndo(`Codé sous « ${c.name} »`); } renderInspector(); });
      $$('[data-ianot]', box).forEach(b => b.onclick = () => { const p = ins.maybe[+b.dataset.ianot]; if (!IA.neg.has(c.id)) IA.neg.set(c.id, new Set()); IA.neg.get(c.id).add(p.h); IA.negRev++; IAF.dirty.add('apprentissage'); IAF.dirty.add('passages'); iaSaveSoon(); renderInspector(); });
      $$('[data-iamove]', box).forEach(b => b.onclick = () => { const x = ins.review[+b.dataset.iamove]; pushUndo(); x.r.codeId = x.other; log(`Passage déplacé de « ${c.name} » vers « ${codeById(x.other).name} »`); touch(); renderLeft(); if (UI.view === 'code') rerenderRange(x.r.docId, x.r.start, x.r.end); toastUndo(`Déplacé vers « ${codeById(x.other).name} »`); renderInspector(); });
      $$('[data-iaadd]', box).forEach(b => b.onclick = () => { const x = ins.review[+b.dataset.iaadd]; if (addRef(x.r.docId, x.other, x.r.start, x.r.end)) { touch(); renderLeft(); if (UI.view === 'code') rerenderRange(x.r.docId, x.r.start, x.r.end); toastUndo(`Codé aussi sous « ${codeById(x.other).name} »`); } renderInspector(); });
      $$('[data-iaok]', box).forEach(b => b.onclick = () => { IA.ok.add(ins.review[+b.dataset.iaok].r.id); IAF.dirty.add('apprentissage'); iaSaveSoon(); renderInspector(); });
      $$('[data-iagoto]', box).forEach(a => a.onclick = () => { UI.codeId = a.dataset.iagoto; UI.insp = { type: 'code', id: a.dataset.iagoto }; renderLeft(); renderInspector(); });
    }, 30);
    return r;
  };
}

/* ---------- 4. recherche : proches par le sens ---------- */
{
  const rs = runSearch;
  runSearch = function () {
    const r = rs.apply(this, arguments); const S = UI.search;
    S.results = S.results.filter(x => !x.sem);
    const q = (S.q || '').trim();
    if (iaReady() && q.length >= 3 && !S.regex && !S.error) {
      const key = q + '|' + JSON.stringify(S.scope); S._semKey = key;
      iaVec(q).then(({ i }) => {
        if (S._semKey !== key || UI.view !== 'search') return;
        const dp = scopeDocPred(S.scope), pred = scopePred(S.scope);
        const exact = new Set(S.results.filter(x => !x.sem).map(x => x.docId + ':' + paraIndexAt(docById(x.docId), x.start)));
        const items = iaSimilarTo(i, { max: 40, z: 2.2, docPred: dp, raw: true }).filter(p => !exact.has(p.docId + ':' + paraIndexAt(docById(p.docId), p.start)) && (!pred || pred(p))).slice(0, 12);
        S.results = S.results.filter(x => !x.sem).concat(items.map(p => ({ docId: p.docId, start: p.start, end: p.end, on: false, sem: true, z: p.z })));
        renderSearch();
      }).catch(() => { });
    }
    return r;
  };
}

/* ---------- 5. marge : les paragraphes qui ressemblent à un code (option) ---------- */
const IAM = { key: '', marks: new Map() };
function iaMarginMarks(d) {
  const key = ''; iaProtos(); const key2 = d.id + ':' + IAX.protoKey + ':' + IA.done;
  if (IAM.key === key2) return IAM.marks; const marks = new Map();
  for (const c of iaChunks(d)) {
    const i = VS.slot.get(c.h); if (i === undefined || marks.has(c.p) || iaOverlapsRef(d.id, c.s, c.e)) continue;
    const dec = iaDecide(iaScores(i, c.h, d.text.slice(c.s, c.e)), i); if (dec.length) marks.set(c.p, { codeId: dec[0].id, s: c.s, e: c.e, h: c.h });
  }
  void key; IAM.key = key2; IAM.marks = marks; return marks;
}
function iaMarginPaint() {
  $$('.iadot').forEach(x => x.remove()); if (!iaReady() || !iaMarges() || UI.view !== 'code') return;
  for (const art of $$('article.docview[data-doc]')) {
    const d = docById(art.dataset.doc); if (!d) continue; const marks = iaMarginMarks(d);
    for (const [p, m] of marks) { const el = $(`.para[data-i="${p}"]`, art); const c = codeById(m.codeId); if (!el || !c) continue;
      const b = document.createElement('button'); b.className = 'iadot'; b.style.setProperty('--c', c.color); b.title = `Pourrait relever de « ${c.name} »`; b.setAttribute('aria-label', b.title);
      b.onclick = e => { e.stopPropagation(); selectOffsets(m.s, m.e, d.id); const rect = b.getBoundingClientRect(); openCodePopover({ docId: d.id, start: m.s, end: m.e, rect }); };
      el.appendChild(b); }
  }
}
const iaMarginSoon = debounce(iaMarginPaint, 400);
{ const rv = renderViewer; renderViewer = function () { const r = rv.apply(this, arguments); if (iaMarges() && iaReady()) iaMarginSoon(); return r; }; }

/* ---------- réglages, première question, état ---------- */
function iaFmtMo(b) { return Math.round((b || 0) / 1e6) + ' Mo'; }
function iaStatusText() {
  if (!iaAvail()) return 'Disponible dans l’application pour Mac et Windows.';
  if (!iaOn()) return 'Désactivée.';
  const e = IA.etat;
  if (e.phase === 'telechargement') return `Téléchargement du modèle : ${iaFmtMo(e.recu)} sur ${iaFmtMo(e.total)}…`;
  if (e.phase === 'erreur') return 'Problème : ' + (e.message || 'inconnu') + '. Glose réessaiera au prochain lancement.';
  if (e.phase === 'indisponible') return e.message || 'Cet ordinateur n’est pas pris en charge.';
  if (e.phase !== 'pret') return 'Préparation…';
  if (!P) return 'Prête.';
  iaCounts(); return IA.done >= IA.todo ? `Prête : les ${IA.todo} paragraphes du projet sont analysés.` : `Analyse du projet : ${IA.done} paragraphes sur ${IA.todo}. Les propositions s’affinent au fil de l’analyse.`;
}
function iaUpdateStatus() { const el = $('#stIaState'); if (el) el.textContent = iaStatusText(); }
async function iaSetPref(v) {
  localStorage.setItem('glose:ia', v);
  if (v === 'on') { iaBoot(); }
  else { IA.phase = 'off'; IA.gen++; $$('.iadot').forEach(x => x.remove()); NATIVE?.ia?.arreter().catch(() => { }); }
}
async function iaBoot() {
  if (!iaOn()) return;
  const e = await NATIVE.ia.etat().catch(() => null); if (e) IA.etat = e;
  if (IA.etat.phase !== 'pret') { IA.phase = 'telechargement'; const r = await NATIVE.ia.installer().catch(err => ({ phase: 'erreur', message: err.message })); IA.etat = r || IA.etat; }
  if (IA.etat.phase === 'pret' && iaOn()) { const first = IA.phase !== 'pret'; IA.phase = 'pret'; if (P) iaProjectStart(); if (first && IA._announce) { IA._announce = false; toast('Assistance locale prête : elle proposera, vous déciderez.', '', 5000); } }
  iaUpdateStatus();
}
async function iaProjectStart() {
  if (!iaReady()) return; IA.gen++; IA.err = 0; IA.neg = new Map(); IA.ok = new Set(); const pid = P.id;
  await iaLoad(); if (P?.id !== pid) return;
  iaPrune(); iaPump();
}
if (iaAvail()) {
  NATIVE.ia.onEtat(s => { IA.etat = s; iaUpdateStatus(); });
  on('open', () => { setTimeout(() => { if (iaOn()) { IA.phase === 'pret' ? iaProjectStart() : iaBoot(); } else if (iaPref() == null) iaAsk(); }, 600); });
  on('change', () => { IA.rev++; if (iaReady()) iaPumpSoon(); });
  on('close', () => { IA.gen++; iaSave(); VS.n = 0; VS.slot.clear(); IA.sample = null; IAC.clear(); IAR.clear(); IAM.key = ''; Object.assign(IAX, { mean: null, mm: 0, meanN: -1, vmN: 0, protos: null, protoKey: '', df: null, dfKey: '' }); IAX.tv.clear(); });
}
/* la seule question : au premier projet ouvert */
function iaAsk() {
  if (iaPref() != null || !P) return;
  if ($('#modal').style.display === 'flex') { setTimeout(iaAsk, 1500); return; }
  openModal('Une assistance qui reste sur votre ordinateur', `
    <div class="iaask">${SPARK.replace('class="spark"', 'class="spark big"')}
      <p>Glose peut désormais <b>vous proposer</b> le code qui correspond à un passage, retrouver les <b>passages semblables</b> dans tout le corpus, et chercher <b>par le sens</b>, pas seulement par les mots.</p>
      <p>Tout est calculé <b>sur cet ordinateur</b> par un modèle de langue (environ 210 Mo, téléchargé une fois) : aucun texte n’est envoyé, à personne. Rien n’est jamais codé sans vous.</p>
      <p class="muted small">Vous pourrez changer d’avis à tout moment dans les Réglages.</p>
      <div class="btnrow"><button class="btn primary" id="iaYes">Activer</button><button class="btn" id="iaNo">Pas maintenant</button></div></div>`, m => {
    $('#iaYes', m).onclick = () => { closeModal(); IA._announce = true; iaSetPref('on'); toast('Téléchargement du modèle en arrière-plan : vous pouvez continuer à travailler.', '', 5000); };
    $('#iaNo', m).onclick = () => { closeModal(); iaSetPref('off'); };
  }, () => { if (iaPref() == null) iaSetPref('off'); });
}
if (iaAvail() && iaOn()) setTimeout(() => { if (!P) iaBoot(); }, 1500);

/* ---------- Claude : recherche par le sens (vecteurs des seuls paragraphes que Claude peut lire) ---------- */
async function iaWriteBridge() {
  if (!iaReady() || typeof aiOn !== 'function' || !aiOn()) return;
  const ctx = aiContext(); const dir = await aiBridge(); const pid = P.id;
  const rows = []; const missing = [];
  for (const s of ctx.sources) {
    const d = docById(s.id); if (!d) continue; const ps = paras(d), turns = speakerTurns(d);
    ps.forEach((p, i) => {
      const tr = turns[i]; const s0 = tr && tr.labelEnd > 0 ? Math.max(p.start, tr.labelEnd) : p.start; const body = iaNorm(d.text.slice(s0, p.end)); if (body.length < 25) return;
      // le paragraphe tel que Claude le lit (pseudonymisé, passages non citables masqués) : si le texte diffère, on vectorise cette version-là
      const seen = iaNorm(aiSlice(d, s0, p.end)); const h = iaHash(seen === body ? body : seen); rows.push({ src: s.id, i, h }); if (!VS.slot.has(h)) missing.push({ h, t: seen });
    });
  }
  for (let k = 0; k < missing.length; k += 12) { const b = missing.slice(k, k + 12); const r = await iaEmbedTexts(b.map(x => x.t)); if (P?.id !== pid) return; b.forEach((x, j) => vsPut(x.h, r.q, r.s, j)); }
  const ok = rows.filter(x => VS.slot.has(x.h)); const d = IA.dim;
  const meta = new TextEncoder().encode(JSON.stringify({ format: 1, modele: IA.id, dim: d, projet: P.id, lignes: ok.map(x => [x.src, x.i + 1]) }));
  const out = new Uint8Array(8 + meta.length + ok.length * (4 + d)); const dv = new DataView(out.buffer);
  dv.setUint32(0, 0x53454e53, true); dv.setUint32(4, meta.length, true); out.set(meta, 8); let o = 8 + meta.length; const q8 = new Uint8Array(VS.q.buffer);
  for (const x of ok) { const i = VS.slot.get(x.h); dv.setFloat32(o, VS.s[i], true); out.set(q8.subarray(i * d, (i + 1) * d), o + 4); o += 4 + d; }
  await NATIVE.writeAtomic(pjoin(dir, 'sens.bin'), out);
}
const iaBridgeSoon = debounce(() => iaWriteBridge().catch(e => console.warn('sens', e)), 6000);
if (iaAvail()) { on('change', () => iaBridgeSoon()); on('open', () => setTimeout(iaBridgeSoon, 8000)); }
{ const pump = iaPump; iaPump = async function () { await pump.apply(this, arguments); if (iaReady() && IA.done >= IA.todo) iaBridgeSoon(); }; }
