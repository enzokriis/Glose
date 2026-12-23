/* Glose — © Enzo Jadot. Logiciel libre sous licence CeCILL v2.1 (voir LICENCE à la racine du dépôt). */
/* =====================================================================
   Glose 3.6 — assistance locale.
   Un petit modèle de « sens » (plongements multilingues) tourne sur l'ordinateur : il ne décide jamais rien,
   il met en avant. Codes proposés dans la fenêtre de codage, passages semblables, recherche par le sens,
   passages à revoir. Tout est calculé localement ; l'index (des nombres, pas du texte) est rangé dans le
   dossier du projet, sous-dossier caché « .glose-ia ».
   ===================================================================== */

const IA = { rev: 0, negRev: 0, phase: 'off', etat: {}, dim: 1024, id: 'ia-3', busy: false, pid: null, gen: 0, sample: null, sampleN: 0, neg: new Map(), ok: new Set(), err: 0, done: 0, todo: 0 };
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

/* ---------- découpage : un paragraphe (sans le nom du locuteur), les longs en fenêtres de phrases ----------
   Les titres, lignes de sommaire, fiches d'entretien (« • Durée : … »), appels de note et répliques de quelques mots
   ne sont pas analysés : ce ne sont pas des passages, et ils encombraient les résultats. */
function iaJunk(body) {
  const t = String(body || '').replace(/\s+/g, ' ').trim(); if (t.length < 40) return true;
  if (t.length < 160 && (/\.{3,}\s*\d+$/.test(t) || /\s\d{1,3}$/.test(t))) return true;
  if (t.length < 200 && (/^[•\-*–]\s*[\p{L}][\p{L}'’ ]{1,25}\s*:/u.test(t) || /^\[\d+\]/.test(t))) return true;
  const w = t.split(' ').length; if (w < 12 && !/[.?!»…:;)]$/.test(t)) return true;
  return false;
}
const IAC = new Map();
function iaChunks(d) {
  if (d.tr) return [];                                          // transcription en cours : analysée à la fin
  const c = IAC.get(d.id); if (c && c.text === d.text) return c.chunks;
  const out = []; const ps = paras(d), turns = speakerTurns(d);
  ps.forEach((p, i) => {
    const tr = turns[i]; let s0 = tr && tr.labelEnd > 0 ? Math.max(p.start, tr.labelEnd) : p.start;
    const ty = d.ptypes?.[i]; if (ty && (ty.startsWith('h') || ty === 'fn')) return;
    const body = d.text.slice(s0, p.end); if (iaJunk(body)) return;
    if (p.end - s0 <= 1000) { out.push({ s: s0, e: p.end, p: i, h: iaHash(iaNorm(body)) }); return; }
    const re = /[.!?…»]+\s+/g; let a = s0, last = s0, m;
    while ((m = re.exec(body))) { const end = s0 + m.index + m[0].length; if (end - a > 850 && last > a) { out.push({ s: a, e: last, p: i }); a = last; } last = end; }
    if (p.end > a) out.push({ s: a, e: p.end, p: i });
    for (const o of out) if (!o.h) o.h = iaHash(iaNorm(d.text.slice(o.s, o.e)));
  });
  IAC.set(d.id, { text: d.text, chunks: out }); return out;
}
/* le texte d'un passage tel que l'assistance le lit : sans les noms de locuteurs (« Enquêteur : »), qui rendaient
   artificiellement proches tous les passages d'un même interlocuteur */
function iaText(d, s, e) {
  const ps = paras(d), turns = speakerTurns(d); let out = '';
  for (let i = paraIndexAt(d, s); i >= 0 && i < ps.length && ps[i].start < e; i++) {
    const p = ps[i], tr = turns[i]; let a = Math.max(s, p.start); if (tr && tr.labelEnd > 0 && a < tr.labelEnd) a = Math.min(tr.labelEnd, p.end);
    const b = Math.min(e, p.end); if (b > a) out += (out ? '\n' : '') + d.text.slice(a, b);
  }
  return out.trim() ? out : d.text.slice(s, e);
}
const IAR = new Map();
function iaRefH(r) { const c = IAR.get(r.id); if (c && c.s === r.start && c.e === r.end && c.d === r.docId) return c.h; const d = docById(r.docId); if (!d) return null; const h = iaHash(iaNorm(iaText(d, r.start, r.end))); IAR.set(r.id, { s: r.start, e: r.end, d: r.docId, h }); return h; }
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
    for (const r of liveRefs()) { const h = iaRefH(r); if (h) add(h, iaNorm(iaText(docById(r.docId), r.start, r.end)), 'ref'); if (want.length >= limit) return want; }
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
/* pendant une transcription, l'analyse de fond attend : deux modèles en mémoire à la fois, c'est trop pour un ordinateur de 8 Go.
   Une recherche par le sens demandée par le chercheur, elle, passe toujours. */
const iaAttend = () => [...TR.taches.values()].some(t => TR_ACTIF.has(t.phase));
async function iaPump() {
  if (IA.busy || !iaReady() || iaAttend()) return; IA.busy = true; const pid = P.id, gen = IA.gen;
  try {
    for (;;) {
      if (!iaReady() || iaAttend() || !P || P.id !== pid || gen !== IA.gen) break;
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
      if (name === 'apprentissage.json') { try { const o = JSON.parse(await (await h.getFile()).text()); IA.neg = new Map(Object.entries(o.neg || {}).map(([k, v]) => [k, new Set(v)])); IA.ok = new Set(o.ok || []); IA.cal = Array.isArray(o.cal) ? o.cal : []; IA.echoNo = new Set(o.echoNo || []); IAP.calRev++; } catch { } }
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
        await writeFile(dir, 'apprentissage.json', JSON.stringify({ neg: Object.fromEntries([...IA.neg].map(([c, s]) => [c, [...s].slice(-300)])), ok: [...IA.ok], cal: (IA.cal || []).slice(-400), echoNo: [...(IA.echoNo || [])].slice(-1000) }));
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
   Évalué sur un vrai projet d'entretiens (22 codes, plus de 120 passages codés, chacun retiré puis reproposé) : un passage
   est comparé aux passages déjà codés (les deux plus proches de chaque code), au nom et à la définition du code, et aux mots
   propres à ces passages. Vecteurs « centrés » sur la moyenne du corpus : ce qui est commun à tout le corpus ne compte plus.
   Un code n'est mis en avant que s'il se détache nettement des autres (juste un peu plus de 8 fois sur 10 à l'essai) ;
   sinon, trois pistes (le bon code y figurait 3 fois sur 4), ou rien si le passage ne ressemble à rien de la grille. */
const W_NOM = 0.5, W_LEX = 0.6, K_NN = 2, M_FORT = 0.08, Z_SIM = 2.4;
const IAX = { mean: null, mm: 0, meanN: -1, vm: new Float32Array(0), vmN: 0, protos: null, protoKey: '', fastKey: '', tv: new Map(), df: null, dfKey: '', dfN: 1, floor: 0.25, floorFort: 0.3, floorExist: 0.32, floorKey: '' };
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
function tvDot(a, b) { if (a.size > b.size) [a, b] = [b, a]; let s = 0; for (const [w, x] of a) { const y = b.get(w); if (y) s += x * y; } return s; }
const iaDefText = c => [c.name, c.memo, c.incl].filter(Boolean).join(' : ').slice(0, 1200);
function iaRefsSig() { let h = P.refs.length; for (const r of P.refs) { if (r.orphan) continue; h = (Math.imul(h, 31) + r.start * 7 + r.end + r.codeId.length + (r.codeId.charCodeAt(r.codeId.length - 1) || 0)) | 0; } return h; }
/* ce que Glose sait de chaque code (mis en cache tant que rien ne change) : ses passages, sa définition, leur centre */
function iaProtos() {
  const fk = IA.rev + ':' + IA.done + ':' + VS.n + ':' + IAX.dfKey + ':' + IAX.meanN + ':' + IA.negRev; if (IAX.protos && IAX.fastKey === fk) return IAX.protos;
  iaMean(); iaDfReady();
  const defKey = P.codes.map(c => iaHash(iaNorm(iaDefText(c)))).join('');
  let ready = 0; for (const r of P.refs) if (!r.orphan && iaRefSlot(r) !== undefined) ready++; for (const c of P.codes) if (VS.slot.has(iaHash(iaNorm(iaDefText(c))))) ready++;
  const key = iaRefsSig() + ':' + IAX.meanN + ':' + iaHash(defKey) + ':' + ready + ':' + (IAX.dfKey || '');
  if (IAX.protoKey === key && IAX.protos) { IAX.fastKey = fk; return IAX.protos; }
  const d = IA.dim; const M = new Map();
  const groups = new Map(); for (const r of liveRefs()) { const j = iaRefSlot(r); if (j === undefined) continue; if (!groups.has(r.codeId)) groups.set(r.codeId, []); groups.get(r.codeId).push({ r, j }); }
  for (const c of P.codes) {
    const refs = groups.get(c.id) || []; const dh = iaHash(iaNorm(iaDefText(c))); const dj = VS.slot.get(dh);
    if (!refs.length && dj === undefined) continue;
    for (const x of refs) x.tv = iaTv(iaRefH(x.r), iaText(docById(x.r.docId), x.r.start, x.r.end));
    const acc = new Float32Array(d); for (const x of refs) cvecAdd(acc, x.j, 1); if (!refs.length) cvecAdd(acc, dj, 1);
    let n = 0; for (let k = 0; k < d; k++) n += acc[k] * acc[k]; n = Math.sqrt(n) || 1; const v = new Float32Array(d); for (let k = 0; k < d; k++) v[k] = acc[k] / n;
    let vm = 0; const m = IAX.mean; for (let k = 0; k < d; k++) vm += m[k] * v[k];
    M.set(c.id, { id: c.id, v, vm, n: refs.length, items: refs, refs: refs.map(x => x.r), def: dj });
  }
  IAX.protos = M; IAX.protoKey = key; IAX.fastKey = fk; return M;
}
/* score d'un passage (vecteur i, texte) pour chaque code ; « excl » : une plage à ne pas compter (le passage lui-même) */
function iaScores(i, h, text, { skip, excl } = {}) {
  const M = iaProtos(); const tv = iaTv(h, text); const out = [];
  for (const C of M.values()) {
    if (skip?.has(C.id)) continue;
    const nom = C.def !== undefined ? ccos(i, C.def) : 0;
    const sims = [], lx = [];
    for (const x of C.items) {
      if (x.j === i || (excl && x.r.docId === excl.docId && x.r.start < excl.end && x.r.end > excl.start)) continue;
      sims.push({ v: ccos(i, x.j), r: x.r }); lx.push(tvDot(tv, x.tv));
    }
    let s, near = null;
    if (sims.length) {
      sims.sort((a, b) => b.v - a.v); lx.sort((a, b) => b - a); const k = Math.min(K_NN, sims.length); let kn = 0; for (let t = 0; t < k; t++) kn += sims[t].v;
      s = kn / k + W_NOM * nom + W_LEX * (lx[0] + (lx[1] ?? lx[0])) / 2; near = sims[0].r;
    } else if (C.def !== undefined) s = 0.9 * nom; // un code sans passage : son nom et sa définition seuls (jamais mis en avant)
    else continue;
    if (negClose(C.id, i)) s -= 0.12;
    out.push({ id: C.id, s, near, n: sims.length });
  }
  return out.sort((a, b) => b.s - a.s);
}
function iaNearestRef(i, codeId) { let best = null, bs = -9; for (const x of (iaProtos().get(codeId)?.items || [])) { if (x.j === i) continue; const v = ccos(i, x.j); if (v > bs) { bs = v; best = x.r; } } return best; }
function negClose(codeId, i) { const s = IA.neg.get(codeId); if (!s) return false; for (const h of s) { const j = VS.slot.get(h); if (j !== undefined && ccos(i, j) >= 0.9) return true; } return false; }
const famOf = id => new Set([id, ...descendants(id), ...P.codes.filter(o => descendants(o.id).includes(id)).map(o => o.id)]);
/* en dessous de ce score, un passage ne ressemble à rien de la grille : le premier quart des meilleurs scores d'un échantillon
   du corpus ; pour mettre un code en avant, il faut en plus dépasser la médiane (les passages hors sujet restent sans proposition) */
function iaFloor() {
  const M = iaProtos(); if (IAX.floorKey === IAX.protoKey && IAX.floorKey) return IAX.floor;
  const all = iaAllChunks().filter(x => !iaOverlapsRef(x.d.id, x.c.s, x.c.e)); const k = Math.min(120, all.length); const best = [];
  for (let t = 0; t < k; t++) { const x = all[Math.floor((t + 0.5) * all.length / k)]; const sc = iaScores(x.i, x.c.h, x.d.text.slice(x.c.s, x.c.e)); if (sc[0]) best.push(sc[0].s); }
  best.sort((a, b) => a - b); const q = f => best[Math.floor(best.length * f)];
  IAX.floor = best.length >= 20 ? Math.min(0.45, Math.max(0.12, q(0.25))) : 0.25; IAX.floorFort = best.length >= 20 ? Math.min(0.5, Math.max(IAX.floor, q(0.5))) : 0.3;
  IAX.floorExist = best.length >= 20 ? Math.min(0.55, Math.max(IAX.floorFort, q(0.6))) : 0.32;
  IAX.floorKey = IAX.protoKey; void M; return IAX.floor;
}
function iaBase(v, sim = ccos) {
  const sl = iaChunkSlots(); const k = Math.min(300, sl.length); if (k < 20) return { mu: sim === ccos ? 0 : 0.5, sd: 0.1 };
  let a = 0, b = 0; for (let t = 0; t < k; t++) { const j = sl[Math.floor((t + 0.5) * sl.length / k)]; const x = sim(v, j); a += x; b += x * x; }
  const mu = a / k; return { mu, sd: Math.max(0.02, Math.sqrt(Math.max(0, b / k - mu * mu))) };
}
/* ---------- 3.9 : ce que Glose apprend de votre projet ----------
   Deux avis indépendants : les passages déjà codés les plus proches (iaScores) et un petit classifieur appris sur vos
   codages (régression « ridge » sur les plongements). Une confiance, calibrée sur vos propres choix — chaque passage
   codé relu sans lui-même, chaque proposition acceptée ou écartée —, décide : un code n'est mis en avant que si elle
   est très haute (mesuré sur un vrai projet : 9 fois sur 10 le code que le chercheur avait choisi). */
const IAP = { key: '', model: null, building: false, timer: 0, calRev: 0 };
const IA_LAMBDA = 1, IA_MAXROWS = 1200, IA_LOO = 320, P_FORT = 0.8, P_PISTE = 0.55, IA_FEATS = 7;
const iaYield = () => new Promise(r => setTimeout(r, 0));
function iaRows() {
  const byDoc = new Map();
  for (const r of liveRefs()) { const j = iaRefSlot(r); if (j === undefined) continue; if (!byDoc.has(r.docId)) byDoc.set(r.docId, []); byDoc.get(r.docId).push({ r, j }); }
  const rows = [];
  for (const list of byDoc.values()) {
    list.sort((a, b) => a.r.start - b.r.start); const mine = [];
    for (const x of list) {
      // un même extrait codé plusieurs fois : une seule ligne, avec tous ses codes
      const ov = mine.find(o => Math.min(o.end, x.r.end) - Math.max(o.start, x.r.start) > 0.5 * Math.min(o.end - o.start, x.r.end - x.r.start));
      if (ov) { ov.codes.add(x.r.codeId); continue; }
      const o = { docId: x.r.docId, start: x.r.start, end: x.r.end, j: x.j, r: x.r, codes: new Set([x.r.codeId]) }; mine.push(o); rows.push(o);
    }
  }
  if (rows.length <= IA_MAXROWS) return rows;
  const out = []; for (let t = 0; t < IA_MAXROWS; t++) out.push(rows[Math.floor(t * rows.length / IA_MAXROWS)]); return out;
}
/* les sept indices d'une décision : score combiné, avance sur le premier code d'une autre famille, les deux avis séparés,
   leur accord, le nombre d'exemples du code, l'avance du seul premier avis */
function iaFeat(base, probe, codes, skip) {
  let c = -1, bs = -1e9; const comb = new Float64Array(codes.length).fill(-1e9);
  for (let k = 0; k < codes.length; k++) { const b = base.get(codes[k]); if (!b || skip?.has(codes[k])) continue; comb[k] = b.s + probe[k]; if (comb[k] > bs) { bs = comb[k]; c = k; } }
  if (c < 0) return null; const fam = famOf(codes[c]);
  let rv = -1e9, bTop = -1, bTopS = -1e9, b2 = -1e9, pTop = -1, pTopS = -1e9;
  for (let k = 0; k < codes.length; k++) {
    if (comb[k] <= -1e9) continue; if (!fam.has(codes[k]) && comb[k] > rv) rv = comb[k];
    const b = base.get(codes[k]).s; if (b > bTopS) { b2 = bTopS; bTopS = b; bTop = k; } else if (b > b2) b2 = b;
    if (probe[k] > pTopS) { pTopS = probe[k]; pTop = k; }
  }
  const B = base.get(codes[c]); const agree = (bTop === c) + (pTop === c);
  return { k: c, id: codes[c], f: [comb[c], comb[c] - (rv > -1e9 ? rv : comb[c] - 1), B.s, probe[c], agree, Math.log1p(B.n || 0), bTop === c && b2 > -1e9 ? B.s - b2 : 0] };
}
function iaLogit(X, y, w8) {
  const m = IA_FEATS, n = X.length; const mu = new Array(m).fill(0), sd = new Array(m).fill(0);
  for (const x of X) for (let k = 0; k < m; k++) mu[k] += x[k] / n;
  for (const x of X) for (let k = 0; k < m; k++) sd[k] += (x[k] - mu[k]) ** 2 / n;
  for (let k = 0; k < m; k++) sd[k] = Math.sqrt(sd[k]) || 1;
  const Z = X.map(x => [...x.map((v, k) => (v - mu[k]) / sd[k]), 1]); const w = new Array(m + 1).fill(0);
  for (let it = 0; it < 60; it++) {
    const g = new Array(m + 1).fill(0), H = Array.from({ length: m + 1 }, () => new Array(m + 1).fill(0));
    for (let t = 0; t < n; t++) { const z = Z[t]; let a = 0; for (let k = 0; k <= m; k++) a += z[k] * w[k]; const p = 1 / (1 + Math.exp(-a)), ww = w8[t];
      for (let k = 0; k <= m; k++) { g[k] += ww * (p - y[t]) * z[k]; for (let l = 0; l <= m; l++) H[k][l] += ww * p * (1 - p) * z[k] * z[l]; } }
    for (let k = 0; k < m; k++) { g[k] += w[k]; H[k][k] += 1; } H[m][m] += 1e-6;
    // Newton : H δ = g (élimination de Gauss)
    const A = H.map((r, k) => [...r, g[k]]);
    for (let i = 0; i <= m; i++) { let piv = i; for (let r = i + 1; r <= m; r++) if (Math.abs(A[r][i]) > Math.abs(A[piv][i])) piv = r; [A[i], A[piv]] = [A[piv], A[i]];
      for (let r = 0; r <= m; r++) if (r !== i) { const f = A[r][i] / A[i][i]; for (let c = i; c <= m + 1; c++) A[r][c] -= f * A[i][c]; } }
    let ch = 0; for (let k = 0; k <= m; k++) { const dlt = A[k][m + 1] / A[k][k]; w[k] -= dlt; ch += Math.abs(dlt); } if (ch < 1e-6) break;
  }
  return f => { let a = w[m]; for (let k = 0; k < m; k++) a += w[k] * (f[k] - mu[k]) / sd[k]; return 1 / (1 + Math.exp(-a)); };
}
async function iaBuildModel(key) {
  const M = iaProtos(); iaFloor(); const d = IA.dim, m = iaMean(); const pid = P.id;
  const codes = [...M.keys()].filter(id => M.get(id).n > 0); const rows = iaRows(); const n = rows.length;
  if (n < 60 || codes.length < 2) return { key, cal: null, n };
  const X = new Float32Array(n * d);
  for (let t = 0; t < n; t++) { const j = rows[t].j, cn = iaCn(j), sc = VS.s[j], o = j * d; for (let x = 0; x < d; x++) X[t * d + x] = (VS.q[o + x] * sc - m[x]) / cn; }
  const G = new Float64Array(n * n); let tick = performance.now();
  const pause = async () => { if (performance.now() - tick > 25) { await iaYield(); tick = performance.now(); if (!P || P.id !== pid) throw new Error('projet fermé'); } };
  for (let a = 0; a < n; a++) { for (let b = 0; b <= a; b++) { let v = 0; const oa = a * d, ob = b * d; for (let x = 0; x < d; x++) v += X[oa + x] * X[ob + x]; G[a * n + b] = G[b * n + a] = v; } G[a * n + a] += IA_LAMBDA; await pause(); }
  for (let i = 0; i < n; i++) { for (let j = 0; j <= i; j++) { let v = G[i * n + j]; for (let k = 0; k < j; k++) v -= G[i * n + k] * G[j * n + k]; G[i * n + j] = i === j ? Math.sqrt(Math.max(v, 1e-9)) : v / G[j * n + j]; } await pause(); }
  const mc = codes.length, ci = new Map(codes.map((c, k) => [c, k]));
  const Y = new Float64Array(n * mc).fill(-1); rows.forEach((r, t) => { for (const c of r.codes) if (ci.has(c)) Y[t * mc + ci.get(c)] = 1; });
  const A = Float64Array.from(Y);
  for (let k = 0; k < mc; k++) {
    for (let i = 0; i < n; i++) { let v = A[i * mc + k]; for (let j = 0; j < i; j++) v -= G[i * n + j] * A[j * mc + k]; A[i * mc + k] = v / G[i * n + i]; }
    for (let i = n - 1; i >= 0; i--) { let v = A[i * mc + k]; for (let j = i + 1; j < n; j++) v -= G[j * n + i] * A[j * mc + k]; A[i * mc + k] = v / G[i * n + i]; }
    await pause();
  }
  const W = codes.map(() => new Float32Array(d));
  for (let t = 0; t < n; t++) { const o = t * d; for (let k = 0; k < mc; k++) { const a = A[t * mc + k]; if (!a) continue; const w = W[k]; for (let x = 0; x < d; x++) w[x] += a * X[o + x]; } }
  const mW = W.map(w => { let v = 0; for (let x = 0; x < d; x++) v += m[x] * w[x]; return v; });
  // chaque passage codé relu sans lui-même : ce qu'auraient dit les deux avis, et si c'était votre code
  const Xc = [], yc = [], wc = []; const step = Math.max(1, n / IA_LOO); const u = new Float64Array(n);
  for (let q = 0; q < n && Xc.length < IA_LOO; q += step) {
    const t = Math.floor(q), r = rows[t];
    u.fill(0); for (let i = t; i < n; i++) { let v = i === t ? 1 : 0; for (let j = t; j < i; j++) v -= G[i * n + j] * u[j]; u[i] = v / G[i * n + i]; }
    let gii = 0; for (let i = t; i < n; i++) gii += u[i] * u[i];
    const probe = new Float64Array(mc); for (let k = 0; k < mc; k++) probe[k] = Y[t * mc + k] - A[t * mc + k] / gii;
    const doc = docById(r.docId); const sc = iaScores(r.j, iaRefH(r.r), iaText(doc, r.start, r.end), { excl: r });
    const ft = iaFeat(new Map(sc.map(x => [x.id, x])), probe, codes); await pause(); if (!ft) continue;
    Xc.push(ft.f); yc.push(r.codes.has(ft.id) ? 1 : 0); wc.push(1);
  }
  const loo = Xc.length;
  for (const e of IA.cal || []) if (e.length === IA_FEATS + 1) { Xc.push(e.slice(0, IA_FEATS)); yc.push(e[IA_FEATS]); wc.push(2); }
  const pos = yc.filter(Boolean).length; if (pos < 10 || yc.length - pos < 10) return { key, cal: null, n, codes, ci, W, mW };
  const cal = iaLogit(Xc, yc, wc);
  // ce que vaut la mise en avant sur votre projet (passages relus sans eux-mêmes)
  let hi = 0, ok = 0, pi = 0, pok = 0; for (let t = 0; t < loo; t++) { const p = cal(Xc[t]); if (p >= P_FORT) { hi++; ok += yc[t]; } else if (p >= P_PISTE) { pi++; pok += yc[t]; } }
  return { key, cal, n, codes, ci, W, mW, stat: { loo, hi, ok, pi, pok } };
}
function iaModel() {
  if (!iaReady()) return null; const key = IAX.protoKey + ':' + IAP.calRev + ':' + IA.dim;
  if (IAP.key !== key && !IAP.building) {
    clearTimeout(IAP.timer);
    IAP.timer = setTimeout(async () => {
      if (IAP.building || !iaReady()) return; IAP.building = true; const k = IAX.protoKey + ':' + IAP.calRev + ':' + IA.dim;
      try { const md = await iaBuildModel(k); IAP.model = md; IAP.key = k; iaAfterModel(); } catch (e) { if (String(e?.message) !== 'projet fermé') console.warn('assistance locale', e); }
      finally { IAP.building = false; }
    }, IAP.model ? 2500 : 300);
  }
  return IAP.model && IAP.model.cal ? IAP.model : null;
}
let iaAfterModel = () => { IAM.key = ''; if (typeof iaMarginPaint === 'function') iaMarginPaint(); if (typeof iaUpdateStatus === 'function') iaUpdateStatus(); };
/* la décision pour un passage : le code (un seul) et son niveau — « fort » (mis en avant), « piste » (peut-être) ou rien */
function iaJudge(i, h, text, opt = {}) {
  const sc = iaScores(i, h, text, opt); iaFloor(); const top = sc[0] || null;
  if (!top || !top.n || top.s < IAX.floor) return { sc, best: top, level: null };
  const md = iaModel();
  if (!md) {
    // pas encore assez de codages pour apprendre : la règle prudente de la 3.8
    if (top.s < IAX.floorExist || negClose(top.id, i)) return { sc, best: top, level: null };
    const fam = famOf(top.id); const rival = sc.find(x => !fam.has(x.id));
    return { sc, best: top, level: top.s >= IAX.floorFort && (!rival || top.s - rival.s >= M_FORT) ? 'fort' : 'piste' };
  }
  const base = new Map(sc.filter(x => x.n).map(x => [x.id, x])); const cn = iaCn(i);
  const probe = md.codes.map((c, k) => (dotVF(i, md.W[k]) - md.mW[k]) / cn);
  const ft = iaFeat(base, probe, md.codes, opt.skip); if (!ft) return { sc, best: top, level: null };
  const best = base.get(ft.id); if (negClose(best.id, i)) return { sc, best, level: null };
  const p = md.cal(ft.f);
  return { sc, best, p, f: ft.f, level: p >= P_FORT ? 'fort' : p >= P_PISTE ? 'piste' : null };
}
/* une seule suggestion : le code de la grille qui convient, s'il y en a un (mis en avant s'il se détache nettement, sinon
   marqué « peut-être ») ; sinon rien du tout */
function iaSugFor(docId, start, end, i, h) {
  const d = docById(docId); const text = iaText(d, start, end);
  const here = P.refs.filter(r => r.docId === docId && !r.orphan && Math.min(r.end, end) - Math.max(r.start, start) > 0.6 * (end - start));
  const J = iaJudge(i, h, text, { skip: new Set(here.map(r => r.codeId)), excl: { docId, start, end } });
  if (!J.level) return { sug: [], best: J.best, sc: J.sc };
  return { sug: [{ t: 'code', id: J.best.id, why: J.best.near || iaNearestRef(i, J.best.id), s: J.best.s, fort: J.level === 'fort', f: J.f }], best: J.best, sc: J.sc };
}
async function iaPopSuggest() {
  const st = popState; if (!st || !iaReady()) return;
  try {
    const d = docById(st.docId); const { i, h } = await iaVec(iaText(d, st.start, st.end));
    if (popState !== st) return;
    // une seule mise en avant, ou rien : quand aucun code de la grille ne convient, la fenêtre reste telle quelle
    st.sug = iaSugFor(st.docId, st.start, st.end, i, h).sug; st.selH = h; st.selV = i;
    if (st.sug.length && popState.mode === 'code' && !($('#popq')?.value || '').trim()) { if (!st._moved) popState.hi = st.sug.length; renderPopList(); }
  } catch (e) { console.warn('assistance locale', e); }
}
{ const ocp = openCodePopover; openCodePopover = function (sel, mode = 'code') { const r = ocp.apply(this, arguments); if (iaReady()) iaPopSuggest(); return r; }; }
{
  const rpl = renderPopList;
  renderPopList = function () {
    rpl.apply(this, arguments);
    const st = popState; const list = $('#poplist'); if (!st || !list) return;
    const q = ($('#popq')?.value || '').trim(); const sug = st.sug || [];
    if (st.mode !== 'code' || q || !sug.length) { iaWhy(null, true); return; }
    const ids = new Set(sug.filter(s => s.t === 'code').map(s => s.id));
    $$('.pi[data-code]', list).forEach(el => { if (ids.has(el.dataset.code)) el.remove(); });
    const rows = sug.map(s => {
      if (s.t === 'code') { const c = codeById(s.id); if (!c) return ''; const path = c.parentId ? codePath(c.parentId) : ''; return `<div class="pi sug${s.fort ? '' : ' piste'}" data-code="${c.id}" data-sug="1" title="Tab pour l’appliquer"><i style="background:${c.color}"></i><span class="pp">${esc(path)}</span><span class="pn2">${esc(c.name)}</span><em class="sugl">${s.fort ? SPARK + 'proposé' : 'peut-être'}</em><kbd class="sugk">Tab</kbd></div>`; }
      return '';
    }).join('');
    list.insertAdjacentHTML('afterbegin', rows + '<div class="pisep"></div>');
    const items = $$('#poplist .pi[data-code], #poplist .pi[data-new]'); items.forEach(x => x.classList.remove('hi'));
    const hi = items[Math.min(st.hi, items.length - 1)]; if (hi) hi.classList.add('hi');
    iaWhy(hi?.dataset.sug ? hi : null);
    // le survol ne fait que changer le texte de l'encart, jamais la hauteur de la fenêtre : sinon, quand elle s'ouvre
    // au-dessus de la sélection, la liste se déplace sous la souris et la fenêtre « sursaute » en boucle
    list.onmouseover = e => { const p = e.target.closest('.pi'); iaWhy(p?.dataset.sug ? p : ($$('#poplist .pi.hi')[0]?.dataset.sug ? $$('#poplist .pi.hi')[0] : null)); };
  };
}
function iaWhy(row, off) {
  let el = $('#pop .pop-why'); const st = popState;
  // l'encart montre le passage qui justifie la proposition survolée, sinon celui de la première : il reste en place tant
  // qu'une proposition en a un, et sa hauteur est fixe (deux lignes)
  const withWhy = (st?.sug || []).filter(x => x.t === 'code' && x.why && docById(x.why.docId));
  const s = off || !st ? null : withWhy.find(x => x.id === row?.dataset.code) || withWhy[0];
  if (!s) { if (el) { el.remove(); placePop(); } return; }
  const neuf = !el; if (!el) { el = document.createElement('div'); el.className = 'pop-why'; $('#pop .pop-foot')?.before(el); }
  const k = s.id + '@' + s.why.docId + ':' + s.why.start; if (el.dataset.k === k) return; el.dataset.k = k;
  const d = docById(s.why.docId); const t = iaNorm(d.text.slice(s.why.start, s.why.end));
  el.innerHTML = `${SPARK}<span>${s.fort ? 'Proche de' : 'Peut-être : ressemble à'} <b>${esc(d.name)}, § ${paraIndexAt(d, s.why.start) + 1}</b> : « ${esc(t.length > 150 ? t.slice(0, 150) + '…' : t)} »</span>`;
  if (neuf) placePop();      // rouverte aussitôt à la même hauteur, la fenêtre ne déclenche pas le ResizeObserver et dépasserait en bas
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
    const r = pa.apply(this, arguments);
    if (st && st.selH && (chosen || isNew)) {
      // ce qui a été mis en avant puis écarté pour un autre code : Glose s'en souviendra pour ce passage et ses semblables
      let n = 0; for (const s of sug) if (s.t === 'code' && s.id !== chosen) { if (!IA.neg.has(s.id)) IA.neg.set(s.id, new Set()); IA.neg.get(s.id).add(st.selH); n++; IA.negRev++; }
      // … et chaque proposition, retenue ou non, affine la confiance de Glose pour ce projet
      for (const s of sug) if (s.t === 'code' && s.f) { IA.cal = [...(IA.cal || []), [...s.f.map(v => Math.round(v * 1e4) / 1e4), s.id === chosen ? 1 : 0]].slice(-400); IAP.calRev++; n++; }
      if (n) { IAF.dirty.add('apprentissage'); IAF.dirty.add('passages'); iaSaveSoon(); }
    }
    // un code créé à l'instant : les passages semblables non codés du corpus, à coder d'un coup si l'on veut
    if (isNew && st?.selV !== undefined) {
      const name = target.dataset.new; const sim = iaSimilarTo(st.selV, { except: { docId: st.docId, start: st.start, end: st.end }, uncoded: true, max: 30, z: Z_SIM });
      setTimeout(() => { const code = P.codes.find(c => norm(c.name) === norm(name)); if (code && sim.length) toast(`${sim.length} passage${sim.length > 1 ? 's' : ''} semblable${sim.length > 1 ? 's' : ''} pourrai${sim.length > 1 ? 'ent' : 't'} relever de « ${code.name} »`, '', 9000, { label: 'Voir', run: () => iaShowSim({ title: `Passages semblables — à coder peut-être sous « ${code.name} »`, items: sim, codeId: code.id }) }); }, 350);
    }
    return r;
  };
}

/* ---------- 2. passages semblables ---------- */
const IARX = { key: '', by: new Map() };
function iaRefsByDoc() { const k = P.refs.length + ':' + IA.rev + ':' + (P.refs[P.refs.length - 1]?.id || ''); if (IARX.key !== k) { const by = new Map(); for (const r of P.refs) { if (r.orphan) continue; if (!by.has(r.docId)) by.set(r.docId, []); by.get(r.docId).push(r); } IARX.key = k; IARX.by = by; } return IARX.by; }
function iaOverlapsRef(docId, s, e) { const l = iaRefsByDoc().get(docId); if (!l) return false; for (const r of l) if (r.start < e && r.end > s && Math.min(r.end, e) - Math.max(r.start, s) > 0.4 * (e - s)) return true; return false; }
function iaSimilarTo(v, { except, uncoded, max = 25, z = Z_SIM, docPred, raw, lex } = {}) {
  const sim = raw ? vsDot : ccos; const { mu, sd } = iaBase(v, sim); const cut = mu + z * sd; const out = [];
  for (const d of P.documents) {
    if (docPred && !docPred(d)) continue;
    for (const c of iaChunks(d)) {
      const j = VS.slot.get(c.h); if (j === undefined || j === v) continue;
      const x = sim(v, j); if (x < cut) continue;
      if (except && except.docId === d.id && c.s < except.end && c.e > except.start) continue;
      if (uncoded && iaOverlapsRef(d.id, c.s, c.e)) continue;
      // les mots partagés départagent les passages également proches par le sens
      const score = x + (lex ? 0.3 * tvDot(lex, iaTv(c.h, d.text.slice(c.s, c.e))) : 0);
      out.push({ docId: d.id, start: c.s, end: c.e, score, z: (x - mu) / sd, h: c.h });
    }
  }
  return out.sort((a, b) => b.score - a.score).slice(0, max);
}
async function iaSimilarFrom(docId, start, end) {
  const d = docById(docId); const tx = iaText(d, start, end); const { i, h } = await iaVec(tx);
  const items = iaSimilarTo(i, { except: { docId, start, end }, max: 15, z: 1.6, lex: iaTv(h, tx) });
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
    log(`${pl(n, 'passage(s) semblable(s) codé(s)')} sous « ${codePath(codeId)} »`); touch(); renderLeft(); if (UI.view === 'code') rerenderViewerKeep(); toastUndo(`${n} passage${n > 1 ? 's' : ''} codé${n > 1 ? 's' : ''} sous « ${codeById(codeId).name} »`);
    SIMV.items = it.filter((_, k) => !ks.includes(k)); SIMV.sel.clear(); renderInspector(); };
  const sc = $('#simCode'); if (sc) sc.onclick = () => go(c.id);
  const sp = $('#simPick'); if (sp) sp.onclick = async () => { const id = await pickCode(sp, { title: SIMV.sel.size ? `Coder ${pl(SIMV.sel.size, 'passage(s)')} sous…` : `Coder ces ${it.length} passages sous…` }); if (id) go(id); };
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
    const first = m.querySelector('.csep'); first ? m.insertBefore(b, first) : m.appendChild(b); placeCtx(m);
  }, 0);
}, true);

/* ---------- 3. inspecteur d'un code : ce qui pourrait en relever, ce qui est à revoir, ce qui se recoupe ---------- */
function iaCodeInsights(c) {
  const M = iaProtos(); const P0 = M.get(c.id); if (!P0 || P0.n < 2) return null;
  const fam = famOf(c.id);
  // passages non codés qui relèveraient de ce code : pré-tri par le centre du code, puis décision complète
  const cand = iaAllChunks().map(x => ({ x, pc: protoCos(x.i, P0) })).sort((a, b) => b.pc - a.pc);
  const maybe = []; let checked = 0;
  for (const { x } of cand) {
    if (maybe.length >= 30 || checked >= 150) break; if (iaOverlapsRef(x.d.id, x.c.s, x.c.e)) continue; checked++;
    const J = iaJudge(x.i, x.c.h, x.d.text.slice(x.c.s, x.c.e)); if (J.level !== 'fort' || J.best.id !== c.id) continue; const hit = J.best;
    maybe.push({ docId: x.d.id, start: x.c.s, end: x.c.e, score: hit.s, z: 3, h: x.c.h });
  }
  // passages codés qui ressemblent nettement davantage à un autre code (chacun comparé sans lui-même)
  const review = [];
  for (const r of P0.refs.slice(0, 150)) {
    if (IA.ok.has(r.id)) continue; const i = iaRefSlot(r); const h = iaRefH(r); if (i === undefined) continue;
    const sc = iaScores(i, h, iaText(docById(r.docId), r.start, r.end), { excl: r });
    const own = sc.find(x => x.id === c.id); const other = sc[0]; if (!own || !other || fam.has(other.id) || !other.n) continue;
    if (other.s - own.s >= 0.1 && (iaRefsByDoc().get(r.docId) || []).every(x => !(x.codeId === other.id && x.start < r.end && x.end > r.start))) review.push({ r, other: other.id, gap: other.s - own.s });
  }
  review.sort((a, b) => b.gap - a.gap);
  // codes qui se recoupent : prototypes presque confondus
  let near = null; const d = IA.dim;
  for (const Q of M.values()) { if (fam.has(Q.id) || Q.n < 2) continue; let x = 0; for (let k = 0; k < d; k++) x += P0.v[k] * Q.v[k]; if (x >= 0.78 && (!near || x > near.x)) near = { id: Q.id, x }; }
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
      if (ins.coh != null && ins.coh < 0.14) parts.push(`<div class="iaq iaone">${SPARK}<span>Les passages de ce code sont assez divers : un ou deux sous-codes rendraient peut-être la grille plus fine.</span></div>`);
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

/* ---------- 4. recherche : classement par pertinence, et passages proches par le sens ----------
   Chaque passage reçoit un rang selon trois listes fusionnées (rangs réciproques) : les mots de la requête pondérés par leur
   rareté (BM25), le sens (si l'assistance est prête) et le nombre d'occurrences exactes. Sur 12 requêtes jugées à la main dans
   un vrai projet, cette fusion place 4 passages pertinents sur 5 en tête, contre 1 sur 3 pour le seul sens avec l'ancien modèle.
   Le classement par les mots marche aussi sans l'assistance (et dans la version web). */
const IABM = { key: '', docs: new Map(), avg: 1, n: 1 };
function iaBm25Index() {
  const key = P.id + ':' + P.documents.map(d => d.id + d.text.length).join('|');
  if (IABM.key === key) return IABM; IABM.docs = new Map(); let tot = 0, n = 0;
  for (const d of P.documents) { const rows = iaChunks(d).map(c => { const tf = new Map(); const tk = iaToks(d.text.slice(c.s, c.e)); for (const w of tk) tf.set(w, (tf.get(w) || 0) + 1); tot += tk.length; n++; return { c, tf, len: tk.length }; }); IABM.docs.set(d.id, rows); }
  IABM.avg = Math.max(1, tot / Math.max(1, n)); IABM.n = n; IABM.key = key; return IABM;
}
function iaBm25(q, docPred) {
  const X = iaBm25Index(); const df = new Map(); for (const rows of X.docs.values()) for (const r of rows) for (const w of r.tf.keys()) df.set(w, (df.get(w) || 0) + 1);
  const qt = [...new Set(iaToks(q))]; const out = [];
  for (const d of P.documents) { if (docPred && !docPred(d)) continue;
    for (const r of X.docs.get(d.id) || []) { let s = 0; for (const w of qt) { const f = r.tf.get(w); if (!f) continue; const idf = Math.log(1 + (X.n - (df.get(w) || 0) + 0.5) / ((df.get(w) || 0) + 0.5)); s += idf * f * 2.2 / (f + 1.2 * (0.25 + 0.75 * r.len / X.avg)); }
      if (s > 0) out.push({ d, c: r.c, s }); } }
  return out.sort((a, b) => b.s - a.s);
}
function iaChunkAt(d, pos) { const cs = iaChunks(d); let lo = 0, hi = cs.length - 1; while (lo <= hi) { const m = (lo + hi) >> 1; if (cs[m].e <= pos) lo = m + 1; else if (cs[m].s > pos) hi = m - 1; else return cs[m]; } return null; }
/* rang de pertinence de chaque résultat ; « qi » : vecteur de la requête (facultatif) ; renvoie aussi les passages proches par le sens */
function searchRank(S, qi) {
  const q = (S.q || '').trim(); const dp = scopeDocPred(S.scope), pred = scopePred(S.scope); const exact = S.results.filter(x => !x.sem);
  const K = 60, sc = new Map(); const add = (list, w) => list.forEach((k, r) => sc.set(k, (sc.get(k) || 0) + w / (K + r)));
  const ck = (d, c) => d.id + ':' + c.s;
  const bm = S.regex ? [] : iaBm25(q, dp); add(bm.slice(0, 200).map(x => ck(x.d, x.c)), 1);
  const cnt = new Map(); for (const r of exact) { const d = docById(r.docId); const c = iaChunkAt(d, r.start); if (c) cnt.set(ck(d, c), (cnt.get(ck(d, c)) || 0) + 1); }
  add([...cnt.entries()].sort((a, b) => b[1] - a[1]).map(e => e[0]), 1);
  let dense = [], base = null;
  if (qi !== undefined) {
    base = iaBase(qi, vsDot);
    for (const d of P.documents) { if (dp && !dp(d)) continue; for (const c of iaChunks(d)) { const j = VS.slot.get(c.h); if (j !== undefined) dense.push({ d, c, x: vsDot(qi, j) }); } }
    dense.sort((a, b) => b.x - a.x); add(dense.slice(0, 200).map(x => ck(x.d, x.c)), 1);
  }
  for (const r of exact) { const d = docById(r.docId); const c = iaChunkAt(d, r.start); r.rel = c ? (sc.get(ck(d, c)) || 0) : 0; }
  const sem = [];
  if (qi !== undefined) {
    const zOf = new Map(dense.map(x => [ck(x.d, x.c), (x.x - base.mu) / base.sd])); const info = new Map(dense.map(x => [ck(x.d, x.c), x]));
    for (const [k, v] of [...sc.entries()].sort((a, b) => b[1] - a[1]).slice(0, 80)) {
      if (cnt.has(k) || !info.has(k) || (zOf.get(k) || 0) < 1.5) continue; const x = info.get(k);
      const p = { docId: x.d.id, start: x.c.s, end: x.c.e }; if (pred && !pred(p)) continue;
      sem.push({ ...p, on: false, sem: true, z: zOf.get(k), rel: v }); if (sem.length >= 15) break;
    }
  }
  return sem;
}
{
  const rs = runSearch;
  runSearch = function () {
    const r = rs.apply(this, arguments); const S = UI.search;
    S.results = S.results.filter(x => !x.sem);
    const q = (S.q || '').trim(); if (!q || S.error) return r;
    try { searchRank(S); } catch (e) { console.warn('pertinence', e); }
    if (iaReady() && q.length >= 3 && !S.regex) {
      const key = q + '|' + JSON.stringify(S.scope); S._semKey = key;
      iaVec(q).then(({ i }) => {
        if (S._semKey !== key || UI.view !== 'search') return;
        const sem = searchRank(S, i); S.results = S.results.filter(x => !x.sem).concat(sem);
        renderSearch();
      }).catch(() => { });
    }
    return r;
  };
}

/* ---------- 4 bis (3.9). échos entre entretiens ----------
   Deux passages de sources différentes, codés sous un même code (ou sa famille), qui portent sur le même point : chacun
   est parmi les deux plus proches de l'autre (sens et mots rares). Glose ne dit pas s'ils se confirment ou s'opposent —
   les modèles essayés pour cela se trompaient sur de vrais entretiens — : il les met en regard, et le chercheur les relie
   (confirme, contredit, précise…) ou les écarte. */
const IAE = { key: '', rows: [], top: new Map(), pairs: [] };
const IA_ECHO_W = 0.6, ECHO_LIST = 0.3, ECHO_INSP = 0.4;
const iaEchoKey = (a, b) => { const x = a.docId + ':' + a.start + ':' + a.end, y = b.docId + ':' + b.start + ':' + b.end; return x < y ? x + '|' + y : y + '|' + x; };
function iaLinked(a, b) {
  const ov = (x, r) => x.docId === r.docId && x.start < r.end && r.start < x.end;
  for (const l of P.xlinks || []) { const e = xlEnds(l.id); if (e.length === 2 && ((ov(e[0], a) && ov(e[1], b)) || (ov(e[0], b) && ov(e[1], a)))) return true; }
  return false;
}
function iaEchoes() {
  if (!iaReady()) return null; iaProtos(); iaDfReady(); IA.echoNo ||= new Set();
  const key = IAX.protoKey + ':' + (P.xlinks || []).length + ':' + (P.xends || []).length + ':' + IA.echoNo.size;
  if (IAE.key === key) return IAE;
  const rows = iaRows().filter(r => r.end - r.start >= 60);
  for (const r of rows) { r.fam = new Set(); for (const c of r.codes) for (const f of famOf(c)) r.fam.add(f); r.tv = iaTv(iaRefH(r.r), iaText(docById(r.docId), r.start, r.end)); }
  const byCode = new Map(); rows.forEach((r, t) => { for (const c of r.codes) { if (!byCode.has(c)) byCode.set(c, []); byCode.get(c).push(t); } });
  const top = new Map();
  rows.forEach((a, t) => {
    const seen = new Set(), cand = [];
    for (const f of a.fam) for (const u of byCode.get(f) || []) {
      if (seen.has(u)) continue; seen.add(u); const b = rows[u]; if (b.docId === a.docId) continue;
      cand.push({ u, s: ccos(a.j, b.j) + IA_ECHO_W * tvDot(a.tv, b.tv) });
    }
    cand.sort((x, y) => y.s - x.s); top.set(t, cand.slice(0, 3));
  });
  const pairs = [];
  top.forEach((list, t) => { for (const { u, s } of list.slice(0, 2)) { if (u < t || !(top.get(u) || []).slice(0, 2).some(x => x.u === t)) continue; const a = rows[t], b = rows[u]; if (IA.echoNo.has(iaEchoKey(a, b)) || iaLinked(a, b)) continue; pairs.push({ a, b, s }); } });
  pairs.sort((x, y) => y.s - x.s);
  IAE.key = key; IAE.rows = rows; IAE.top = top; IAE.pairs = pairs; return IAE;
}
/* les échos d'un passage codé (pour l'inspecteur) : au plus trois, nets */
function iaEchoesOf(docId, start, end) {
  const E = iaEchoes(); if (!E) return [];
  const t = E.rows.findIndex(r => r.docId === docId && Math.min(r.end, end) - Math.max(r.start, start) > 0.5 * Math.min(r.end - r.start, end - start)); if (t < 0) return [];
  const a = E.rows[t];
  return (E.top.get(t) || []).filter(({ u, s }) => {
    const b = E.rows[u]; if (IA.echoNo.has(iaEchoKey(a, b)) || iaLinked(a, b)) return false;
    const mutual = (E.top.get(u) || []).slice(0, 2).some(x => x.u === t);
    return s >= ECHO_INSP || (mutual && s >= ECHO_LIST);
  }).map(({ u, s }) => ({ a, b: E.rows[u], s }));
}
{ const cl = createLink; createLink = function () { const r = cl.apply(this, arguments); if (UI.view === 'ana') renderAnalyses(); else if (UI.insp?.type === 'refs') renderInspector(); return r; }; }
function iaEchoNo(a, b) { IA.echoNo ||= new Set(); IA.echoNo.add(iaEchoKey(a, b)); IAF.dirty.add('apprentissage'); iaSaveSoon(); }
function iaEchoLink(a, b) { UI.linkFrom = { docId: a.docId, start: a.start, end: a.end }; linkDialog({ docId: b.docId, start: b.start, end: b.end }); }
const echoSnip = r => { const d = docById(r.docId); const t = d ? iaText(d, r.start, r.end).replace(/\s+/g, ' ') : ''; return t.length > 260 ? t.slice(0, 260) + '…' : t; };
{ const ri0 = renderInspector0; renderInspector0 = function () {
  const r = ri0.apply(this, arguments); const I = UI.insp;
  if (I?.type !== 'refs' || !iaReady()) return r;
  const rs = (I.ids || []).map(id => P.refs.find(x => x.id === id)).filter(Boolean); if (!rs.length) return r;
  const R = $('#right'); if (!R || $('.iaecho', R)) return r;
  const seen = new Set(), items = [];
  for (const x of rs) for (const e of iaEchoesOf(x.docId, x.start, x.end)) { const k = iaEchoKey(e.a, e.b); if (seen.has(k)) continue; seen.add(k); items.push(e); }
  if (!items.length) return r;
  items.sort((p, q) => q.s - p.s); const show = items.slice(0, 3);
  const box = document.createElement('div'); box.className = 'isec iasec iaecho';
  box.innerHTML = `<h4>${SPARK}Fait écho, dans ${show.length > 1 ? 'd’autres entretiens' : 'un autre entretien'}</h4>
    ${show.map((e, k) => `<div class="echo" data-open="${e.b.docId}|${e.b.start}|${e.b.end}"><div class="rmeta"><span class="src">${esc(docById(e.b.docId)?.name || '')} · § ${paraIndexAt(docById(e.b.docId), e.b.start) + 1}</span></div><p>${esc(echoSnip(e.b))}</p>
      <div class="btnrow"><button class="lnk" data-echolink="${k}" title="Les relier : confirme, contredit, précise…">⇄ Relier…</button><button class="lnk muted" data-echono="${k}">Sans rapport</button></div></div>`).join('')}
    <p class="muted small">Le même point, dans un autre entretien. À vous de dire s’ils se confirment, se contredisent ou se précisent.</p>`;
  R.appendChild(box);
  $$('[data-echolink]', box).forEach(b => b.onclick = ev => { ev.stopPropagation(); const e = show[+b.dataset.echolink]; iaEchoLink(e.a, e.b); });
  $$('[data-echono]', box).forEach(b => b.onclick = ev => { ev.stopPropagation(); const e = show[+b.dataset.echono]; iaEchoNo(e.a, e.b); renderInspector(); });
  $$('.echo[data-open]', box).forEach(el => el.onclick = () => { const [d, s, e] = el.dataset.open.split('|'); openDoc(d, { start: +s, end: +e }); });
  return r;
}; }
/* Analyses › Comparer › Correspondances : les échos repérés, en pointillés, sous les correspondances du chercheur */
function cmpEchoHtml() {
  const E = iaEchoes(); if (!E) return '';
  const ok = new Set(cmpDocs().map(d => d.id));
  const list = E.pairs.filter(p => p.s >= ECHO_LIST && ok.has(p.a.docId) && ok.has(p.b.docId)); if (!list.length) return '';
  A.cmp.echoN ||= 8; const show = list.slice(0, A.cmp.echoN); IAE.shown = show;
  const cell = r => `<div class="xlcell" data-open="${r.docId}|${r.start}|${r.end}"><b>${esc(docById(r.docId)?.name || '')}</b> <span class="muted">§ ${paraIndexAt(docById(r.docId), r.start) + 1}</span><p>${esc(echoSnip(r))}</p></div>`;
  const codesOf = p => [...p.a.codes].filter(c => p.b.fam.has(c)).map(c => codeById(c)?.name).filter(Boolean);
  return `<div class="echosug"><h4>${SPARK}Échos repérés par Glose <span class="muted">${list.length} paire${list.length > 1 ? 's' : ''} de passages de deux entretiens qui portent sur le même point — reliez-les, ou écartez-les</span></h4>
    <div class="xltable">${show.map((p, k) => `<div class="xlrow xsug">${cell(p.a)}<div class="xlbadge xsug" title="${esc(codesOf(p).join(' · '))}"><span>écho ?</span><button class="lnk" data-echolink2="${k}">⇄ Relier…</button><button class="lnk muted" data-echono2="${k}" title="Sans rapport">✕</button></div>${cell(p.b)}</div>`).join('')}</div>
    ${list.length > show.length ? `<button class="btn sm ghost" id="echoMore">Voir ${Math.min(8, list.length - show.length)} de plus</button>` : ''}</div>`;
}
{ const cl = cmpLinksHtml; cmpLinksHtml = function () { return cl.apply(this, arguments) + cmpEchoHtml(); }; }
{ const bc = bindCompare; bindCompare = function () {
  const r = bc.apply(this, arguments);
  $$('[data-echolink2]').forEach(b => b.onclick = ev => { ev.stopPropagation(); const p = IAE.shown?.[+b.dataset.echolink2]; if (p) iaEchoLink(p.a, p.b); });
  $$('[data-echono2]').forEach(b => b.onclick = ev => { ev.stopPropagation(); const p = IAE.shown?.[+b.dataset.echono2]; if (p) { iaEchoNo(p.a, p.b); renderAnalyses(); } });
  const m = $('#echoMore'); if (m) m.onclick = () => { A.cmp.echoN = (A.cmp.echoN || 8) + 8; renderAnalyses(); };
  return r;
}; }

/* ---------- 5. marge : les paragraphes qui ressemblent à un code (option) ---------- */
const IAM = { key: '', marks: new Map() };
function iaMarginMarks(d) {
  iaProtos(); const key2 = d.id + ':' + IAX.protoKey + ':' + IA.done + ':' + IA.negRev + ':' + IAP.key;
  if (IAM.key === key2) return IAM.marks; const marks = new Map();
  for (const c of iaChunks(d)) {
    const i = VS.slot.get(c.h); if (i === undefined || marks.has(c.p) || iaOverlapsRef(d.id, c.s, c.e)) continue;
    const J = iaJudge(i, c.h, d.text.slice(c.s, c.e)); if (J.level === 'fort') marks.set(c.p, { codeId: J.best.id, s: c.s, e: c.e, h: c.h });
  }
  IAM.key = key2; IAM.marks = marks; return marks;
}
function iaMarginPaint() {
  $$('.iasug').forEach(x => x.remove()); iaSugTip(null, true); if (!iaReady() || !iaMarges() || UI.view !== 'code') return;
  for (const art of $$('article.docview[data-doc]')) {
    const d = docById(art.dataset.doc); if (!d) continue; const marks = iaMarginMarks(d);
    for (const [p, m] of marks) { const el = $(`.para[data-i="${p}"]`, art); const c = codeById(m.codeId); const mg = el && $('.margin', el); if (!mg || !c) continue;
      // plein = codé, pointillé = proposé : une bande pointillée à la suite des bandes de codage, ou une étiquette pointillée en mode « étiquettes »
      const lab = marginMode() === 'labels';
      const b = document.createElement('button'); b.className = 'iasug' + (lab ? ' lab' : ''); b.style.setProperty('--c', c.color);
      b.dataset.label = c.name + ' ?'; b.title = `Pourrait relever de « ${c.name} » — cliquer pour coder`; b.setAttribute('aria-label', b.title);
      if (lab) b.innerHTML = `<i style="background:${c.color}"></i>${esc(c.name)}\u202F?`; // espace fine insécable : le « ? » ne part pas seul à la ligne
      // l'étiquette du survol flotte au-dessus de la page, à hauteur du pointeur (voir iaSugTip)
      // après un clic, la fenêtre de codage est ouverte : plus d'étiquette tant que le pointeur n'a pas quitté la bande
      if (!lab) { b.onmouseenter = b.onmousemove = b.onfocus = e => { if (!b._quiet) iaSugTip(b, false, e); }; b.onmouseleave = () => { b._quiet = false; iaSugTip(b, true); }; b.onblur = () => iaSugTip(b, true); }
      b.onclick = e => { e.stopPropagation(); b._quiet = true; iaSugTip(b, true); selectOffsets(m.s, m.e, d.id); const sel = getSelection(); const rect = sel.rangeCount ? sel.getRangeAt(0).getBoundingClientRect() : b.getBoundingClientRect(); openCodePopover({ docId: d.id, start: m.s, end: m.e, rect }); };
      if (lab) { const x = $('.mextra', mg) || mg; x.prepend(b); }
      else { const st = $('.stripes', mg); if (st) st.after(b); else mg.prepend(b); }
    }
  }
}
/* L'étiquette d'un code proposé : un seul élément flottant, posé hors du paragraphe. Ne rien changer au paragraphe
   lui-même au survol : basculer son content-visibility (pour laisser déborder une étiquette en ::after) le faisait
   redessiner, et le texte justifié « sautait » sous le pointeur. L'étiquette se place à 12 px de la bande, à hauteur
   du pointeur ; elle se replie sur plusieurs lignes dans la place qui reste à droite, ou s'ouvre vers la gauche. */
function iaSugTip(b, out, e) {
  let t = $('#iaSugTip');
  if (out) { if (t && (!b || t._for === b)) { t.hidden = true; t._for = null; } return; }
  if (!b.isConnected) return;
  if (!t) {
    t = document.createElement('div'); t.id = 'iaSugTip'; t.className = 'iasugtip'; t.setAttribute('aria-hidden', 'true'); t.hidden = true; document.body.appendChild(t);
    // la page défile ou la fenêtre change de taille sous l'étiquette : elle disparaît (elle sera remesurée au prochain survol)
    const hide = () => { t.hidden = true; t._for = null; };
    addEventListener('scroll', hide, true); addEventListener('resize', hide);
  }
  // le pointeur glisse le long de la même bande : on ne fait que suivre sa hauteur, sans remesurer l'étiquette
  if (t._for === b && e?.type === 'mousemove' && t._geo) { const g = t._geo; t.style.top = Math.round(Math.max(4, Math.min(Math.max(g.top, Math.min(e.clientY - g.h / 2, g.bottom - g.h)), innerHeight - g.h - 4))) + 'px'; return; }
  if (t._for !== b) { t._for = b; t.textContent = b.dataset.label || ''; t.style.setProperty('--c', getComputedStyle(b).getPropertyValue('--c')); }
  const box = (b.closest('.pane') || b.closest('#center') || document.body).getBoundingClientRect(), r = b.getBoundingClientRect();
  const room = Math.floor(Math.min(box.right, innerWidth) - r.right - 12 - 8);
  const back = Math.floor(r.left - 12 - Math.max(box.left, 0) - 8), flip = room < 110 && back > room;
  t.style.maxWidth = Math.max(Math.min(flip ? back : room, 240), 60) + 'px'; t.hidden = false;
  const w = t.offsetWidth, h = t.offsetHeight;
  const y = e && e.type !== 'focus' && e.clientY ? e.clientY - h / 2 : r.top;
  // toujours entière dans la fenêtre, même quand la place manque des deux côtés ou en bas
  t.style.left = Math.round(Math.max(4, Math.min(flip ? r.left - 12 - w : r.right + 12, innerWidth - w - 4))) + 'px';
  t.style.top = Math.round(Math.max(4, Math.min(Math.max(r.top, Math.min(y, r.bottom - h)), innerHeight - h - 4))) + 'px';
  t._geo = { top: r.top, bottom: r.bottom, h };
}
const iaMarginSoon = debounce(iaMarginPaint, 400);
{ const rv = renderViewer; renderViewer = function () { const r = rv.apply(this, arguments); if (iaMarges() && iaReady()) iaMarginSoon(); return r; }; }

/* ---------- réglages, première question, état ---------- */
function iaFmtMo(b) { b = b || 0; return b >= 1e9 ? (b / 1e9).toFixed(1).replace('.', ',') + ' Go' : Math.round(b / 1e6) + ' Mo'; }
function iaStatusText() {
  if (!iaAvail()) return 'Disponible dans l’application pour Mac et Windows.';
  if (!iaOn()) return 'Désactivée.';
  const e = IA.etat;
  if (e.phase === 'telechargement') return `Téléchargement du modèle : ${iaFmtMo(e.recu)} sur ${iaFmtMo(e.total)}…`;
  if (e.phase === 'erreur') return 'Problème : ' + (e.message || 'inconnu') + '. Glose réessaiera au prochain lancement.';
  if (e.phase === 'indisponible') return e.message || 'Cet ordinateur n’est pas pris en charge.';
  if (e.phase !== 'pret') return 'Préparation…';
  if (!P) return 'Prête.';
  iaCounts(); return IA.done >= IA.todo ? `Prête : les ${IA.todo} paragraphes du projet sont analysés.` : iaAttend() ? `Analyse du projet : ${IA.done} paragraphes sur ${IA.todo}. Elle reprendra après la transcription.` : `Analyse du projet : ${IA.done} paragraphes sur ${IA.todo}. Les propositions s’affinent au fil de l’analyse.`;
}
/* ce que vaut la mise en avant sur ce projet, mesuré en relisant les passages déjà codés */
function iaReliabilityText() {
  if (!iaReady()) return ''; iaModel(); const st = IAP.model?.stat;
  if (!st || st.hi < 8) return 'Glose apprend de vos codages : à partir d’une soixantaine de passages codés, il ne met un code en avant que s’il est quasi sûr.';
  const k = Math.round(10 * st.ok / st.hi);
  return `Sur ce projet, le code mis en avant est celui que vous aviez choisi ${k >= 10 ? 'presque toujours' : `${k} fois sur 10`} (mesuré en relisant vos ${st.loo} passages codés). Chaque proposition acceptée ou écartée l’affine.`;
}
function iaUpdateStatus() {
  const el = $('#stIaState'); if (el) el.textContent = iaStatusText();
  const rl = $('#stIaRel'); if (rl) rl.textContent = iaReliabilityText();
  const bar = $('#stIaBar'); if (bar) { const g = iaProg(); progBar(bar, g.f, g.cle); bar.parentNode.setAttribute('aria-valuenow', Math.round(100 * g.f)); }
}
/* avancée montrée par la barre de l'assistance : téléchargement du modèle, puis analyse du projet (deux tâches, deux mémoires) */
function iaProg() {
  const e = IA.etat || {};
  if (e.phase === 'telechargement' && e.total) return { f: e.recu / e.total, cle: 'ia-modele' };
  if (iaReady() && P) { iaCounts(); return { f: IA.done / Math.max(1, IA.todo), cle: 'ia-analyse:' + P.id }; }
  return { f: 0, cle: null };
}
async function iaSetPref(v) {
  localStorage.setItem('glose:ia', v);
  if (v === 'on') { iaBoot(); }
  else { IA.phase = 'off'; IA.gen++; $$('.iasug').forEach(x => x.remove()); NATIVE?.ia?.arreter().catch(() => { }); }
}
async function iaBoot() {
  if (!iaOn()) return;
  const e = await NATIVE.ia.etat().catch(() => null); if (e) IA.etat = e;
  if (IA.etat.phase !== 'pret') { IA.phase = 'telechargement'; const r = await NATIVE.ia.installer().catch(err => ({ phase: 'erreur', message: err.message })); IA.etat = r || IA.etat; }
  if (IA.etat.phase === 'pret' && iaOn()) { const first = IA.phase !== 'pret'; IA.phase = 'pret'; if (P) iaProjectStart(); if (first && IA._announce) { IA._announce = false; toast('Assistance locale prête : elle proposera, vous déciderez.', '', 5000); } }
  iaUpdateStatus();
}
async function iaProjectStart() {
  if (!iaReady()) return; IA.gen++; IA.err = 0; IA.neg = new Map(); IA.ok = new Set(); IA.cal = []; IA.echoNo = new Set(); IAE.key = ''; IAP.model = null; IAP.key = ''; const pid = P.id;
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
  // projet en cours de création : la fenêtre d'import va s'ouvrir, et remplacerait la question avant qu'on y ait répondu
  if (FS.creation || $('#modal').style.display === 'flex') { setTimeout(iaAsk, 1500); return; }
  openModal('Une assistance qui reste sur votre ordinateur', `
    <div class="iaask">${SPARK.replace('class="spark"', 'class="spark big"')}
      <p>Glose peut <b>mettre en avant</b> le code qui correspond à un passage, retrouver les <b>passages semblables</b> et les <b>échos</b> d’un entretien à l’autre, et chercher <b>par le sens</b>, pas seulement par les mots.</p>
      <p>Tout est calculé <b>sur cet ordinateur</b> par un modèle de langue (environ 470 Mo, téléchargé une fois) : aucun texte n’est envoyé, à personne. Rien n’est jamais codé sans vous.</p>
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
