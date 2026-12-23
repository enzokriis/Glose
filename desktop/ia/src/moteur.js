/* Glose — © Enzo Jadot. Logiciel libre sous licence CeCILL v2.1 (voir LICENCE à la racine du dépôt). */
/* Glose — moteur de l'assistance locale.
   Calcule les « plongements » (vecteurs de sens) de courts textes avec un modèle multilingue (bge-m3), entièrement sur
   l'ordinateur, grâce à ONNX Runtime.
   Rien ne sort de la machine.
   Ce fichier est assemblé (avec le découpeur de mots et la partie JavaScript d'ONNX Runtime) dans desktop/ia/moteur.js
   par scripts/build-moteur-ia.mjs. Il sert de deux façons :
   - processus utilitaire lancé par Glose (messages init / embed) ;
   - bibliothèque (createEngine) pour l'extension Claude, qui doit vectoriser une question. */
'use strict';
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');
const { Tokenizer } = require('@huggingface/tokenizers');

const MAXTOK = 256;
function loadJson(p) { const b = fs.readFileSync(p); return JSON.parse((p.endsWith('.gz') ? zlib.gunzipSync(b) : b).toString('utf8')); }

function loadOrt(dir) { globalThis.__GLOSE_ORT_BINDING = globalThis.__GLOSE_ORT_BINDING || path.join(dir, 'onnxruntime_binding.node'); return require('onnxruntime-node'); }
function sessOpts(opts) { return { intraOpNumThreads: Math.max(1, opts.threads || 2), interOpNumThreads: 1, graphOptimizationLevel: 'all', executionMode: 'sequential' }; }
async function createEngine(dir, opts = {}) {
  const ort = loadOrt(dir);
  const tok = new Tokenizer(loadJson(path.join(dir, opts.tokenizer || 'tokenizer.json')), loadJson(path.join(dir, opts.tokenizerConfig || 'tokenizer_config.json')));
  const session = await ort.InferenceSession.create(path.join(dir, opts.model || 'modele.onnx'), sessOpts(opts));
  const pooling = opts.pooling === 'cls' ? 'cls' : 'mean'; const MAX = Math.max(64, Math.min(1024, opts.maxTokens || MAXTOK));
  const names = session.inputNames; const prefix = opts.prefix ?? '';
  const eos = tok.model.tokens_to_ids.get('</s>') ?? 2, pad = tok.model.tokens_to_ids.get('<pad>') ?? 1;
  let dim = opts.dim || 384;
  function encode(t) {
    let ids = tok.encode(prefix + String(t || '').replace(/\s+/g, ' ').trim()).ids;
    if (ids.length > MAX) ids = ids.slice(0, MAX - 1).concat([eos]);
    return ids;
  }
  /* textes → { q: Int8Array(n*dim), s: Float32Array(n) } : vecteurs normalisés, quantifiés sur 8 bits avec une échelle par vecteur */
  async function embed(texts) {
    const n = texts.length; let q = null; const s = new Float32Array(n);
    const enc = texts.map((t, i) => ({ i, ids: encode(t) })).sort((a, b) => a.ids.length - b.ids.length);
    for (let k = 0; k < n;) {
      // lots de longueurs voisines : peu de remplissage
      const L0 = enc[k].ids.length; let j = k; let tokens = 0;
      while (j < n && j - k < 32 && enc[j].ids.length <= Math.max(16, L0 * 1.6) && tokens + enc[j].ids.length <= 4096) { tokens += enc[j].ids.length; j++; }
      if (j === k) j = k + 1;
      const B = enc.slice(k, j); const L = B[B.length - 1].ids.length;
      const ids = new BigInt64Array(B.length * L).fill(BigInt(pad)), mask = new BigInt64Array(B.length * L);
      B.forEach((e, r) => { for (let c = 0; c < e.ids.length; c++) { ids[r * L + c] = BigInt(e.ids[c]); mask[r * L + c] = 1n; } });
      const feeds = { input_ids: new ort.Tensor('int64', ids, [B.length, L]), attention_mask: new ort.Tensor('int64', mask, [B.length, L]) };
      if (names.includes('token_type_ids')) feeds.token_type_ids = new ort.Tensor('int64', new BigInt64Array(B.length * L), [B.length, L]);
      const out = await session.run(feeds);
      const h = out.last_hidden_state || out[session.outputNames[0]]; const D = h.dims[2]; dim = D; const data = h.data; if (!q) q = new Int8Array(n * D);
      const v = new Float32Array(D);
      B.forEach((e, r) => {
        v.fill(0); const m = pooling === 'cls' ? 1 : e.ids.length;
        for (let c = 0; c < m; c++) { const o = (r * L + c) * D; for (let x = 0; x < D; x++) v[x] += data[o + x]; }
        let nn = 0; for (let x = 0; x < D; x++) { v[x] /= m; nn += v[x] * v[x]; } nn = Math.sqrt(nn) || 1;
        let mx = 0; for (let x = 0; x < D; x++) { v[x] /= nn; const a = Math.abs(v[x]); if (a > mx) mx = a; }
        const sc = mx / 127 || 1e-6; s[e.i] = sc; const off = e.i * D;
        for (let x = 0; x < D; x++) q[off + x] = Math.round(v[x] / sc);
      });
      k = j;
    }
    return { q: q || new Int8Array(0), s, dim };
  }
  return { embed, dim: () => dim, close: () => session.release?.() };
}
/* ponctuation d'un texte qui n'en a pas (modèle punctuate-all) : pour chaque mot, le signe qui le suit, ou '' ; les mots eux-mêmes ne sont jamais changés.
   Le texte est lu par fenêtres qui se recouvrent : seul le milieu de chacune compte, où le modèle voit assez de mots avant et après. */
const FENETRE = 180, BORD = 60;
async function createPonctuation(dir, opts = {}) {
  const ort = loadOrt(dir), tok = new Tokenizer(loadJson(path.join(dir, 'tokenizer.json')), loadJson(path.join(dir, 'tokenizer_config.json')));
  const session = await ort.InferenceSession.create(path.join(dir, 'modele.onnx'), sessOpts(opts)), SIGNES = ['', '.', ',', '?', '', ':'];
  async function ponctuer(mots) {
    const out = new Array(mots.length).fill('');
    for (let a = 0; ; a += FENETRE - 2 * BORD) {
      const W = mots.slice(a, a + FENETRE), fin = a + FENETRE >= mots.length, ids = [0], der = [];
      for (const w of W) { const t = tok.encode(String(w).slice(0, 60)).ids.slice(1, -1).slice(0, 12); ids.push(...t); der.push(t.length ? ids.length - 1 : -1); if (ids.length > 500) break; }
      ids.push(2); const L = ids.length;
      const r = await session.run({ input_ids: new ort.Tensor('int64', BigInt64Array.from(ids, BigInt), [1, L]), attention_mask: new ort.Tensor('int64', new BigInt64Array(L).fill(1n), [1, L]) });
      const o = r.logits || r[session.outputNames[0]], C = o.dims[2];
      for (const [i, j] of der.entries()) {
        if (j < 0 || (a && i < BORD) || (!fin && i >= FENETRE - BORD)) continue;
        let m = 0; for (let c = 1; c < C; c++) if (o.data[j * C + c] > o.data[j * C + m]) m = c; out[a + i] = SIGNES[m] || '';
      }
      if (fin) return out;
    }
  }
  return { ponctuer, close: () => session.release?.() };
}
module.exports = { createEngine, createPonctuation };

/* processus utilitaire d'Electron */
if (process.parentPort) {
  let eng = null, ready = null, pon = null;
  process.parentPort.on('message', async ({ data: m }) => {
    try {
      if (m.t === 'ponctuer') { pon ||= createPonctuation(m.dir, m); process.parentPort.postMessage({ t: 'signes', id: m.id, signes: await (await pon).ponctuer(m.mots) }); }
      else if (m.t === 'init') { ready = createEngine(m.dir, m); eng = await ready; process.parentPort.postMessage({ t: 'ready', dim: eng.dim() }); }
      else if (m.t === 'embed') { if (!eng) eng = await ready; const r = await eng.embed(m.texts); process.parentPort.postMessage({ t: 'vecs', id: m.id, q: r.q, s: r.s, dim: r.dim }); }
    } catch (e) { process.parentPort.postMessage({ t: 'error', id: m.id, msg: String(e && e.message || e) }); }
  });
}
