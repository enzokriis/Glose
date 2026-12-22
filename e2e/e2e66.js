// Projet dans un dossier synchronisé (iCloud…) dont des fichiers sont restés en ligne : la liste des sauvegardes ne les retélécharge pas,
// une restauration attend le fichier voulu, et un enregistrement illisible pour l'instant se relit une fois arrivé.
const { _electron: electron } = require('playwright'); const fs = require('fs'), path = require('path'), os = require('os');
const APP = process.env.GLOSE_APP || '/home/claude/glose-app', ELECTRON = require(require.resolve('electron', { paths: [APP] }));
const TMP = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'g66-'))).replace(/\\/g, '/'), UD = TMP + '/ud', PJ = TMP + '/projet', BK = PJ + '/sauvegardes-glose';
let ko = 0; const T = (c, m, x) => { if (!c) ko++; console.log((c ? '✓ ' : '✗ ') + m + (c || x === undefined ? '' : ' ' + JSON.stringify(x))); };
function wav(sec) {
  const hz = 8000, n = hz * sec, b = Buffer.alloc(44 + n * 2); b.write('RIFF', 0); b.writeUInt32LE(36 + n * 2, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22);
  b.writeUInt32LE(hz, 24); b.writeUInt32LE(hz * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(n * 2, 40); return b;
}
(async () => {
  for (const d of [UD, BK]) fs.mkdirSync(d, { recursive: true }); fs.writeFileSync(UD + '/acces-autorises.json', JSON.stringify([path.resolve(PJ)]));
  fs.writeFileSync(PJ + '/son.wav', Buffer.alloc(4000, 7));   // présent, mais illisible : l'arrivée du vrai contenu est simulée plus bas
  const a = await electron.launch({ timeout: 90000, executablePath: ELECTRON, args: [APP, '--no-sandbox', `--user-data-dir=${UD}`], env: { ...process.env } });
  const w = await a.firstWindow(); w.setDefaultTimeout(30000); await w.waitForLoadState('domcontentloaded');
  await w.evaluate(() => { localStorage.setItem('glose:toured', '1'); localStorage.setItem('glose:ia', 'off'); localStorage.setItem('glose:prefs', JSON.stringify({ updates: false, ia: 'off' })); localStorage.setItem('glose:lastVersion', '9.9'); localStorage.setItem('glose:lastRelease', '99.0.0'); });
  await w.reload(); await w.waitForTimeout(700);
  await w.evaluate(async d => {
    P = newProject('Dans le nuage', 'entretiens'); FS.dir = new NDir(d); FS.mode = 'fs'; afterOpen(); $('#start').style.display = 'none';
    P.documents.push({ id: 'd1', name: 'Entretien', kind: 'txt', text: 'Un paragraphe.\nUn autre.', marks: [], ptypes: {}, attrs: {}, caseIds: [], speakers: {}, privacy: 'normal', media: { name: 'son.wav', path: 'son.wav' } });
    createCode('Avant', null, true); touch(); await save(true); await backup('ancienne'); createCode('Après', null, true); touch(); await save(true); renderAll();
  }, PJ);
  const vraie = fs.readdirSync(BK).find(f => /-ancienne\.json$/.test(f)); for (let i = 10; i < 60; i++) fs.copyFileSync(BK + '/' + vraie, `${BK}/projet-2026-01-01_10-${i}-00-auto.json`);
  // chaque lecture d'une sauvegarde coûte deux secondes, comme un téléchargement
  await a.evaluate(({ ipcMain }) => {
    const f = ipcMain._invokeHandlers.get('readFile'); global.__lus = []; ipcMain.removeHandler('readFile');
    ipcMain.handle('readFile', async (e, p) => { if (/sauvegardes-glose/.test(p)) { global.__lus.push(p); await new Promise(r => setTimeout(r, 2000)); if (global.__hors) throw new Error('hors ligne (essai)'); } return f(e, p); });
  });
  const lus = () => a.evaluate(() => global.__lus.length);
  const t0 = Date.now(); await w.evaluate(() => showBackups()); await w.waitForSelector('.bkrow'); const n = await w.$$eval('.bkrow', L => L.length), ms = Date.now() - t0;
  T(n >= 51 && await lus() === 0 && ms < 5000, 'liste des sauvegardes : complète, sans en lire aucune', { n, lus: await lus(), ms }); T(await w.$eval('.bkrow', e => /\d+ Ko/.test(e.textContent)), 'leur taille est donnée');
  const rest = async () => { await w.evaluate(v => { $$('.bkrow').find(x => x.textContent.includes(v)).querySelector('[data-bk]').click(); }, 'ancienne'); await w.click('#dlg [data-dok]'); await w.waitForFunction(() => /en ligne/.test($('#toast').textContent)); };
  await a.evaluate(() => { global.__hors = true; }); await rest(); await w.waitForFunction(() => /Restauration impossible/.test($('#toast').textContent));
  T(await w.evaluate(() => P.codes.length) === 2, 'hors ligne : la restauration échoue en le disant, le projet reste tel quel');
  await a.evaluate(() => { global.__hors = false; global.__lus = []; }); await rest(); await w.waitForFunction(() => /restaurée/.test($('#toast').textContent));
  T(await w.evaluate(() => P.codes.map(c => c.name).join()) === 'Avant' && await lus() === 1, 'en ligne : Glose dit d’attendre, puis restaure, en ne lisant que cette sauvegarde', await lus());
  await w.evaluate(() => openDoc('d1')); await w.waitForFunction(() => $('.mbar .mb-name')?.textContent.includes('illisible')); T(true, 'enregistrement pas encore arrivé : « illisible pour l’instant », pas « introuvable »');
  fs.writeFileSync(PJ + '/son.wav', wav(5)); await w.evaluate(() => { UI.docId = null; renderAll(); }); await w.waitForTimeout(300); await w.evaluate(() => openDoc('d1'));
  const relu = await w.waitForFunction(() => { const m = MEDIA.get('d1'); return m && !m._err && Math.round(m.duration) === 5; }).then(() => true, () => false); T(relu, 'une fois arrivé, il se relit sans rouvrir le projet');
  await a.evaluate(({ app }) => app.exit(0)).catch(() => { }); console.log(ko ? `${ko} échec(s)` : 'tout est bon'); process.exit(ko ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
