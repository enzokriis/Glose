// Glose 4.2.0 : l'extension dans Claude Desktop est proposée à la mise à jour quand elle est plus ancienne que l'application
// (une seule fois par version de l'application, et seulement si elle a déjà été installée) ; l'extension note sa version.
const { _electron: electron } = require('playwright'); const fs = require('fs'), os = require('os'); const { spawnSync } = require('child_process');
const APP = process.env.GLOSE_APP || '/home/claude/glose-app', EXT = process.env.GLOSE_EXT || '/home/claude/glose-ext/server/index.js', ELECTRON = require(require.resolve('electron', { paths: [APP] }));
const TMP = (process.platform === 'win32' ? os.tmpdir().replace(/\\/g, '/') : '/tmp') + '/g44', UD = TMP + '/ud', BR = UD + '/claude';
let ok = 0, ko = 0; const T = (c, m, x) => { if (c) { ok++; console.log('✓ ' + m); } else { ko++; console.log('✗ ' + m + (x !== undefined ? ' ' + JSON.stringify(x) : '')); } };
const mcpInit = () => spawnSync(process.execPath, [EXT], { input: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'initialize', params: {} }) + '\n', env: { ...process.env, GLOSE_BRIDGE: BR }, timeout: 30000 });
(async () => {
  fs.rmSync(TMP, { recursive: true, force: true }); fs.mkdirSync(UD, { recursive: true });
  // 1. l'extension n'écrit rien si Glose n'a jamais créé son dossier d'échange
  mcpInit(); T(!fs.existsSync(BR), 'extension : pas de dossier d’échange créé par l’extension');
  const app = await electron.launch({ timeout: 90000, executablePath: ELECTRON, args: [APP, '--no-sandbox', `--user-data-dir=${UD}`] });
  const w = await app.firstWindow(); await w.waitForLoadState('domcontentloaded');
  const errs = []; w.on('pageerror', e => errs.push(String(e)));
  await w.evaluate(() => { localStorage.setItem('glose:toured', '1'); localStorage.setItem('glose:prefs', JSON.stringify({ updates: false, ia: 'off' })); localStorage.setItem('glose:iaPref', 'off'); });
  await w.reload(); await w.waitForTimeout(900);
  const shell = (await w.evaluate(() => NATIVE.info())).shellVersion;
  // 2. règle pure
  const pure = await w.evaluate(() => [aiExtOutdated('1', '4.2.0'), aiExtOutdated('4.1.94', '4.2.0'), aiExtOutdated('4.2.0', '4.2.0'), aiExtOutdated('4.2.1', '4.2.0'), aiExtOutdated(null, '4.2.0'), aiExtOutdated('4.2.0', undefined), aiExtOutdated('4.1.10', '4.1.9')]);
  T(JSON.stringify(pure) === JSON.stringify([true, true, false, false, false, false, false]), 'règle : « 1 » et versions antérieures = ancienne ; jamais installée ou plus récente = rien', pure);
  // 3. jamais installée : aucune proposition
  await w.evaluate(() => NATIVE.bridgeDir());
  T(await w.evaluate(() => aiExtCheck()) === false, 'jamais installée : rien n’est proposé');
  // 4. installée avant 4.2.0 (« 1 ») : proposée une fois, avec un bouton
  await w.evaluate(() => localStorage.setItem('glose:aiInstalled', '1'));
  T(await w.evaluate(() => aiExtCheck()) === true, 'installée avant 4.2.0 : mise à jour proposée');
  const t = await w.evaluate(() => ({ txt: document.querySelector('#toast').textContent, btn: document.querySelector('#toast button')?.textContent, asked: localStorage.getItem('glose:aiExtAsked') }));
  T(/ancienne version de l’extension/.test(t.txt) && t.btn === 'Mettre à jour' && t.asked === shell, 'message avec « Mettre à jour », retenu pour cette version de l’application', t);
  T(await w.evaluate(() => aiExtCheck()) === false, 'pas proposée une seconde fois pour la même version');
  // 5. l'extension note sa version au démarrage, et elle prime sur ce que Glose avait noté
  const r = mcpInit(); const marque = JSON.parse(fs.readFileSync(BR + '/extension.json', 'utf8'));
  const sv = JSON.parse(r.stdout.toString().trim().split('\n')[0]).result.serverInfo.version;
  T(marque.version === sv && !fs.existsSync(BR + '/extension.json.tmp'), 'extension : version notée dans extension.json (écriture atomique)', marque);
  T(await w.evaluate(() => aiExtInstalled()) === sv, 'version lue chez l’extension plutôt que dans Glose');
  await w.evaluate(() => localStorage.removeItem('glose:aiExtAsked'));
  const attendu = await w.evaluate(([a, b]) => aiExtOutdated(a, b), [sv, shell]);
  T(attendu === false, 'extension fournie de la même version que l’application', { sv, shell });
  T(await w.evaluate(() => aiExtCheck()) === attendu, 'extension à jour : rien n’est proposé');
  // 6. extension plus ancienne que l'application : proposée
  fs.writeFileSync(BR + '/extension.json', JSON.stringify({ version: '4.1.5' }));
  T(await w.evaluate(() => aiExtCheck()) === true, 'extension 4.1.5 notée par elle-même : mise à jour proposée');
  T(errs.length === 0, 'aucune erreur de page', errs);
  await app.close();
  console.log(`\n${ok} réussis, ${ko} échoués`); process.exit(ko ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
