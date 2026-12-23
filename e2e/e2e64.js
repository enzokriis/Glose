// Rien ne tourne ni ne saute sans besoin : le moteur de lecture des scans est rendu au repos puis relancé ; la fiche d'un
// code garde sa place quand elle est redessinée ; le fichier du projet enregistré est complet et relisible.
const { _electron: electron } = require('playwright'); const fs = require('fs'), path = require('path'), os = require('os');
const APP = process.env.GLOSE_APP || '/home/claude/glose-app', ELECTRON = require(require.resolve('electron', { paths: [APP] }));
const TMP = (process.platform === 'win32' ? os.tmpdir().replace(/\\/g, '/') : '/tmp') + '/g64', UD = TMP + '/ud', PJ = TMP + '/projet';
let ko = 0; const T = (c, m, x) => { if (!c) ko++; console.log((c ? '✓ ' : '✗ ') + m + (c || x === undefined ? '' : ' ' + JSON.stringify(x))); };
(async () => {
  fs.rmSync(TMP, { recursive: true, force: true }); fs.mkdirSync(PJ, { recursive: true }); fs.mkdirSync(UD, { recursive: true }); fs.writeFileSync(UD + '/acces-autorises.json', JSON.stringify([path.resolve(PJ)]));
  const a = await electron.launch({ timeout: 90000, executablePath: ELECTRON, args: [APP, '--no-sandbox', `--user-data-dir=${UD}`], env: { ...process.env, GLOSE_OCR_REPOS: '1500' } });
  const w = await a.firstWindow(); await w.waitForLoadState('domcontentloaded');
  await w.evaluate(() => { localStorage.setItem('glose:toured', '1'); localStorage.setItem('glose:prefs', JSON.stringify({ updates: false })); localStorage.setItem('glose:lastVersion', '9.9'); localStorage.setItem('glose:lastRelease', '99.0.0'); }); await w.waitForTimeout(1200);
  const fils = () => a.evaluate(() => process.getActiveResourcesInfo().filter(x => x === 'MessagePort' || x === 'Worker').length);
  const page = t => w.evaluate(t => { const c = document.createElement('canvas'); c.width = 900; c.height = 160; const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, 900, 160); x.fillStyle = '#000'; x.font = '60px serif'; x.fillText(t, 30, 100); return NATIVE.ocrImage(c.toDataURL('image/png'), 'fra').then(r => r.text.trim()); }, t);
  const f0 = await fils(), t1 = await page('Le premier entretien'), t2 = await page('La seconde page'), f1 = await fils(); await w.waitForTimeout(3500); const f2 = await fils();
  T(/premier/.test(t1) && /seconde/.test(t2), 'deux pages scannées de suite sont lues', [t1, t2]);
  T(f1 > f0 && f2 === f0, 'le moteur de lecture des scans est rendu une fois au repos', [f0, f1, f2]);
  T(/retour/.test(await page('Le retour du moteur')), 'une page lue plus tard relance le moteur');

  const r = await w.evaluate(async pj => {
    P = newProject('Essai 64', 'entretiens'); FS.dir = new NDir(pj); FS.mode = 'fs'; afterOpen(); document.getElementById('start').style.display = 'none';
    const phrase = 'Le service a changé, « vraiment » changé, et personne ne nous a demandé notre avis. ', c = createCode('Changement', null, true);
    for (let k = 0; k < 6; k++) { const d = { id: 'd' + k, name: 'Entretien ' + k, kind: 'txt', text: Array.from({ length: 40 }, (_, i) => phrase.repeat(1 + (i * 7) % 5).trim()).join('\n'), marks: [], ptypes: {}, attrs: {}, caseIds: [], speakers: {}, privacy: 'normal' }; P.documents.push(d); for (const p of paras(d)) P.refs.push({ id: 'r' + k + '_' + p.start, docId: d.id, codeId: c.id, start: p.start, end: p.end, comment: '' }); }
    UI.docId = 'd0'; UI.codeId = c.id; UI.insp = { type: 'code', id: c.id }; renderAll(); const im = () => new Promise(r => setTimeout(r, 250)); await im();
    const R = $('#right'), e = () => $$('.fpass .ref', R)[150]; for (let i = 0; i < 3; i++) { e().scrollIntoView({ block: 'center' }); await im(); }
    const y0 = e().getBoundingClientRect().top; renderInspector(); await im(); const y1 = e().getBoundingClientRect().top, vus = $$('.fpass .ref', R).length;
    touch(); const ok = await save(true); return { y0, y1, vus, ok, attendu: JSON.stringify(JSON.parse(serialize())) };
  }, PJ);
  T(r.vus === 240 && Math.abs(r.y1 - r.y0) < 2, 'fiche d’un code redessinée : 240 passages présents, le passage lu ne bouge pas', [r.vus, r.y0, r.y1]);
  T(r.ok && JSON.stringify(JSON.parse(fs.readFileSync(PJ + '/projet-glose.json', 'utf8'))) === r.attendu, 'le fichier enregistré est complet et relisible');
  await a.evaluate(({ app }) => app.exit(0)).catch(() => { }); console.log(ko ? `${ko} échec(s)` : 'tout est bon'); process.exit(ko ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
