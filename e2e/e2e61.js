// Ce que l'interface peut atteindre depuis l'enveloppe : son projet, le dossier d'échange avec Claude, rien d'autre.
const { _electron: electron } = require('playwright'); const fs = require('fs'), path = require('path'), os = require('os'), { pathToFileURL } = require('url');
const APP = process.env.GLOSE_APP || '/home/claude/glose-app', ELECTRON = require(require.resolve('electron', { paths: [APP] })), WIN = process.platform === 'win32';
const TMP = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'g61-'))), UD = path.join(TMP, 'ud'), PROJ = path.join(TMP, 'Projet été'), AILLEURS = path.join(TMP, 'autre'), DISQUE = path.join(TMP, 'disque');
let ok = 0, ko = 0; const T = (c, m, x) => { if (c) { ok++; console.log('✓ ' + m); } else { ko++; console.log('✗ ' + m + (x !== undefined ? ' ' + JSON.stringify(x).slice(0, 900) : '')); } };
function wav(sec) { const hz = 8000, n = hz * sec, b = Buffer.alloc(44 + n * 2); b.write('RIFF', 0); b.writeUInt32LE(36 + n * 2, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(hz, 24); b.writeUInt32LE(hz * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(n * 2, 40); return b; }
(async () => {
  for (const d of [UD, PROJ, AILLEURS, DISQUE, UD + '/transcription/transcription-1/moteur', UD + '/ponctuation/ponctuation-1', UD + '/claude/suggestions']) fs.mkdirSync(d, { recursive: true });
  const moteur = UD + '/transcription/transcription-1/moteur/whisper-cli'; fs.writeFileSync(moteur, 'original'); fs.writeFileSync(AILLEURS + '/prive.txt', 'prive'); fs.writeFileSync(DISQUE + '/son.wav', wav(2));
  fs.writeFileSync(PROJ + '/Écoute n°1 #2 100%.wav', wav(2)); fs.writeFileSync(PROJ + '/note.txt', 'ok'); fs.writeFileSync(UD + '/acces-autorises.json', JSON.stringify([PROJ]));
  const CACHE = path.join(os.homedir(), '.glose-essai-61'); fs.mkdirSync(CACHE, { recursive: true }); fs.writeFileSync(CACHE + '/cle', 'secret');
  if (!WIN) { fs.symlinkSync('/etc/hosts', PROJ + '/lien-systeme'); fs.symlinkSync(CACHE + '/cle', PROJ + '/lien-cle'); fs.symlinkSync(UD, PROJ + '/lien-reglages'); fs.symlinkSync(DISQUE, PROJ + '/lien-disque'); fs.symlinkSync(CACHE + '/cle', PROJ + '/copie.txt.tmp'); }
  const app = await electron.launch({ timeout: 90000, executablePath: ELECTRON, args: [APP, '--no-sandbox', '--lang=fr-FR', '--user-data-dir=' + UD], env: { ...process.env, ELECTRON_DISABLE_SECURITY_WARNINGS: '1' } });
  const w = await app.firstWindow(), errs = []; w.setDefaultTimeout(30000); w.on('pageerror', e => errs.push(String(e))); await w.waitForSelector('#start'); await w.waitForTimeout(800);
  const u = p => pathToFileURL(p).href;
  const r = await w.evaluate(async ({ UD, PROJ, AILLEURS, WIN, urls }) => {
    const N = gloseNative, x = new TextEncoder().encode('x'), o = {}, t = async (k, f) => { try { o[k] = await f() ?? 'permis'; } catch (e) { o[k] = 'refusé'; } };
    for (const p of ['transcription/transcription-1/moteur/whisper-cli', 'ponctuation/ponctuation-1/x.node', 'ia/ia-4/x.node', 'dossier-inconnu/x', 'Preferences', 'claude/../canal.json', ...(WIN ? [] : ['transcription/../claude/../ia/x'])]) await t('écrire ' + p, () => N.writeAtomic(UD + '/' + p, x));
    await t('copier vers le moteur', () => N.copyFile(PROJ + '/note.txt', UD + '/transcription/transcription-1/moteur/whisper-cli'));
    await t('supprimer transcription', () => N.remove(UD + '/transcription')); await t('supprimer réglages', () => N.remove(UD)); await t('supprimer claude', () => N.remove(UD + '/claude'));
    await t('lire accès', () => N.readFile(UD + '/acces-autorises.json').then(() => 'permis')); await t('lire ailleurs', () => N.readFile(AILLEURS + '/prive.txt').then(() => 'permis')); await t('zéro', () => N.readFile(PROJ + '/note.txt\0.png').then(() => 'permis'));
    if (!WIN) { for (const l of ['lien-systeme', 'lien-cle']) await t(l, () => N.readFile(PROJ + '/' + l).then(() => 'permis')); await t('lien-reglages', () => N.writeAtomic(PROJ + '/lien-reglages/ia/x', x)); await t('+lien-disque', () => N.readFile(PROJ + '/lien-disque/son.wav').then(f => f.data.length > 100 ? 'permis' : 'vide')); }
    await t('+copie', () => N.copyFile(PROJ + '/note.txt', PROJ + '/copie.txt')); await t('ocr', () => N.ocrImage(x, '../../x'));
    await t('+projet', () => N.readFile(PROJ + '/note.txt').then(() => 'permis')); await t('+écrire projet', () => N.writeAtomic(PROJ + '/neuf.txt', x)); await t('+supprimer projet', () => N.remove(PROJ + '/neuf.txt')); await t('+claude', () => N.writeAtomic(UD + '/claude/suggestions/a.json', x)); await t('+retirer claude', () => N.remove(UD + '/claude/suggestions/a.json'));
    const f = {}; for (const [k, v] of Object.entries(urls)) f[k] = await fetch(v).then(() => 'lu', () => 'refusé');
    const joue = src => new Promise(z => { const a = document.createElement('audio'); a.onloadedmetadata = () => z(a.duration); a.onerror = () => z(0); a.src = src; });
    const son = await joue(urls.son), sonAilleurs = await joue(urls.sonAilleurs);
    const permis = {}; for (const n of ['microphone', 'camera', 'geolocation']) permis[n] = (await navigator.permissions.query({ name: n }).catch(() => ({ state: '?' }))).state;
    return { o, f, son, sonAilleurs, permis, micro: await navigator.mediaDevices?.getUserMedia({ audio: true }).then(() => 'permis', () => 'refusé') };
  }, { UD, PROJ, AILLEURS, WIN, urls: { ailleurs: u(AILLEURS + '/prive.txt'), systeme: WIN ? 'file:///C:/Windows/win.ini' : 'file:///etc/passwd', reglages: u(UD + '/acces-autorises.json'), son: u(PROJ + '/Écoute n°1 #2 100%.wav'), sonAilleurs: u(DISQUE + '/son.wav') } });
  const mauvais = Object.entries(r.o).filter(([k, v]) => k[0] === '+' ? v === 'refusé' || v === 'vide' : v !== 'refusé'); T(!mauvais.length, `fichiers : ${Object.keys(r.o).length} accès, tous comme prévu`, mauvais);
  T(fs.readFileSync(moteur, 'utf8') === 'original', 'le moteur installé n’a pas été remplacé');
  T(fs.readFileSync(CACHE + '/cle', 'utf8') === 'secret', 'une copie ne suit pas un lien piégé'); T(['ailleurs', 'systeme', 'reglages'].every(k => r.f[k] === 'refusé'), 'une adresse file:// ne lit rien hors du projet', r.f);
  T(r.son > 1.5 && r.sonAilleurs === 0, 'un enregistrement du projet se lit, accents et signes compris ; un autre, non', [r.son, r.sonAilleurs]);
  T(r.micro === 'refusé' && !Object.values(r.permis).includes('granted'), 'ni micro, ni caméra, ni position', [r.micro, r.permis]);
  T(!errs.length, 'aucune erreur', errs); await app.close(); fs.rmSync(CACHE, { recursive: true, force: true }); fs.rmSync(TMP, { recursive: true, force: true });
  console.log(`${ok} réussis, ${ko} échec(s)`); process.exit(ko ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
