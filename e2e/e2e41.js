// Correctifs d'interface (4.1) : installation sur le clic, retour à l'origine, correctif qui ne démarre pas,
// fichier modifié sur le disque, empreinte fausse, enveloppe d'un autre niveau ;
// signature Ed25519 (4.2) : absente, d'une autre clé, d'une autre version, mode d'emploi mal signé, fichier et empreinte modifiés ;
// numéro de version qui sort du dossier des correctifs.
const { _electron: electron } = require('playwright'); const fs = require('fs'), path = require('path'), os = require('os'), http = require('http'), crypto = require('crypto');
const APP = process.env.GLOSE_APP || '/home/claude/glose-app', ELECTRON = require(require.resolve('electron', { paths: [APP] }));
const TMP = (process.platform === 'win32' ? os.tmpdir().replace(/\\/g, '/') : '/tmp') + '/g41', UD = TMP + '/ud';
let ok = 0, ko = 0; const T = (c, m, x) => { if (c) { ok++; console.log('✓ ' + m); } else { ko++; console.log('✗ ' + m + (x !== undefined ? ' ' + JSON.stringify(x) : '')); } };
const sha = b => crypto.createHash('sha256').update(b).digest('hex');
const SHELL = JSON.parse(fs.readFileSync(path.join(APP, 'package.json'), 'utf8')).gloseShell || 1;
const BUNDLED = JSON.parse(fs.readFileSync(path.join(APP, 'package.json'), 'utf8')).version;
const base = fs.readFileSync(path.join(APP, 'app', 'index.html'), 'utf8');
const files = {}; let sheet = null;
const srv = http.createServer((q, r) => { const u = q.url.split('?')[0]; if (u === '/latest.json') { r.writeHead(200, { 'content-type': 'application/json' }); return r.end(JSON.stringify(sheet)); } if (files[u]) { r.writeHead(200); return r.end(files[u]); } r.writeHead(404); r.end(); });
const bump = v => { const p = v.split('.').map(Number); p[2]++; return p.join('.'); };
const V1 = bump(BUNDLED), V2 = bump(V1);
/* signature : une clé de test remplace celle de l'application (accepté seulement hors application empaquetée) */
const SIG = require(path.join(APP, 'signature.js'));
const KEY = crypto.generateKeyPairSync('ed25519'), OTHER = crypto.generateKeyPairSync('ed25519');
const sign = (msg, k = KEY.privateKey) => crypto.sign(null, msg, k).toString('base64');
const publish = (v, html, o = {}) => {
  const b = Buffer.from(html); files[`/Glose-interface-${v}.html`] = b; const pdf = Buffer.from('%PDF-1.4 mode d’emploi ' + v); files['/Glose-mode-emploi.pdf'] = pdf;
  const U = `http://127.0.0.1:${srv.address().port}`, shell = o.shell ?? SHELL;
  const sig = o.sig === 'none' ? undefined : sign(SIG.uiMessage(o.signAs || v, shell, b), o.sig === 'other' ? OTHER.privateKey : undefined);
  const msig = sign(SIG.manualMessage(v, o.badManualSig ? Buffer.from('autre fichier') : pdf));
  sheet = { version: v, date: '2026-12-09', notes: ['Correctif de test ' + v], page: U + '/page', url_arm64: U + '/mac.zip', url_x64: U + '/mac.zip', url_win: U + '/win.zip', ui: { version: v, shell, url: U + `/Glose-interface-${v}.html`, size: b.length, sha256: o.badsha ? 'f'.repeat(64) : sha(b), sig, manual: { url: U + '/Glose-mode-emploi.pdf', size: pdf.length, sha256: sha(pdf), sig: msig } } };
};
// une interface modifiée pour l'essai porte l'empreinte de ses propres scripts, comme celle que produit app/build.mjs
const empreintes = h => h.replace(/script-src [^;]*;/, () => 'script-src ' + [...h.matchAll(/<script(?: [^>]*)?>([\s\S]*?)<\/script>/g)].map(m => `'sha256-${crypto.createHash('sha256').update(m[1].replace(/\r\n?/g, '\n')).digest('base64')}'`).join(' ') + ' blob:;');
const withVersion = v => empreintes(base.replace(/const APP_RELEASE = '[^']*'/, `const APP_RELEASE = '${v}'`));
async function launch() {
  const a = await electron.launch({ timeout: 90000, executablePath: ELECTRON, args: [APP, '--no-sandbox', `--user-data-dir=${UD}`], env: { ...process.env, GLOSE_UPDATE_URL: `http://127.0.0.1:${srv.address().port}/latest.json`, GLOSE_SIGN_KEY_TEST: KEY.publicKey.export({ type: 'spki', format: 'pem' }) } });
  const w = await a.firstWindow(); await w.waitForLoadState('domcontentloaded');
  await w.evaluate(() => { localStorage.setItem('glose:toured', '1'); localStorage.setItem('glose:prefs', JSON.stringify({ updates: false })); localStorage.setItem('glose:lastVersion', '9.9'); localStorage.setItem('glose:lastRelease', '99.0.0'); });
  await w.waitForTimeout(1200); return { a, w };
}
const state = () => { try { return JSON.parse(fs.readFileSync(UD + '/interface/etat.json', 'utf8')); } catch { return {}; } };
(async () => {
  fs.rmSync(TMP, { recursive: true, force: true }); fs.mkdirSync(TMP, { recursive: true });
  await new Promise(r => srv.listen(0, '127.0.0.1', r));
  // 1. un correctif est proposé, installé sur le clic, puis l'interface corrigée démarre
  publish(V1, withVersion(V1));
  let { a, w } = await launch();
  await w.evaluate(() => checkUpdates(true)); await w.waitForSelector('#modal .upkind', { timeout: 15000 });
  const m1 = await w.evaluate(() => ({ title: document.querySelector('#modal h2')?.textContent, kind: document.querySelector('#modal .upkind')?.className, btn: !!document.getElementById('upPatch') }));
  T(m1.kind.includes('patch') && m1.btn && /Correctif/.test(m1.title), 'un correctif est présenté comme tel, avec « Installer et relancer »', m1);
  await w.click('#upPatch');
  await w.waitForFunction(v => typeof APP_RELEASE !== 'undefined' && APP_RELEASE === v, V1, { timeout: 30000 }).catch(() => { });
  await w.waitForTimeout(1500);
  const i1 = await w.evaluate(async () => ({ rel: APP_RELEASE, info: await NATIVE.info() }));
  T(i1.rel === V1 && i1.info.patched && i1.info.version === V1 && i1.info.shellVersion, 'le correctif est installé et l’interface corrigée tourne, sans retéléchargement', i1);
  T(state().current?.version === V1 && !state().pending, 'l’interface corrigée a confirmé son démarrage', state());
  T(fs.existsSync(`${UD}/interface/${V1}/mode-emploi.pdf`) && fs.readFileSync(await w.evaluate(() => NATIVE.manualPath()), 'utf8').includes(V1), 'le mode d’emploi suit le correctif');
  await a.close();
  // 2. au lancement suivant, le correctif reste en place
  ({ a, w } = await launch());
  T(await w.evaluate(() => APP_RELEASE) === V1, 'au lancement suivant, le correctif est toujours là');
  // 3. revenir à l'origine depuis les réglages
  await w.evaluate(() => showSettings()); await w.waitForTimeout(600);
  const hasRevert = await w.evaluate(() => !!document.getElementById('stUpdRevert'));
  T(hasRevert, 'les réglages signalent le correctif et proposent de revenir à l’origine');
  await w.evaluate(() => NATIVE.revertPatch()); await w.waitForFunction(v => typeof APP_RELEASE !== 'undefined' && APP_RELEASE !== v, V1, { timeout: 20000 }).catch(() => { }); await w.waitForTimeout(800);
  const i3 = await w.evaluate(async () => ({ rel: APP_RELEASE, info: await NATIVE.info() }));
  T(!i3.info.patched && i3.info.version === i3.info.shellVersion && !fs.existsSync(`${UD}/interface/${V1}`), 'retour à l’origine : le correctif est retiré', i3);
  await a.close();
  // 4. un correctif qui ne démarre pas : Glose revient de lui-même à l'origine, et le dit
  publish(V2, '<!doctype html><title>cassé</title><body>interface cassée</body>');
  ({ a, w } = await launch());
  await w.evaluate(() => NATIVE.installPatch()); await w.waitForTimeout(2500);
  T(await w.evaluate(() => typeof APP_RELEASE === 'undefined'), 'un correctif défectueux est chargé (il ne confirme pas son démarrage)');
  await a.close().catch(() => { });
  ({ a, w } = await launch());
  await w.waitForTimeout(1800);
  const i4 = await w.evaluate(async () => ({ rel: typeof APP_RELEASE !== 'undefined' ? APP_RELEASE : null, info: await NATIVE.info(), toast: document.getElementById('toast')?.textContent || '' }));
  T(i4.rel && !i4.info.patched && /n’a pas pu démarrer/.test(i4.toast), 'au lancement suivant, retour automatique à l’origine, avec un message', i4);
  // 5. un correctif modifié sur le disque est refusé
  publish(V1, withVersion(V1)); await w.evaluate(() => NATIVE.installPatch()); await w.waitForFunction(v => typeof APP_RELEASE !== 'undefined' && APP_RELEASE === v, V1, { timeout: 30000 }).catch(() => { });
  await a.close();
  fs.appendFileSync(`${UD}/interface/${V1}/index.html`, '<script>/* altéré */</script>');
  ({ a, w } = await launch()); await w.waitForTimeout(1800);
  const i5 = await w.evaluate(async () => ({ info: await NATIVE.info(), toast: document.getElementById('toast')?.textContent || '' }));
  T(!i5.info.patched && /modifié/.test(i5.toast), 'un correctif modifié sur le disque est écarté au démarrage', i5);
  // 6. une empreinte fausse : refus à l'installation
  publish(V2, withVersion(V2), { badsha: true });
  const e6 = await w.evaluate(() => NATIVE.installPatch().then(() => 'installé', e => e.message));
  T(/empreinte/.test(e6) && !fs.existsSync(`${UD}/interface/${V2}/index.html`), 'empreinte fausse : le correctif est refusé', e6);
  // 7. correctif construit pour une autre enveloppe : mise à jour complète
  publish(V2, withVersion(V2), { shell: SHELL + 1 });
  await w.evaluate(() => checkUpdates(true)); await w.waitForSelector('#modal .upkind', { timeout: 15000 });
  const m7 = await w.evaluate(() => ({ kind: document.querySelector('#modal .upkind')?.className, txt: document.querySelector('#modal .upkind')?.textContent }));
  T(m7.kind.includes('full') && /retélécharger/.test(m7.txt), 'nouvelle enveloppe : présentée comme une mise à jour complète, à retélécharger', m7);
  // 8. signature : un correctif non signé n'est pas proposé
  const tryInstall = () => w.evaluate(() => NATIVE.installPatch().then(() => 'installé', e => e.message));
  publish(V2, withVersion(V2), { sig: 'none' });
  const e8 = await tryInstall();
  T(/aucun correctif/.test(e8) && !fs.existsSync(`${UD}/interface/${V2}/index.html`), 'correctif non signé : il n’est pas proposé', e8);
  // 9. signé par une autre clé
  publish(V2, withVersion(V2), { sig: 'other' });
  const e9 = await tryInstall();
  T(/signature invalide/.test(e9) && !fs.existsSync(`${UD}/interface/${V2}/index.html`), 'correctif signé par une autre clé : refusé', e9);
  // 10. un fichier signé pour une version, présenté sous une autre
  publish(V2, withVersion(V2), { signAs: V1 });
  const e10 = await tryInstall();
  T(/signature invalide/.test(e10) && !fs.existsSync(`${UD}/interface/${V2}/index.html`), 'signature d’une autre version : refusée', e10);
  // 11. mode d'emploi mal signé : le correctif s'installe, sans ce mode d'emploi
  publish(V2, withVersion(V2), { badManualSig: true });
  await w.evaluate(() => NATIVE.installPatch()); await w.waitForFunction(v => typeof APP_RELEASE !== 'undefined' && APP_RELEASE === v, V2, { timeout: 30000 }).catch(() => { }); await w.waitForTimeout(800);
  const i11 = await w.evaluate(async () => ({ rel: APP_RELEASE, info: await NATIVE.info() }));
  T(i11.rel === V2 && i11.info.patched && !fs.existsSync(`${UD}/interface/${V2}/mode-emploi.pdf`), 'correctif bien signé installé ; mode d’emploi mal signé écarté', i11);
  await a.close();
  // 12. fichier et empreinte modifiés ensemble sur le disque : la signature l'écarte au démarrage
  const alt = fs.readFileSync(`${UD}/interface/${V2}/index.html`, 'utf8') + '<script>/* altéré */</script>';
  fs.writeFileSync(`${UD}/interface/${V2}/index.html`, alt);
  const st12 = state(); st12.current.sha256 = sha(Buffer.from(alt)); fs.writeFileSync(UD + '/interface/etat.json', JSON.stringify(st12));
  ({ a, w } = await launch()); await w.waitForTimeout(1800);
  const i12 = await w.evaluate(async () => ({ info: await NATIVE.info(), toast: document.getElementById('toast')?.textContent || '' }));
  T(!i12.info.patched && /modifié/.test(i12.toast), 'fichier et empreinte modifiés sur le disque : écartés grâce à la signature', i12);
  // 13. un numéro de version qui sort du dossier des correctifs (« ../ ») n'est jamais proposé
  publish('9.9.9/../../..', withVersion('9.9.9'));
  const e13 = await tryInstall();
  T(/aucun correctif/.test(e13) && fs.existsSync(UD), 'numéro de version avec « ../ » : refusé', e13);
  await a.close();
  // 14. etat.json désignant un dossier hors des correctifs : ignoré, rien n'est supprimé
  const bait = TMP + '/appat'; fs.mkdirSync(bait, { recursive: true }); fs.writeFileSync(bait + '/garder.txt', 'x');
  fs.writeFileSync(UD + '/interface/etat.json', JSON.stringify({ current: { version: '../../appat', shell: SHELL, sha256: 'f'.repeat(64) }, pending: true }));
  ({ a, w } = await launch());
  const i14 = await w.evaluate(async () => ({ info: await NATIVE.info() }));
  T(!i14.info.patched && fs.existsSync(bait + '/garder.txt') && !state().current, 'état avec « ../ » : interface d’origine, aucun dossier supprimé', i14);
  await a.close(); srv.close();
  console.log(`${ok} ✓, ${ko} ✗`); process.exitCode = ko ? 1 : 0;
})().catch(e => { console.error(e); srv.close(); process.exitCode = 1; });
