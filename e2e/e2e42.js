// Enveloppe 4.2 : interface coupée du réseau ; téléchargement assisté d'une version complète (empreinte, taille, signature,
// décompression dans Téléchargements) ; clé de secours et révocation de la clé courante ; correctif qui n'a pas démarré ;
// champ libre de la fiche filtré.
const { _electron: electron } = require('playwright'); const fs = require('fs'), path = require('path'), os = require('os'), http = require('http'), crypto = require('crypto'), zlib = require('zlib');
const APP = process.env.GLOSE_APP || '/home/claude/glose-app', ELECTRON = require(require.resolve('electron', { paths: [APP] }));
const TMP = (process.platform === 'win32' ? os.tmpdir().replace(/\\/g, '/') : '/tmp') + '/g42', UD = TMP + '/ud', DL = TMP + '/telechargements';
let ok = 0, ko = 0; const T = (c, m, x) => { if (c) { ok++; console.log('✓ ' + m); } else { ko++; console.log('✗ ' + m + (x !== undefined ? ' ' + JSON.stringify(x) : '')); } };
const sha = b => crypto.createHash('sha256').update(b).digest('hex');
const PKG = JSON.parse(fs.readFileSync(path.join(APP, 'package.json'), 'utf8')), SHELL = PKG.gloseShell || 1, BUNDLED = PKG.version;
const base = fs.readFileSync(path.join(APP, 'app', 'index.html'), 'utf8');
const SIG = require(path.join(APP, 'signature.js'));
const KEY = crypto.generateKeyPairSync('ed25519'), SECOURS = crypto.generateKeyPairSync('ed25519'), OTHER = crypto.generateKeyPairSync('ed25519');
const pem = k => k.publicKey.export({ type: 'spki', format: 'pem' });
const sign = (msg, k = KEY) => crypto.sign(null, msg, k.privateKey).toString('base64');
const bump = (v, n = 1) => { const p = v.split('.').map(Number); p[2] += n; return p.join('.'); };
// une interface modifiée pour l'essai porte l'empreinte de ses propres scripts, comme celle que produit app/build.mjs
const empreintes = h => h.replace(/script-src [^;]*;/, () => 'script-src ' + [...h.matchAll(/<script(?: [^>]*)?>([\s\S]*?)<\/script>/g)].map(m => `'sha256-${crypto.createHash('sha256').update(m[1].replace(/\r\n?/g, '\n')).digest('base64')}'`).join(' ') + ' blob:;');
const withVersion = v => empreintes(base.replace(/const APP_RELEASE = '[^']*'/, `const APP_RELEASE = '${v}'`));

/* une archive zip minimale (sans compression), avec l'application attendue sur chaque système */
const CRC = (() => { const t = new Int32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c; } return b => { let c = -1; for (const x of b) c = t[(c ^ x) & 255] ^ (c >>> 8); return (c ^ -1) >>> 0; }; })();
function zip(entries) {
  const locals = [], centrals = []; let off = 0;
  for (const [name, content] of entries) {
    const n = Buffer.from(name), d = Buffer.from(content), crc = CRC(d);
    const h = Buffer.alloc(30); h.writeUInt32LE(0x04034b50, 0); h.writeUInt16LE(20, 4); h.writeUInt16LE(0x800, 6); h.writeUInt32LE(crc, 14); h.writeUInt32LE(d.length, 18); h.writeUInt32LE(d.length, 22); h.writeUInt16LE(n.length, 26);
    const c = Buffer.alloc(46); c.writeUInt32LE(0x02014b50, 0); c.writeUInt16LE(0x031e, 4); c.writeUInt16LE(20, 6); c.writeUInt16LE(0x800, 8); c.writeUInt32LE(crc, 16); c.writeUInt32LE(d.length, 20); c.writeUInt32LE(d.length, 24); c.writeUInt16LE(n.length, 28); c.writeUInt32LE((0o100755 << 16) >>> 0, 38); c.writeUInt32LE(off, 42);
    locals.push(h, n, d); centrals.push(c, n); off += 30 + n.length + d.length;
  }
  const cd = Buffer.concat(centrals), e = Buffer.alloc(22); e.writeUInt32LE(0x06054b50, 0); e.writeUInt16LE(entries.length, 8); e.writeUInt16LE(entries.length, 10); e.writeUInt32LE(cd.length, 12); e.writeUInt32LE(off, 16);
  return Buffer.concat([...locals, cd, e]);
}
const filler = crypto.randomBytes(1.2e6);   // une « version complète » doit faire plus de 1 Mo
const ARCHIVE = zip([['Glose.app/Contents/MacOS/Glose', '#!/bin/sh\necho Glose\n'], ['Glose.app/Contents/Resources/remplissage.bin', filler], ['Glose/Glose.exe', 'MZ Glose'], ['LISEZ-MOI.txt', 'Glose']]);

const files = {}; let sheet = null; const hits = [];
const srv = http.createServer((q, r) => {
  const u = q.url.split('?')[0]; hits.push(u);
  if (u === '/latest.json') { r.writeHead(200, { 'content-type': 'application/json' }); return r.end(JSON.stringify(sheet)); }
  if (files[u]) { r.writeHead(200, { 'content-length': files[u].length }); return r.end(files[u]); }
  r.writeHead(404); r.end();
});
const U = () => `http://127.0.0.1:${srv.address().port}`;
let PLAT = null;
/* fiche : une version complète (archive signée pour cet ordinateur), éventuellement un correctif */
function publish(v, o = {}) {
  const arch = o.archive || ARCHIVE; files['/full.zip'] = o.serve || arch;
  const size = arch.length, h = o.badsha ? 'f'.repeat(64) : sha(arch), sh = SHELL + 1;
  sheet = { version: v, date: '2026-12-20', notes: ['Version complète de test ' + v], page: U() + '/page', url_arm64: U() + '/full.zip', url_win: U() + '/full.zip',
    complete: { [PLAT]: { url: U() + '/full.zip', size, sha256: h, shell: sh, sig: o.nosig ? undefined : sign(SIG.appMessage(v, sh, PLAT, size, h), o.key || KEY) } },
    extra: o.extra, revocations: o.revocations };
  if (o.dmg) {   // Mac : image disque, signée sous « <plateforme>-dmg »
    files['/full.dmg'] = o.dmg; const dh = sha(o.dmg);
    sheet.complete[PLAT].dmg = { url: U() + '/full.dmg', size: o.dmg.length, sha256: dh, sig: sign(SIG.appMessage(v, sh, o.dmgPlat || PLAT + '-dmg', o.dmg.length, dh)) };
  }
  if (o.patch) {
    const b = Buffer.from(withVersion(v)); files[`/Glose-interface-${v}.html`] = b;
    sheet.ui = { version: v, shell: SHELL, url: U() + `/Glose-interface-${v}.html`, size: b.length, sha256: sha(b), sig: sign(SIG.uiMessage(v, SHELL, b), o.patchKey || KEY) };
  }
}
async function launch(extra = {}) {
  const a = await electron.launch({ timeout: 90000, executablePath: ELECTRON, args: [APP, '--no-sandbox', `--user-data-dir=${UD}`], env: { ...process.env, GLOSE_UPDATE_URL: U() + '/latest.json', GLOSE_SIGN_KEY_TEST: pem(KEY), GLOSE_SIGN_KEY_SECOURS_TEST: pem(SECOURS), ...extra } });
  await a.evaluate(({ app }, d) => app.setPath('downloads', d), DL);
  if (!PLAT) PLAT = await a.evaluate(({ app }) => process.platform === 'win32' ? 'win32-x64' : `${process.platform}-${app.runningUnderARM64Translation ? 'arm64' : process.arch}`);
  const w = await a.firstWindow(); await w.waitForLoadState('domcontentloaded');
  await w.evaluate(() => { localStorage.setItem('glose:toured', '1'); localStorage.setItem('glose:prefs', JSON.stringify({ updates: false })); localStorage.setItem('glose:lastVersion', '9.9'); localStorage.setItem('glose:lastRelease', '99.0.0'); });
  await w.waitForTimeout(1200); return { a, w };
}
const dlDirs = () => fs.existsSync(DL) ? fs.readdirSync(DL).filter(f => !f.startsWith('.')) : [];   // macOS : le Finder dépose .DS_Store
const msg = e => String(e).replace(/^Error invoking remote method '[^']+': (Error: )?/, '');
(async () => {
  fs.rmSync(TMP, { recursive: true, force: true }); fs.mkdirSync(DL, { recursive: true });
  await new Promise(r => srv.listen(0, '127.0.0.1', r));
  let { a, w } = await launch();
  const V = bump(BUNDLED, 10);

  // 1. l'interface n'a aucun accès au réseau, l'enveloppe si (fiche des versions)
  hits.length = 0;
  const net = await w.evaluate(async u => {
    const r = {};
    r.fetch = await fetch(u + '/fuite?fetch').then(() => 'passé', e => 'bloqué');
    r.xhr = await new Promise(res => { const x = new XMLHttpRequest(); x.onload = () => res('passé'); x.onerror = () => res('bloqué'); x.open('GET', u + '/fuite?xhr'); x.send(); });
    r.img = await new Promise(res => { const i = new Image(); i.onload = () => res('passé'); i.onerror = () => res('bloqué'); i.src = u + '/fuite.png'; });
    r.ws = await new Promise(res => { try { const s = new WebSocket(u.replace('http', 'ws') + '/fuite'); s.onopen = () => res('passé'); s.onerror = () => res('bloqué'); } catch { res('bloqué'); } });
    r.beacon = navigator.sendBeacon(u + '/fuite?beacon', 'x');
    return r;
  }, U());
  await w.waitForTimeout(800);
  T(net.fetch === 'bloqué' && net.xhr === 'bloqué' && net.img === 'bloqué' && net.ws === 'bloqué' && !hits.some(h => h.startsWith('/fuite')), 'l’interface ne peut rien envoyer sur le réseau (fetch, XHR, image, WebSocket, beacon)', { net, hits });
  publish(V);
  const c1 = await w.evaluate(() => NATIVE.checkUpdate());
  T(c1 && c1.version === V && hits.includes('/latest.json'), 'l’enveloppe lit toujours la fiche des versions', c1);
  T(c1.full?.assisted && c1.full.size === ARCHIVE.length && !c1.patch, 'version complète signée : téléchargement assisté proposé, avec sa vraie taille', c1.full);
  T(c1.location && typeof c1.location.path === 'string' && 'translocated' in c1.location, 'la fiche transmise dit aussi où est l’application', c1.location);
  const info = await w.evaluate(() => NATIVE.info());
  T(info.offline === true && info.fullDownload === true && info.keys.join() === 'glose-1,secours-1', 'l’enveloppe annonce interface hors ligne, téléchargement assisté et ses deux clés', info);

  // fichiers de l'enveloppe : l'interface ne peut ni les écrire ni les supprimer ; le reste du dossier de réglages reste à elle
  const prot = await w.evaluate(async ud => {
    const r = {}; const t = async (k, f) => { try { await f(); r[k] = 'permis'; } catch (e) { r[k] = 'refusé'; } };
    await t('revoc', () => NATIVE.writeAtomic(ud + '/cles-revoquees.json', '["glose-1"]'));
    await t('acces', () => NATIVE.writeAtomic(ud + '/acces-autorises.json', '["/"]'));
    await t('ui', () => NATIVE.mkdir(ud + '/interface/9.9.9'));
    await t('uiRm', () => NATIVE.remove(ud + '/interface'));
    await t('detour', () => NATIVE.writeAtomic(ud + '/claude/../canal.json', '{"canal":"test"}'));
    await t('claude', () => NATIVE.writeAtomic(ud + '/claude/essai.txt', 'ok'));
    await t('lire', () => NATIVE.readFile(ud + '/canal.json'));
    return r;
  }, await a.evaluate(({ app }) => app.getPath('userData').replace(/\\/g, '/')));   // macOS : /private/tmp, comme le voit l'enveloppe
  T(prot.revoc === 'refusé' && prot.acces === 'refusé' && prot.ui === 'refusé' && prot.uiRm === 'refusé' && prot.detour === 'refusé' && prot.claude === 'permis' && prot.lire === 'refusé' && !fs.existsSync(UD + '/cles-revoquees.json'), 'l’interface ne peut ni lire ni modifier les fichiers de l’enveloppe (révocation, dossiers autorisés, correctifs)', prot);
  // liens externes : ceux de Glose s'ouvrent, les autres demandent d'abord ; jamais file:
  await a.evaluate(({ dialog, shell }) => { global.__dlg = 0; global.__open = []; dialog.showMessageBox = async () => { global.__dlg++; return { response: 1 }; }; shell.openExternal = async u => { global.__open.push(u); }; });
  const lk = await w.evaluate(async () => ({
    gh: await NATIVE.openExternal('https://github.com/enzokriis/glose/releases'),
    ext: await NATIVE.openExternal('https://exemple.invalid/?q=entretien'),
    file: await NATIVE.openExternal('file:///etc/passwd').then(() => 'ouvert', () => 'refusé'),
  }));
  await w.evaluate(() => window.open('https://exemple.invalid/fenetre')); await w.waitForTimeout(300);
  const lkm = await a.evaluate(() => ({ dlg: global.__dlg, open: global.__open }));
  T(lk.gh === true && lk.ext === false && lk.file === 'refusé' && lkm.dlg === 2 && lkm.open.join() === 'https://github.com/enzokriis/glose/releases', 'liens : GitHub de Glose ouvert directement, autre site seulement après confirmation, file: refusé', { lk, lkm });
  // adresses file:// : ni un autre ordinateur, ni un fichier hors de ce qui a été ouvert dans Glose (e2e61 : ceux du projet se lisent)
  fs.writeFileSync(TMP + '/local.png', Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64'));
  const fl = await w.evaluate(async t => {
    const img = src => new Promise(res => { const i = new Image(); i.onload = () => res('chargé'); i.onerror = () => res('bloqué'); i.src = src; });
    return { local: await img((t.startsWith('/') ? 'file://' : 'file:///') + t + '/local.png'), distant: await img('file://serveur.invalid/partage/x.png') };
  }, TMP);
  T(fl.local === 'bloqué' && fl.distant === 'bloqué', 'adresses file:// : fichier jamais ouvert dans Glose et partage d’un autre ordinateur refusés', fl);

  T(await w.evaluate(async () => [await NATIVE.getChannel(), await NATIVE.setChannel('test'), await NATIVE.setChannel('autre'), await NATIVE.getChannel()].join()) === 'stable,test,stable,stable', 'canal des mises à jour : publié par défaut, préversions sur demande, rien d’autre');
  // 2. la fenêtre de mise à jour : télécharger, vérifier, décompresser dans Téléchargements
  await w.evaluate(() => checkUpdates(true)); await w.waitForSelector('#upFullGo', { timeout: 15000 });
  const m2 = await w.evaluate(() => document.querySelector('#modal .upkind')?.textContent);
  T(/vérifie pour vous/.test(m2) && /(^|\D)[12] Mo/.test(m2), 'la fenêtre propose « Télécharger et vérifier », avec la taille de la fiche', m2);
  await w.click('#upFullGo');
  await w.waitForSelector('#upQuit', { timeout: 60000 }).catch(() => { });
  // fermeture automatique annoncée : « Ne pas fermer » l'arrête (sinon la suite du test perdrait la fenêtre)
  const auto = await w.evaluate(() => { const p = document.getElementById('upAuto'); const t = p?.textContent || ''; p?.querySelector('#upStay')?.click(); return { t, on: document.getElementById('upFull')?.dataset.auto }; });
  const r2 = await w.evaluate(() => document.getElementById('upFull')?.textContent || '');
  const q2 = await w.evaluate(() => ({ btn: document.getElementById('upQuit')?.textContent, proj: !!P && FS.mode !== 'demo', step: document.querySelector('#upFull ol')?.textContent || '' }));
  await new Promise(res => setTimeout(res, 6500));
  const alive = await w.evaluate(() => !document.getElementById('upAuto') && !!document.getElementById('upQuit')).catch(() => false);
  // automatique seulement quand Glose est à l'emplacement habituel (CI Windows) ; ailleurs (Electron de test hors d'Applications sur Mac), consignes à lire, pas de compte à rebours
  T(alive && (auto.on === '1' ? /se ferme dans 5 s/.test(auto.t) : auto.on === '0' && !auto.t), auto.on === '1' ? 'version prête : Glose annonce sa fermeture automatique, « Ne pas fermer » la garde ouverte' : 'version prête hors de l’emplacement habituel : pas de fermeture automatique', { auto, alive });
  T(q2.btn === (q2.proj ? 'Enregistrer et quitter' : 'Quitter Glose') && !/Enregistrez votre travail/.test(q2.step), 'bouton de fermeture : « Enregistrer et quitter » quand un projet est ouvert, sans consigne d’enregistrer à la main', q2);
  const d2 = dlDirs();
  const exe = PLAT.startsWith('darwin') ? 'Glose.app/Contents/MacOS/Glose' : PLAT.startsWith('win32') ? 'Glose/Glose.exe' : 'Glose/Glose.exe';
  T(/est prête/.test(r2) && d2.includes(`Glose ${V}`) && fs.existsSync(path.join(DL, `Glose ${V}`, exe)), 'la nouvelle version est téléchargée, vérifiée et décompressée dans Téléchargements', { r2, d2 });
  const ui2 = await w.evaluate(() => ({ title: document.getElementById('mTitle')?.textContent, intro: document.getElementById('upIntro')?.hidden, role: document.querySelector('#modal .mbox')?.getAttribute('role'), guide: /Installer Glose/.test(document.getElementById('upFull')?.textContent || '') }));
  const guideFile = path.join(DL, `Glose ${V}`, `Installer Glose ${V}.txt`);
  T(/prête/.test(ui2.title) && ui2.intro === true && ui2.role === 'dialog' && ui2.guide && fs.existsSync(guideFile) && /Remplacer/.test(fs.readFileSync(guideFile, 'utf8')), 'version prête : titre à jour, consignes aussi dans un fichier à côté de la nouvelle version', ui2);
  T(fs.readdirSync(os.tmpdir()).every(f => !f.startsWith(`Glose-${V}-`)), 'l’archive temporaire est supprimée');
  const rec2 = (() => { try { return JSON.parse(fs.readFileSync(UD + '/telechargements.json', 'utf8')); } catch { return []; } })();
  T(rec2.some(x => x.version === V && fs.realpathSync(x.path) === fs.realpathSync(path.join(DL, `Glose ${V}`))), 'le dossier déposé dans Téléchargements est noté, pour la corbeille après installation', rec2);
  if (PLAT.startsWith('darwin')) {
    const q = require('child_process').spawnSync('xattr', ['-p', 'com.apple.quarantine', path.join(DL, `Glose ${V}`, 'Glose.app')]).status;
    T(q !== 0, 'macOS : pas de quarantaine sur l’application décompressée');
  }
  await w.evaluate(() => closeModal());
  // un deuxième téléchargement ne remplace pas le premier
  const r2b = await w.evaluate(() => NATIVE.fullDownload().then(r => r.folder, e => 'erreur ' + e.message));
  T(/\(2\)$/.test(r2b) && fs.existsSync(path.join(DL, `Glose ${V}`, exe)), 'un second téléchargement va dans « Glose x.y.z (2) », sans toucher au premier', r2b);

  // 2 bis. image disque (Mac) : téléchargée, vérifiée, montée, sa fenêtre ouverte ; ailleurs, ignorée
  if (PLAT.startsWith('darwin')) {
    const src = TMP + '/dmgsrc'; fs.mkdirSync(src + '/Glose.app/Contents/MacOS', { recursive: true });
    fs.writeFileSync(src + '/Glose.app/Contents/MacOS/Glose', '#!/bin/sh\n'); fs.writeFileSync(src + '/Glose.app/Contents/remplissage.bin', crypto.randomBytes(1.5e6));
    require('child_process').execFileSync('hdiutil', ['create', '-quiet', '-srcfolder', src, '-volname', `Glose ${V}`, '-format', 'UDZO', '-ov', TMP + '/essai.dmg']);
    const DMG = fs.readFileSync(TMP + '/essai.dmg');
    publish(V, { dmg: DMG, dmgPlat: PLAT });   // signée comme le zip : refusée, on garde le zip
    T((await w.evaluate(() => NATIVE.checkUpdate())).full?.dmg === false, 'image disque signée sous un autre nom : ignorée, le zip reste proposé');
    publish(V, { dmg: DMG });
    const c2 = await w.evaluate(() => NATIVE.checkUpdate());
    const r2d = await w.evaluate(() => NATIVE.fullDownload().then(r => r, e => ({ err: e.message })));
    const dmgFile = path.join(UD, 'Nouvelle version', `Glose ${V}.dmg`);
    T(c2.full?.dmg === true && c2.full.size === DMG.length && r2d.dmg && fs.existsSync(path.join(r2d.volume || '/nulle-part', 'Glose.app')) && fs.existsSync(dmgFile) && !dlDirs().some(f => f.endsWith('.dmg')), 'Mac : image disque téléchargée dans un dossier de Glose (rien dans Téléchargements), vérifiée et montée', { r2d, dl: dlDirs() });
    const q = require('child_process').spawnSync('xattr', ['-p', 'com.apple.quarantine', dmgFile]).status;
    T(q !== 0, 'Mac : pas de quarantaine sur l’image disque');
    if (r2d.volume) require('child_process').spawnSync('hdiutil', ['detach', '-force', r2d.volume]);
    fs.rmSync(dmgFile, { force: true });
  } else {
    publish(V, { dmg: crypto.randomBytes(2e6) });
    T((await w.evaluate(() => NATIVE.checkUpdate())).full?.dmg === false, 'hors Mac : l’image disque de la fiche est ignorée');
  }

  // 3. archive altérée, empreinte fausse, archive plus grosse qu'annoncé, signature d'une autre clé, pas de signature
  const before = dlDirs().length;
  const alteree = Buffer.from(ARCHIVE); alteree[1000] ^= 0xff;   // toujours différent : l'octet d'origine est tiré au hasard
  publish(V, { serve: alteree });
  const e3 = await w.evaluate(() => NATIVE.fullDownload().then(() => 'accepté', e => e.message)).then(msg);
  T(/empreinte/.test(e3) && dlDirs().length === before, 'archive altérée en route : refusée, rien n’est décompressé', e3);
  await w.evaluate(() => checkUpdates(true)); await w.waitForSelector('#upFullGo', { timeout: 15000 }); await w.click('#upFullGo');
  await w.waitForSelector('#upFullBrowser', { timeout: 30000 }).catch(() => { });
  const f3 = await w.evaluate(() => ({ title: document.getElementById('mTitle')?.textContent, txt: document.getElementById('upFull')?.textContent || '', steps: document.querySelectorAll('#upFull details li').length }));
  T(/n’a pas abouti/.test(f3.title) && /Rien n’a été installé/.test(f3.txt) && /pas identique/.test(f3.txt) && f3.steps >= 3, 'échec : titre explicite, « rien n’a été installé », étapes manuelles dans la même fenêtre', f3);
  await w.evaluate(() => closeModal());
  publish(V, { serve: Buffer.concat([ARCHIVE, Buffer.from('en trop')]) });
  const e3b = await w.evaluate(() => NATIVE.fullDownload().then(() => 'accepté', e => e.message)).then(msg);
  T(/taille|gros/.test(e3b) && dlDirs().length === before, 'archive plus grosse qu’annoncé : refusée', { e3b, d: dlDirs(), before });
  publish(V, { key: OTHER });
  const c3 = await w.evaluate(() => NATIVE.checkUpdate());
  const e3c = await w.evaluate(() => NATIVE.fullDownload().then(() => 'accepté', e => e.message)).then(msg);
  T(!c3.full && /aucune version complète/.test(e3c), 'archive signée par une autre clé : pas de téléchargement assisté', { full: c3.full, e3c });
  await w.evaluate(() => checkUpdates(true)); await w.waitForSelector('#upGo', { timeout: 15000 }).catch(() => { });
  T(await w.evaluate(() => !!document.getElementById('upGo') && !document.getElementById('upFullGo')), 'sans archive vérifiable, la fenêtre revient au téléchargement par le navigateur');
  await w.evaluate(() => closeModal());
  publish(V, { nosig: true });
  T(!(await w.evaluate(() => NATIVE.checkUpdate())).full, 'archive non signée : pas de téléchargement assisté');
  // disque presque plein : refusé avant de télécharger, message clair, rien n'est laissé
  publish(V); hits.length = 0;
  await a.evaluate(() => { process.env.GLOSE_TEST_FREE_BYTES = String(2e6); });
  const e3d = await w.evaluate(() => NATIVE.fullDownload().then(() => 'accepté', e => e.message)).then(msg);
  await a.evaluate(() => { delete process.env.GLOSE_TEST_FREE_BYTES; });
  T(/espace disque insuffisant/.test(e3d) && / Go/.test(e3d) && !hits.includes('/full.zip') && dlDirs().length === before, 'disque presque plein : refusé avant le téléchargement, avec la place nécessaire', { e3d, hits });
  // Téléchargements refusé (macOS : « Ne pas autoriser ») : la nouvelle version va dans un dossier de Glose
  if (!PLAT.startsWith('win32') && process.getuid?.() !== 0) {   // Windows ignore chmod ; root (conteneur) écrit partout
    fs.chmodSync(DL, 0o555);
    const r3e = await w.evaluate(() => NATIVE.fullDownload().then(r => r, e => ({ err: e.message })));
    fs.chmodSync(DL, 0o755);
    T(r3e.where === 'reglages' && fs.realpathSync(r3e.folder || '.') === path.join(fs.realpathSync(UD), 'Nouvelle version', `Glose ${V}`) && fs.existsSync(path.join(r3e.folder, exe)) && dlDirs().length === before, 'Téléchargements refusé : la version est déposée dans le dossier de Glose', r3e);
  }

  // 4. champ libre de la fiche : filtré
  publish(V, { extra: { taille_mac: 135e6, message: 'x'.repeat(5000), liste: ['a', 2, 'b', { c: 1 }], objet: { a: 1 }, 'mauvaise clé': 1, fn: 'ok', inf: Infinity } });
  const x4 = (await w.evaluate(() => NATIVE.checkUpdate())).extra;
  T(x4.taille_mac === 135e6 && x4.message.length === 600 && x4.liste.join() === 'a,b' && !('objet' in x4) && !('mauvaise clé' in x4) && !('inf' in x4) && x4.fn === 'ok', 'champ libre filtré : textes courts, nombres, listes de textes seulement', x4);

  // 5. clé de secours : un correctif signé par elle est accepté ; une révocation signée par la clé courante est ignorée
  const P1 = bump(BUNDLED, 1);
  publish(P1, { patch: true, patchKey: SECOURS, revocations: [{ cle: 'secours-1', sig: sign(SIG.revocationMessage('secours-1'), KEY) }] });
  const c5 = await w.evaluate(() => NATIVE.checkUpdate());
  T(c5.patch?.version === P1 && (await w.evaluate(() => NATIVE.info())).keys.join() === 'glose-1,secours-1', 'correctif signé par la clé de secours : proposé ; la clé courante ne peut pas révoquer la clé de secours', c5.patch);
  // 6. révocation de la clé courante, signée par la clé de secours : enregistrée pour toujours
  publish(P1, { patch: true, revocations: [{ cle: 'glose-1', sig: sign(SIG.revocationMessage('glose-1'), SECOURS) }] });
  const e6 = await w.evaluate(() => NATIVE.installPatch().then(() => 'installé', e => e.message)).then(msg);
  T(/aucun correctif|signature/.test(e6) && JSON.parse(fs.readFileSync(UD + '/cles-revoquees.json', 'utf8')).includes('glose-1'), 'révocation de la clé courante par la clé de secours : ses signatures sont désormais refusées', e6);
  publish(P1, { patch: true, patchKey: SECOURS });
  await w.evaluate(() => NATIVE.installPatch()); await w.waitForFunction(v => typeof APP_RELEASE !== 'undefined' && APP_RELEASE === v, P1, { timeout: 30000 }).catch(() => { }); await w.waitForTimeout(800);
  const i6 = await w.evaluate(async () => ({ rel: APP_RELEASE, info: await NATIVE.info() }));
  T(i6.rel === P1 && i6.info.patched && i6.info.keys.join() === 'secours-1', 'après révocation, la clé de secours prend le relais', i6);
  await a.close();
  ({ a, w } = await launch());
  T((await w.evaluate(() => NATIVE.info())).keys.join() === 'secours-1', 'la révocation tient au lancement suivant, sans fiche');
  await w.evaluate(() => NATIVE.revertPatch()); await w.waitForTimeout(1500);
  await a.close();

  // 7. un correctif qui n'a pas démarré n'est plus reproposé, ni présenté comme une version complète
  fs.rmSync(UD, { recursive: true, force: true });
  // un fichier de révocations ne peut retirer que la clé courante, jamais la clé de secours
  fs.mkdirSync(UD, { recursive: true }); fs.writeFileSync(UD + '/cles-revoquees.json', '["secours-1","inconnue"]');
  ({ a, w } = await launch());
  T((await w.evaluate(() => NATIVE.info())).keys.join() === 'glose-1,secours-1', 'un fichier de révocations ne peut pas retirer la clé de secours');
  const P2 = bump(BUNDLED, 2);
  publish(P2, { patch: true }); files[`/Glose-interface-${P2}.html`] = Buffer.from('<!doctype html><title>cassé</title>'); sheet.ui.size = files[`/Glose-interface-${P2}.html`].length; sheet.ui.sha256 = sha(files[`/Glose-interface-${P2}.html`]); sheet.ui.sig = sign(SIG.uiMessage(P2, SHELL, files[`/Glose-interface-${P2}.html`]));
  await w.evaluate(() => NATIVE.installPatch()); await w.waitForTimeout(2500);
  await a.close().catch(() => { });
  ({ a, w } = await launch()); await w.waitForTimeout(1500);
  const c7 = await w.evaluate(() => NATIVE.checkUpdate());
  T(!c7.patch && !c7.full && c7.failed === P2, 'correctif qui n’a pas démarré : il n’est plus proposé (ni comme version complète)', c7);
  await w.evaluate(() => checkUpdates(true)); await w.waitForTimeout(800);
  const t7 = await w.evaluate(() => ({ toast: document.getElementById('toast')?.textContent || '', modal: !!document.querySelector('#modal .upkind') }));
  T(/n’a pas pu démarrer/.test(t7.toast) && !t7.modal, 'la vérification manuelle le dit, sans fenêtre de mise à jour', t7);
  // 8. un nouveau correctif, plus récent, est de nouveau proposé
  publish(bump(BUNDLED, 3), { patch: true });
  T(!!(await w.evaluate(() => NATIVE.checkUpdate())).patch, 'un correctif plus récent est de nouveau proposé');
  // 9. état des correctifs écrit de façon atomique : aucun fichier temporaire ne traîne
  T(fs.readdirSync(UD + '/interface').every(f => !f.endsWith('.tmp')), 'état des correctifs écrit sans fichier temporaire restant');
  // 9 bis. après installation : ce que Glose a déposé dans Téléchargements part à la corbeille, sauf une version plus récente
  // ou celle qui tourne ; image disque d'une version installée effacée du dossier de Glose
  await a.close().catch(() => { });
  const OLD = path.join(DL, 'Glose 0.0.1'), NEWER = path.join(DL, 'Glose 99.0.0'), RUNNING = path.dirname(path.dirname(ELECTRON));
  fs.mkdirSync(OLD + '/Glose', { recursive: true }); fs.writeFileSync(OLD + '/Installer Glose 0.0.1.txt', 'x'); fs.mkdirSync(NEWER, { recursive: true });
  fs.mkdirSync(UD + '/Nouvelle version', { recursive: true }); fs.writeFileSync(UD + '/Nouvelle version/Glose 0.0.1.dmg', 'x');
  fs.writeFileSync(UD + '/telechargements.json', JSON.stringify([{ path: path.resolve(OLD), version: '0.0.1' }, { path: path.resolve(NEWER), version: '99.0.0' }, { path: path.resolve(RUNNING), version: '0.0.1' }, { path: 'relatif', version: '0.0.1' }]));
  ({ a, w } = await launch({ GLOSE_TEST_TIDY_MS: '500' })); await w.waitForTimeout(3000);
  const rec9 = (() => { try { return JSON.parse(fs.readFileSync(UD + '/telechargements.json', 'utf8')).map(x => path.basename(x.path)); } catch { return null; } })();
  const trashed = !fs.existsSync(OLD);
  T((trashed || process.platform === 'linux') && fs.existsSync(NEWER) && fs.existsSync(RUNNING) && !fs.existsSync(UD + '/Nouvelle version/Glose 0.0.1.dmg') && rec9 && rec9.includes('Glose 99.0.0') && !rec9.includes('relatif') && (!trashed || !rec9.includes('Glose 0.0.1')),
    'après installation : dossier déposé dans Téléchargements mis à la corbeille ; version plus récente, Glose en cours et image installée traités à part', { trashed, rec9 });
  // la liste est une donnée de l'enveloppe : l'interface ne peut pas l'écrire
  const w9 = await w.evaluate(async p => NATIVE.writeAtomic(p, new TextEncoder().encode('[]')).then(() => 'écrit', e => 'refusé'), UD + '/telechargements.json');
  T(w9 === 'refusé', 'l’interface ne peut pas écrire la liste des téléchargements à mettre à la corbeille', w9);
  // 10. entrées de menu déclarées par l'interface : « Sauvegarder une copie vers… » dans Fichier ; libellés et noms filtrés
  const menuOf = () => a.evaluate(({ Menu }) => Menu.getApplicationMenu().items.map(m => ({ l: m.label, s: (m.submenu?.items || []).map(i => i.label) })));
  const fich = (await menuOf()).find(m => m.l === 'Fichier')?.s || [];
  T(fich.indexOf('Sauvegarder une copie vers…') === fich.indexOf('Sauvegardes…') + 1, 'menu Fichier : « Sauvegarder une copie vers… » après « Sauvegardes… »', fich);
  await w.evaluate(() => NATIVE.setMenuExtras([{ id: 'copyOut', label: 'Sauvegarder une copie vers…' }, { id: 'x;y', label: 'nom refusé' }, { id: 'aide2', label: 'Ligne\nbrisée', menu: 'Aide' }, { id: 'aide3', label: 'Guide', menu: 'Aide' }, { id: 'z', label: 'Menu inconnu', menu: 'Système' }]));
  const all = (await menuOf()).flatMap(m => m.s);
  T(all.includes('Guide') && !all.some(l => /nom refusé|brisée|Menu inconnu/.test(l)), 'entrées de menu filtrées (nom, libellé, menu)', all.filter(l => /Guide|refusé|brisée|inconnu/.test(l)));
  await a.close(); srv.close();
  console.log(`${ok} ✓, ${ko} ✗`); process.exitCode = ko ? 1 : 0;
})().catch(e => { console.error(e); srv.close(); process.exit(1); });
