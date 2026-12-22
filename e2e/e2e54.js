// Quitter pendant un enregistrement automatique : Glose attend sa fin, n'annonce pas de faux échec, et rien ne se perd.
const { _electron: electron } = require('playwright'); const fs = require('fs'), os = require('os');
const APP = process.env.GLOSE_APP || '/home/claude/glose-app', ELECTRON = require(require.resolve('electron', { paths: [APP] }));
const TMP = (process.platform === 'win32' ? os.tmpdir().replace(/\\/g, '/') : '/tmp') + '/g54', PROJ = TMP + '/proj';
let ok = 0, ko = 0; const T = (c, m, x) => { if (c) { ok++; console.log('✓ ' + m); } else { ko++; console.log('✗ ' + m + (x !== undefined ? ' ' + JSON.stringify(x) : '')); } };
/* lenteur : durée ajoutée à l'écriture du projet (disque réseau, gros projet) ; reflexion : temps passé devant la boîte avant « Quitter sans enregistrer » ; tard : modification faite pendant l'enregistrement */
async function essai({ lenteur, reflexion, tard }) {
  fs.rmSync(TMP, { recursive: true, force: true }); fs.mkdirSync(PROJ, { recursive: true });
  const app = await electron.launch({ timeout: 90000, executablePath: ELECTRON, args: [APP, '--no-sandbox', `--user-data-dir=${TMP}/ud`] }), w = await app.firstWindow(); w.setDefaultTimeout(20000); await w.waitForLoadState('domcontentloaded');
  let boites = ''; app.process().stdout.on('data', x => { boites += (String(x).match(/BOITE [^\n]*/g) || []).join('|'); });
  await app.evaluate(({ dialog }, [p, ms]) => { dialog.showOpenDialog = async () => ({ canceled: false, filePaths: [p] }); dialog.showMessageBox = async (_w, o) => { console.log('BOITE ' + o.message); await new Promise(r => setTimeout(r, ms)); return { response: 1 }; }; }, [PROJ, reflexion]);
  await w.evaluate(() => { localStorage.setItem('glose:toured', '1'); localStorage.setItem('glose:prefs', JSON.stringify({ updates: false, ia: 'off' })); localStorage.setItem('glose:ia', 'off'); localStorage.setItem('glose:aiInstalled', '99'); localStorage.setItem('glose:lastVersion', APP_VERSION); localStorage.setItem('glose:lastRelease', APP_RELEASE); });
  await w.reload(); await w.waitForTimeout(700); await w.click('#newNative'); await w.waitForSelector('#npGo'); await w.fill('#npName', 'Quitter'); await w.click('#npGo'); await w.waitForFunction(() => P && !document.documentElement.classList.contains('starting')); await w.waitForTimeout(1200);
  await w.evaluate(async ([ms, tard]) => {
    closeModal(); while (SAVE.saving) await new Promise(r => setTimeout(r, 50)); const g = FS.dir.getFileHandle.bind(FS.dir); FS.dir.getFileHandle = async (...a) => { await new Promise(r => setTimeout(r, ms)); return g(...a); };
    P.settings.essai = 'mot un'; touch(); save(true); if (tard) { P.settings.essai2 = 'mot deux'; touch(); }
  }, [lenteur, tard]);
  const t0 = Date.now(), ferme = await Promise.race([app.close().then(() => true), new Promise(r => setTimeout(() => r(false), 25000))]);
  const f = fs.readdirSync(PROJ).filter(x => x.endsWith('.json')).map(x => fs.readFileSync(PROJ + '/' + x, 'utf8')).join(''); if (!ferme) app.process().kill();
  return { ferme, ms: Date.now() - t0, boites, un: f.includes('mot un'), deux: !tard || f.includes('mot deux') };
}
(async () => {
  for (const [nom, o] of [['enregistrement rapide', { lenteur: 60, reflexion: 1500 }], ['modification pendant l’enregistrement', { lenteur: 300, reflexion: 1500, tard: true }], ['réponse immédiate', { lenteur: 700, reflexion: 0, tard: true }], ['disque lent', { lenteur: 3000, reflexion: 1500, tard: true }]]) {
    const r = await essai(o); T(r.ferme && !r.boites && r.un && r.deux, `${nom} : tout est sur le disque, sans fausse alerte`, r);
  }
  console.log(`${ok} vérifications, ${ko} échec(s)`); process.exit(ko ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
