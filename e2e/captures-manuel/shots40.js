// Captures du mode d'emploi refaites pour Glose 4 (les images que les scripts précédents ne couvrent pas)
const { _electron: electron } = require('playwright'); const fs = require('fs');
const APP = '/home/claude/glose-app', UD = '/tmp/gm40/ud', IMG = '/home/claude/glose/docs/manual/img', Z = 1.5;
(async () => {
  fs.rmSync('/tmp/gm40', { recursive: true, force: true });
  const app = await electron.launch({ executablePath: APP + '/node_modules/electron/dist/electron', args: [APP, '--no-sandbox', `--user-data-dir=${UD}`] });
  const win = await app.firstWindow(); const errs = []; win.on('pageerror', e => errs.push(String(e)));
  await win.waitForLoadState('domcontentloaded'); await win.setViewportSize({ width: 1440, height: 900 });
  await win.evaluate(() => { localStorage.setItem('glose:toured', '1'); localStorage.setItem('glose:macKeys', '1'); localStorage.setItem('glose:prefs', JSON.stringify({ updates: false })); localStorage.setItem('glose:lastVersion', APP_VERSION); localStorage.setItem('glose:lastRelease', APP_RELEASE); localStorage.setItem('glose:recent', JSON.stringify([{ path: '/Users/enzo/These/Entretiens', name: 'Entretiens de thèse', t: Date.now() - 36e5 * 5, cols: ['#3579b4', '#c86678', '#439458'] }, { path: '/Users/enzo/These/Archives', name: 'Archives parlementaires', t: Date.now() - 864e5 * 3, cols: ['#cfa441', '#875ca5'] }, { path: '/Users/enzo/Cours/Seminaire', name: 'Corpus du séminaire', t: Date.now() - 864e5 * 21, cols: ['#1f9197', '#d68549', '#964b78'] }])); });
  await win.reload(); await win.waitForLoadState('domcontentloaded'); await win.waitForTimeout(1200);
  const quiet = () => win.evaluate(() => { const t = document.getElementById('toast'); if (t) t.className = ''; });
  await win.screenshot({ path: `${IMG}/start.png` });
  await app.evaluate(({ BrowserWindow }, z) => { BrowserWindow.getAllWindows()[0].webContents.setZoomFactor(z); }, Z);
  await win.setViewportSize({ width: 2160, height: 1350 }); await win.waitForTimeout(400);
  await win.click('#demo'); await win.waitForTimeout(1200); await win.evaluate(() => { document.getElementById('iaNo')?.click(); }); await win.waitForTimeout(300); await quiet();
  const S = (n, c) => win.screenshot({ path: `${IMG}/${n}.png`, ...(c ? { clip: { x: c[0] * Z, y: c[1] * Z, width: c[2] * Z, height: c[3] * Z } } : {}) });
  const rect = sel => win.evaluate(s => { const r = document.querySelector(s).getBoundingClientRect(); return [r.left, r.top, r.width, r.height]; }, sel);
  // légende : la pastille et sa fenêtre
  await win.click('.legpill'); await win.waitForTimeout(400);
  const lg = await win.evaluate(() => { const a = document.querySelector('.legpill').getBoundingClientRect(), b = document.querySelector('.legpop').getBoundingClientRect(); const x = Math.min(a.left, b.left) - 260, y = a.top - 14; return [x, y, Math.max(a.right, b.right) + 18 - x, b.bottom + 18 - y]; });
  await S('legend', lg); await win.keyboard.press('Escape'); await win.waitForTimeout(200);
  // colonne de gauche
  const l = await rect('#left'); await S('lefttree', [l[0] - 6, l[1] - 6, l[2] + 12, Math.min(l[3], 540) + 6]);
  // inspecteur d'un passage codé
  await win.evaluate(() => { const d = docById(UI.docId); const r = P.refs.find(x => x.docId === d.id && /publicité/.test(d.text.slice(x.start, x.end))) || P.refs.find(x => x.docId === d.id); openDoc(d.id, { start: r.start, end: r.end }); UI.insp = { type: 'refs', ids: [r.id] }; renderAll(); });
  await win.waitForTimeout(600); await quiet();
  let rr = await win.evaluate(() => { const R = document.getElementById('right').getBoundingClientRect(); const last = [...document.querySelectorAll('#right .isec')].pop().getBoundingClientRect(); return [R.left, R.top, R.width, last.bottom - R.top + 14]; });
  await S('refs', [rr[0] - 6, rr[1] - 6, rr[2] + 12, rr[3] + 6]);
  // mémo
  await win.evaluate(() => { const m = P.memos[0]; UI.insp = { type: 'memo', id: m.id }; renderAll(); }); await win.waitForTimeout(600); await quiet();
  rr = await win.evaluate(() => { const R = document.getElementById('right').getBoundingClientRect(); const last = [...document.querySelectorAll('#right .isec, #right .btnrow')].pop().getBoundingClientRect(); return [R.left, R.top, R.width, Math.min(last.bottom - R.top + 16, R.height)]; });
  await S('memo', [rr[0] - 6, rr[1] - 6, rr[2] + 12, rr[3] + 6]);
  // palette de commandes
  await win.evaluate(() => openPalette()); await win.waitForTimeout(300); await win.keyboard.type('durc'); await win.waitForTimeout(400);
  const pb = await win.evaluate(() => { const b = document.querySelector('#palette .pbox') || document.querySelector('#palette'); const r = b.getBoundingClientRect(); return [r.left, r.top, r.width, r.height]; });
  await S('palette', [pb[0] - 30, pb[1] - 24, pb[2] + 60, pb[3] + 48]); await win.keyboard.press('Escape'); await win.waitForTimeout(300);
  // deux sources côte à côte
  await win.evaluate(() => { const o = P.documents.find(d => d.id !== UI.docId && /Entretien/.test(d.name)); UI.docId2 = o.id; UI.insp = { type: 'doc', id: UI.docId }; renderAll(); }); await win.waitForTimeout(900); await quiet();
  await S('split');
  await win.evaluate(() => { UI.docId2 = null; renderAll(); });
  // requête
  await win.evaluate(() => { const c1 = P.codes.find(c => c.name === 'Usage politique de la sanction'), c2 = P.codes.find(c => c.name === 'Publicité et médias'); A.tab = 'query'; A.q.rows = [{ code: c1.id, sub: true }, { op: 'and', code: c2.id, sub: true }]; A.q.unit = 'para'; A.q.near = '0'; UI.view = 'ana'; renderAll(); runQuery(); renderAll(); });
  await win.waitForTimeout(900); await quiet(); await S('query');
  // fiabilité : test en cours, puis résultat
  await win.evaluate(() => { UI.view = 'method'; UI.method.tab = 'rel'; const R = UI.method.rel || (UI.method.rel = { codes: new Set(), n: 30, sub: true, scope: {} }); R.n = 6; P.codes.filter(c => ['Durcissement', 'Usage politique de la sanction'].includes(c.name)).forEach(c => R.codes.add(c.id)); renderAll(); });
  await win.waitForTimeout(600);
  await win.evaluate(() => { document.querySelectorAll('#center input[type=checkbox][data-rc], #center .xtree input[type=checkbox]').forEach(i => { const id = i.dataset.rc || i.value; const c = codeById(id); if (c && ['Durcissement', 'Usage politique de la sanction'].includes(c.name) && !i.checked) i.click(); }); const n = document.getElementById('rN'); if (n) { n.value = 6; n.dispatchEvent(new Event('input', { bubbles: true })); n.dispatchEvent(new Event('change', { bubbles: true })); } });
  await win.click('#rStart'); await win.waitForTimeout(700);
  await win.evaluate(() => { const b = [...document.querySelectorAll('#center input[type=checkbox]')][0]; if (b && !b.checked) b.click(); }); await win.waitForTimeout(300); await quiet();
  await S('m_relrun');
  for (let i = 0; i < 8; i++) { const more = await win.evaluate(() => !!document.getElementById('rNext')); if (!more) break; await win.evaluate(k => { const bs = [...document.querySelectorAll('#center .relq input[type=checkbox], #center input[type=checkbox]')]; if (bs[k % 2] && !bs[k % 2].checked) bs[k % 2].click(); }, i); await win.click('#rNext'); await win.waitForTimeout(350); }
  await win.waitForTimeout(500); await quiet(); await win.evaluate(() => document.getElementById('center').scrollTo(0, 0)); await S('m_relres');
  // évolution du livre de codes
  await win.evaluate(() => { const s = snapshotNow('Version du 2 décembre'); s.t = Date.now() - 6 * 864e5; P.snapshots.push(s); const c = P.codes.find(x => x.name === 'Censure'); c.name = 'Censure (simple et avec exclusion)'; c.memo = 'Sanction votée par l’Assemblée ; inclut désormais la censure avec exclusion temporaire.'; createCode('Tribune médiatique', P.codes.find(x => x.name === 'Usage politique de la sanction').id, true); UI.view = 'method'; UI.method.tab = 'codebook'; renderAll(); compareSnapshots(); });
  await win.waitForTimeout(800); await quiet(); await S('diff'); await win.evaluate(() => closeModal());
  // sauvegardes
  await win.evaluate(() => { UI.view = 'export'; renderAll(); }); await win.waitForTimeout(500); await win.evaluate(() => showBackups()); await win.waitForTimeout(800); await quiet(); await S('backups');
  console.log('ok', errs); await app.close();
})().catch(e => { console.error(e); process.exitCode = 1; });
