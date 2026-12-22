/* Glose — © Enzo Jadot. Logiciel libre sous licence CeCILL v2.1 (voir LICENCE à la racine du dépôt). */
const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('decodeur', {
  surFichier: f => ipcRenderer.once('son', (_e, d) => f(d.buffer.slice(d.byteOffset, d.byteOffset + d.byteLength))),
  ecrire: b => ipcRenderer.invoke('son-bloc', new Uint8Array(b)), fini: e => ipcRenderer.send('son-fini', e),
});
