// Socle des captures du mode d'emploi : lance l'application (Electron), prépare une fenêtre sans aide ni assistance, et photographie une zone.
// Fenêtre de 1440 × 900 points, au zoom 1,5 : les images font 2160 pixels de large en pleine page.
// GLOSE_APP : dossier « desktop » préparé (scripts/prepare-desktop.mjs) ; IMG : dossier des images. Par défaut, ceux du dépôt.
const { _electron: electron } = require('playwright'); const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '../..'), APP = process.env.GLOSE_APP || ROOT + '/desktop', IMG = process.env.IMG || ROOT + '/docs/manual/img', Z = 1.5;
const ELECTRON = require(require.resolve('electron', { paths: [APP] }));
/* seules les images demandées sont refaites : ONLY=matrix,cooc node ecrans.js */
const SEULES = process.env.ONLY ? new Set(process.env.ONLY.split(',')) : null;

async function ouvrir(nom, { prets = {}, assistance = false, dossier = null, largeur = 1440, hauteur = 900 } = {}) {
  const T = '/tmp/glose-captures/' + nom, UD = T + '/ud', PROJ = T + '/' + (dossier || 'Entretiens 2026');
  fs.rmSync(T, { recursive: true, force: true }); fs.mkdirSync(PROJ, { recursive: true });
  const app = await electron.launch({ timeout: 90000, executablePath: ELECTRON, args: [APP, '--no-sandbox', '--lang=fr-FR', '--autoplay-policy=no-user-gesture-required', `--user-data-dir=${UD}`], env: { ...process.env, LANG: 'fr_FR.UTF-8', TZ: 'Europe/Paris', ELECTRON_DISABLE_SECURITY_WARNINGS: '1' } });
  const w = await app.firstWindow(), errs = []; w.setDefaultTimeout(20000); w.on('pageerror', e => errs.push(String(e.stack || e).slice(0, 400))); await w.waitForLoadState('domcontentloaded');
  await app.evaluate(({ dialog, ipcMain }, p) => {
    // ni transcription ni ponctuation réelles : les captures posent un moteur simulé quand il en faut un
    for (const c of ['etat', 'installer']) { ipcMain.removeHandler('tr:' + c); ipcMain.handle('tr:' + c, () => ({ phase: 'indisponible', modeles: {} })); ipcMain.removeHandler('ponct:' + c); ipcMain.handle('ponct:' + c, () => ({ phase: 'absent', recu: 0, total: 0, message: '' })); }
    dialog.showOpenDialog = async () => ({ canceled: false, filePaths: [p] }); dialog.showMessageBox = async () => ({ response: 0 });
  }, PROJ);
  await w.evaluate(p => {
    for (const [k, v] of Object.entries({ toured: '1', ia: 'off', macKeys: '1', prefs: JSON.stringify({ updates: false }), aiInstalled: '99', lastVersion: APP_VERSION, lastRelease: APP_RELEASE, ...p })) localStorage.setItem('glose:' + k, v);
  }, prets);
  if (assistance) await w.evaluate(() => localStorage.removeItem('glose:ia'));
  await w.reload(); await w.waitForLoadState('domcontentloaded');
  await app.evaluate(({ BrowserWindow }, z) => BrowserWindow.getAllWindows()[0].webContents.setZoomFactor(z), Z);
  await w.setViewportSize({ width: largeur * Z, height: hauteur * Z }); await w.waitForTimeout(900);
  const O = {
    app, w, errs, T, PROJ, W: ms => w.waitForTimeout(ms),
    calme: () => w.evaluate(() => { const t = document.getElementById('toast'); if (t) t.className = ''; }).then(() => assistance || w.evaluate(() => document.querySelectorAll('#iaNo').forEach(b => b.click()))),
    va: async (f, a, ms = 500) => { const r = await w.evaluate(f, a); await w.waitForTimeout(ms); await O.calme(); return r; },
    /* rectangle qui contient tous les éléments donnés, agrandi de « marge » (nombre, ou [haut, droite, bas, gauche]) */
    zone: (sels, marge = 0) => w.evaluate(([L, m]) => {
      const M = Array.isArray(m) ? m : [m, m, m, m], R = L.flatMap(s => [...document.querySelectorAll(s)]).map(e => e.getBoundingClientRect()).filter(r => r.width && r.height); if (!R.length) throw new Error('introuvable : ' + L);
      const x = Math.max(0, Math.min(...R.map(r => r.left)) - M[3]), y = Math.max(0, Math.min(...R.map(r => r.top)) - M[0]);
      return { x, y, width: Math.min(innerWidth, Math.max(...R.map(r => r.right)) + M[1]) - x, height: Math.min(innerHeight, Math.max(...R.map(r => r.bottom)) + M[2]) - y };
    }, [[].concat(sels), marge]),
    /* photo(nom) : toute la fenêtre ; photo(nom, sélecteurs, marge) : une zone ; photo(nom, { x, y, width, height }) */
    photo: async (n, z, marge) => {
      if (SEULES && !SEULES.has(n)) return; await O.calme(); await w.evaluate(() => { const a = document.activeElement; if (a?.matches('.mbox,.icon,.btn')) a.blur(); });
      // le dossier de travail des captures s'affiche comme celui d'une chercheuse
      await w.evaluate(p => { const t = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT); for (let n; n = t.nextNode();) if (n.data.includes(p)) n.data = n.data.replaceAll(p, '/Users/camille/Thèse'); }, T); await w.waitForTimeout(120); if (typeof z === 'string' || Array.isArray(z)) z = await O.zone(z, marge);
      await w.screenshot({ path: `${IMG}/${n}.png`, ...(z ? { clip: { x: z.x * Z, y: z.y * Z, width: z.width * Z, height: z.height * Z } } : {}) }); console.log('·', n);
    },
    demo: async () => { await w.click('#demo'); await w.waitForTimeout(1400); await w.evaluate(() => { document.getElementById('iaNo')?.click(); if ($('#modal').style.display === 'flex') closeModal(); }); await w.waitForTimeout(400); await O.calme(); },
    projet: async (titre, importer = true) => {
      await w.click('#newNative'); await w.waitForSelector('#npGo'); await w.fill('#npName', titre); await w.click('#npGo');
      await w.waitForFunction(() => P && !document.documentElement.classList.contains('starting')); await w.waitForTimeout(900);
      if (importer) { await w.waitForSelector('#idoit'); await w.click('#idoit'); await w.waitForTimeout(1500); }
      await w.evaluate(() => { document.getElementById('iaNo')?.click(); if ($('#modal').style.display === 'flex') closeModal(); startTour(TOUR.length); }); await w.waitForTimeout(300); await O.calme();
    },
    hauteur: async h => { await w.setViewportSize({ width: largeur * Z, height: h * Z }); await w.waitForTimeout(500); },
    fin: async () => { console.log(nom, ':', errs.length ? 'ERREURS ' + JSON.stringify(errs, null, 1) : 'aucune erreur'); await app.close(); },
  };
  return O;
}
const lancer = f => f().catch(e => { console.error(e); process.exitCode = 1; }).finally(() => setTimeout(() => process.exit(), 300));
module.exports = { ouvrir, lancer, fs, ROOT, IMG, Z };
