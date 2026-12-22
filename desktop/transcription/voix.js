/* Glose — © Enzo Jadot. Logiciel libre sous licence CeCILL v2.1 (voir LICENCE à la racine du dépôt). */
/* Glose — séparation des voix, entièrement sur l'ordinateur : qui parle, et quand.
   1. le son est lu par fenêtres de 10 s ; un premier modèle (pyannote segmentation 3.0) y repère jusqu'à trois personnes, instant par instant ;
   2. un second modèle (WeSpeaker ResNet34) résume la voix de chacune en une empreinte, sur les seuls instants où elle parle seule ;
   3. les empreintes voisines sont regroupées : un groupe est une personne ;
   4. les fenêtres, qui se recouvrent, votent pour chaque instant.
   Le son est lu au fur et à mesure : la mémoire ne dépend presque pas de la durée de l'entretien.
   Ce module ne sait rien de Glose ni d'Electron. Il charge ONNX Runtime depuis le dossier du module natif (o.ortDir), ou le reçoit déjà chargé (o.ort).
   Les mots sont rendus à leur voix par attribuer.js. */
'use strict';
const fs = require('fs');
const path = require('path');

const HZ = 16000;
const FEN = 160000;            // 10 s : la durée attendue par le modèle de segmentation
const TRAME = 270, CENTRE = 495;   // une trame du modèle : 270 échantillons (16,9 ms), centrée 495 échantillons après son début
const PAS = 148 * TRAME;       // 2,5 s : chaque instant est vu par quatre fenêtres
const LOCAUX = [[], [0], [1], [2], [0, 1], [0, 2], [1, 2]];   // les sept réponses du modèle : silence, une personne, deux à la fois
const MIN_EMP = 0.8;           // s de parole seule pour une empreinte utilisable
const MAX_AHC = 2500;          // au-delà, les empreintes les plus courtes rejoignent les groupes formés par les plus longues
const SUR = 0.5;                // distance (1 − cosinus) moyenne au-dessous de laquelle deux empreintes sont à coup sûr de la même personne
const SEUIL = 0.45;             // distance entre les centres de deux groupes au-dessous de laquelle c'est la même personne, si l'un des deux pèse 1,5 % de la parole au plus
const SEUIL_GRAND = 0.32;       // la même, si les deux pèsent au moins 5 %
const SECONDE = 0.25;           // la même, quand il ne resterait qu'une personne et que le second groupe pèse au moins 10 %
const MIN_VOIX = 40;            // durée cumulée des empreintes pour compter une personne (chaque instant est vu quatre fois : environ 10 s de parole)
const arret = signal => { if (signal?.aborted) { const e = new Error('séparation des voix arrêtée'); e.name = 'AbortError'; throw e; } };

/* ---------- son : WAV 16 bits mono 16 kHz, lu par morceaux ---------- */
function ouvrirWav(p) {
  const fd = fs.openSync(p, 'r');
  try {
    const t = Buffer.alloc(12); fs.readSync(fd, t, 0, 12, 0);
    if (t.toString('latin1', 0, 4) !== 'RIFF' || t.toString('latin1', 8, 12) !== 'WAVE') throw new Error('le son préparé n’est pas un fichier WAV');
    const fin = fs.fstatSync(fd).size, h = Buffer.alloc(24); let pos = 12, ok = false;
    while (pos + 8 <= fin) {
      const lu = fs.readSync(fd, h, 0, 24, pos), id = h.toString('latin1', 0, 4); let n = h.readUInt32LE(4);
      if (id === 'fmt ' && lu === 24) { const f = h.readUInt16LE(8); ok = (f === 1 || f === 0xfffe) && h.readUInt16LE(10) === 1 && h.readUInt32LE(12) === HZ && h.readUInt16LE(22) === 16; }
      if (id === 'data') {
        if (!ok) break;
        n = Math.min(n, fin - pos - 8);      // en-tête d'un fichier écrit en flux : la taille annoncée peut être fausse
        const debut = pos + 8, total = n >> 1;
        return { total, fermer: () => fs.closeSync(fd), lire(a, x) {
          x.fill(0); const m = Math.min(x.length, total - a); if (m <= 0) return;
          const b = Buffer.alloc(m * 2), k = fs.readSync(fd, b, 0, m * 2, debut + a * 2) >> 1; for (let i = 0; i < k; i++) x[i] = b.readInt16LE(i * 2) / 32768;
        } };
      }
      pos += 8 + n + (n & 1);
    }
    throw new Error('le son préparé doit être en 16 kHz, mono, 16 bits');
  } catch (e) { fs.closeSync(fd); throw e; }
}

/* ---------- spectre (80 bandes mel, fenêtre de 25 ms toutes les 10 ms), calculé comme à l'entraînement du modèle d'empreintes ---------- */
const NF = 512, LF = 400, SF = 160, NM = 80;
const SPECTRE = (() => {
  const ham = new Float64Array(LF); for (let i = 0; i < LF; i++) ham[i] = 0.54 - 0.46 * Math.cos(2 * Math.PI * i / (LF - 1));
  const cos = new Float64Array(NF / 2), sin = new Float64Array(NF / 2); for (let i = 0; i < NF / 2; i++) { cos[i] = Math.cos(2 * Math.PI * i / NF); sin[i] = -Math.sin(2 * Math.PI * i / NF); }
  const rev = new Uint16Array(NF); for (let i = 0; i < NF; i++) { let r = 0; for (let b = 0; b < 9; b++) r |= ((i >> b) & 1) << (8 - b); rev[i] = r; }
  const mel = f => 1127 * Math.log(1 + f / 700), m0 = mel(20), dm = (mel(HZ / 2) - m0) / (NM + 1), bandes = [];
  for (let m = 0; m < NM; m++) {
    const g = m0 + m * dm, c = g + dm, d = c + dm, w = []; let k0 = -1;
    for (let k = 0; k < NF / 2; k++) { const x = mel(k * HZ / NF); if (x > g && x < d) { if (k0 < 0) k0 = k; w.push(x <= c ? (x - g) / dm : (d - x) / dm); } }
    bandes.push([k0, Float64Array.from(w)]);
  }
  return { ham, cos, sin, rev, bandes };
})();
const re = new Float64Array(NF), im = new Float64Array(NF), pw = new Float64Array(NF / 2);
function trameMel(x, a, out, o) {
  const { ham, cos, sin, rev, bandes } = SPECTRE; let moy = 0;
  for (let i = 0; i < LF; i++) moy += x[a + i] || 0; moy /= LF;
  re.fill(0); im.fill(0); let av = ((x[a] || 0) - moy) * 32768;
  for (let i = 0; i < LF; i++) { const v = ((x[a + i] || 0) - moy) * 32768; re[rev[i]] = (v - 0.97 * av) * ham[i]; av = v; }
  for (let L = 2; L <= NF; L <<= 1) for (let h = L >> 1, st = NF / L, i = 0; i < NF; i += L) for (let j = 0, k = 0; j < h; j++, k += st) {
    const p = i + j, q = p + h, tr = re[q] * cos[k] - im[q] * sin[k], ti = re[q] * sin[k] + im[q] * cos[k];
    re[q] = re[p] - tr; im[q] = im[p] - ti; re[p] += tr; im[p] += ti;
  }
  for (let k = 0; k < NF / 2; k++) pw[k] = re[k] * re[k] + im[k] * im[k];
  for (let m = 0; m < NM; m++) { const [k0, w] = bandes[m]; let s = 0; for (let i = 0; i < w.length; i++) s += w[i] * pw[k0 + i]; out[o + m] = Math.log(Math.max(s, 1.1920929e-7)); }
}
/* spectre des instants retenus d'une fenêtre, bout à bout, chaque bande centrée sur zéro */
function spectre(x, trames) {
  const out = new Float32Array(trames.length * NM); trames.forEach((t, i) => trameMel(x, t * SF, out, i * NM));
  for (let m = 0; m < NM; m++) { let s = 0; for (let i = m; i < out.length; i += NM) s += out[i]; s /= trames.length; for (let i = m; i < out.length; i += NM) out[i] -= s; }
  return out;
}

/* ---------- regroupement ---------- */
const unite = v => { let n = 0; for (const x of v) n += x * x; n = Math.sqrt(n) || 1; return Float32Array.from(v, x => x / n); };
const cosi = (a, b) => { let s = 0; for (let i = 0; i < a.length; i++) s += a[i] * b[i]; return s; };
/* arbre des regroupements (lien moyen), par chaîne de plus proches voisins : [[i, j, distance]…], du plus proche au plus lointain */
function arbre(E) {
  const n = E.length, D = new Float32Array(n * n), t = new Float64Array(n).fill(1), vif = new Uint8Array(n).fill(1), F = [], ch = [];
  for (let i = 0; i < n; i++) for (let j = 0; j < i; j++) D[i * n + j] = D[j * n + i] = 1 - cosi(E[i], E[j]);
  for (let reste = n; reste > 1;) {
    if (!ch.length) ch.push(vif.indexOf(1));
    const a = ch[ch.length - 1], pre = ch[ch.length - 2]; let b = pre ?? -1, m = pre != null ? D[a * n + pre] : Infinity;
    for (let k = 0; k < n; k++) if (vif[k] && k !== a && D[a * n + k] < m) { m = D[a * n + k]; b = k; }
    if (b !== pre) { ch.push(b); continue; }
    ch.length -= 2; F.push([a, b, m]); vif[b] = 0; reste--;
    for (let k = 0; k < n; k++) if (vif[k] && k !== a) D[a * n + k] = D[k * n + a] = (t[a] * D[a * n + k] + t[b] * D[b * n + k]) / (t[a] + t[b]);
    t[a] += t[b];
  }
  return F.sort((x, y) => x[2] - y[2]);
}
/* groupes assez longs pour être une personne, après les k premières fusions ; du plus long au plus court */
function coupe(F, n, k, dur, min) {
  const p = Int32Array.from({ length: n }, (_, i) => i), r = i => { while (p[i] !== i) i = p[i] = p[p[i]]; return i; };
  for (let i = 0; i < k; i++) p[r(F[i][1])] = r(F[i][0]);
  const G = new Map(); for (let i = 0; i < n; i++) { const g = r(i); if (!G.has(g)) G.set(g, { ids: [], s: 0 }); G.get(g).ids.push(i); G.get(g).s += dur[i]; }
  return [...G.values()].filter(g => g.s >= min).sort((a, b) => b.s - a.s);
}
/* empreintes → centres des personnes. nombre null : décidé par la distance entre les groupes */
function personnes(L, nombre) {
  const T = [...L].sort((a, b) => b.dur - a.dur).slice(0, MAX_AHC), E = T.map(x => x.emp), dur = T.map(x => x.dur), n = T.length;
  if (!n) return [];
  const total = dur.reduce((a, b) => a + b, 0), min = Math.min(MIN_VOIX, total * .03), F = arbre(E);
  const centre = ids => { const c = new Float64Array(E[0].length); for (const i of ids) for (let d = 0; d < c.length; d++) c[d] += E[i][d] * dur[i]; return unite(c); };
  /* D'abord des groupes sûrs, quitte à couper une personne en plusieurs. Puis les groupes se rejoignent selon la distance de leurs centres :
     moyennés sur beaucoup d'empreintes, ils ne portent plus le bruit du moment, et l'écart entre « même personne » et « deux personnes » devient net.
     Un petit groupe reste bruité : il rejoint les autres de plus loin. m = 1 : à la limite entre une et deux personnes. */
  const limite = s => { const p = Math.max(0, Math.min(1, (s / total - .015) / .035)); return SEUIL + p * (SEUIL_GRAND - SEUIL); };
  const groupes = (s, m) => { let k = 0; while (k < F.length && F[k][2] < s) k++; return coupe(F, n, k, dur, m); };
  const joindre = (G, fini) => {
    G = G.map(g => ({ ...g, c: centre(g.ids) }));
    while (G.length > 1) {
      let m = Infinity, a = 0, b = 1; for (let i = 0; i < G.length; i++) for (let j = 0; j < i; j++) { const d = (1 - cosi(G[i].c, G[j].c)) / limite(Math.min(G[i].s, G[j].s)); if (d < m) { m = d; a = j; b = i; } }
      if (fini(G, m)) break;
      const g = { ids: [...G[a].ids, ...G[b].ids], s: G[a].s + G[b].s }; g.c = centre(g.ids); G.splice(b, 1); G[a] = g;
    }
    return G.sort((x, y) => y.s - x.s);
  };
  let G;
  if (nombre) {
    for (const [s, m] of [[SUR, min], [SUR * .8, min], [SUR * .6, min / 2], [0, 0]]) { G = groupes(s, m); if (G.length >= nombre) break; }
    G = joindre(G, G => G.length <= nombre);
  } else {
    const D = groupes(SUR, min / 4); G = joindre(D, (G, m) => m >= 1).filter(g => g.s >= min);
    // une seule voix : dans un échange très rapide, les empreintes se mélangent et se rapprochent. Un second groupe bien fourni reste une personne.
    if (G.length === 1) { const H = joindre(D.filter(g => g.s >= min), G => G.length <= 2); if (H.length === 2 && 1 - cosi(H[0].c, H[1].c) >= SECONDE && H[1].s >= total * .1) G = H; }
    if (!G.length) G = joindre(groupes(SUR, 0), (G, m) => m >= 1).slice(0, 1);
  }
  let C = G.map(g => centre(g.ids));
  for (let it = 0; it < 4; it++) {      // chaque empreinte rejoint la personne la plus proche, puis les centres sont recalculés
    const ids = C.map(() => []); E.forEach((e, i) => { let b = 0, m = -2; C.forEach((c, k) => { const s = cosi(e, c); if (s > m) { m = s; b = k; } }); ids[b].push(i); });
    C = C.map((c, k) => ids[k].length ? centre(ids[k]) : c);
  }
  return C;
}
/* dans une même fenêtre, deux voix différentes sont deux personnes différentes : meilleure répartition */
function repartir(loc, C) {
  let best = null, bs = -Infinity; const pris = new Set(), cur = [];
  const S = loc.map(l => C.map(c => l.emp ? cosi(l.emp, c) * Math.min(3, l.dur) : 0));
  (function essai(i, s) {
    if (i === loc.length) { if (s > bs) { bs = s; best = [...cur]; } return; }
    for (let k = 0; k < C.length; k++) if (!pris.has(k)) { pris.add(k); cur.push(k); essai(i + 1, s + S[i][k]); cur.pop(); pris.delete(k); }
    if (loc.length > C.length) { cur.push(-1); essai(i + 1, s - .01); cur.pop(); }
  })(0, 0);
  return best;
}

/* ---------- du son aux tours ---------- */
async function analyser({ son, modeles, fils = 2, signal, avancer = () => { }, ort, ortDir }) {
  ort ||= require('./ort.js')(ortDir);
  const opt = { intraOpNumThreads: fils, interOpNumThreads: 1, graphOptimizationLevel: 'all', executionMode: 'sequential' };
  const w = ouvrirWav(son); let seg, emp;
  try {
    seg = await ort.InferenceSession.create(path.join(modeles, 'segmentation.onnx'), opt); emp = await ort.InferenceSession.create(path.join(modeles, 'empreinte.onnx'), opt);
    const nf = Math.max(1, Math.ceil((w.total - FEN) / PAS) + 1), fen = [], x = new Float32Array(FEN), t0 = Date.now();
    for (let f = 0; f < nf; f++) {
      arret(signal); w.lire(f * PAS, x);
      const y = (await seg.run({ [seg.inputNames[0]]: new ort.Tensor('float32', x.slice(), [1, 1, FEN]) }))[seg.outputNames[0]], T = y.dims[1], act = [0, 1, 2].map(() => new Float32Array(T)), seul = [[], [], []];
      const der = (w.total - f * PAS - CENTRE) / TRAME;       // après la fin du son : du silence ajouté
      for (let t = 0; t < T && t < der; t++) {
        const o = t * 7; let m = 0; for (let c = 0; c < 7; c++) { const p = Math.exp(y.data[o + c]); if (y.data[o + c] > y.data[o + m]) m = c; for (const k of LOCAUX[c]) act[k][t] += p; }
        if (m >= 1 && m <= 3) seul[m - 1].push(t);
      }
      const loc = [];
      for (let k = 0; k < 3; k++) {
        const parle = act[k].reduce((s, v) => s + (v > .5 ? 1 : 0), 0) * TRAME / HZ; if (parle < .1) continue;
        const L = { act: act[k], dur: seul[k].length * TRAME / HZ, emp: null };
        if (L.dur >= .25) {
          const tr = []; let av = -1; for (const t of seul[k]) for (let q = Math.max(av + 1, Math.round((t * TRAME + CENTRE - TRAME / 2 - LF / 2) / SF)); q * SF + LF / 2 < t * TRAME + CENTRE + TRAME / 2 && q < 998; q++) { tr.push(q); av = q; }
          if (tr.length >= 20) { const r = await emp.run({ [emp.inputNames[0]]: new ort.Tensor('float32', spectre(x, tr), [1, tr.length, NM]) }); L.emp = unite(r[emp.outputNames[0]].data); }
        }
        loc.push(L);
      }
      fen.push(loc); avancer((f + 1) / nf);
    }
    return { fen, duree: w.total / HZ, ms: Date.now() - t0 };
  } finally { w.fermer(); await seg?.release?.(); await emp?.release?.(); }
}
function assembler({ fen, duree }, nombre) {
  const C = personnes(fen.flat().filter(l => l.emp && l.dur >= MIN_EMP), nombre); if (!C.length) return [];
  const K = C.length, N = Math.ceil(duree * HZ / TRAME) + 1, S = new Float32Array(N * K), W = new Float32Array(N), pas = PAS / TRAME;
  fen.forEach((loc, f) => {
    const q = repartir(loc, C), T = 589;
    for (let t = 0; t < T && f * pas + t < N; t++) {
      const g = f * pas + t, bord = Math.min(1, (Math.min(t, T - 1 - t) + 10) / 90); W[g] += bord;      // au bord d'une fenêtre, le modèle manque de contexte
      loc.forEach((l, i) => { if (q[i] >= 0) S[g * K + q[i]] += bord * l.act[t]; });
    }
  });
  let R = [], cur = null; const sec = g => Math.max(0, Math.min(duree, (g * TRAME + CENTRE - TRAME / 2) / HZ));
  for (let g = 0; g < N; g++) {
    let b = -1, m = .5 * W[g]; for (let k = 0; k < K; k++) if (S[g * K + k] > m) { m = S[g * K + k]; b = k; }
    // à deux en même temps, celui qui avait la parole la garde
    if (cur && b >= 0 && b !== cur.voix && S[g * K + cur.voix] > .5 * W[g]) b = cur.voix;
    if (cur && b === cur.voix) cur.end = sec(g + 1); else { if (cur) R.push(cur); cur = b < 0 ? null : { start: sec(g), end: sec(g + 1), voix: b }; }
  }
  if (cur) R.push(cur);
  const joint = L => { const J = []; for (const r of L) { const p = J[J.length - 1]; if (p && p.voix === r.voix && r.start - p.end < .5) p.end = r.end; else J.push({ ...r }); } return J; };
  R = joint(joint(R).filter(r => r.end - r.start >= .2)).filter(r => r.end > r.start);
  // les voix sont numérotées dans l'ordre où on les entend
  const ordre = new Map(); for (const r of R) if (!ordre.has(r.voix)) ordre.set(r.voix, ordre.size);
  return R.map(r => ({ start: +r.start.toFixed(2), end: +r.end.toFixed(2), voix: ordre.get(r.voix) }));
}
async function tours(o) { const a = await analyser(o); arret(o.signal); return assembler(a, o.nombre || null); }

module.exports = { tours, analyser, assembler, attribuer: require('./attribuer.js').attribuer };
