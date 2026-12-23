// Enregistrement du projet et comptes de codes : les raccourcis donnent exactement le même résultat que le calcul complet
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const lire = n => { const f = new URL(`../src/${n}.js`, import.meta.url); return fs.existsSync(f) ? fs.readFileSync(f, 'utf8') : ''; };
const g = globalThis; g.window = g; g.localStorage = { getItem: () => null, setItem() { }, removeItem() { } };
const G = (0, eval)(`(() => {${lire('core')}\n${lire('assainir')}\nreturn { serialize, serializeBytes, codeCompteur, codeStats, newProject, setP: v => { P = v; } }; })()`);
const projet = text => { const P = G.newProject('T', 'mixte'), d = { id: 'd1', name: 'Doc', text, marks: [], ptypes: {}, attrs: {}, speakers: {} }; P.documents.push(d); G.setP(P); return { P, d }; };

test('enregistrement : les octets gardés d’une fois sur l’autre suivent toute modification du texte et des heures', () => {
  const { P, d } = projet('Été « Œuvre » 😀 \u2028 "x" \\ fin');
  const relu = () => JSON.parse(new TextDecoder().decode(G.serializeBytes()));
  const vrai = () => { const o = JSON.parse(JSON.stringify(P, (k, v) => k.startsWith('_') ? undefined : v)); assert.deepEqual(relu(), o); assert.deepEqual(JSON.parse(G.serialize()), o); };
  vrai(); d.mots = 'abc|1,2,3,4'; vrai(); d.text += ' suite'; vrai(); d.mots = 'def|5'; d.memo = 'é'; vrai(); d.mots = ''; vrai(); delete d.mots; d._cache = 1; vrai();
  P.documents.push({ id: 'd2', name: 'Vide', text: '' }); vrai(); P.documents.shift(); vrai(); P.documents = []; vrai();
});
test('compteur de codes : mêmes nombres que code par code, sous-codes compris', () => {
  const { P } = projet('un deux trois');
  P.codes = [{ id: 'a' }, { id: 'b', parentId: 'a' }, { id: 'c', parentId: 'b' }, { id: 'z' }];
  P.refs = [['a', 'd1'], ['b', 'd1'], ['b', 'd2'], ['c', 'd3'], ['c', 'd3', true]].map(([codeId, docId, orphan], i) => ({ id: 'r' + i, codeId, docId, orphan }));
  const n = G.codeCompteur(); for (const c of P.codes) for (const agg of [false, true]) assert.deepEqual(n(c.id, agg), G.codeStats(c.id, agg));
  assert.deepEqual(n('a', true), { refs: 4, docs: 3 });
});
