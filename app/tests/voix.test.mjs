// Tests unitaires de la séparation des voix (desktop/transcription), sans les modèles : empreintes et tours fabriqués
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const { assembler, attribuer } = createRequire(import.meta.url)('../../desktop/transcription/voix.js');
const phrase = (t, d, deb = 0) => t.split(' ').map((word, i) => ({ word, start: +(deb + i * d).toFixed(2), end: +(deb + (i + 1) * d).toFixed(2) }));

test('attribuer : une limite entendue deux mots trop tôt revient à la fin de la question', () => {
  const M = phrase('Et qu’est-ce qui a changé ? Beaucoup de choses, je crois.', .4);
  assert.equal(attribuer(M, [{ start: 0, end: 1.9, voix: 0 }, { start: 1.9, end: 9, voix: 1 }]).join(''), '00000011111');
});
test('attribuer : un « oui » glissé entre deux phrases reste à celui qui le dit', () => {
  const M = phrase('C’est filmé. Oui. Toujours filmé.', .5);
  assert.deepEqual(attribuer(M, [{ start: 0, end: 1, voix: 0 }, { start: 1, end: 1.5, voix: 1 }, { start: 1.5, end: 3, voix: 0 }]), [0, 0, 1, 0, 0]);
});
test('attribuer : mots dans un silence, aucun tour, une seule voix', () => {
  assert.deepEqual(attribuer(phrase('un deux', .2, 5), [{ start: 0, end: 1, voix: 0 }, { start: 5.6, end: 8, voix: 1 }]), [1, 1]);
  assert.deepEqual(attribuer(phrase('un deux', .2), []), [null, null]); assert.deepEqual(attribuer([], [{ start: 0, end: 1, voix: 3 }]), []);
  assert.deepEqual(attribuer(phrase('un deux', .2), [{ start: 0, end: 1, voix: 3 }]), [3, 3]);
});

/* fenêtres de 10 s décalées de 2,5 s, comme les rend le modèle ; plan = [[début, fin, personne]…] */
const PAS = 148 * 270 / 16000, TR = 270 / 16000; let g = 7; const alea = () => (g = g * 16807 % 2147483647) / 2147483647 - .5;
function fenetres(plan, duree, bruit = .5) {
  const base = [0, 1, 2, 3].map(k => Float32Array.from({ length: 32 }, (_, i) => i % 4 === k ? 1 : 0)), fen = [];
  for (let f = 0; f <= Math.ceil((duree - 10) / PAS); f++) {
    const loc = new Map(); for (let t = 0; t < 589; t++) { const s = f * PAS + (t * 270 + 495) / 16000; for (const [a, b, k] of plan) if (s >= a && s < b) { if (!loc.has(k)) loc.set(k, { act: new Float32Array(589), dur: 0 }); const l = loc.get(k); l.act[t] = .95; l.dur += TR; } }
    fen.push([...loc].slice(0, 3).map(([k, l]) => { const e = base[k].map(x => x + bruit * alea()); const n = Math.hypot(...e); return { ...l, emp: e.map(x => x / n) }; }));
  }
  return { fen, duree };
}
const PLAN = [[0, 8, 0], [8.5, 30, 1], [30.5, 36, 0], [37, 60, 1], [60.5, 75, 2], [75.5, 80, 0], [80, 118, 1]];
test('assembler : trouve seul le nombre de voix, dans l’ordre où on les entend, au dixième de seconde', () => {
  const R = assembler(fenetres(PLAN, 118), null);
  assert.deepEqual(R.map(r => r.voix), [0, 1, 0, 1, 2, 0, 1]); R.forEach((r, i) => { assert.ok(Math.abs(r.start - PLAN[i][0]) < .1 && Math.abs(r.end - PLAN[i][1]) < .1, JSON.stringify([r, PLAN[i]])); if (i) assert.ok(r.start >= R[i - 1].end); });
});
test('assembler : nombre imposé, silence, son vide', () => {
  assert.equal(new Set(assembler(fenetres(PLAN, 118), 2).map(r => r.voix)).size, 2);
  assert.deepEqual(assembler({ fen: [[], []], duree: 12 }, null), []); assert.deepEqual(assembler({ fen: [[]], duree: 0 }, 2), []);
});
test('assembler : une personne dont la voix varie n’est pas coupée en deux, un bruit isolé n’est pas une personne', () => {
  assert.equal(new Set(assembler(fenetres([[0, 200, 1]], 200, 1.1), null).map(r => r.voix)).size, 1);
  const a = fenetres([[0, 90, 0], [90, 200, 1]], 200), x = Float32Array.from({ length: 32 }, (_, i) => i % 4 === 3 ? 1 / Math.sqrt(8) : 0);
  a.fen[20].push({ act: new Float32Array(589).fill(.95, 100, 200), dur: 1.7, emp: x });      // une porte, une toux : entendue une fois
  assert.equal(new Set(assembler(a, null).map(r => r.voix)).size, 2); assert.equal(new Set(assembler(a, 2).map(r => r.voix)).size, 2);
});
test('attribuer : le premier mot d’une phrase, sans point avant lui, part avec la phrase', () => {
  const M = phrase('sur la procédure Il est venu ensuite', .3);
  assert.equal(attribuer(M, [{ start: 0, end: 1.2, voix: 0 }, { start: 1.2, end: 9, voix: 1 }]).join(''), '0001111');
});
/* seconde écoute : une empreinte tous les 0,5 s, 1,5 s de large ; dit = qui parle vraiment, réplique courte comprise */
function fines(dit, duree, melange = 0) {
  return Array.from({ length: Math.ceil(duree * 2) }, (_, i) => {
    const v = new Float32Array(32); let parle = 0;
    for (let d = -.7; d <= .7; d += .1) { const x = dit.find(([a, b]) => i / 2 + d >= a && i / 2 + d < b); if (x) { parle++; for (let j = 0; j < 32; j++) v[j] += (j % 4 === x[2] ? 1 : melange); } }
    if (parle < 8) return null; const n = Math.hypot(...v); return v.map(x => x / n);
  });
}
test('assembler : une question d’une seconde et demie, noyée dans une longue réponse, revient à qui la pose', () => {
  const vu = [[0, 30, 0], [30.5, 90, 1], [90.5, 118, 0]], dit = [vu[0], [30.5, 60, 1], [60, 61.5, 0], [61.5, 90, 1], vu[2]], a = fenetres(vu, 118);
  assert.deepEqual(assembler(a, null).map(r => r.voix), [0, 1, 0]);      // la première écoute ne l'entend pas
  const R = assembler({ ...a, fines: fines(dit, 118, .3) }, null); assert.deepEqual(R.map(r => r.voix), [0, 1, 0, 1, 0]);
  assert.ok(Math.abs(R[2].start - 60) < .4 && Math.abs(R[2].end - 61.5) < .4, JSON.stringify(R[2])); R.forEach((r, i) => { if (i) assert.ok(r.start >= R[i - 1].end); });
});
test('assembler : la seconde écoute ne coupe rien quand elle n’entend personne d’autre, ou n’a pas de quoi comparer', () => {
  const vu = [[0, 30, 0], [30.5, 90, 1], [90.5, 118, 0]], a = fenetres(vu, 118), voix = R => R.map(r => [r.voix, +r.start.toFixed(1), +r.end.toFixed(1)]);
  for (const f of [fines(vu, 118, .3), fines(vu, 118, 1), fines([vu[0]], 118), []]) assert.deepEqual(voix(assembler({ ...a, fines: f }, null)), voix(assembler(a, null)));
});
