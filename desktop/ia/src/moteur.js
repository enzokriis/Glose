/* Glose — moteur de l'assistance locale.
   Calcule les « plongements » (vecteurs de sens) de courts textes avec un modèle multilingue (bge-m3), et rédige de très
   courts textes (noms de codes) avec un petit modèle génératif, entièrement sur l'ordinateur, grâce à ONNX Runtime.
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
/* rédaction : un petit modèle de langue génératif (Qwen3, int4) écrit une réponse très courte à une consigne,
   mot à mot, en gardant en mémoire ce qu'il a déjà lu (cache des clés et valeurs d'attention). Décodage glouton : le même
   passage donne toujours le même nom. */
async function createGenerator(dir, opts = {}) {
  const ort = loadOrt(opts.ortDir || dir);
  const tok = new Tokenizer(loadJson(path.join(dir, 'tokenizer.json')), loadJson(path.join(dir, 'tokenizer_config.json')));
  const session = await ort.InferenceSession.create(path.join(dir, opts.model || 'model.onnx'), sessOpts(opts));
  const gc = loadJson(path.join(dir, 'genai_config.json')).model; const dec = gc.decoder;
  const L = dec.num_hidden_layers, H = dec.num_key_value_heads, D = dec.head_size;
  const kN = (dec.inputs.past_key_names || 'past_key_values.%d.key'), vN = (dec.inputs.past_value_names || 'past_key_values.%d.value');
  const pkN = (dec.outputs.present_key_names || 'present.%d.key'), pvN = (dec.outputs.present_value_names || 'present.%d.value');
  const names = session.inputNames; const eos = new Set([].concat(gc.eos_token_id ?? []));
  for (const t of ['<|im_end|>', '<|endoftext|>']) { const id = tok.model.tokens_to_ids.get(t); if (id !== undefined) eos.add(id); }
  let busy = Promise.resolve();
  const tokId = t => { const ids = tok.encode(t, { add_special_tokens: false }).ids; return ids.length === 1 ? ids[0] : undefined; };
  // probe : quelques réponses possibles (« 0 », « 1 »…) dont on veut la probabilité au premier mot de la réponse
  // début de consigne commun à plusieurs demandes (la grille, les exemples) : lu une fois, gardé en mémoire
  let cache = { key: null, ids: null, past: null };
  const empty = () => new ort.Tensor('float32', new Float32Array(0), [1, H, 0, D]);
  async function prefill(ids) {
    let past = {}; for (let i = 0; i < L; i++) { past[kN.replace('%d', i)] = empty(); past[vN.replace('%d', i)] = empty(); }
    const S = ids.length; const feeds = { input_ids: new ort.Tensor('int64', BigInt64Array.from(ids, BigInt), [1, S]), attention_mask: new ort.Tensor('int64', new BigInt64Array(S).fill(1n), [1, S]), ...past };
    if (names.includes('position_ids')) feeds.position_ids = new ort.Tensor('int64', BigInt64Array.from({ length: S }, (_, k) => BigInt(k)), [1, S]);
    const r = await session.run(feeds); past = {}; for (let i = 0; i < L; i++) { past[kN.replace('%d', i)] = r[pkN.replace('%d', i)]; past[vN.replace('%d', i)] = r[pvN.replace('%d', i)]; }
    return past;
  }
  async function run(prompt, { max = 24, stops = ['\n'], probe = null, prefix = '' } = {}) {
    let past, total = 0, ids;
    if (prefix) {
      if (cache.key !== prefix) { const pids = tok.encode(prefix, { add_special_tokens: false }).ids.slice(-3000); cache = { key: prefix, ids: pids, past: await prefill(pids) }; }
      past = cache.past; total = cache.ids.length; ids = tok.encode(prompt, { add_special_tokens: false }).ids.slice(-1536);
    } else {
      ids = tok.encode(prompt, { add_special_tokens: false }).ids.slice(-1536);
      past = {}; for (let i = 0; i < L; i++) { past[kN.replace('%d', i)] = empty(); past[vN.replace('%d', i)] = empty(); }
    }
    let input = ids, probs = null; const out = [];
    for (let step = 0; step < max; step++) {
      const S = input.length; total += S;
      const feeds = { input_ids: new ort.Tensor('int64', BigInt64Array.from(input, BigInt), [1, S]), attention_mask: new ort.Tensor('int64', new BigInt64Array(total).fill(1n), [1, total]), ...past };
      if (names.includes('position_ids')) feeds.position_ids = new ort.Tensor('int64', BigInt64Array.from({ length: S }, (_, k) => BigInt(total - S + k)), [1, S]);
      const r = await session.run(feeds); const lg = r.logits; const V = lg.dims[2]; const off = (S - 1) * V; const data = lg.data;
      let best = 0, bv = -Infinity; for (let v = 0; v < V; v++) { const x = data[off + v]; if (x > bv) { bv = x; best = v; } }
      if (step === 0 && probe) { let mx = -Infinity; const lg0 = probe.map(t => { const id = tokId(t); const x = id === undefined ? -Infinity : data[off + id]; mx = Math.max(mx, x); return x; }); const ex = lg0.map(x => Math.exp(x - mx)); const z = ex.reduce((a, b) => a + b, 0) || 1; probs = ex.map(x => x / z); }
      past = {}; for (let i = 0; i < L; i++) { past[kN.replace('%d', i)] = r[pkN.replace('%d', i)]; past[vN.replace('%d', i)] = r[pvN.replace('%d', i)]; }
      if (eos.has(best)) break; out.push(best);
      const txt = tok.decode(out, { skip_special_tokens: true }); if (stops.some(x => txt.includes(x)) && txt.trim()) break;
      input = [best];
    }
    return { text: tok.decode(out, { skip_special_tokens: true }), probs, tokens: ids.length + (prefix ? cache.ids.length : 0) };
  }
  // une seule rédaction à la fois (la mémoire du modèle est réservée pour la durée d'une réponse)
  const generate = (prompt, o) => { const p = busy.then(() => run(prompt, o)); busy = p.catch(() => { }); return p; };
  // préchauffage : lire d'avance le début de consigne commun, pendant que le chercheur lit la fenêtre de codage
  const warm = prefix => { const p = busy.then(async () => { if (prefix && cache.key !== prefix) { const pids = tok.encode(prefix, { add_special_tokens: false }).ids.slice(-3000); cache = { key: prefix, ids: pids, past: await prefill(pids) }; } }); busy = p.catch(() => { }); return p; };
  return { generate, warm, close: () => session.release?.() };
}
module.exports = { createEngine, createGenerator };

/* processus utilitaire d'Electron */
if (process.parentPort) {
  let eng = null, ready = null, gen = null;
  process.parentPort.on('message', async ({ data: m }) => {
    try {
      if (m.t === 'init') { ready = createEngine(m.dir, m); eng = await ready; process.parentPort.postMessage({ t: 'ready', dim: eng.dim() }); }
      else if (m.t === 'initGen') { gen = createGenerator(m.dir, m); await gen; process.parentPort.postMessage({ t: 'genReady' }); }
      else if (m.t === 'warm') { const g = await gen; await g.warm(m.prefix); process.parentPort.postMessage({ t: 'warmed', id: m.id }); }
      else if (m.t === 'gen') { const g = await gen; const r = await g.generate(m.prompt, m); process.parentPort.postMessage({ t: 'text', id: m.id, text: r.text, probs: r.probs }); }
      else if (m.t === 'embed') { if (!eng) eng = await ready; const r = await eng.embed(m.texts); process.parentPort.postMessage({ t: 'vecs', id: m.id, q: r.q, s: r.s, dim: r.dim }); }
    } catch (e) { process.parentPort.postMessage({ t: 'error', id: m.id, msg: String(e && e.message || e) }); }
  });
}
