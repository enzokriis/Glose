import test from 'node:test'; import assert from 'node:assert/strict'; import { createRequire } from 'node:module';
const montre = createRequire(import.meta.url)('../../desktop/transcription/reste.js');
/* 57 min de son en blocs de 25 s, deux fois plus vite que le temps réel, avec des blocs irréguliers et le modèle relu tous les 20 blocs */
function essai(vitesse) {
  const m = montre(); let t = 0, fait = 0; const total = 3420, L = []; m.depart(0);
  for (let i = 0; fait < total; i++) { const d = Math.min(25, total - fait); t += d / vitesse(i) * (.6 + .8 * ((i * 7) % 10) / 9) + (i % 20 ? 0 : 6); fait += d; L.push([t, m.pose(d, total - fait, t)]); }
  return { L: L.filter(x => x[1] != null), fin: t };
}
test('temps restant : ne remonte pas à vitesse constante, et tombe juste', () => {
  const { L, fin } = essai(() => 2);
  for (let i = 1; i < L.length; i++) assert.ok(L[i][1] <= L[i - 1][1] + 20, `remonte de ${L[i][1] - L[i - 1][1]} s`);
  for (const [t, r] of L.filter(x => x[0] > 200)) assert.ok(Math.abs(r - (fin - t)) < Math.max(90, .2 * (fin - t)), `${Math.round(t)} s : annoncé ${r}, vrai ${Math.round(fin - t)}`);
  assert.equal(L.at(-1)[1], 0);
});
test('temps restant : un ralentissement qui dure est annoncé', () => {
  const { L, fin } = essai(i => i < 40 ? 2 : 1); const [t, r] = L.findLast(x => x[0] < fin * .75); assert.ok(r > .7 * (fin - t), `annoncé ${r}, vrai ${Math.round(fin - t)}`);
});
test('temps restant : une veille de l’ordinateur ne compte pas', () => {
  const m = montre(); m.depart(0); let t = 0; for (let i = 1; i <= 10; i++) m.pose(25, 1000 - 25 * i, t += 12); const a = m.pose(25, 725, t + 12), b = m.pose(25, 700, t + 9000); assert.equal(a, b);
});
