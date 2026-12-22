/* le moteur de l'assistance rend sa mémoire quand il ne sert plus, et repart à la demande suivante */
import test from 'node:test'; import assert from 'node:assert/strict'; import { createRequire } from 'node:module'; import { EventEmitter } from 'node:events'; import Module from 'node:module';
const require = createRequire(import.meta.url);
test('assistance : le moteur au repos est fermé, puis relancé', async t => {
  const nes = [], H = {};
  const electron = {
    app: { getPath: () => '/nulle-part', on() { } }, powerMonitor: { isOnBatteryPower: () => false },
    utilityProcess: { fork() { const p = new EventEmitter(); p.mort = false; p.kill = () => { p.mort = true; }; p.postMessage = m => { if (m.t === 'init') queueMicrotask(() => p.emit('message', { t: 'ready' })); else p.demande = m; }; nes.push(p); return p; } }
  };
  const charge = Module._load; Module._load = function (n, ...a) { return n === 'electron' ? electron : n === '../reseau.js' ? {} : charge.call(this, n, ...a); };
  t.after(() => { Module._load = charge; });
  require('../../desktop/ia/gestion.js').register({ handle: (n, f) => { H[n] = f; } }, f => f, () => { });
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const tour = () => new Promise(setImmediate), rendre = p => p.emit('message', { t: 'ok', id: p.demande.id, q: [], s: [], dim: 4 });
  const a = H['ia:embed'](['un']); await tour(); t.mock.timers.tick(300e3); assert.equal(nes[0].mort, false, 'jamais fermé pendant un calcul');
  rendre(nes[0]); await a; t.mock.timers.tick(30e3); assert.equal(nes[0].mort, false);
  const b = H['ia:embed'](['deux']); await tour(); assert.equal(nes.length, 1, 'le même moteur resservi'); rendre(nes[0]); await b;
  t.mock.timers.tick(61e3); assert.equal(nes[0].mort, true, 'fermé au repos');
  const c = H['ia:embed'](['trois']); await tour(); assert.equal(nes.length, 2);
  nes[0].emit('exit', 15); rendre(nes[1]);                     // l'ancien se termine après le départ du nouveau
  assert.equal((await c).dim, 4); assert.equal(nes[1].mort, false);
});
