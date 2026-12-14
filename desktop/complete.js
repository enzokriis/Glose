/* Glose — © Enzo Jadot. Logiciel libre sous licence CeCILL v2.1 (voir LICENCE à la racine du dépôt). */
// Téléchargement assisté d'une version complète (4.2).
// Glose télécharge lui-même l'archive de la nouvelle version, vérifie sa taille, son empreinte SHA-256 et sa signature
// Ed25519, la décompresse dans le dossier Téléchargements (ditto sur Mac, tar sur Windows) et la montre dans le Finder
// ou l'Explorateur. L'utilisateur n'a plus qu'à la glisser à la place de l'ancienne : Glose ne remplace rien lui-même.
// Un fichier écrit par Glose (et non par un navigateur) ne reçoit ni la quarantaine de macOS ni la marque Web de
// Windows : pas d'avertissement Gatekeeper ou SmartScreen pour cette nouvelle version.
'use strict';
const { app, shell } = require('electron');
const path = require('path'); const fs = require('fs'); const fsp = fs.promises; const os = require('os');
const { execFile } = require('child_process');

const isMac = process.platform === 'darwin', isWin = process.platform === 'win32';
const run = (cmd, args) => new Promise((res, rej) => execFile(cmd, args, { windowsHide: true, timeout: 10 * 60e3 }, (e, _o, err) => e ? rej(new Error(String(err || e.message).trim().slice(0, 300))) : res()));

/* où est l'application en cours d'utilisation, et peut-on écrire à côté */
function appLocation() {
  const exe = app.getPath('exe');
  const bundle = isMac ? exe.replace(/\/Contents\/MacOS\/[^/]+$/, '') : path.dirname(exe);
  const lc = s => isWin ? s.toLowerCase() : s;
  const dl = app.getPath('downloads');
  let writable = false; try { fs.accessSync(path.dirname(bundle), fs.constants.W_OK); writable = true; } catch { }
  return {
    path: bundle, parent: path.dirname(bundle), writable,
    translocated: isMac && bundle.includes('/AppTranslocation/'),           // lancée depuis l'archive ou Téléchargements, sans avoir été déplacée
    inDownloads: lc(bundle).startsWith(lc(dl) + path.sep),
    inApplications: isMac && /^\/Applications\//.test(bundle),
  };
}

/* ce qu'il faut trouver dans l'archive décompressée */
const expected = dest => isMac ? path.join(dest, 'Glose.app') : isWin ? path.join(dest, 'Glose') : dest;
const expectedExe = dest => isMac ? path.join(dest, 'Glose.app', 'Contents', 'MacOS', 'Glose') : isWin ? path.join(dest, 'Glose', 'Glose.exe') : dest;

async function extract(zip, dest) {
  await fsp.mkdir(dest, { recursive: true });
  if (isMac) {
    await run('/usr/bin/ditto', ['-x', '-k', zip, dest]);
    // l'archive a été écrite par Glose : aucune quarantaine n'est attendue ; on s'en assure sans échouer pour autant
    await run('/usr/bin/xattr', ['-dr', 'com.apple.quarantine', expected(dest)]).catch(() => { });
  } else if (isWin) {
    const tar = path.join(process.env.SystemRoot || 'C:\\Windows', 'System32', 'tar.exe');
    try { await run(tar, ['-xf', zip, '-C', dest]); }
    catch (e) {   // Windows 10 antérieur à 1803 (sans tar) : PowerShell
      const q = s => "'" + s.replace(/'/g, "''") + "'";
      await run('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', `Expand-Archive -LiteralPath ${q(zip)} -DestinationPath ${q(dest)} -Force`]);
    }
  } else await run('unzip', ['-q', '-o', zip, '-d', dest]);   // Linux : tests seulement
}

/* un dossier libre : « Glose 4.3.0 », sinon « Glose 4.3.0 (2) »… */
async function freeDir(parent, name) {
  for (let i = 1; i < 100; i++) { const d = path.join(parent, i === 1 ? name : `${name} (${i})`); if (!fs.existsSync(d)) return d; }
  throw new Error('trop de dossiers « ' + name + ' » dans Téléchargements');
}

/* ctx : { offer() → description vérifiée de l'archive pour cet ordinateur (ou erreur), download, send(canal, valeur) } */
function register(ipcMain, safe, ctx) {
  let job = null, last = null;
  ipcMain.handle('fullDownload', safe(async () => {
    if (job) throw new Error('un téléchargement est déjà en cours');
    const e = await ctx.offer();
    const ac = new AbortController(); job = ac;
    const tmp = path.join(os.tmpdir(), `Glose-${e.version}-${process.pid}-${Date.now()}.zip`);
    const progress = p => ctx.send('fullProgress', { version: e.version, ...p });
    try {
      progress({ step: 'download', got: 0, total: e.size });
      let lastSent = 0;
      const r = await ctx.download(e.url, { toFile: tmp, max: e.size, expect: e.size, signal: ac.signal, onBytes: n => { if (Date.now() - lastSent > 200 || n === e.size) { lastSent = Date.now(); progress({ step: 'download', got: n, total: e.size }); } } });
      if (r.size !== e.size || r.sha256 !== e.sha256) throw new Error('l’archive reçue ne correspond pas à l’empreinte publiée');
      progress({ step: 'extract' });
      const dest = await freeDir(app.getPath('downloads'), `Glose ${e.version}`);
      try { await extract(tmp, dest); }
      catch (x) { await fsp.rm(dest, { recursive: true, force: true }).catch(() => { }); throw new Error('décompression impossible : ' + x.message); }
      if (!fs.existsSync(expectedExe(dest))) { await fsp.rm(dest, { recursive: true, force: true }).catch(() => { }); throw new Error('l’archive ne contient pas l’application attendue'); }
      last = expected(dest);
      progress({ step: 'done' });
      shell.showItemInFolder(last);
      return { version: e.version, folder: dest, app: last, current: appLocation() };
    } finally {
      job = null; fsp.rm(tmp, { force: true }).catch(() => { });
    }
  }));
  ipcMain.handle('fullCancel', safe(async () => { if (job) job.abort(); return !!job; }));
  // montrer à nouveau la nouvelle version (chemin gardé ici : l'interface ne choisit pas ce qu'on montre)
  ipcMain.handle('fullReveal', safe(async () => { if (!last || !fs.existsSync(last)) return false; shell.showItemInFolder(last); return true; }));
  ipcMain.handle('appReveal', safe(async () => { shell.showItemInFolder(appLocation().path); return true; }));
  ipcMain.handle('appLocation', safe(async () => appLocation()));
  ipcMain.handle('quitApp', safe(async () => { setTimeout(() => app.quit(), 50); return true; }));
}

module.exports = { register, appLocation };
