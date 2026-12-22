// « C'est prêt » : un seul son à la fin de la file, silence pendant une écoute ou si le réglage est coupé, notification sans nom de source.
const { _electron: electron } = require('playwright'); const fs = require('fs'), os = require('os'); const simule = require('./moteur-simule.js');
const APP = process.env.GLOSE_APP || '/home/claude/glose-app', ELECTRON = require(require.resolve('electron', { paths: [APP] }));
const TMP = (process.platform === 'win32' ? os.tmpdir().replace(/\\/g, '/') : '/tmp') + '/g58', UD = TMP + '/ud', PROJ = TMP + '/proj';
let ok = 0, ko = 0; const T = (c, m, x) => { if (c) { ok++; console.log('✓ ' + m); } else { ko++; console.log('✗ ' + m + (x !== undefined ? ' ' + JSON.stringify(x) : '')); } };
(async () => {
  fs.rmSync(TMP, { recursive: true, force: true }); for (const d of [UD, PROJ]) fs.mkdirSync(d, { recursive: true });
  const app = await electron.launch({ timeout: 90000, executablePath: ELECTRON, args: [APP, '--no-sandbox', '--lang=fr-FR', `--user-data-dir=${UD}`], env: { ...process.env, ELECTRON_DISABLE_SECURITY_WARNINGS: '1' } });
  const errs = [], w = await app.firstWindow(); w.setDefaultTimeout(20000); await w.waitForLoadState('domcontentloaded'); w.on('pageerror', e => errs.push(String(e.stack || e))); await w.setViewportSize({ width: 1440, height: 900 }).catch(() => { });
  await app.evaluate(({ dialog, ipcMain }, p) => { dialog.showOpenDialog = async () => ({ canceled: false, filePaths: [p] }); global.avis = []; ipcMain.removeHandler('prevenir'); ipcMain.handle('prevenir', (_e, o) => { global.avis.push(o); return true; }); global.demandes = 0; global.ouverts = 0; ipcMain.removeHandler('avisAutoriser'); ipcMain.handle('avisAutoriser', () => { global.demandes++; return true; }); ipcMain.removeHandler('avisReglages'); ipcMain.handle('avisReglages', () => { global.ouverts++; }); }, PROJ);
  await w.evaluate(() => { localStorage.setItem('glose:toured', '1'); localStorage.setItem('glose:prefs', JSON.stringify({ updates: false, ia: 'off' })); localStorage.setItem('glose:ia', 'off'); localStorage.setItem('glose:aiInstalled', '99'); localStorage.setItem('glose:lastVersion', APP_VERSION); localStorage.setItem('glose:lastRelease', APP_RELEASE); });
  await w.reload(); await w.waitForTimeout(900); await w.click('#newNative'); await w.waitForSelector('#npGo'); await w.fill('#npName', 'Pret'); await w.click('#npGo'); await w.waitForFunction(() => P && !document.documentElement.classList.contains('starting')); await w.waitForTimeout(1200); await w.evaluate(() => { closeModal(); startTour(TOUR.length); });
  await w.evaluate(simule);
  // compte les sons réellement lancés, sans remplacer pretJouer
  await w.evaluate(() => {
    SIM.S.installe.push('large'); window.SONS = 0; const s0 = AudioBufferSourceNode.prototype.start; AudioBufferSourceNode.prototype.start = function (...a) { SONS++; return s0.apply(this, a); };
    window.lancer = async noms => { await trLire(); const L = noms.map(n => ({ id: 'd_' + uid(), name: n, kind: 'txt', text: '', marks: [], ptypes: {}, memo: '', attrs: {}, caseIds: [], speakers: {}, media: { path: n + '.wav', name: n + '.wav', type: 'audio/wav' }, tr: { id: trPrefixe() + uid(), modele: 'large', langue: 'fr', voix: null, envoye: false } })); P.documents.push(...L); await trEnvoyerTout(); return L.map(d => d.tr.id); };
    window.finir = i => SIM.va(i, { phase: 'fini', total: 9, fait: 9 }, [{ start: 0, end: 5, text: ' Une phrase entendue pendant l’entretien.', words: [] }]);
    window.bilan = async () => { await new Promise(r => setTimeout(r, 1600)); const n = SONS; SONS = 0; return n; };
  });
  const avis = () => app.evaluate(() => global.avis.splice(0));
  // 1. file de deux entretiens
  T(await w.evaluate(async () => { window.F = await lancer(['Entretien Solène', 'Entretien Karim']); SIM.va(F[0], { phase: 'transcription', total: 9, fait: 3 }); finir(F[0]); return bilan(); }) === 0 && !(await avis()).length, 'premier entretien fini, l’autre attend : pas de son');
  T(await w.evaluate(async () => { finir(F[1]); return bilan(); }) === 1, 'la file finie : un seul son'); let a = await avis();
  T(a.length === 1 && a[0].corps === '2 entretiens sont transcrits.' && !/Solène|Karim/.test(JSON.stringify(a)), 'une notification, qui compte sans nommer', a);
  // 2. une erreur en fin de file
  T(await w.evaluate(async () => { const f = await lancer(['A', 'B']); finir(f[0]); SIM.va(f[1], { phase: 'erreur', code: 'memoire', message: 'x' }); return bilan(); }) === 1, 'un prêt, un arrêté : le son'); a = await avis();
  T(a[0]?.corps === 'L’entretien est transcrit. Une transcription s’est arrêtée.', 'la notification dit les deux', a);
  T(await w.evaluate(async () => { const f = await lancer(['C']); SIM.va(f[0], { phase: 'erreur', code: 'memoire', message: 'x' }); return bilan(); }) === 0 && (await avis())[0]?.titre === 'Transcription arrêtée', 'rien de prêt : pas de son, mais une notification');
  // 3. mettre en pause ce qui reste ne sonne pas, ni plus tard en double
  T(await w.evaluate(async () => { const f = await lancer(['D', 'E']); finir(f[0]); await bilan(); await trPont.pause(f[1]); const n = await bilan(); await trPont.reprendre(f[1]); finir(f[1]); return [n, await bilan()].join(); }) === '0,1', 'pause sur la dernière : silence ; reprise puis fin : un son'); a = await avis(); T(a.length === 1 && a[0].corps === 'L’entretien est transcrit.', 'sans recompter le premier', a);
  // 4. pendant une écoute
  T(await w.evaluate(async () => { const f = await lancer(['F']); MEDIA.set('essai', { paused: false, pause() { } }); finir(f[0]); const n = await bilan(); MEDIA.delete('essai'); return n; }) === 0 && (await avis()).length === 1, 'pendant une écoute : pas de son, la notification reste');
  // 4 bis. le premier entretien se nettoie encore quand le second est prêt : on attend les deux
  T(await w.evaluate(async () => {
    const vrai = proNettoyer, f = await lancer(['Long', 'Court']); let lent = true, vu = 0; proNettoyer = async () => { vu++; if (lent) { lent = false; await new Promise(r => setTimeout(r, 3500)); } };
    finir(f[0]); await new Promise(r => setTimeout(r, 300)); finir(f[1]); const tot = await bilan(); await new Promise(r => setTimeout(r, 2500)); const n = await bilan(); proNettoyer = vrai; return [vu, tot, n].join();
  }) === '2,0,1', 'nettoyage encore en cours : le son attend, et ne joue qu’une fois'); a = await avis(); T(a.length === 1 && a[0].corps === '2 entretiens sont transcrits.', 'une seule notification pour les deux', a);
  // 5. arrêt demandé par l'utilisateur
  T(await w.evaluate(async () => { const [i] = await lancer(['G']); const d = trDocs().find(x => x.tr.id === i); SIM.va(i, { phase: 'transcription', total: 9, fait: 8 }, [{ start: 0, end: 5, text: ' Un début.', words: [] }]); await trSync(d); await trPont.pause(i); await trFinir(d, { manque: null }); return bilan(); }) === 0 && !(await avis()).length, 'arrêter soi-même : ni son, ni notification');
  // 6. réglage
  await w.evaluate(() => showSettings('transcription')); await w.waitForSelector('#stSonPret', { state: 'attached' }); if (process.env.GLOSE_SHOTS) { fs.mkdirSync(process.env.GLOSE_SHOTS, { recursive: true }); await w.locator('.sgroup', { hasText: 'Quand c’est prêt' }).scrollIntoViewIfNeeded(); for (const t of ['light', 'dark']) { await w.evaluate(x => document.documentElement.dataset.theme = x, t); await w.waitForTimeout(500); await w.screenshot({ path: `${process.env.GLOSE_SHOTS}/reglage-${t}.png` }); } }
  await w.click('#stSonEssai'); T(await w.evaluate(() => bilan()) === 1, '« Écouter » le fait entendre'); await w.locator('.switch:has(#stSonPret)').click(); await w.evaluate(() => closeModal());
  T(await w.evaluate(async () => { const f = await lancer(['H']); finir(f[0]); return bilan(); }) === 0 && (await avis()).length === 1, 'réglage coupé : pas de son');
  await w.evaluate(() => showSettings('transcription')); T(!await w.isChecked('#stSonPret'), 'le réglage est retenu');
  await w.click('#stAvis'); await w.waitForTimeout(200); T(await app.evaluate(() => global.ouverts) === 1, 'le réglage des notifications du système s’ouvre d’ici'); await w.evaluate(() => closeModal());
  // 6 bis. l'autorisation se demande en lançant une vraie transcription, une seule fois, avec sa raison
  fs.writeFileSync(PROJ + '/un.wav', Buffer.alloc(100)); fs.writeFileSync(PROJ + '/deux.wav', Buffer.alloc(100));
  const demandes = () => app.evaluate(() => global.demandes); const d0 = await demandes();
  for (const n of ['un', 'deux']) { await w.evaluate(n => trDialogue([{ nom: n + '.wav', path: n + '.wav', duree: 9 }]), n); await w.waitForSelector('#trGo:not([disabled])'); await w.click('#trGo'); await w.waitForFunction(n => P.documents.some(d => d.name === n && d.tr?.envoye), n); await w.waitForTimeout(400); if (n === 'un') T(await demandes() === 1 && d0 === 0 && await w.evaluate(() => /Autorisez les notifications/.test(document.body.innerText)), 'première transcription : l’autorisation est demandée, et expliquée', [d0, await demandes()]); }
  T(await demandes() === 1, 'pas de nouvelle demande à la suivante');
  // 7. le son lui-même : ni saturation, ni clic de fin, moins de deux secondes
  const s = await w.evaluate(() => { const S = pretSon(48000); return { max: S.reduce((m, x) => Math.max(m, Math.abs(x)), 0), fin: Math.abs(S.at(-1)), duree: S.length / 48000, nan: S.some(Number.isNaN) }; }); T(s.max < .21 && s.fin < .001 && s.duree < 2 && !s.nan, 'le son est doux et court', s);
  T(!errs.length, 'aucune erreur dans la page', errs.slice(0, 3));
  await app.close(); console.log(`${ok} vérifications, ${ko} échec(s)`); process.exit(ko ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
