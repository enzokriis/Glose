// Dossier d'échange avec Claude sur un disque lent : une écriture encore en route quand on désactive Claude, ou qu'on ferme le projet, ne repose rien.
const { _electron: electron } = require('playwright'); const fs = require('fs'), path = require('path'), os = require('os');
const APP = process.env.GLOSE_APP || '/home/claude/glose-app', ELECTRON = require(require.resolve('electron', { paths: [APP] }));
const TMP = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'g69-'))), UD = path.join(TMP, 'ud'), PROJ = path.join(TMP, 'projet'), CTX = path.join(UD, 'claude', 'contexte.json');
let ok = 0, ko = 0; const T = (c, m, x) => { if (c) { ok++; console.log('✓ ' + m); } else { ko++; console.log('✗ ' + m + (x !== undefined ? ' ' + JSON.stringify(x).slice(0, 600) : '')); } };
const attendre = async (f, ms = 15000) => { const t = Date.now(); while (Date.now() - t < ms) { if (f()) return true; await new Promise(r => setTimeout(r, 50)); } return false; };
(async () => {
  for (const d of [UD, PROJ]) fs.mkdirSync(d, { recursive: true }); fs.writeFileSync(UD + '/acces-autorises.json', JSON.stringify([PROJ]));
  const app = await electron.launch({ timeout: 90000, executablePath: ELECTRON, args: [APP, '--no-sandbox', '--lang=fr-FR', '--user-data-dir=' + UD], env: { ...process.env, ELECTRON_DISABLE_SECURITY_WARNINGS: '1' } });
  const w = await app.firstWindow(), errs = []; w.setDefaultTimeout(30000); w.on('pageerror', e => errs.push(String(e))); await w.waitForSelector('#start'); await w.waitForTimeout(900);
  await w.evaluate(d => { localStorage.setItem('glose:toured', '1'); localStorage.setItem('glose:aiInstalled', '99'); P = newProject('Essai', 'entretiens'); FS.dir = new NDir(d); FS.mode = 'fs'; afterOpen();
    P.documents.push({ id: 'd1', name: 'Entretien 1', kind: 'txt', text: 'Enquêteur : Bonjour.\nMarie : Oui, tous les jours.', marks: [], ptypes: {}, memo: '', attrs: {}, caseIds: [], speakers: {}, importedAt: Date.now() }); touch(); }, PROJ.replace(/\\/g, '/'));
  await w.waitForTimeout(500);
  // disque lent : le remplacement de contexte.json prend 1,2 s
  await app.evaluate(() => { const f = process.getBuiltinModule('fs').promises, r = f.rename; global.lent = 0; f.rename = async (a, b) => { if (/contexte\.json$/.test(b)) { global.lent++; await new Promise(z => setTimeout(z, 1200)); } return r(a, b); }; });
  const lents = () => app.evaluate(() => global.lent), activer = () => w.evaluate(async () => { P.settings.ai = true; await aiSync(); });
  await activer(); T(fs.existsSync(CTX), 'Claude activé : la vue du projet est écrite');
  let n = await lents(); await w.evaluate(() => { aiWriteContext(true); }); await w.waitForTimeout(300); T(await lents() === n + 1, 'une écriture lente est en route');
  await w.evaluate(() => aiSetEnabled(false)); await w.waitForTimeout(2000); T(!fs.existsSync(CTX), 'Claude désactivé pendant cette écriture : le fichier ne revient pas');
  await activer(); T(await attendre(() => fs.existsSync(CTX)), 'réactivé : la vue est de nouveau écrite');
  await w.evaluate(() => { aiWriteContext(true); }); await w.waitForTimeout(300); await w.evaluate(() => closeProject(true)); await w.waitForTimeout(2000); T(!fs.existsSync(CTX), 'projet fermé pendant une écriture : rien ne reste');
  T(!errs.length, 'aucune erreur de page', errs); console.log(`${ok} ✓, ${ko} ✗`); await app.evaluate(({ app }) => app.exit(0)).catch(() => { });
  try { fs.rmSync(TMP, { recursive: true, force: true, maxRetries: 20, retryDelay: 250 }); } catch (e) { console.log('dossier d’essai laissé : ' + e.code); } // Windows tient encore le cache un instant
  process.exit(ko ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
