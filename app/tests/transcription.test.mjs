// Tests unitaires de la transcription locale : découpage du son, mots, boucles, passages perdus (npm test)
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
const R = createRequire(import.meta.url), S = R('../../desktop/transcription/son.js'), X = R('../../desktop/transcription/texte.js');
/* V : trames de 20 ms, d'après [secondes, parole ?] */
const voix = L => Uint8Array.from(L.flatMap(([s, v]) => Array(Math.round(s * 50)).fill(v)));
const jetons = L => ({ transcription: [{ tokens: L.map(([text, t, p = .9]) => ({ text, p, t_dtw: t == null ? -1 : t * 100, offsets: { from: (t || 0) * 1000 } })) }] });
const M = L => L.map((word, i) => ({ word: ' ' + word, start: i, end: i + .4, probability: .9 }));

test('découpage : dans les silences, jamais plus de 28 s, tout le son parlé est couvert', () => {
  const V = voix([[3, 0], [20, 1], [1, 0], [15, 1], [.2, 0], [40, 1], [30, 0], [4, 1]]), B = S.decouper(V);
  assert.ok(B.every(x => x.b - x.a <= 28.01 && x.b > x.a)); assert.ok(B.every((x, i) => !i || x.a >= B[i - 1].b - .21));
  assert.ok(Math.abs(B[0].a - 2.8) < .05 && B[0].b >= 23 && B[0].b <= 24, 'le premier bloc finit dans le silence');
  let perdu = 0; V.forEach((v, i) => { if (v && !B.some(x => i / 50 >= x.a - .03 && i / 50 <= x.b + .03)) perdu++; }); assert.equal(perdu, 0);
  assert.ok(!B.some(x => x.a > 80 && x.b < 105), 'le grand silence n’est pas transcrit');
});
test('découpage : un changement de voix l’emporte sur un silence un peu plus long', () => {
  const V = voix([[12, 1], [.6, 0], [8, 1], [.3, 0], [20, 1]]), B = S.decouper(V, { tours: [{ start: 0, end: 20.6, voix: 0 }, { start: 20.9, end: 41, voix: 1 }] });
  assert.ok(B[0].b >= 20.6 && B[0].b <= 20.9, JSON.stringify(B));
});
test('découpage d’un seul passage : reste dans ses bornes', () => {
  const B = S.decouper(voix([[100, 1]]), { a: 40, b: 60 }); assert.ok(B[0].a >= 39.8 && B.at(-1).b <= 60);
});
test('WAV écrit puis relu, y compris avec des blocs inconnus dans l’en-tête', async () => {
  const p = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'glose-son-')), 'a.wav'), son = Buffer.alloc(32000, 1), h = S.enteteWav(son.length), LIST = Buffer.from('LIST\x04\x00\x00\x00abcd', 'latin1');
  fs.writeFileSync(p, Buffer.concat([h.subarray(0, 36), LIST, h.subarray(36), son])); const w = await S.ouvrirWav(p);
  assert.equal(w.duree, 1); assert.equal((await S.lire(w, 0, 16000)).compare(son), 0); await w.f.close();
});
test('jetons → mots : ponctuation française, apostrophes, heure et confiance', () => {
  const m = X.motsDuBloc(jetons([['[_BEG_]', null], [' Vous', 1], [' ven', 1.5], ['ez', 1.7, .3], [' d', 2], ["'", 2.1, .1], ['ici', 2.2], [' ?', 2.5], [' Oui', 4], ['.', 4.4]]), 10, 38);
  assert.deepEqual(m.map(x => x.word), [' Vous', ' venez', " d'ici ?", ' Oui.']); assert.equal(m[1].start, 11.5); assert.equal(m[1].probability, .3); assert.equal(m[2].probability, .9);
  assert.ok(m[2].end < 14 && m[2].end >= m[2].start, 'le mot ne s’étire pas sur le silence qui suit');
});
test('heures qui reculent : remises dans l’ordre, jamais hors du bloc', () => {
  const m = X.motsDuBloc(jetons([[' a', 3], [' b', 2], [' c', 99]]), 0, 10); assert.deepEqual(m.map(x => x.start), [3, 3, 10]); assert.ok(m.every(x => x.end >= x.start && x.end <= 10));
});
test('blocs ratés : boucles, vide, trou, doute ; une répétition ordinaire n’en est pas une', () => {
  assert.equal(X.defaut(M(Array(9).fill('non')), 5)?.cause, 'boucle'); assert.equal(X.defaut(M('je ne sais pas ce que je je ne sais pas ce que je je ne sais pas ce que je'.split(' ')), 9)?.cause, 'boucle');
  assert.equal(X.defaut(M('non non non je ne crois pas'.split(' ')), 4), null); assert.equal(X.defaut([], 10)?.cause, 'vide'); assert.equal(X.defaut([], 1), null);
  assert.equal(X.defaut(M(['oui', 'voilà']), 20)?.cause, 'troue'); assert.equal(X.defaut(M('un deux trois quatre'.split(' ')).map(x => ({ ...x, probability: .1 })), 3)?.cause, 'incertain');
});
test('assemblage : blocs, voix et passages perdus, mêmes segments dans l’enveloppe et dans l’interface', () => {
  const B = [{ mots: M(['Vous', 'venez', '?']) }, { mots: M(['Oui.', 'Souvent.']).map(m => ({ ...m, start: m.start + 10, end: m.end + 10 })), perdus: [[20, 26], [30, 31]] }], qui = L => L.map(m => m.start < 5 ? 0 : 1);
  const s = X.assembler(B, [{ start: 0, end: 5, voix: 0 }, { start: 10, end: 12, voix: 1 }], qui);
  assert.deepEqual(s.map(x => [x.speaker, x.text]), [['Voix 1', 'Vous venez ?'], ['Voix 2', 'Oui.'], ['Voix 2', 'Souvent.'], [undefined, '[passage non transcrit par Whisper : 6 s]']]);
  assert.equal(X.assembler(B, [], qui)[0].speaker, undefined); assert.deepEqual(X.assembler([], [], qui), []);
});
test('segments : phrases, voix, phrases inventées sur du silence', () => {
  const s = X.segments(M(['Bonjour.', 'Merci', 'à', 'vous.']), [0, 0, 1, 1]); assert.deepEqual(s.map(x => [x.text, x.speaker]), [['Bonjour.', 'Voix 1'], ['Merci', 'Voix 1'], ['à vous.', 'Voix 2']]);
  assert.equal(X.segments(M("Sous-titrage Société Radio-Canada".split(' '))).length, 0); assert.equal(X.segments(M("J'ai regardé la vidéo hier".split(' '))).length, 1);
  assert.equal(X.perte(10, 85).text, '[passage non transcrit par Whisper : 1 min 15]');
});
test('réglages venus de l’interface : des nombres connus et bornés, rien d’autre', () => {
  const { valider, ecarts, TABLE } = R('../../desktop/transcription/reglages.js'), D = valider(), N = Object.keys(TABLE);
  for (const x of N) assert.equal(D[x], TABLE[x][0]);
  for (const o of [null, 3, 'texte', [], [1, 2], { inconnu: 1 }, JSON.parse('{"__proto__": 1, "constructor": 2, "toString": 3}'), Object.create({ voixSeuil: .4 }),
    ...['0.4', '-m /tmp/x', NaN, Infinity, -Infinity, null, true, [.4], { valueOf: () => .4 }, 1e9, -1e9].map(v => Object.fromEntries(N.map(n => [n, v])))]) { assert.deepEqual(valider(o), D); assert.deepEqual(ecarts(o), {}); }
  assert.deepEqual(ecarts({ voixSeuil: .42, blocMax: 20, inconnu: 5, faisceau: 2.5 }), { voixSeuil: .42, blocMax: 20 }); assert.equal(valider({ faisceau: 3 }).faisceau, 3);
  for (const n of N) { const [, min, max] = TABLE[n]; assert.ok(valider({ [n]: min })[n] >= min && valider({ [n]: max })[n] <= max); assert.equal(valider({ [n]: max + 1e-6 })[n], TABLE[n][0]); assert.equal(valider({ [n]: min - 1e-6 })[n], TABLE[n][0]); }
  // deux valeurs permises ne font jamais une paire impossible, quel que soit l'ordre
  const ex = [undefined, 0, 1]; for (const a of ex) for (const b of ex) for (const c of ex) for (const d of ex) { const o = {}; for (const [n, x] of [['blocMin', a], ['blocMax', b], ['petitMin', c], ['petitMax', d]]) if (x != null) o[n] = TABLE[n][1 + x]; const z = valider(o); assert.ok(z.blocMin * 2 <= z.blocMax && z.petitMin * 2 <= z.petitMax && z.petitMax <= z.blocMax && z.blocMax < 30, JSON.stringify(z)); }
  // une durée qui ne tombe pas sur une trame de 20 ms ne coupe pas en pleine parole
  { const V = voix(Array(60).fill([[9.5, 1], [.5, 0]]).flat()); for (const min of [8, 8.33, 8.34, 7.777]) for (const max of [28, 27.77]) { const B = S.decouper(V, { min, max }); assert.ok(B.length <= 31 && B.every(b => b.b >= 599 || !V[Math.round(b.b * 50)]), `${min} ${max} ${B.length}`); } }
  // un son sans aucun silence, aux réglages les plus courts : des blocs d'au moins 2 s
  const z = valider({ petitMin: 2, petitMax: 6 }); for (const b of S.decouper(voix([[600, 1]]), { max: z.petitMax, min: z.petitMin })) assert.ok(b.b - b.a <= 6.01 && b.b - b.a >= .3);
});
test('modèle conseillé selon l’ordinateur', () => {
  const { conseiller } = R('../../desktop/transcription/conseil.js'), c = o => conseiller({ plateforme: 'darwin', puce: 'Apple M2', memoire: 16, place: 100, ...o });
  assert.equal(c({}).modele, 'large'); assert.equal(c({ memoire: 8 }).modele, 'large'); const m1 = c({ memoire: 8, puce: 'Apple M1' }); assert.equal(m1.modele, 'turbo'); assert.equal(c({ puce: 'Apple M1 Pro' }).modele, 'large'); assert.match(m1.raison, /^Ce Mac a 8 Go/); assert.equal(c({ memoire: 15.7 }).modele, 'large');
  assert.equal(c({ place: 1.2 }).modele, 'turbo'); assert.match(c({ place: .4 }).raison, /libérer/); assert.equal(c({ plateforme: 'win32', memoire: 32 }).modele, 'turbo'); assert.equal(c({ place: null }).place, null);
});
