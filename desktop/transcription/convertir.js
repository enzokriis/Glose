/* Glose — © Enzo Jadot. Logiciel libre sous licence CeCILL v2.1 (voir LICENCE à la racine du dépôt). */
/* Glose — transcription locale : n'importe quel enregistrement → WAV 16 kHz mono, sans rien installer.
   Sur Mac, l'outil du système (afconvert) lit le fichier au fil de l'eau ; ailleurs, et pour les formats qu'il ignore, le lecteur de Chromium. */
'use strict';
const { BrowserWindow, session } = require('electron');
const { spawn } = require('child_process');
const fs = require('fs'), fsp = fs.promises, path = require('path');
const RESEAU = require('../reseau.js');
const SON = require('./son.js');

const lisible = async p => { try { const w = await SON.ouvrirWav(p); await w.f.close(); return w.duree; } catch { return 0; } };
function afconvert(src, dest, signal) {
  return new Promise(res => {
    const p = spawn('/usr/bin/afconvert', [src, dest, '-f', 'WAVE', '-d', 'LEI16@16000', '-c', '1', '--mix'], { stdio: 'ignore', signal });
    p.on('error', () => res(false)); p.on('exit', c => res(c === 0));
  });
}
let ses = null;
async function chromium(src, dest, signal) {
  if (!ses) { ses = session.fromPartition('glose-son'); await RESEAU.couperInterface(ses, u => /\/transcription\/decodeur\.html$/.test(new URL(u).pathname)); }
  const { size } = await fsp.stat(src); if (size > 2 ** 31 - 1) throw new Error('fichier trop gros');
  const w = new BrowserWindow({ show: false, width: 200, height: 100, webPreferences: { session: ses, preload: path.join(__dirname, 'decodeur-preload.js'), sandbox: true, contextIsolation: true, nodeIntegration: false, backgroundThrottling: false } });
  w.on('close', e => e.preventDefault());        // quitter demande d'abord d'enregistrer, et on peut y renoncer : la lecture du son continue jusque-là
  const o = await fsp.open(dest, 'w'); let n = 0; await o.write(SON.enteteWav(0));
  try {
    await w.loadFile(path.join(__dirname, 'decodeur.html'));
    await new Promise((ok, non) => {
      if (signal?.aborted) return non(new Error('arrêt'));
      signal?.addEventListener('abort', () => non(new Error('arrêt')), { once: true });
      w.webContents.on('render-process-gone', () => non(Object.assign(new Error('mémoire'), { code: 'memoire' })));
      w.webContents.ipc.handle('son-bloc', async (_e, d) => { await o.write(d); n += d.length; });
      w.webContents.ipc.on('son-fini', (_e, err) => err ? non(new Error(err)) : ok());
      fsp.readFile(src).then(d => w.webContents.send('son', d), non);
    });
    await o.write(SON.enteteWav(n), 0, 44, 0);
  } finally { await o.close(); if (!w.isDestroyed()) w.destroy(); }
}
/* rend la durée en secondes */
async function convertir(src, dest, signal) {
  if (process.platform === 'darwin' && await afconvert(src, dest, signal)) { const d = await lisible(dest); if (d) return d; }
  if (signal?.aborted) throw new Error('arrêt');
  await chromium(src, dest, signal); return lisible(dest);
}
module.exports = { convertir };
