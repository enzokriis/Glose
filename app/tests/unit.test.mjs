// Tests unitaires du cœur de Glose (npm test)
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const SRC = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'src');
// environnement minimal pour charger les modules sans navigateur
const g = globalThis;
g.window = g; g.localStorage = { getItem: () => null, setItem() { }, removeItem() { } };
const el = () => ({ style: {}, setAttribute() { }, appendChild() { }, classList: { add() { }, remove() { }, toggle() { } }, set textContent(v) { }, set className(v) { }, appendChild() { }, remove() { } });
g.document = { addEventListener() { }, getElementById: () => el(), querySelector: () => el(), querySelectorAll: () => [], createElement: () => ({ style: {} }), body: { classList: { toggle() { } } } };
const code = ['core', 'identites', 'assainir', 'search'].map(n => fs.readFileSync(path.join(SRC, n + '.js'), 'utf8')).join('\n');
(0, eval)(code + `\n;globalThis.G = { detectSpeakers, reanchorMemos, reimportDoc, pseudonymize, pseudoPairs, txtExtract, transcriptExtract, applyTextEdit, replaceRangeMinimal, paras, citeRef, migrate, newProject, foldedText, foldStr, pushUndo, undo, setP: v => { P = v; }, getP: () => P, SCHEMA, FS, undoLen: () => undoStack.length, nuance, PALETTE, PALETTE_ORDER, bkKeep, trimTimestamps, pseudonymize, attrConf, confText, docDisplayName, speakerOut, motsDe, motsPoser, motA, motsEnLot, motsPlacer, redo };`);

const G = g.G; function G0() { }
G.FS.mode = 'demo';
g.log = () => { }; g.toast = () => { }; g.renderAll = () => { };
function project(text) {
  const P = G.newProject('T', 'mixte'); const d = { id: 'd1', name: 'Doc', text, marks: [], ptypes: {}, attrs: {}, speakers: {} };
  P.documents.push(d); G.setP(P); return { P, d };
}

test('SRT diarisé : regroupement par locuteur et horodatage', () => {
  const srt = '1\n00:00:01,000 --> 00:00:03,000\n[SPEAKER_00]: Bonjour.\n\n2\n00:00:03,500 --> 00:00:05,000\n[SPEAKER_01]: Bonjour à vous,\n\n3\n00:00:05,100 --> 00:00:07,000\n[SPEAKER_01]: merci.\n';
  const r = G.transcriptExtract(srt, 'srt');
  assert.equal(r.text, 'Locuteur 1 : [00:00:01] Bonjour.\nLocuteur 2 : [00:00:03] Bonjour à vous, merci.');
  assert.equal(r.transcript.segments, 3);
});
test('VTT avec balises de voix', () => {
  const r = G.transcriptExtract('WEBVTT\n\n00:01.000 --> 00:02.000\n<v Président>Silence.</v>\n', 'vtt');
  assert.equal(r.text, 'Président : [00:00:01] Silence.');
});
test('JSON Whisper', () => {
  const r = G.transcriptExtract(JSON.stringify({ segments: [{ start: 0, end: 1, text: ' Un' }, { start: 1.2, end: 2, text: ' deux.' }] }), 'json');
  assert.equal(r.text, '[00:00:00] Un deux.');
  assert.throws(() => G.transcriptExtract('{"a":1}', 'json'));
});
test('Whisper avec mots : instants des segments et mots peu sûrs, à leur place dans le texte', () => {
  const w = (t, p) => ({ word: ' ' + t, probability: p });
  const segs = [{ start: 1, end: 2, text: ' Le  cinzeur, oui.', words: [w('Le', .9), w('cinzeur,', .2), w('oui.', .9)] }, { start: 2.5, end: 4, text: ' Mme Du Pont.', words: [w('Mme', .9), w('Du', .1), w('Pont.', .3)] }];
  const r = G.transcriptExtract(JSON.stringify({ segments: segs }), 'json');
  assert.deepEqual(r.temps.map(([o, s]) => [r.text.slice(o, o + 6), s]), [['Le cin', 1], ['Mme Du', 2.5]]);
  assert.deepEqual(r.douteux.map(x => r.text.slice(x.s, x.e)), ['cinzeur', 'Du Pont']);
  // whisper.cpp : morceaux de mots
  const c = G.transcriptExtract(JSON.stringify({ transcription: [{ offsets: { from: 0, to: 900 }, text: ' Le censeur.', tokens: [{ text: '[_BEG_]', p: .1 }, { text: ' Le', p: .9 }, { text: ' cen', p: .8 }, { text: 'seur', p: .1 }, { text: '.', p: .9 }] }] }), 'json');
  assert.deepEqual(c.douteux.map(x => c.text.slice(x.s, x.e)), ['censeur']);
  // une correction recale ce qui suit et retire ce qu'elle touche
  const { d } = project(r.text); Object.assign(d, { temps: r.temps, douteux: r.douteux, props: [{ id: 'p', k: 't', s: r.temps[1][0], e: r.temps[1][0] + 1 }] });
  G.replaceRangeMinimal(d, r.douteux[0].s, r.douteux[0].e, 'grand censeur');
  assert.equal(d.text.slice(d.temps[1][0], d.temps[1][0] + 6), 'Mme Du'); assert.equal(d.text.slice(d.props[0].s, d.props[0].s + 3), 'Mme');
  assert.deepEqual(d.douteux.map(x => d.text.slice(x.s, x.e)), ['Du Pont']);
});
// texte des mots et leurs heures, pour comparer d'un coup d'œil
const heures = d => G.motsDe(d).map(w => d.text.slice(w.s, w.e) + '@' + w.t0).join(' ');
const parle = (...L) => ({ segments: L.map(([t, x, speaker]) => { const m = x.split(' '); return { start: t, end: t + m.length, text: ' ' + x, speaker, words: m.map((w, i) => ({ word: ' ' + w, start: t + i, end: t + i + .8, probability: .9 })) }; }) });
const importe = o => { const r = G.transcriptExtract(JSON.stringify(o), 'json'), { d, P } = project(r.text); Object.assign(d, { temps: r.temps, mots: r.mots }); return { d, P, r }; };
test('heure de chaque mot : lue dans Whisper, WhisperX et whisper.cpp, absente ailleurs', () => {
  const { d, r } = importe(parle([1, 'Le cinzeur, oui.', 'SPEAKER_00'], [10, 'Mme Du Pont.', 'SPEAKER_01']));
  assert.equal(r.text, 'Locuteur 1 : [00:00:01] Le cinzeur, oui.\nLocuteur 2 : [00:00:10] Mme Du Pont.');
  assert.equal(heures(d), 'Le@1 cinzeur,@2 oui.@3 Mme@10 Du@11 Pont.@12');
  assert.equal(d.text.slice(G.motA(d, 11.5).s, G.motA(d, 11.5).e), 'Du'); assert.equal(G.motA(d, 6), null); assert.equal(G.motA(d, .5), null);
  const c = importe({ transcription: [{ offsets: { from: 0, to: 900 }, text: ' Le censeur.', tokens: [{ text: '[_BEG_]', offsets: { from: 0, to: 0 } }, { text: ' Le', offsets: { from: 0, to: 200 } }, { text: ' cen', offsets: { from: 200, to: 500 } }, { text: 'seur', offsets: { from: 500, to: 800 } }, { text: '.', offsets: { from: 800, to: 900 } }] }] });
  assert.equal(heures(c.d), 'Le@0 censeur.@0.2'); assert.equal(G.motsDe(c.d)[1].t1, .9);
  assert.equal(G.transcriptExtract(JSON.stringify({ segments: [{ start: 0, end: 1, text: ' Un deux.' }] }), 'json').mots, undefined);
  assert.equal(G.transcriptExtract('1\n00:00:01,000 --> 00:00:03,000\nBonjour.\n', 'srt').mots, undefined);
  // passage perdu signalé par le moteur : pas d'heures dedans
  const p = parle([0, 'Un deux.'], [60, 'Trois.']); p.segments.splice(1, 0, { start: 2, end: 60, text: '[passage non transcrit]', perte: 58 });
  assert.equal(heures(importe(p).d), 'Un@0 deux.@1 Trois.@60');
});
test('heure de chaque mot : une correction garde les heures justes', () => {
  const neuf = () => importe(parle([1, 'euh le le cinzeur a dit que non voilà', 'SPEAKER_00'], [20, 'Merci beaucoup.', 'SPEAKER_01'])).d;
  const change = (d, a, b) => { const s = d.text.indexOf(a); assert.ok(s >= 0); G.applyTextEdit(d, s, s + a.length, b, false); return heures(d); };
  const suite = ' a@5 dit@6 que@7 non@8 voilà@9 Merci@20 beaucoup.@21';
  assert.equal(change(neuf(), 'cinzeur', 'censeur'), 'euh@1 le@2 le@3 censeur@4' + suite);
  assert.equal(change(neuf(), 'euh le le', 'Le'), 'Le@3 cinzeur@4' + suite);                       // hésitation et répétition retirées
  assert.equal(change(neuf(), 'cinzeur', 'grand censeur'), 'euh@1 le@2 le@3 grand@4 censeur@4.33' + suite);   // deux mots se partagent le temps d'un seul
  assert.equal(change(neuf(), ' dit', ' bien dit'), 'euh@1 le@2 le@3 cinzeur@4' + suite);          // mot ajouté : sans heure
  assert.equal(change(neuf(), 'non', 'non,'), 'euh@1 le@2 le@3 cinzeur@4 a@5 dit@6 que@7 non,@8 voilà@9 Merci@20 beaucoup.@21');
  assert.equal(change(neuf(), ' que non', ' que\nMme Roux : [00:00:08] non'), 'euh@1 le@2 le@3 cinzeur@4' + suite);  // nouveau tour de parole
  assert.equal(change(neuf(), 'le le cinzeur a dit', 'le censeur nous a dit'), 'euh@1 le@2 censeur@3 nous@4' + suite);
  assert.equal(change(neuf(), 'euh le le cinzeur a dit que non voilà', ''), 'Merci@20 beaucoup.@21');
  assert.equal(change(neuf(), 'Locuteur 1', 'Mme de La Tour'), 'euh@1 le@2 le@3 cinzeur@4' + suite);
  const d = neuf(); G.pushUndo(['d1']); const av = heures(d); change(d, 'cinzeur', 'censeur'); G.undo(); assert.equal(heures(G.getP().documents[0]), av);
});
test('heure de chaque mot : passage retranscrit', () => {
  const { d } = importe(parle([1, 'un deux trois quatre'], [20, 'cinq six'])), s = d.text.indexOf('deux'), n = importe(parle([2.5, 'vingt et un'])), neu = n.r.text.replace(/^\S+ /, '');
  const { d: e } = importe(parle([1, 'un deux trois quatre'], [20, 'cinq six'])); G.applyTextEdit(e, s, s + 10, neu, false);
  const off = s - (n.r.text.length - neu.length); G.motsPlacer(e, s, s + neu.length, G.motsDe(n.r).map(w => ({ ...w, s: w.s + off, e: w.e + off })));
  assert.equal(heures(e), 'un@1 vingt@2.5 et@3.5 un@4.5 cinq@20 six@21');       // « quatre » (4 s) recule derrière 4,5 s : écarté
});
test('heure de chaque mot : en lot comme une par une, et rien si le texte a changé sans elles', () => {
  const L = Array.from({ length: 300 }, (_, i) => [i * 10, `phrase numero ${i} avec euh des mots`, i % 2 ? 'SPEAKER_00' : 'SPEAKER_01']);
  const a = importe(parle(...L)).d, modifs = d => { for (let k; (k = d.text.lastIndexOf('euh ')) >= 0;) G.applyTextEdit(d, k, k + 4, '', false); for (let k = d.text.length; (k = d.text.lastIndexOf('numero', k - 1)) > 0;) G.applyTextEdit(d, k, k + 6, 'numéro', false); };
  modifs(a); const un = heures(a); const b = importe(parle(...L)).d; G.motsEnLot(b, () => modifs(b)); assert.equal(heures(b), un);
  assert.equal(G.motsDe(b).length, 300 * 6); assert.ok(b.mots.length < b.text.length * 2.2);
  for (const w of G.motsDe(b)) assert.doesNotMatch(b.text.slice(w.s, w.e), /^\s|\s$/);
  b.text = b.text.replace('numéro 4', 'n° 4'); assert.deepEqual(G.motsDe(b), []);                    // autre version de Glose : heures ignorées
  // une heure aberrante est écartée sans gêner les autres
  const o = parle([0, 'un deux trois quatre']); o.segments[0].words[1].start = 500; o.segments[0].words[1].end = 501; assert.equal(heures(importe(o).d), 'un@0 trois@2 quatre@3');
});
test('Whisper qui décroche : boucle repliée, durée perdue annoncée, texte sans ponctuation découpé', () => {
  const seg = (start, end, text, o = {}) => ({ start, end, text: ' ' + text, avg_logprob: -.1, ...o });
  const L = [seg(0, 2, 'Il est parti ?'), seg(2, 3, 'Non.'), ...Array.from({ length: 9 }, (_, i) => seg(3 + i * 30, 33 + i * 30, 'Non.')), seg(273, 280, 'Le bureau délibère.'), seg(280, 290, 'Son apôtre', { avg_logprob: -2.2 }), seg(290, 300, 'devient distribué.', { avg_logprob: -2.2 }),
    ...Array.from({ length: 6 }, (_, i) => seg(300 + i * .05, 300.05 + i * .05, 'D’accord.')), seg(301, 303, 'Oui.'), seg(303, 304, 'Oui.'), seg(304, 305, 'Oui.')];
  const r = G.transcriptExtract(JSON.stringify({ segments: L }), 'json'), T = r.text.split('\n');
  assert.equal(T[0], '[00:00:00] Il est parti ? Non.'); assert.equal(T[1], '[00:00:03] [passage non transcrit par Whisper : 4 min 30]');
  assert.match(T[2], /^\[00:04:33\] Le bureau délibère\. Son apôtre devient distribué\. D’accord\. Oui\. Oui\. Oui\.$/);
  assert.deepEqual(r.douteux.map(x => r.text.slice(x.s, x.e)), ['[passage non transcrit par Whisper : 4 min 30]', 'Son apôtre devient distribué.']);
  assert.equal(r.transcript.perdu, 290); assert.match(r.warn, /4 min 50/);
  const long = G.transcriptExtract(JSON.stringify({ segments: Array.from({ length: 200 }, (_, i) => seg(i, i + 1, 'des mots sans ponctuation ' + i)) }), 'json');
  assert.ok(long.text.split('\n').every(p => p.length < 1100) && !long.warn);
});
test('rôles devinés : l’enquêteur est celui qui questionne nettement plus, sinon rien n’est tranché', () => {
  const T = (v, n, q) => Array.from({ length: n }, (_, i) => `${v} : ${i < q ? 'Et alors, vous y alliez ?' : 'Oui, voilà.'}`), roles = (...L) => Object.values(G.detectSpeakers(project(L.flat().join('\n')).d, {})).map(x => x.role);
  assert.deepEqual(roles(T('Voix 1', 20, 2), T('Voix 2', 10, 4), T('Voix 3', 20, 1)), ['enquete', 'enqueteur', 'enquete']);
  assert.deepEqual(roles(T('Voix 1', 10, 3), T('Voix 2', 10, 2)), ['enquete', 'enquete']);
  assert.deepEqual(roles(T('Voix 1', 10, 8), T('Voix 2', 10, 4)), ['enqueteur', 'enquete']);
});
test('TXT Whisper horodaté et TXT brut', () => {
  const lines = Array.from({ length: 6 }, (_, i) => `[00:0${i}.000 --> 00:0${i}.900] phrase ${i}.`).join('\n');
  assert.match(G.txtExtract(lines).text, /^\[00:00:00\] phrase 0\. phrase 1\./);
  const raw = Array.from({ length: 30 }, (_, i) => 'ligne courte ' + i).join('\n');
  assert.ok(G.txtExtract(raw).text.split('\n').length < 5);
  assert.equal(G.txtExtract('Un\n\nDeux\nsuite').text, 'Un\nDeux suite');
});
test('édition du texte : recalage des codages', () => {
  const { P, d } = project('Alpha beta gamma.\nDelta epsilon.');
  P.refs.push({ id: 'a', docId: 'd1', codeId: 'c', start: 6, end: 10 },   // « beta »
    { id: 'b', docId: 'd1', codeId: 'c', start: 18, end: 23 },              // « Delta »
    { id: 'c', docId: 'd1', codeId: 'c', start: 11, end: 16 });             // « gamma »
  G.replaceRangeMinimal(d, 0, 17, 'Alpha très beta gamma.');
  const t = r => d.text.slice(r.start, r.end);
  assert.equal(t(P.refs[0]), 'beta'); assert.equal(t(P.refs[1]), 'Delta'); assert.equal(t(P.refs[2]), 'gamma');
  G.applyTextEdit(d, P.refs[2].start - 1, P.refs[2].end + 1, ' ');      // supprime « gamma. »… le codage devient orphelin
  assert.equal(P.refs[2].orphan, true);
  assert.equal(d.edited.n, 2);
});
test('annuler le retrait d’une source rend la source et ses codages ; rétablir la retire de nouveau', () => {
  const { P, d } = project('Alpha beta.'); P.refs.push({ id: 'a', docId: 'd1', codeId: 'c', start: 0, end: 5 });
  G.pushUndo(null, true); P.documents = []; P.refs = [];
  G.undo(); assert.equal(P.documents[0], d); assert.equal(P.refs.length, 1);
  // une action ordinaire ne touche pas à la liste des sources : une source importée entre-temps reste
  G.pushUndo(); P.documents.push({ id: 'd2', text: '' }); G.undo(); assert.equal(P.documents.length, 2);
});
test('édition : insertion au bord d’un codage', () => {
  const { P, d } = project('abc def');
  P.refs.push({ id: 'a', docId: 'd1', codeId: 'c', start: 4, end: 7 });
  G.applyTextEdit(d, 4, 4, 'X');   // juste avant : le codage glisse
  assert.equal(d.text.slice(P.refs[0].start, P.refs[0].end), 'def');
  G.applyTextEdit(d, 8, 8, 'Y');   // juste après : il ne grandit pas
  assert.equal(d.text.slice(P.refs[0].start, P.refs[0].end), 'def');
});
test('annulation d’une édition de texte', () => {
  const { P, d } = project('Bonjour le monde.');
  P.refs.push({ id: 'a', docId: 'd1', codeId: 'c', start: 11, end: 16 });
  G.pushUndo(['d1']); G.applyTextEdit(d, 0, 7, 'Salut');
  assert.equal(d.text, 'Salut le monde.'); G.undo();
  const d2 = G.getP().documents[0]; assert.equal(d2.text, 'Bonjour le monde.'); assert.equal(d2.text.slice(G.getP().refs[0].start, G.getP().refs[0].end), 'monde');
});
test('note de bas de page : champs, date longue, champs vides', () => {
  const { P, d } = project('x');
  const A = n => P.attributes.find(a => a.name === n);
  d.attrs[A('Enquêté / auteur').id] = 'Mme Dupont'; d.attrs[A('Date').id] = '2025-03-01';
  assert.equal(G.citeRef({ docId: 'd1', start: 0 }, 'Entretien avec {Enquêté}, {Fonction}, {Date:long}.', false), 'Entretien avec Mme Dupont, 1er mars 2025.');
});
test('repli des accents : longueur identique', () => {
  const { d } = project('Œuvre — déontologie « élue » İstanbul 😀 fin');
  const f = G.foldedText(d, true, false); assert.equal(f.length, d.text.length);
  assert.ok(f.includes('deontologie')); assert.ok(f.includes('elue'));
});
test('garde de version', () => {
  assert.throws(() => G.migrate({ schema: G.SCHEMA + 1, documents: [], codes: [], refs: [] }), e => e.name === 'VersionError');
});
test('comparaison de versions (mises à jour)', () => {
  // cmpVer est cherchée dans tous les modules : elle peut changer de fichier (refonte des couches v31–v38)
  const src = fs.readdirSync(SRC).filter(f => f.endsWith('.js')).map(f => fs.readFileSync(path.join(SRC, f), 'utf8')).find(t => /^const cmpVer = /m.test(t));
  assert.ok(src, 'cmpVer introuvable dans app/src');
  const cmpVer = (0, eval)('(' + /^const cmpVer = (.+);\n/m.exec(src)[1] + ')');
  assert.ok(cmpVer('3.10.0', '3.9.9') > 0); assert.ok(cmpVer('3.2.0', '3.2.0') === 0); assert.ok(cmpVer('3.2', '3.2.1') < 0);
});
test('3.3 : correspondances recalées après une édition, dossiers et liens annulables', () => {
  const { P, d } = project('Un deux trois. Quatre cinq.');
  P.xlinks.push({ id: 'l1', type: 'confirme', note: '', created: 1 });
  P.xends.push({ id: 'e1', linkId: 'l1', side: 'a', docId: 'd1', start: 15, end: 27 });   // « Quatre cinq. »
  G.applyTextEdit(d, 0, 2, 'Zéro un');
  assert.equal(d.text.slice(P.xends[0].start, P.xends[0].end), 'Quatre cinq.');
  P.folders.push({ id: 'f1', name: 'A', parentId: null, order: 1, docIds: ['d1'] });
  G.pushUndo(); P.folders = []; P.xlinks = []; P.xends = []; G.undo();
  const Q = G.getP(); assert.equal(Q.folders.length, 1); assert.equal(Q.xlinks.length, 1); assert.equal(Q.xends.length, 1);
  const M = G.migrate({ app: 'glose', schema: 4, id: 'x', name: 'x', documents: [], codes: [], refs: [] });
  assert.deepEqual([M.folders, M.xlinks, M.xends], [[], [], []]);
});
test('édition : la mise en forme ne s’étend pas au texte saisi (appel de note en exposant)', () => {
  const t = 'Patrick Kanner[8] et la suite.';
  const { d } = project(t); const a = t.indexOf('[8]');
  d.marks = [{ s: a, e: a + 3, t: 'sup' }, { s: a, e: a + 3, t: 'i' }, { s: 0, e: 7, t: 'b' }, { s: t.indexOf('suite'), e: t.indexOf('suite') + 5, t: 'i' }];
  // on remplace « [8] et la » par une phrase entière contenant l'appel
  G.replaceRangeMinimal(d, 0, t.length, 'Patrick Kanner, et qui a été appuyé [8] par des collègues en séance, et la suite.');
  const sup = d.marks.filter(m => m.t === 'sup' || (m.t === 'i' && d.text.slice(m.s, m.e) !== 'suite'));
  assert.ok(sup.every(m => m.e - m.s <= 3), 'aucun exposant ni italique étendu : ' + JSON.stringify(sup.map(m => d.text.slice(m.s, m.e))));
  assert.equal(d.text.slice(...[d.marks.find(m => m.t === 'b')].map(m => [m.s, m.e])[0]), 'Patrick');
  assert.ok(d.marks.some(m => m.t === 'i' && d.text.slice(m.s, m.e) === 'suite'), 'mise en forme après le passage : recalée');
  // correction à l'intérieur d'un mot en italique : le mot reste en italique
  const { d: d2 } = project('le Journl officiel'); d2.marks = [{ s: 3, e: 18, t: 'i' }];
  G.replaceRangeMinimal(d2, 0, d2.text.length, 'le Journal officiel');
  assert.equal(d2.text.slice(d2.marks[0].s, d2.marks[0].e), 'Journal officiel');
  // réparation des projets touchés
  const P = G.newProject('R', 'mixte'); P.documents.push({ id: 'r', name: 'R', text: 'Kanner. et qui a été appuyé par des collègues, qui a confirmé', marks: [{ s: 8, e: 45, t: 'sup' }, { s: 8, e: 45, t: 'i' }, { s: 0, e: 6, t: 'i' }, { s: 1, e: 3, t: 'sup' }] });
  const o = G.migrate(P);
  assert.deepEqual((o || P).documents[0].marks.map(m => m.t + m.s), ['i0', 'sup1']);
});
test('palette de 50 teintes : passage depuis la 4 (douze teintes)', () => {
  const base = ['#3579b4', '#d68549', '#439458', '#964b78', '#cfa441', '#1f9197', '#c86678', '#595faf', '#869546', '#875ca5', '#886345', '#657383'];
  const P = G.newProject('Pal', 'mixte'); P.palette = 4;
  P.codes = base.map((c, i) => ({ id: 'c' + i, name: 'Code ' + i, color: c, order: i }));
  P.codes.push({ id: 'd1', name: 'Doublon bleu', color: '#3579b4', order: 20 }, { id: 'd2', name: 'Treizième', color: G.nuance('#3579b4', 0), order: 21 }, { id: 'm', name: 'Couleur à moi', color: '#123456', order: 22 });
  P.codes.push({ id: 's1', name: 'Sous-code choisi', parentId: 'c0', color: '#a7c3e0', order: 0 }, { id: 's2', name: 'Sous-code du doublon', parentId: 'd1', color: '#3579b4', order: 0 });
  // la nuance n° 3 choisie à la main pour s1 doit rester : on la reprend de la fonction de l'application
  P.codes.find(c => c.id === 's1').color = G.nuance('#3579b4', 3);
  P.refs.push({ id: 'r', docId: 'x', codeId: 'c0', start: 0, end: 1 });
  const o = G.migrate(P) || P;
  const by = id => o.codes.find(c => c.id === id).color;
  assert.deepEqual(base.map((_, i) => by('c' + i)), base, 'les douze teintes d’origine ne bougent pas');
  const top = o.codes.filter(c => !c.parentId).map(c => c.color);
  assert.equal(new Set(top).size, top.length, 'plus aucun doublon');
  assert.equal(by('m'), '#123456', 'couleur choisie à la main : gardée');
  assert.ok(top.filter(c => c !== '#123456').every(c => G.PALETTE.includes(c)) && G.PALETTE.length === 50 && new Set(G.PALETTE).size === 50);
  assert.equal(by('s1'), G.nuance('#3579b4', 3), 'nuance choisie gardée quand le parent ne change pas');
  assert.equal(by('s2'), G.nuance(by('d1'), 0), 'sous-code d’un code recoloré : nuance du nouveau parent');
  assert.equal(o.palette, 5);
  assert.ok(o.journal.some(j => /50 teintes : 2 codes/.test(j.text)), JSON.stringify(o.journal.map(j => j.text)));
  // un projet déjà sans doublon : rien ne change, rien n'est signalé
  const Q = G.newProject('Q', 'mixte'); Q.palette = 4; Q.codes = base.slice(0, 5).map((c, i) => ({ id: 'q' + i, name: 'Q' + i, color: c })); Q.refs.push({ id: 'r' });
  const o2 = G.migrate(Q) || Q;
  assert.deepEqual(o2.codes.map(c => c.color), base.slice(0, 5)); assert.ok(!o2.journal.some(j => /50 teintes/.test(j.text)));
});

test('sauvegardes : les étiquetées et les jalons survivent à la rotation', () => {
  const now = new Date(2026, 11, 10, 12, 0, 0).getTime(), p = n => String(n).padStart(2, '0');
  const name = (t, label) => { const d = new Date(t); return `projet-${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}_${p(d.getHours())}h${p(d.getMinutes())}m${p(d.getSeconds())}s-${label}.json`; };
  const names = [];
  for (let i = 0; i < 4 * 24 * 60; i++) names.push(name(now - i * 15 * 6e4, 'auto'));          // 60 jours de sauvegardes toutes les 15 min
  const old = name(now - 40 * 864e5, 'avant-suppression-code'), mile = name(now - 300 * 864e5, 'jalon-envoi-directeur');
  names.push(old, mile, 'notes-perso.json');
  for (let i = 0; i < 14; i++) names.push(name(now - i * 3600e3 - 1000, 'avant-fusion'));
  const keep = G.bkKeep(names, now);
  assert.ok(keep.has(old), 'une sauvegarde avant suppression de code vieille de 40 jours reste');
  assert.ok(keep.has(mile), 'un jalon n’est jamais effacé'); assert.ok(keep.has('notes-perso.json'), 'nom inconnu : on n’y touche pas');
  assert.equal(names.filter(n => n.endsWith('-avant-fusion.json') && keep.has(n)).length, 10, '10 dernières de chaque opération');
  const autos = names.filter(n => n.endsWith('-auto.json') && keep.has(n));
  assert.ok(autos.includes(names[0]), 'la plus récente reste');
  assert.ok(autos.length >= 12 + 20 + 29 && autos.length <= 12 + 24 + 31 + 6, `nombre d’automatiques gardées : ${autos.length}`);
  assert.ok(autos.some(n => n.startsWith('projet-2026-10-')), 'une sauvegarde de plus d’un mois reste (une par semaine)');
});
test('sélection : un horodatage coupé ou au bord est laissé de côté', () => {
  const t = 'Enquêteur : [00:01:05] Avez-vous observé une évolution ? [00:01:30]';
  const i = t.indexOf('Avez'), ts = t.indexOf('[00:01:05]');
  assert.deepEqual(G.trimTimestamps(t, i - 2, i + 9), [i, i + 9], 'début sur le « ] »');
  assert.deepEqual(G.trimTimestamps(t, ts, i + 9), [i, i + 9], 'début juste avant l’horodatage');
  const q = t.indexOf('?') + 1;
  assert.deepEqual(G.trimTimestamps(t, i, t.length), [i, q], 'horodatage final retiré');
  assert.deepEqual(G.trimTimestamps(t, i, i + 9), [i, i + 9], 'sans horodatage : rien ne change');
});
test('pseudonymisation : mot entier, sans tenir compte de la casse, en une passe', () => {
  const { P, d } = project('x');
  P.settings.pseudoTable = [{ from: 'Paul', to: 'Marc' }, { from: 'Marc', to: 'Luc' }, { from: 'Jean-Paul', to: 'Jacques' }, { from: 'Saint-Étienne', to: 'Ville A' }, { from: 'C.H.U.', to: 'l’hôpital' }];
  d.speakers = { 'E1': { pseudonym: 'Enquêtée 1' } };
  const t = G.pseudonymize('Paul et paul, PAUL ; Paulette et Jean-Paul ; Marc ; Saint-étienne ; au C.H.U. ; E1 : oui ; E12 non', d);
  assert.equal(t, 'Marc et Marc, MARC ; Paulette et Jacques ; Luc ; Ville A ; au l’hôpital ; Enquêtée 1 : oui ; E12 non');
  assert.equal(G.pseudonymize('l’entretien de Paul, d’Paul', null), 'l’entretien de Marc, d’Marc');
  P.settings.pseudoTable = []; assert.equal(G.pseudonymize('Paul', null), 'Paul');
});
test('mises à jour : correctifs ordinaires au plus une fois par semaine, urgents tout de suite', () => {
  const src = fs.readFileSync(path.join(SRC, 'updates.js'), 'utf8');
  const part = src.slice(src.indexOf('const WEEK'), src.indexOf('const frDate'));
  const { updateDue } = new Function('prefs', part + '; return { updateDue };')(() => ({}));
  const now = 1e12, day = 864e5, patch = { version: '4.1.5', patch: { size: 4e6 }, notes: ['Recherche plus rapide'] };
  assert.equal(updateDue(patch, {}, now), true, 'premier correctif : présenté');
  assert.equal(updateDue(patch, { patchShown: now - 2 * day }, now), false, 'un correctif présenté il y a 2 jours : on attend');
  assert.equal(updateDue(patch, { patchShown: now - 8 * day }, now), true, 'une semaine après : présenté');
  assert.equal(updateDue({ ...patch, notes: ['Important : protège vos sauvegardes'] }, { patchShown: now - day }, now), true, 'urgent : tout de suite');
  assert.equal(updateDue({ version: '4.2.0', notes: [] }, { patchShown: now - day }, now), true, 'version complète : pas de délai');
  assert.equal(updateDue(patch, { remind: { v: '4.1.5', until: now + day } }, now), false, '« Me le rappeler dans une semaine »');
  assert.equal(updateDue(patch, { remind: { v: '4.1.4', until: now + day } }, now), true, 'le rappel ne vaut que pour sa version');
  assert.equal(updateDue(patch, { skip: '4.1.5' }, now), false, 'ancien « Ignorer cette version » respecté');
});
test('confidentialité : attributs, texte libre et nom des sources', () => {
  const { P, d } = project('x');
  d.name = 'Entretien Marie Dupont'; d.privacy = 'pseudo'; d.pseudonym = 'Hélène';
  const A = n => ({ name: n });
  assert.equal(G.attrConf(A('Nom de l’enquêtée'), d, true), 'Hélène');
  assert.equal(G.attrConf(A('Prénom'), d, true), 'Hélène');
  assert.equal(G.attrConf(A('Nombre d’enfants'), d, true), null, '« Nombre » n’est pas un nom');
  assert.equal(G.attrConf(A('Enquêteur'), d, true), null, 'l’enquêteur est le chercheur');
  assert.equal(G.attrConf(A('Lieu de l’entretien'), d, true), '', 'lieu masqué');
  assert.equal(G.attrConf(A('Établissement'), d, true), '');
  assert.equal(G.attrConf(A('Âge'), d, true), null, 'âge gardé');
  assert.equal(G.attrConf(A('Profession'), d, true), null);
  assert.equal(G.attrConf(A('Lieu'), d, false), null, 'sans confidentialité : rien ne change');
  assert.equal(G.attrConf(A('Lieu'), { ...d, privacy: 'normal' }, true), null, 'source citable : rien ne change');
  const n = { id: 'd2', name: 'Archives Martin', privacy: 'nocite', text: '', speakers: {}, attrs: {} }; P.documents.push(n);
  P.settings.pseudoTable = [{ from: 'Dupont', to: 'D.' }];
  assert.equal(G.confText('Source importée : « Entretien Marie Dupont.docx » ; « Archives Martin » ; Mme Dupont'), 'Source importée : « Hélène.docx » ; « [source non citable] » ; Mme D.');
  assert.equal(G.docDisplayName({ ...d, pseudonym: '' }, true), 'Source 1', 'pseudonymisée sans pseudonyme : jamais le vrai nom');
  assert.equal(G.docDisplayName(d, false), 'Entretien Marie Dupont');
});
test('source pseudonymisée : le nom de l’enquêté et son libellé de locuteur sont remplacés partout', () => {
  const { P, d } = project('Claire Ardent : Bonjour. Enquêteur : Merci, madame Ardent.');
  P.attributes = [{ id: 'a1', name: 'Enquêté / auteur' }, { id: 'a2', name: 'Enquêteur' }];
  d.attrs = { a1: 'Claire Ardent', a2: 'Jean Martin' }; d.privacy = 'pseudo'; d.pseudonym = 'Hélène';
  d.speakers = { 'Claire Ardent': { role: 'enquete' }, 'Enquêteur': { role: 'enqueteur' } };
  assert.equal(G.pseudonymize(d.text, d), 'Hélène : Bonjour. Enquêteur : Merci, madame Hélène.');
  assert.equal(G.speakerOut(d, 'Claire Ardent', true), 'Hélène'); assert.equal(G.speakerOut(d, 'Enquêteur', true), 'Enquêteur');
  assert.equal(G.speakerOut(d, 'Claire Ardent', false), 'Claire Ardent');
  d.privacy = 'normal'; assert.equal(G.pseudonymize(d.text, d), d.text, 'source citable : rien sans la table');
});

test('nom corrigé partout : pseudonymisé sous toutes ses orthographes', () => {
  const { P, d } = project('Paul Decorel, puis Deccorel et Dekorel.'); P.settings.pseudoTable = [{ from: 'Decorel', to: 'Martin' }];
  assert.equal(G.pseudonymize(d.text, d), 'Paul Martin, puis Deccorel et Dekorel.');
  P.noms = [{ vers: 'Deccorel', formes: ['Decorel', 'Dekorel'], retenir: true }];
  assert.equal(G.pseudonymize(d.text, d), 'Paul Martin, puis Martin et Martin.');
  assert.deepEqual(G.pseudoPairs(d).filter(p => !p.alias).map(p => p.from), ['Deccorel']);      // du pseudonyme au nom : la bonne orthographe seulement
  P.settings.pseudoTable = [{ from: 'Decorel', to: 'Martin' }, { from: 'Deccorel', to: 'Durand' }];
  assert.equal(G.pseudonymize('Decorel, Deccorel', d), 'Martin, Durand');                        // ce que dit la table l'emporte
});
test('modifier le texte recale aussi les mémos de la marge', () => {
  const { P, d } = project('un deux trois'); P.memos = [{ id: 'm', title: '', text: '', links: [{ t: 'pos', id: 'd1', start: 8, end: 13 }] }];
  G.applyTextEdit(d, 0, 2, 'quatre', false); const l = P.memos[0].links[0]; assert.equal(d.text.slice(l.start, l.end), 'trois');
});
test('relire le fichier source recale les mémos de la marge, sans en perdre', () => {
  const { P } = project(''); const lien = (start, end, id = 'd1') => ({ links: [{ t: 'pos', id, start, end }] }), old = 'un deux trois quatre';
  P.memos = [lien(8, 13), lien(14, 20), lien(8, 13, 'd2')]; const neu = 'zéro un deux trois cinq'; G.reanchorMemos('d1', old, neu);
  const [a, b, c] = P.memos.map(m => m.links[0]); assert.equal(neu.slice(a.start, a.end), 'trois');
  assert.ok(b.start >= 0 && b.end <= neu.length && b.start <= b.end); assert.deepEqual([c.start, c.end], [8, 13]);
});
test('annuler la relecture du fichier source rend aussi l’ancien texte : les codages restent sur leur passage', async () => {
  const { P, d } = project('Un début.\nLe passage codé est ici.'), s = d.text.indexOf('passage'), neu = 'Un très long ajout en tête du fichier.\n' + d.text, avant = d.text; d.path = 's.txt';
  P.refs.push({ id: 'r', docId: 'd1', codeId: 'c', start: s, end: s + 12 });
  G.FS.dir = { getFileHandle: async () => ({ getFile: async () => new File([neu], 's.txt') }) };
  try { await G.reimportDoc(d, { force: true }); } finally { G.FS.dir = null; }
  const lu = () => { const r = G.getP().refs[0]; return d.text.slice(r.start, r.end); };
  assert.equal(d.text, neu); assert.equal(lu(), 'passage codé');
  G.undo(); assert.equal(d.text, avant); assert.equal(lu(), 'passage codé');
});
