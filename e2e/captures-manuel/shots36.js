// Captures du mode d'emploi pour l'assistance locale (3.6, revue en 3.7), zoom 1,5. Usage : GLOSE_IA_SOURCE=… node shots36.js
const { _electron: electron } = require('playwright');
const fs = require('fs');
const APP = process.env.GLOSE_APP || '/home/claude/glose-app', ELECTRON = require(require.resolve('electron', { paths: [APP] }));
const ROOT = '/tmp/g36s', PROJ = ROOT + '/proj', UD = ROOT + '/userdata', IMG = process.env.IMG || '/home/claude/glose/docs/manual/img', Z = 1.5;
const C = require('./ia-corpus.json');
async function launch() {
  const app = await electron.launch({ timeout: 90000, executablePath: ELECTRON, args: [APP, '--no-sandbox', `--user-data-dir=${UD}`], env: { ...process.env, ELECTRON_DISABLE_SECURITY_WARNINGS: '1' } });
  const win = await app.firstWindow({ timeout: 60000 }); win.setDefaultTimeout(60000); await win.waitForLoadState('domcontentloaded');
  await win.evaluate(() => { localStorage.setItem('glose:prefs', JSON.stringify({ updates: false })); localStorage.setItem('glose:toured', '1'); localStorage.setItem('glose:lastVersion', APP_VERSION); });
  const errs = []; win.on('pageerror', e => errs.push(String(e) + ' @ ' + String(e.stack).split('\n').slice(1, 5).join(' | '))); win.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].webContents.setZoomFactor(1.5)); await win.setViewportSize({ width: 2160, height: 1350 }).catch(() => { });
  await app.evaluate(({ dialog }, o) => { dialog.showOpenDialog = async () => ({ canceled: false, filePaths: [o.proj] }); dialog.showMessageBox = async () => ({ response: 0 }); }, { proj: PROJ });
  await win.waitForTimeout(800);
  return { app, win, errs };
}

(async () => {
  fs.rmSync(ROOT, { recursive: true, force: true }); fs.mkdirSync(PROJ, { recursive: true });
  const themed = []; for (const [th, ps] of Object.entries(C.themes)) ps.forEach((t, k) => themed.push({ th, t, k }));
  const files = [[], [], [], []]; themed.forEach((x, i) => files[i % 4].push(x.t)); C.filler.forEach((t, i) => files[i % 4].splice(1 + (i * 3) % files[i % 4].length, 0, t));
  const names = ['Entretien — député A', 'Entretien — députée B', 'Entretien — député C', 'Entretien — secrétaire général'];
  files.forEach((ps, i) => fs.writeFileSync(`${PROJ}/${names[i]}.txt`, ps.map((p, k) => (k % 3 === 0 ? 'Enquêté : ' : '') + p).join('\n\n')));
  const { app, win } = await launch();
  const S = (n, c) => win.screenshot({ path: `${IMG}/${n}.png`, ...(c ? { clip: { x: c[0] * Z, y: c[1] * Z, width: c[2] * Z, height: c[3] * Z } } : {}) });
  const hide = () => win.evaluate(() => { const t = document.getElementById('toast'); if (t) t.className = ''; });
  const box = sel => win.evaluate(sel => { const r = document.querySelector(sel).getBoundingClientRect(); return [r.left, r.top, r.width, r.height]; }, sel);
  await win.click('#newNative'); await win.waitForSelector('#npGo'); await win.fill('#npName', 'Discipline parlementaire'); await win.click('#npGo');
  await win.waitForSelector('#idoit'); await win.click('#idoit');
  await win.waitForSelector('#iaYes', { timeout: 15000 }); await hide();
  const q = await box('#modal .mbox'); await S('ia-question', [q[0] - 1, q[1] - 1, q[2] + 2, q[3] + 2]);
  await win.click('#iaYes');
  await win.waitForFunction(() => IA.phase === 'pret', null, { timeout: 600000, polling: 1000 });
  await win.evaluate(C => { for (const [th, def] of Object.entries(C.defs)) { const c = createCode(th, null, true); c.memo = def; }
    for (const [th, ps] of Object.entries(C.themes)) ps.slice(0, 4).forEach(t => { for (const d of P.documents) { const i = d.text.indexOf(t); if (i >= 0) { addRef(d.id, P.codes.find(c => c.name === th).id, i, i + t.length, { noUndo: true }); break; } } }); touch(); renderAll(); }, C);
  await win.waitForFunction(() => { iaCounts(); return IA.todo > 0 && IA.done >= IA.todo && !IA.busy && iaNeeded(1).length === 0; }, null, { timeout: 600000, polling: 1000 });
  const pick = await win.evaluate(C => { for (const th of ['Médias', 'Argent', 'Humour', 'Président', 'Groupe', 'Procédure']) for (const t of C.themes[th].slice(4)) { const d = P.documents.find(x => x.text.includes(t)); const s = d.text.indexOf(t); const r = iaSugFor(d.id, s, s + t.length, VS.slot.get(iaHash(iaNorm(t))), iaHash(iaNorm(t))); if (r.sug[0]?.fort && codeById(r.sug[0].id).name === th) return { doc: d.id, s, e: s + t.length, th }; } return null; }, C);
  await win.evaluate(p => openDoc(p.doc), pick); await win.waitForTimeout(500);
  await win.evaluate(p => { const el = document.querySelector(`.para[data-i="${paraIndexAt(docById(p.doc), p.s)}"]`); el.scrollIntoView({ block: 'center' }); }, pick); await win.waitForTimeout(300);
  await win.evaluate(p => { selectOffsets(p.s, p.e, p.doc); const r = getSelection().getRangeAt(0).getBoundingClientRect(); openCodePopover({ docId: p.doc, start: p.s, end: p.e, rect: r }); }, pick);
  await win.waitForSelector('#poplist .pi.sug'); await win.hover('#poplist .pi.sug'); await win.waitForTimeout(300); await hide();
  const pb = await box('#pop'); await S('ia-proposition', [pb[0] - 260, pb[1] - 110, pb[2] + 520, pb[3] + 130]);
  await win.keyboard.press('Escape');
  // aucun code ne convient : un nom de nouveau code, rédigé par le petit modèle
  const pk2 = await win.evaluate(C => { for (const t of C.filler) { if (t.length < 50) continue; const d = P.documents.find(x => x.text.includes(t)); if (!d) continue; const s = d.text.indexOf(t); const i = VS.slot.get(iaHash(iaNorm(t))); if (i !== undefined && !iaSugFor(d.id, s, s + t.length, i, iaHash(iaNorm(t))).sug.length) return { doc: d.id, s, e: s + t.length }; } return null; }, C);
  if (pk2) {
    await win.evaluate(p => openDoc(p.doc), pk2); await win.waitForTimeout(400);
    await win.evaluate(p => { const el = document.querySelector(`.para[data-i="${paraIndexAt(docById(p.doc), p.s)}"]`); el.scrollIntoView({ block: 'center' }); }, pk2); await win.waitForTimeout(300);
    await win.evaluate(p => { selectOffsets(p.s, p.e, p.doc); const r = getSelection().getRangeAt(0).getBoundingClientRect(); openCodePopover({ docId: p.doc, start: p.s, end: p.e, rect: r }); }, pk2);
    await win.waitForSelector('#poplist .pi.sug.new[data-new]', { timeout: 300000 }); await win.hover('#poplist .pi.sug.new'); await win.waitForTimeout(300); await hide();
    const pb2 = await box('#pop'); await S('ia-nouveau-code', [pb2[0] - 20, pb2[1] - 20, pb2[2] + 40, Math.min(pb2[3] + 40, 330)]);
    await win.keyboard.press('Escape');
  } else console.log('pas de passage hors grille à montrer');
  await win.evaluate(p => openDoc(p.doc), pick); await win.waitForTimeout(300);
  await win.evaluate(p => iaSimilarFrom(p.doc, p.s, p.e), pick); await win.waitForTimeout(600); await hide();
  await S('ia-semblables', [1090, 56, 350, 600]);
  await win.evaluate(th => { const id = P.codes.find(c => c.name === th).id; UI.codeId = id; UI.insp = { type: 'code', id }; renderLeft(); renderInspector(); }, pick.th); await win.waitForTimeout(900);
  await win.evaluate(() => document.querySelector('#right .iasec')?.scrollIntoView({ block: 'start' })); await win.waitForTimeout(200); await hide();
  await S('ia-code', [1090, 56, 350, 640]);
  await win.evaluate(() => { UI.insp = null; SR.order = 'pert'; setView('search'); }); await win.fill('#sq', 'retenue sur l’indemnité'); await win.press('#sq', 'Enter');
  await win.waitForFunction(() => UI.search.results.some(r => r.sem), null, { timeout: 15000 }).catch(() => { }); await win.waitForTimeout(300); await hide();
  await S('ia-recherche', [270, 56, 1170, 500]);
  await win.evaluate(() => showSettings('ia')); await win.waitForSelector('#stIa', { state: 'attached' }); await win.waitForTimeout(300);
  const st = await box('.mbox.settings'); await S('ia-reglages', [st[0] - 1, st[1] - 1, st[2] + 2, st[3] + 2]);
  for (const t of ['lecture']) { await win.evaluate(t => { closeModal(); showSettings(t); }, t); await win.waitForTimeout(300); const b2 = await box('.mbox.settings'); await S('reglages-' + t, [b2[0] - 1, b2[1] - 1, b2[2] + 2, b2[3] + 2]); }
  await app.close();
})().catch(e => { console.error(e); process.exitCode = 1; }).finally(() => setTimeout(() => process.exit(), 500));
