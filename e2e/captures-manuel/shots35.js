// Captures du mode d'emploi pour la 3.5 (Electron, zoom 1,5)
const { _electron: electron } = require('playwright');
const fs = require('fs');
const APP = '/home/claude/glose-app', ROOT = '/tmp/gm35', PROJ = ROOT + '/proj', UD = ROOT + '/ud', IMG = '/home/claude/glose/docs/manual/img';
const Z = 1.5;
(async () => {
  fs.rmSync(ROOT, { recursive: true, force: true }); fs.mkdirSync(PROJ, { recursive: true });
  const L = ['Enquêteur : Merci de me recevoir. Pouvez-vous rappeler votre parcours au sein du secrétariat général ?', 'Enquêtée : Je suis arrivée en 2009, au service de la séance, puis j’ai rejoint le cabinet du secrétaire général en 2017.', 'Enquêteur : Comment le rappel à l’ordre est-il perçu aujourd’hui ?', 'Enquêtée : Il est devenu presque banal. Certains députés le recherchent même, pour la visibilité que cela leur donne sur les réseaux sociaux.', 'Enquêteur : Et la censure ?', 'Enquêtée : Elle reste rare. Elle suppose un vote, et la majorité hésite à créer des martyrs.', 'Enquêteur : Le règlement a-t-il évolué ?', 'Enquêtée : Oui, en 2019 puis en 2023, avec des retenues financières plus lourdes et une procédure plus rapide.', 'Enquêteur : Est-ce efficace ?', 'Enquêtée : Difficile à dire. Les incidents n’ont pas disparu, ils ont changé de forme.'];
  fs.writeFileSync(PROJ + '/Entretien SG.txt', L.map((t, i) => `[00:${String(Math.floor(i * 47 / 60)).padStart(2, '0')}:${String(i * 47 % 60).padStart(2, '0')}] ${t}`).join('\n'));
  fs.copyFileSync('/home/claude/etest/m34/a.ogg', PROJ + '/Entretien SG.ogg');
  fs.writeFileSync(PROJ + '/Entretien vidéo.txt', L.slice(0, 6).map((t, i) => `[00:00:${String(i * 9).padStart(2, '0')}] ${t}`).join('\n'));
  fs.copyFileSync('/home/claude/etest/m34/v2.webm', PROJ + '/Entretien vidéo.webm');
  let app, win; const errs = [];
  const start = async ud => {
  app = await electron.launch({ executablePath: APP + '/node_modules/electron/dist/electron', args: [APP, '--no-sandbox', `--user-data-dir=${ud}`, '--autoplay-policy=no-user-gesture-required'] });
  win = await app.firstWindow(); win.on('pageerror', e => errs.push(String(e)));
  await app.evaluate(({ BrowserWindow }, z) => { BrowserWindow.getAllWindows()[0].webContents.setZoomFactor(z); }, Z);
  await win.waitForLoadState('domcontentloaded'); await win.setViewportSize({ width: 2160, height: 1350 });
  await win.evaluate(() => { localStorage.setItem('glose:toured', '1'); localStorage.setItem('glose:ia', 'off'); localStorage.setItem('glose:macKeys', '1'); localStorage.setItem('glose:prefs', JSON.stringify({ updates: false })); localStorage.setItem('glose:lastVersion', APP_VERSION); localStorage.setItem('glose:lastRelease', APP_RELEASE); });
    await win.reload(); await win.waitForLoadState('domcontentloaded');
  await app.evaluate(({ dialog }, o) => { dialog.showOpenDialog = async () => ({ canceled: false, filePaths: [o] }); dialog.showMessageBox = async () => ({ response: 0 }); }, PROJ);
  await win.waitForTimeout(1200); await win.evaluate(() => { if (document.getElementById('modal').style.display === 'flex') closeModal(); });
  };
  await start(UD);
  const S = (n, c) => win.screenshot({ path: `${IMG}/${n}.png`, ...(c ? { clip: { x: c[0] * Z, y: c[1] * Z, width: c[2] * Z, height: c[3] * Z } } : {}) });
  const hideToast = () => win.evaluate(() => { const t = document.getElementById('toast'); if (t) t.className = ''; });

  await win.click('#demo'); await win.waitForTimeout(1200); await hideToast();
  const go = async (f, w = 400) => { await win.evaluate(f); await win.waitForTimeout(w); await hideToast(); };
  // recherche
  await go(() => setView('search'));
  await win.fill('#sq', 'sanction'); await win.press('#sq', 'Enter'); await win.waitForTimeout(400);
  await win.evaluate(() => { UI.search.results.forEach((r, i) => r.on = i % 3 !== 2); renderSearch(); document.querySelectorAll('.hit2')[1].focus(); }); await win.waitForTimeout(200); await hideToast();
  await S('search');
  // analyses
  await go(() => { localStorage.setItem('glose:anaLast', 'matrix'); UI.ana.tab = 'home'; setView('ana'); renderAnalyses(); });
  await S('ana-home');
  await go(() => { UI.ana.tab = 'matrix'; renderAnalyses(); });
  await win.click('td[data-cell]:not(.z) >> nth=0'); await win.waitForTimeout(400); await hideToast();
  await S('matrix');
  await go(() => { UI.insp = null; renderInspector(); UI.ana.tab = 'cooc'; renderAnalyses(); }); await S('cooc');
  await go(() => { UI.ana.tab = 'net'; renderAnalyses(); }, 900); await S('net');
  await go(() => { UI.ana.tab = 'time'; renderAnalyses(); }); await S('time');
  await go(() => { UI.ana.tab = 'lex'; renderAnalyses(); }); await S('lex');
  // cas
  await go(() => { UI.insp = null; setView('cases'); });
  await S('cases');
  await win.click('tr[data-krow] td.num >> nth=0'); await win.waitForTimeout(300); await hideToast();
  await S('caseinsp');
  await win.click('#right .inspx'); await win.check('[data-ksel] >> nth=0'); await win.check('[data-ksel] >> nth=2'); await win.waitForTimeout(200); await hideToast();
  await S('cases-bulk', [0, 56, 1440, 300]);
  await go(() => { CS.sel.clear(); renderCases(); });
  // méthode
  await go(() => { UI.insp = null; UI.method.tab = 'codebook'; setView('method'); renderMethod(); });
  await S('m_codebook');
  await go(() => { UI.method.tab = 'journal'; renderMethod(); }); await S('m_journal');
  await go(() => { UI.method.tab = 'rel'; renderMethod(); document.querySelectorAll('[data-rc]').forEach((c, i) => { if (i < 3) { c.checked = true; c.dispatchEvent(new Event('change')); } }); });
  await S('m_relsteps');
  // exports
  await go(() => { XP.cur = null; setView('export'); }); await S('export');
  await go(() => { XP.cur = 'quotes'; renderExport(); }); await S('export-quotes');
  await go(() => { XP.cur = 'method'; renderExport(); }); await S('export-method', [0, 56, 1440, 380]);
  console.log('erreurs', JSON.stringify(errs));
  await app.close();
})().catch(e => { console.error(e); process.exitCode = 1; }).finally(() => setTimeout(() => process.exit(), 300));
