/* Glose — © Enzo Jadot. Logiciel libre sous licence CeCILL v2.1 (voir LICENCE à la racine du dépôt). */
// Processus à part pour séparer les voix : sa mémoire est rendue avant que Whisper ne démarre.
'use strict';
const ctl = new AbortController();
process.parentPort.on('message', async ({ data }) => {
  if (data.t === 'arret') return ctl.abort();
  try { const tours = await require('./voix.js').tours({ ...data.o, signal: ctl.signal, avancer: x => process.parentPort.postMessage({ t: 'avance', x }) }); process.parentPort.postMessage({ t: 'fini', tours }); }
  catch (e) { process.parentPort.postMessage({ t: 'erreur', message: String(e && e.message || e) }); }
});
