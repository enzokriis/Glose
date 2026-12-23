/* Glose — © Enzo Jadot. Logiciel libre sous licence CeCILL v2.1 (voir LICENCE à la racine du dépôt). */
// Pont sécurisé entre l'interface et le système de fichiers du Mac.
const { contextBridge, ipcRenderer, webUtils } = require('electron');
const call = (ch, ...a) => ipcRenderer.invoke(ch, ...a);
// sous Windows, l'interface manipule des chemins à barres obliques « / » (que Windows accepte aussi)
const fwd = p => process.platform === 'win32' && typeof p === 'string' ? p.replace(/\\/g, '/') : p;
const callP = (ch, ...a) => call(ch, ...a).then(fwd);
contextBridge.exposeInMainWorld('gloseNative', {
  platform: process.platform,
  info: () => call('info'),
  glass: () => call('glass'),
  installPatch: () => call('installPatch'),
  revertPatch: () => call('revertPatch'),
  uiReady: () => call('uiReady'),
  onGlass: cb => ipcRenderer.on('glass', (_e, g) => cb(g)),
  checkUpdate: () => call('checkUpdate'),
  // 4.2 : version complète téléchargée et vérifiée par Glose, que l'utilisateur glisse à la place de l'ancienne
  fullDownload: () => call('fullDownload'),
  fullCancel: () => call('fullCancel'),
  fullReveal: () => call('fullReveal'),
  onFullProgress: cb => ipcRenderer.on('fullProgress', (_e, p) => cb(p)),
  appLocation: () => callP('appLocation'),
  appReveal: () => call('appReveal'),
  quitApp: () => call('quitApp'),
  getChannel: () => call('getChannel'),
  setChannel: c => call('setChannel', c),
  pickDir: o => callP('pickDir', o),
  pickSave: (name, filters) => callP('pickSave', name, filters),
  readFile: p => call('readFile', p),
  stat: p => call('stat', p),
  list: p => call('list', p),
  mkdir: p => call('mkdir', p),
  writeAtomic: (p, data) => call('writeAtomic', p, data),
  remove: p => call('remove', p),
  copyFile: (a, b) => call('copyFile', a, b),
  openExternal: u => call('openExternal', u),
  openPath: p => call('openPath', p),
  showItem: p => call('showItem', p),
  addRecent: p => call('addRecent', p),
  setRecentMenu: l => call('setRecentMenu', l),
  setMenuExtras: l => call('setMenuExtras', l),
  setTitle: t => call('setTitle', t),
  setDirty: d => call('setDirty', d),
  sonRendre: () => call('sonRendre'),
  ocrImage: (png, lang) => call('ocrImage', png, lang),
  manualPath: () => callP('manualPath'),
  trash: p => call('trash', p),
  clipWrite: o => call('clipWrite', o),
  bridgeDir: () => callP('bridgeDir'),
  extensionPath: () => callP('extensionPath'),
  installExtension: () => call('installExtension'),
  // seul un vrai fichier glissé ou choisi par l'utilisateur a un chemin : il devient alors lisible par Glose
  pathForFile: f => { try { const p = webUtils.getPathForFile(f) || null; if (p) ipcRenderer.invoke('grantDropped', p); return fwd(p); } catch { return null; } },
  ia: {
    etat: () => call('ia:etat'), installer: () => call('ia:installer'), supprimer: () => call('ia:supprimer'), arreter: () => call('ia:arreter'),
    embed: texts => call('ia:embed', texts),
    onEtat: cb => ipcRenderer.on('ia-etat', (_e, s) => cb(s)),
  },
  // ponctuation d'une transcription importée qui n'en a pas (4.3)
  ponct: {
    etat: () => call('ponct:etat'), installer: () => call('ponct:installer'), annuler: () => call('ponct:annuler'), supprimer: () => call('ponct:supprimer'), ponctuer: mots => call('ponct:ponctuer', mots),
    onEtat: cb => ipcRenderer.on('ponct-etat', (_e, s) => cb(s)),
  },
  // transcription locale (4.3) ; appels décrits dans docs/transcription-locale.md
  prevenir: o => call('prevenir', o), avisAutoriser: () => call('avisAutoriser'), avisReglages: () => call('avisReglages'),
  tr: {
    etat: () => call('tr:etat'), installer: m => call('tr:installer', m), annulerInstallation: () => call('tr:annulerInstallation'), supprimer: m => call('tr:supprimer', m),
    ajouter: o => call('tr:ajouter', o), file: () => call('tr:file'), resultat: id => call('tr:resultat', id),
    pause: id => call('tr:pause', id), reprendre: id => call('tr:reprendre', id), annuler: id => call('tr:annuler', id), oublier: id => call('tr:oublier', id),
    onEtat: cb => ipcRenderer.on('tr-etat', (_e, s) => cb(s)), onTache: cb => ipcRenderer.on('tr-tache', (_e, t) => cb(t)),
  },
  onMenu: cb => ipcRenderer.on('menu', (_e, cmd, arg) => cb(cmd, arg)),
  onCloseRequest: cb => ipcRenderer.on('close-request', () => cb()),
  closeReply: ok => ipcRenderer.send('close-reply', ok),
});
