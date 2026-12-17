/* Glose — © Enzo Jadot. Logiciel libre sous licence CeCILL v2.1 (voir LICENCE à la racine du dépôt). */
// Téléchargement assisté d'une version complète (4.2).
// Glose télécharge lui-même l'archive de la nouvelle version, vérifie sa taille, son empreinte SHA-256 et sa signature
// Ed25519, la décompresse dans le dossier Téléchargements (ditto sur Mac, tar sur Windows) et la montre dans le Finder
// ou l'Explorateur (Mac : une image disque, montée, dont la fenêtre invite à glisser Glose sur Applications).
// L'utilisateur n'a plus qu'à la glisser à la place de l'ancienne : Glose ne remplace rien lui-même.
// Un fichier écrit par Glose (et non par un navigateur) ne reçoit ni la quarantaine de macOS ni la marque Web de
// Windows : pas d'avertissement Gatekeeper ou SmartScreen pour cette nouvelle version.
'use strict';
const { app, shell } = require('electron');
const path = require('path'); const fs = require('fs'); const fsp = fs.promises; const os = require('os');
const { execFile } = require('child_process');

const isMac = process.platform === 'darwin', isWin = process.platform === 'win32';
const run = (cmd, args) => new Promise((res, rej) => execFile(cmd, args, { windowsHide: true, timeout: 10 * 60e3 }, (e, out, err) => e ? rej(new Error(String(err || e.message).trim().slice(0, 300))) : res(out)));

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

/* un dossier libre : « Glose 4.3.0 », sinon « Glose 4.3.0 (2) »… ; créé tout de suite (c'est là que macOS demande
   l'accès au dossier Téléchargements, avant le téléchargement plutôt qu'après) */
async function freeDir(parent, name) {
  await fsp.mkdir(parent, { recursive: true });
  for (let i = 1; i < 100; i++) {
    const d = path.join(parent, i === 1 ? name : `${name} (${i})`);
    try { await fsp.mkdir(d); return d; } catch (e) { if (e.code !== 'EEXIST') throw e; }
  }
  throw new Error('trop de dossiers « ' + name + ' » dans ' + parent);
}
/* repli quand Téléchargements est refusé (macOS : « Ne pas autoriser » à la demande d'accès ; dossier en lecture seule) :
   un dossier des réglages de Glose, que le Finder ou l'Explorateur montre de la même façon */
const FALLBACK = () => path.join(app.getPath('userData'), 'Nouvelle version');
const DENIED = e => ['EPERM', 'EACCES', 'EROFS'].includes(e && e.code);
async function destination(version) {
  const name = `Glose ${version}`;
  try { return { dir: await freeDir(app.getPath('downloads'), name), where: 'downloads' }; }
  catch (e) { if (!DENIED(e)) throw e; }
  return { dir: await freeDir(FALLBACK(), name), where: 'reglages' };
}
/* les versions déjà installées ne servent plus : on vide le dossier de repli au démarrage (jamais Téléchargements) */
/* le dossier d (ou l'image) contient-il la Glose qui tourne ? (lancée sans avoir été déplacée) */
function holdsRunning(d) {
  const lc = s => isWin || isMac ? s.toLowerCase() : s;
  const r = path.relative(lc(path.resolve(d)), lc(path.resolve(app.getPath('exe'))));
  return !!r && !r.startsWith('..') && !path.isAbsolute(r);
}
async function tidyFallback(vcmp) {
  let names = []; try { names = await fsp.readdir(FALLBACK()); } catch { return; }
  for (const n of names) { const m = /^Glose (\d+\.\d+\.\d+)( \(\d+\))?(\.dmg)?$/.exec(n); if (m && vcmp(m[1], app.getVersion()) <= 0 && !holdsRunning(path.join(FALLBACK(), n))) await fsp.rm(path.join(FALLBACK(), n), { recursive: true, force: true }).catch(() => { }); }
}

/* ce que Glose a déposé dans Téléchargements (dossier de la nouvelle version, avec ses consignes) est noté ici ; au premier
   lancement d'une version au moins aussi récente, et lancée d'ailleurs, il part à la corbeille (jamais effacé pour de bon) */
const DL_RECORD = () => path.join(app.getPath('userData'), 'telechargements.json');
const VER_RE = /^\d+\.\d+\.\d+$/;
async function readRecord() { try { const l = JSON.parse(await fsp.readFile(DL_RECORD(), 'utf8')); return Array.isArray(l) ? l.filter(x => x && typeof x.path === 'string' && path.isAbsolute(x.path) && VER_RE.test(x.version)) : []; } catch { return []; } }
async function writeRecord(l) { await fsp.writeFile(DL_RECORD(), JSON.stringify(l.slice(-20)), 'utf8').catch(() => { }); }
async function remember(p, version) { const l = (await readRecord()).filter(x => x.path !== p); l.push({ path: p, version }); await writeRecord(l); }
async function tidyDownloads(vcmp) {
  const l = await readRecord(); if (!l.length) return;
  const keep = [];
  for (const x of l) {
    if (vcmp(x.version, app.getVersion()) > 0 || holdsRunning(x.path)) { keep.push(x); continue; }   // pas encore installée, ou c'est elle qui tourne
    if (!fs.existsSync(x.path)) continue;
    try { await shell.trashItem(x.path); } catch { keep.push(x); }
  }
  await writeRecord(keep);
}

/* place libre : l'archive (dossier temporaire), puis l'application décompressée (environ 3 fois l'archive).
   Les tests (application non empaquetée) peuvent simuler un disque plein avec GLOSE_TEST_FREE_BYTES. */
async function freeBytes(dir) {
  if (!app.isPackaged && process.env.GLOSE_TEST_FREE_BYTES) return Number(process.env.GLOSE_TEST_FREE_BYTES);
  if (!fsp.statfs) return Infinity;
  try { const s = await fsp.statfs(dir); return s.bavail * s.bsize; } catch { return Infinity; }
}
async function checkSpace(size, tmpDir, destDir) {
  const go = n => (Math.ceil(n / 1e8) / 10).toLocaleString('fr-FR') + ' Go';
  const same = (() => { try { return fs.statSync(tmpDir).dev === fs.statSync(destDir).dev; } catch { return true; } })();
  const needDest = 3 * size + 50e6 + (same ? size : 0), freeDest = await freeBytes(destDir);
  if (freeDest < needDest) throw new Error(`espace disque insuffisant : il faut environ ${go(needDest)} de libre, il reste ${go(freeDest)}`);
  if (!same) { const freeTmp = await freeBytes(tmpDir); if (freeTmp < size + 50e6) throw new Error(`espace insuffisant sur le disque système : il faut environ ${go(size + 50e6)} de libre, il reste ${go(freeTmp)}`); }
}

/* consignes d'installation, en texte simple (CRLF sous Windows pour le Bloc-notes ancien) */
function guideText(v, cur) {
  const L = isWin ? [
    `Installer Glose ${v} (Windows)`, '',
    `Cette nouvelle version a été téléchargée et vérifiée par Glose : elle vient bien de Glose et n'a pas été modifiée.`, '',
    '1. Quittez Glose (menu Fichier › Quitter) si elle est encore ouverte.',
    `2. Glissez le dossier « Glose » qui est à côté de ce fichier dans le dossier qui contient l'actuel :`,
    `   ${cur.parent}`,
    '   Windows propose de remplacer des fichiers : choisissez « Remplacer les fichiers dans la destination ».',
    `3. Ouvrez Glose : c'est la ${v}. Vos raccourcis continuent de fonctionner.`, '',
    'Vos projets et vos réglages ne changent pas. Une fois la nouvelle version ouverte, Glose met ce dossier à la corbeille.',
  ] : [
    `Installer Glose ${v} (Mac)`, '',
    `Cette nouvelle version a été téléchargée et vérifiée par Glose : elle vient bien de Glose et n'a pas été modifiée.`, '',
    '1. Quittez Glose (Glose › Quitter Glose) si elle est encore ouverte.',
    cur.inApplications || cur.translocated || cur.inDownloads
      ? `2. Glissez la Glose qui est à côté de ce fichier sur « Applications », dans la colonne de gauche du Finder, et choisissez « Remplacer ».`
      : `2. Glissez la Glose qui est à côté de ce fichier dans le dossier où se trouve l'actuelle (${cur.parent}) et choisissez « Remplacer ».`,
    `3. Ouvrez Glose : c'est la ${v}.`, '',
    'Vos projets et vos réglages ne changent pas. Une fois la nouvelle version ouverte, Glose met ce dossier à la corbeille.',
  ];
  return L.join(isWin ? '\r\n' : '\n') + (isWin ? '\r\n' : '\n');
}

/* ---------- Mac : image disque (4.2) ----------
   Glose télécharge l'image disque dans un dossier à elle (« Glose 4.3.0.dmg »), la vérifie, la monte et ouvre sa fenêtre
   « glissez Glose sur Applications ». Écrite par Glose, l'image n'a pas de quarantaine : ni elle, ni l'application copiée
   depuis elle ne déclenchent Gatekeeper. */
async function freeFile(parent, base, ext) {
  await fsp.mkdir(parent, { recursive: true });
  for (let i = 1; i < 100; i++) {
    const f = path.join(parent, i === 1 ? base + ext : `${base} (${i})${ext}`);
    try { const fh = await fsp.open(f, 'wx'); await fh.close(); return f; } catch (e) { if (e.code !== 'EEXIST') throw e; }
  }
  throw new Error('trop de fichiers « ' + base + ' » dans ' + parent);
}
/* l'image disque n'a pas besoin d'être vue : seule sa fenêtre compte. Elle va dans un dossier de Glose (rien dans
   Téléchargements, pas de demande d'accès), d'où elle est effacée au premier lancement de la nouvelle version. */
async function dmgDestination(version) {
  return { file: await freeFile(FALLBACK(), `Glose ${version}`, '.dmg'), where: 'glose' };
}
const unxml = s => s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, '&');
async function mount(dmg) {
  const out = await run('/usr/bin/hdiutil', ['attach', '-plist', '-noautoopen', dmg]);
  const m = [...String(out).matchAll(/<key>mount-point<\/key>\s*<string>([^<]+)<\/string>/g)].map(x => unxml(x[1]));
  if (!m.length) throw new Error('l’image disque ne s’est pas ouverte');
  return m[0];
}
/* images de versions déjà installées, restées montées : on les éjecte (une image en cours d'usage reste montée) */
async function tidyVolumes(vcmp) {
  if (!isMac) return;
  let out = ''; try { out = String(await run('/usr/bin/hdiutil', ['info', '-plist'])); } catch { return; }
  for (const chunk of out.split('<key>image-path</key>').slice(1)) {
    const img = unxml((/^\s*<string>([^<]+)<\/string>/.exec(chunk) || [])[1] || '');
    const m = /^Glose (\d+\.\d+\.\d+)( \(\d+\))?\.dmg$/.exec(path.basename(img)); if (!m || vcmp(m[1], app.getVersion()) > 0) continue;
    for (const mp of [...chunk.matchAll(/<key>mount-point<\/key>\s*<string>([^<]+)<\/string>/g)].map(x => unxml(x[1]))) await run('/usr/bin/hdiutil', ['detach', mp]).catch(() => { });
  }
}

/* ctx : { vcmp(a, b), offer() → description vérifiée de l'archive pour cet ordinateur (ou erreur), download, send(canal, valeur) } */
function register(ipcMain, safe, ctx) {
  let job = null, last = null, lastDmg = null;
  const TIDY_MS = !app.isPackaged && process.env.GLOSE_TEST_TIDY_MS ? Number(process.env.GLOSE_TEST_TIDY_MS) : 20e3;
  if (ctx.vcmp) setTimeout(async () => {   // images éjectées d'abord, puis effacées ; dossiers laissés dans Téléchargements à la corbeille
    await tidyVolumes(ctx.vcmp).catch(() => { }); await tidyFallback(ctx.vcmp).catch(() => { }); await tidyDownloads(ctx.vcmp).catch(() => { });
  }, TIDY_MS);
  ipcMain.handle('fullDownload', safe(async () => {
    if (job) throw new Error('un téléchargement est déjà en cours');
    const e = await ctx.offer();
    const ac = new AbortController(); job = ac;
    const progress = p => ctx.send('fullProgress', { version: e.version, ...p });
    if (isMac && e.dmg) {
      let file = null, ok = false;
      try {
        const d = await dmgDestination(e.version); file = d.file;
        const go = n => (Math.ceil(n / 1e8) / 10).toLocaleString('fr-FR') + ' Go', need = e.dmg.size + 50e6, free = await freeBytes(path.dirname(file));
        if (free < need) throw new Error(`espace disque insuffisant : il faut environ ${go(need)} de libre, il reste ${go(free)}`);
        progress({ step: 'download', got: 0, total: e.dmg.size });
        let lastSent = 0;
        const r = await ctx.download(e.dmg.url, { toFile: file, max: e.dmg.size, expect: e.dmg.size, signal: ac.signal, onBytes: n => { if (Date.now() - lastSent > 200 || n === e.dmg.size) { lastSent = Date.now(); progress({ step: 'download', got: n, total: e.dmg.size }); } } });
        if (r.size !== e.dmg.size || r.sha256 !== e.dmg.sha256) throw new Error('l’image disque reçue ne correspond pas à l’empreinte publiée');
        progress({ step: 'extract' });
        const mp = await mount(file);
        if (!fs.existsSync(path.join(mp, 'Glose.app', 'Contents', 'MacOS', 'Glose'))) { await run('/usr/bin/hdiutil', ['detach', mp]).catch(() => { }); throw new Error('l’image disque ne contient pas l’application attendue'); }
        lastDmg = { file, volume: mp }; last = null; ok = true;
        progress({ step: 'done' });
        await run('/usr/bin/open', [mp]).catch(() => shell.openPath(mp));   // la fenêtre « glissez sur Applications »
        return { version: e.version, folder: file, where: d.where, app: path.join(mp, 'Glose.app'), current: appLocation(), dmg: true, volume: mp };
      } finally { job = null; if (!ok && file) await fsp.rm(file, { force: true }).catch(() => { }); }
    }
    const tmp = path.join(os.tmpdir(), `Glose-${e.version}-${process.pid}-${Date.now()}.zip`);
    let dest = null, ok = false;
    try {
      const d = await destination(e.version); dest = d.dir;
      await checkSpace(e.size, os.tmpdir(), dest);
      progress({ step: 'download', got: 0, total: e.size });
      let lastSent = 0;
      const r = await ctx.download(e.url, { toFile: tmp, max: e.size, expect: e.size, signal: ac.signal, onBytes: n => { if (Date.now() - lastSent > 200 || n === e.size) { lastSent = Date.now(); progress({ step: 'download', got: n, total: e.size }); } } });
      if (r.size !== e.size || r.sha256 !== e.sha256) throw new Error('l’archive reçue ne correspond pas à l’empreinte publiée');
      progress({ step: 'extract' });
      try { await extract(tmp, dest); }
      catch (x) { throw new Error(x.code === 'ENOSPC' || /space|espace|disk full|0x80070070/i.test(x.message) ? 'espace disque insuffisant pour décompresser la nouvelle version' : 'décompression impossible : ' + x.message); }
      if (!fs.existsSync(expectedExe(dest))) throw new Error('l’archive ne contient pas l’application attendue');
      last = expected(dest); lastDmg = null;
      if (d.where === 'downloads') await remember(dest, e.version);
      // les consignes restent après avoir quitté Glose : un fichier texte à côté de la nouvelle version
      const guide = path.join(dest, `Installer Glose ${e.version}.txt`);
      await fsp.writeFile(guide, guideText(e.version, appLocation()), 'utf8').catch(() => { });
      ok = true;
      progress({ step: 'done' });
      shell.showItemInFolder(last);
      return { version: e.version, folder: dest, where: d.where, app: last, current: appLocation(), guide: fs.existsSync(guide) ? guide : null };
    } finally {
      job = null; fsp.rm(tmp, { force: true }).catch(() => { });
      if (!ok && dest) await fsp.rm(dest, { recursive: true, force: true }).catch(() => { });
    }
  }));
  ipcMain.handle('fullCancel', safe(async () => { if (job) job.abort(); return !!job; }));
  // montrer à nouveau la nouvelle version (chemin gardé ici : l'interface ne choisit pas ce qu'on montre)
  ipcMain.handle('fullReveal', safe(async () => {
    if (lastDmg) {   // la fenêtre de l'image disque ; remontée si on l'a éjectée entre-temps
      if (!fs.existsSync(path.join(lastDmg.volume, 'Glose.app'))) { if (!fs.existsSync(lastDmg.file)) return false; lastDmg.volume = await mount(lastDmg.file); }
      await run('/usr/bin/open', [lastDmg.volume]).catch(() => shell.openPath(lastDmg.volume)); return true;
    }
    if (!last || !fs.existsSync(last)) return false; shell.showItemInFolder(last); return true;
  }));
  ipcMain.handle('appReveal', safe(async () => { shell.showItemInFolder(appLocation().path); return true; }));
  ipcMain.handle('appLocation', safe(async () => appLocation()));
  ipcMain.handle('quitApp', safe(async () => { setTimeout(() => app.quit(), 50); return true; }));
}

module.exports = { register, appLocation };
