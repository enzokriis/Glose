// Captures du mode d'emploi ajoutées pour la 4.2 : sauvegardes (jalons, copie hors de l'ordinateur), reprise de la
// lecture, fenêtre de mise à jour complète (téléchargement assisté). Électron, zoom 1,5, interface en français.
// Usage : GLOSE_APP=…/desktop IMG=…/docs/manual/img node captures-manuel/shots42.js
const { _electron: electron } = require('playwright'); const fs = require('fs');
const APP = process.env.GLOSE_APP || '/home/user/glose/desktop', IMG = process.env.IMG || '/home/user/glose/docs/manual/img';
const ELECTRON = require(require.resolve('electron', { paths: [APP] }));
const ROOT = '/tmp/gm42', PROJ = ROOT + '/Entretiens 2026', UD = ROOT + '/ud', Z = 1.5;
(async () => {
  fs.rmSync(ROOT, { recursive: true, force: true }); fs.mkdirSync(PROJ, { recursive: true });
  const L = ['Enquêteur : Merci de me recevoir. Pouvez-vous rappeler votre parcours au sein du secrétariat général ?', 'Enquêtée : Je suis arrivée en 2009, au service de la séance, puis j’ai rejoint le cabinet du secrétaire général en 2017.', 'Enquêteur : Comment le rappel à l’ordre est-il perçu aujourd’hui ?', 'Enquêtée : Il est devenu presque banal. Certains députés le recherchent même, pour la visibilité que cela leur donne sur les réseaux sociaux.', 'Enquêteur : Et la censure ?', 'Enquêtée : Elle reste rare. Elle suppose un vote, et la majorité hésite à créer des martyrs.'];
  const long = Array.from({ length: 6 }, () => L).flat();
  fs.writeFileSync(PROJ + '/Entretien SG.txt', long.map((t, i) => `[00:${String(Math.floor(i * 47 / 60)).padStart(2, '0')}:${String(i * 47 % 60).padStart(2, '0')}] ${t}`).join('\n'));
  fs.writeFileSync(PROJ + '/Entretien député B.txt', L.map((t, i) => `[00:00:${String(i * 9).padStart(2, '0')}] ${t}`).join('\n'));
  const app = await electron.launch({ timeout: 90000, executablePath: ELECTRON, args: [APP, '--no-sandbox', '--lang=fr-FR', `--user-data-dir=${UD}`], env: { ...process.env, LANG: 'fr_FR.UTF-8' } });
  const win = await app.firstWindow(); const errs = []; win.on('pageerror', e => errs.push(String(e)));
  await win.waitForLoadState('domcontentloaded');
  await win.evaluate(() => { localStorage.setItem('glose:toured', '1'); localStorage.setItem('glose:ia', 'off'); localStorage.setItem('glose:macKeys', '1'); localStorage.setItem('glose:prefs', JSON.stringify({ updates: false })); localStorage.setItem('glose:lastVersion', APP_VERSION); localStorage.setItem('glose:lastRelease', APP_RELEASE); });
  await win.reload(); await win.waitForLoadState('domcontentloaded');
  await app.evaluate(({ dialog }, o) => { dialog.showOpenDialog = async () => ({ canceled: false, filePaths: [o] }); dialog.showMessageBox = async () => ({ response: 0 }); }, PROJ);
  await app.evaluate(({ BrowserWindow }, z) => { BrowserWindow.getAllWindows()[0].webContents.setZoomFactor(z); }, Z);
  await win.setViewportSize({ width: 2160, height: 1350 }); await win.waitForTimeout(800);
  const S = (n, c) => win.screenshot({ path: `${IMG}/${n}.png`, ...(c ? { clip: { x: c[0] * Z, y: c[1] * Z, width: c[2] * Z, height: c[3] * Z } } : {}) });
  const quiet = () => win.evaluate(() => { const t = document.getElementById('toast'); if (t) t.className = ''; });
  const box = (sel, pad = 0) => win.evaluate(([s, p]) => { const r = document.querySelector(s).getBoundingClientRect(); return [r.left - p, r.top - p, r.width + 2 * p, r.height + 2 * p]; }, [sel, pad]);
  // projet réel (dossier) : deux entretiens importés
  await win.click('#newNative'); await win.waitForSelector('#npGo'); await win.fill('#npName', 'Entretiens 2026'); await win.click('#npGo');
  await win.waitForSelector('#idoit'); await win.click('#idoit'); await win.waitForTimeout(1500);
  await win.evaluate(() => { document.getElementById('iaNo')?.click(); if ($('#modal').style.display === 'flex') closeModal(); }); await quiet();
  // 1. reprendre la lecture : une source lue jusqu'au milieu, puis l'accueil du projet
  await win.evaluate(async () => { const d = P.documents.find(x => /SG/.test(x.name)); openDoc(d.id); await new Promise(r => setTimeout(r, 500)); const sc = $('#docscroll'); sc.scrollTop = sc.scrollHeight * 0.55; await new Promise(r => setTimeout(r, 900)); UI.docId = null; UI.docId2 = null; renderAll(); });
  await win.waitForTimeout(900); await quiet();
  if (await win.$('.lp-resume')) { const c = await box('.empty-center', 24); await S('reprendre', c); } else console.log('pas de « Reprendre la lecture »');
  // 2. sauvegardes : deux jalons, la copie hors de l'ordinateur
  await win.evaluate(async () => { await save(true); await backup('jalon-Avant-Glose-4-2'); await new Promise(r => setTimeout(r, 1100)); await backup('jalon-Version envoyée au directeur'); await new Promise(r => setTimeout(r, 1100)); await backup('auto'); showBackups(); });
  await win.waitForTimeout(1200); await quiet();
  await S('backups', await box('#modal .mbox', 18));
  await win.evaluate(() => closeModal());
  // 3. mise à jour complète assistée (Mac, image disque) : la première fenêtre, telle que Glose la montre
  await win.evaluate(() => {
    const info = { version: '4.3.0', date: '2027-04-15', notes: ['Exemple : vos codes, plus vite', 'Exemple : corrections diverses'], full: { assisted: true, size: 138e6, dmg: { size: 141e6 } }, url_arm64: '#', page: '#' };
    const i = { platform: 'darwin', arch: 'arm64', version: APP_RELEASE };
    const head = `<p>Glose ${esc(info.version)}, publiée le ${esc(frDate(info.date))}. Vous utilisez la ${esc(i.version)}.</p>${updateNotes(info)}`;
    showFullAssisted(info, i, head, '<button class="btn" id="upLater">Me le rappeler dans une semaine</button>', () => { });
  });
  await win.waitForTimeout(900);
  await S('update', await box('#modal .mbox', 18));
  console.log('ok', JSON.stringify(errs)); await app.close();
})().catch(e => { console.error(e); process.exit(1); });
