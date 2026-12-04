// Captures du mode d'emploi pour la 3.4 (Electron, zoom 1,5)
const { _electron: electron } = require('playwright');
const fs = require('fs');
const APP = '/home/claude/glose-app', ROOT = '/tmp/gm34', PROJ = ROOT + '/proj', UD = ROOT + '/ud', IMG = '/home/claude/glose/docs/manual/img';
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
  await win.evaluate(() => { localStorage.setItem('glose:toured', '1'); localStorage.setItem('glose:macKeys', '1'); localStorage.setItem('glose:prefs', JSON.stringify({ updates: false })); localStorage.setItem('glose:lastVersion', '3.4'); });
    await win.reload(); await win.waitForLoadState('domcontentloaded');
  await app.evaluate(({ dialog }, o) => { dialog.showOpenDialog = async () => ({ canceled: false, filePaths: [o] }); dialog.showMessageBox = async () => ({ response: 0 }); }, PROJ);
  await win.waitForTimeout(1200); await win.evaluate(() => { if (document.getElementById('modal').style.display === 'flex') closeModal(); });
  };
  await start(UD);
  const S = (n, c) => win.screenshot({ path: `${IMG}/${n}.png`, ...(c ? { clip: { x: c[0] * Z, y: c[1] * Z, width: c[2] * Z, height: c[3] * Z } } : {}) });
  const hideToast = () => win.evaluate(() => { const t = document.getElementById('toast'); if (t) t.className = ''; });
  // 1. projet d'exemple : écran de codage, légende, bandes, mémo
  await win.click('#demo'); await win.waitForTimeout(1200); await hideToast();
  await win.evaluate(() => { const d = docById(UI.docId); const ps = paras(d); const i = ps.findIndex((p, k) => k > 3 && d.text.slice(p.start, p.end).length > 160); const m = newMemo('Publicité des sanctions', [{ t: 'pos', id: d.id, start: ps[i].start + 10, end: ps[i].end }]); m.text = 'Les deux entretiens convergent : la sanction donne une visibilité recherchée. À confronter aux annales de 1923 (Varenne).'; touch(); rerenderViewerKeep(); });
  await win.waitForTimeout(500); await hideToast();
  await S('code');
  await S('legend', [270, 56, 820, 97]);
  await S('stripes', [560, 100, 535, 470]);
  const chip = await win.$('.mmchip'); await chip.scrollIntoViewIfNeeded(); await win.waitForTimeout(200); await chip.click(); await win.waitForSelector('#mmpop.on'); await win.waitForTimeout(250);
  const mb = await win.evaluate(() => { const r = document.getElementById('mmpop').getBoundingClientRect(), c = document.querySelector('.mmchip').getBoundingClientRect(); return [Math.min(r.left, c.left) - 30, Math.min(r.top, c.top) - 30, Math.max(r.right, c.right) - Math.min(r.left, c.left) + 60, Math.max(r.bottom, c.bottom) - Math.min(r.top, c.top) + 60]; });
  await S('memo-bubble', mb);
  await win.keyboard.press('Escape');
  // 2. liste de passages : recodage
  await win.evaluate(() => { UI.ana.tab = 'matrix'; setView('ana'); const c = P.codes.find(x => P.refs.filter(r => r.codeId === x.id).length >= 3); showList(c.name + ' — tout le corpus', P.refs.filter(r => r.codeId === c.id)); });
  await win.waitForTimeout(400); await win.hover('.plitem >> nth=1 >> .ref'); await win.waitForTimeout(600); await win.addStyleTag({ content: '.plitem:nth-child(2) .placts{opacity:1!important;transform:none!important;transition:none!important}' });
  await S('recode', [1090, 56, 350, 600]);
  await win.hover('.plitem >> nth=1 >> .ref'); await win.click('.plitem >> nth=1 >> [data-pla="move"]', { force: true }); await win.waitForSelector('.cpk'); await win.waitForTimeout(200);
  const pk = await win.evaluate(() => { const r = document.querySelector('.cpk').getBoundingClientRect(); return [r.left - 20, r.top - 60, r.width + 300, r.height + 80]; });
  await S('recode-pick', [pk[0], pk[1], Math.min(pk[2], 1440 - pk[0]), pk[3]]);
  await win.keyboard.press('Escape');
  await win.evaluate(() => { [...document.querySelectorAll('[data-plc]')].slice(0, 2).forEach(c => { c.checked = true; c.dispatchEvent(new Event('change')); }); });
  await win.waitForTimeout(300); await S('recode-multi', [1090, 56, 350, 330]);
  // 3. lecteur audio et vidéo
  await app.close(); await start(UD + '2'); await win.evaluate(() => { if (document.getElementById('modal').style.display === 'flex') closeModal(); });
  await win.click('#newNative'); await win.waitForSelector('#npGo'); await win.fill('#npName', 'Entretiens 2025'); await win.click('#npGo');
  await win.waitForSelector('#idoit'); await win.click('#idoit');
  await win.waitForFunction(() => P && P.documents.length >= 2, null, { timeout: 30000 }); await win.waitForTimeout(800);
  await win.evaluate(() => { if (typeof startTour === 'function') startTour(TOUR.length); if (document.getElementById('modal').style.display === 'flex') closeModal(); const d = P.documents.find(x => x.name === 'Entretien SG'); const ps = paras(d); const a = createCode('Visibilité recherchée', null, true), b = createCode('Rareté de la censure', null, true), c = createCode('Réforme du règlement', null, true); addRef(d.id, a.id, ps[3].start + d.text.slice(ps[3].start, ps[3].end).indexOf('Certains'), ps[3].end); addRef(d.id, b.id, ps[5].start + 11, ps[5].end); addRef(d.id, c.id, ps[7].start + 11, ps[7].end); openDoc(d.id); });
  await win.waitForTimeout(800); await hideToast();
  await win.click('.mb-full [data-mb="play"]'); await win.waitForTimeout(500);
  await win.evaluate(() => { const m = MEDIA.get(UI.docId); m.currentTime = 150; }); await win.waitForTimeout(900);
  await win.evaluate(() => MEDIA.get(UI.docId).pause()); await win.waitForTimeout(200); await hideToast();
  await win.hover('.mb-track'); await win.mouse.move(0, 0);
  await S('player', [270, 56, 820, 844]);
  await S('player-bar', [270, 838, 820, 62]);

  await win.evaluate(() => openDoc(P.documents.find(x => x.name === 'Entretien vidéo').id)); await win.waitForTimeout(900);
  await win.click('.mb-full [data-mb="play"]'); await win.waitForTimeout(2200); await win.evaluate(() => MEDIA.get(UI.docId).pause()); await hideToast();
  await win.hover('.mvid'); await win.waitForTimeout(200);
  await S('video', [270, 56, 820, 844]);
  console.log('erreurs', JSON.stringify(errs)); await app.close();
})().catch(e => { console.error(e); process.exitCode = 1; }).finally(() => setTimeout(() => process.exit(), 400));
