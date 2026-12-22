/* Glose — © Enzo Jadot. Logiciel libre sous licence CeCILL v2.1 (voir LICENCE à la racine du dépôt). */
/* Glose — transcription locale : le son. Lecture d'un WAV 16 kHz mono 16 bits, silences, découpage en blocs.
   Whisper travaille par fenêtres de 30 s. Lui donner des blocs plus courts, coupés dans les silences et sans contexte
   d'un bloc à l'autre, l'empêche de répéter une phrase en boucle pendant des minutes, et permet de reprendre après une coupure. */
'use strict';
const fsp = require('fs').promises;
const HZ = 16000, TRAME = 320;            // 20 ms
const BLOC_MAX = 28, BLOC_MIN = 8;        // secondes

/* où commencent les échantillons : l'en-tête d'un WAV peut contenir d'autres morceaux que « fmt » et « data » */
async function ouvrirWav(chemin) {
  const f = await fsp.open(chemin, 'r');
  try {
    const { size } = await f.stat(), t = Buffer.alloc(12); await f.read(t, 0, 12, 0);
    if (t.toString('latin1', 0, 4) !== 'RIFF' || t.toString('latin1', 8, 12) !== 'WAVE') throw new Error('en-tête WAV absent');
    let p = 12, fmt = null; const h = Buffer.alloc(24);
    while (p + 8 <= size) {
      await f.read(h, 0, 24, p); const nom = h.toString('latin1', 0, 4), n = h.readUInt32LE(4);
      if (nom === 'fmt ') fmt = { code: h.readUInt16LE(8), voies: h.readUInt16LE(10), hz: h.readUInt32LE(12), bits: h.readUInt16LE(22) };
      if (nom === 'data') {
        if (!fmt || fmt.voies !== 1 || fmt.hz !== HZ || fmt.bits !== 16) throw new Error('WAV inattendu');
        const debut = p + 8, octets = Math.min(n || Infinity, size - debut) & ~1;      // n = 0 ou trop grand : fichier écrit en flux
        return { f, debut, n: octets / 2, duree: octets / 2 / HZ };
      }
      p += 8 + n + (n & 1);
    }
    throw new Error('WAV sans son');
  } catch (e) { await f.close(); throw e; }
}
async function lire(w, a, b) {
  a = Math.max(0, Math.round(a)); b = Math.min(w.n, Math.round(b)); const buf = Buffer.alloc(Math.max(0, b - a) * 2);
  if (buf.length) await w.f.read(buf, 0, buf.length, w.debut + a * 2);
  return buf;
}
function enteteWav(octets) {
  const h = Buffer.alloc(44); h.write('RIFF', 0); h.writeUInt32LE(36 + octets, 4); h.write('WAVEfmt ', 8); h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(1, 22);
  h.writeUInt32LE(HZ, 24); h.writeUInt32LE(HZ * 2, 28); h.writeUInt16LE(2, 32); h.writeUInt16LE(16, 34); h.write('data', 36); h.writeUInt32LE(octets, 40); return h;
}
async function extraire(w, a, b, vers) { const d = await lire(w, a * HZ, b * HZ); await fsp.writeFile(vers, Buffer.concat([enteteWav(d.length), d])); }

/* énergie de chaque trame de 20 ms, en décibels (0 = pleine échelle) */
async function energie(w) {
  const N = Math.floor(w.n / TRAME), E = new Float32Array(N), PAS = 3000;
  for (let i = 0; i < N; i += PAS) {
    const d = await lire(w, i * TRAME, Math.min(N, i + PAS) * TRAME), s = new Int16Array(d.buffer, d.byteOffset, d.length >> 1);
    for (let k = 0; k * TRAME < s.length; k++) { let x = 0; for (let j = k * TRAME; j < (k + 1) * TRAME; j++) x += s[j] * s[j]; E[i + k] = 10 * Math.log10(x / TRAME / 1073741824 + 1e-10); }
  }
  return E;
}
/* une trame parle si elle dépasse le bruit de fond de l'enregistrement. Le seuil suit le son : dictaphone posé loin, pièce bruyante… */
function parole(E, part = .3) {
  if (!E.length) return new Uint8Array(0);
  const t = Float32Array.from(E).sort(), q = p => t[Math.min(t.length - 1, Math.floor(p * t.length))];
  const fond = q(.1), voix = q(.9), seuil = Math.max(-62, Math.min(fond + Math.max(6, (voix - fond) * part), voix - 6));
  const V = new Uint8Array(E.length); for (let i = 0; i < E.length; i++) V[i] = E[i] > seuil ? 1 : 0;
  return V;
}
const secondesParlees = (V, a, b) => { let n = 0; for (let i = Math.floor(a * 50), z = Math.min(V.length, Math.ceil(b * 50)); i < z; i++) n += V[i]; return n / 50; };

/* blocs [{ a, b }] en secondes, de a à b : coupés de préférence sur un changement de voix, puis dans le plus long silence.
   Les blocs où personne ne parle sont écartés : Whisper y invente des phrases (« Sous-titrage… »). */
function decouper(V, { a = 0, b = V.length / 50, tours = [], max = BLOC_MAX, min = BLOC_MIN } = {}) {
  const M = Math.round(max * 50), m0 = Math.round(min * 50);      // en trames entières : une durée fractionnaire ferait lire entre deux trames, donc couper en pleine parole
  const T = Math.min(V.length, Math.round(b * 50)); let i = Math.max(0, Math.round(a * 50)); const out = [];
  const chg = new Set(); for (let k = 1; k < tours.length; k++) if (tours[k].voix !== tours[k - 1].voix) chg.add(Math.round((tours[k - 1].end + tours[k].start) * 25));
  while (i < T) {
    while (i < T && !V[i]) i++;                                 // le silence de tête n'est pas transcrit
    if (i >= T) break;
    const deb = Math.max(0, i - 10), lim = deb + M; let fin = T;
    if (lim < T) {
      let best = -1; fin = lim;
      for (let k = deb + m0; k < lim;) {
        if (V[k]) { k++; continue; }
        let z = k; while (z < T && !V[z]) z++;
        const m = Math.min(lim, (k + Math.min(z, k + 100)) >> 1), sil = Math.min(100, z - k);
        let s = sil + (m - deb) / M * 25;               // un long silence, et plutôt loin : moins de blocs à calculer
        for (let c = k - 15; c <= z + 15; c++) if (chg.has(c)) { s += 60; break; }
        if (sil >= 6 && s > best) { best = s; fin = m; }
        k = z;
      }
    }
    if (secondesParlees(V, deb / 50, fin / 50) >= .3) out.push({ a: deb / 50, b: fin / 50 });
    i = fin;
  }
  return out;
}
module.exports = { HZ, ouvrirWav, lire, extraire, enteteWav, energie, parole, secondesParlees, decouper };
