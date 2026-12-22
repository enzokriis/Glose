// Transcription locale, côté moteur : installation des modèles (reprise, fichier abîmé), file, blocs ratés, pause, panne, fermeture, priorité d'un passage, oubli.
// Whisper est remplacé par faux-whisper.js (Mac et Linux). Le vrai moteur est essayé par transcription-vraie.js, dans transcription.yml.
const { _electron: electron } = require('playwright'); const fs = require('fs'), os = require('os'), path = require('path'), { execFileSync } = require('child_process');
const APP = process.env.GLOSE_APP || '/home/claude/glose-app', ELECTRON = require(require.resolve('electron', { paths: [APP] }));
const TMP = (process.platform === 'win32' ? os.tmpdir().replace(/\\/g, '/') : '/tmp') + '/g50', UD = TMP + '/ud', SRC = TMP + '/src', PLAT = `${process.platform}-${process.arch}`;
if (process.platform === 'win32') { console.log('sans objet sous Windows : le faux moteur est un script'); process.exit(0); }
let ok = 0, ko = 0; const T = (c, m, x) => { if (c) { ok++; console.log('✓ ' + m); } else { ko++; console.log('✗ ' + m + (x !== undefined ? ' ' + JSON.stringify(x).slice(0, 900) : '')); } };
/* parole simulée : salves de bruit, avec un vrai silence de 0,6 s toutes les 5 s */
function wav(sec, hz = 16000, muet) { const n = Math.round(hz * sec), b = Buffer.alloc(44 + n * 2); b.write('RIFF', 0); b.writeUInt32LE(36 + n * 2, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(hz, 24); b.writeUInt32LE(hz * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(n * 2, 40);
  let g = 1; for (let i = 0; i < n; i++) { g = (g * 1103515245 + 12345) & 0x7fffffff; const t = i / hz, s = !muet && t % 5 < 4.4; b.writeInt16LE(((g / 0x7fffffff) - .5) * (s ? 14000 : 30) | 0, 44 + i * 2); } return b; }
(async () => {
  fs.rmSync(TMP, { recursive: true, force: true }); for (const d of [UD, SRC + '/moteur/' + PLAT, SRC + '/turbo', TMP + '/pub']) fs.mkdirSync(d, { recursive: true });
  fs.copyFileSync(path.join(__dirname, 'faux-whisper.js'), SRC + `/moteur/${PLAT}/whisper-cli`); fs.writeFileSync(SRC + '/turbo/modele.bin', Buffer.alloc(6e6, 7));
  const fiche = () => execFileSync(process.execPath, [path.join(__dirname, '../scripts/transcription-fiche.mjs'), SRC, TMP + '/pub']).toString().trim(); fiche();
  fs.writeFileSync(TMP + '/long.wav', wav(180)); fs.writeFileSync(TMP + '/suite.wav', wav(42, 44100)); fs.writeFileSync(TMP + '/muet.wav', wav(20, 16000, true)); fs.writeFileSync(TMP + '/abime.mp3', 'ceci n’est pas du son'); fs.writeFileSync(TMP + '/panne', '');
  const env = { ...process.env, ELECTRON_DISABLE_SECURITY_WARNINGS: '1', GLOSE_TR_SOURCE: TMP + '/pub', GLOSE_TR_LENT: '25', GLOSE_FAUX: '2:boucle,3:vide,4:incertain', GLOSE_FAUX_PANNE: TMP + '/panne', GLOSE_FAUX_MS: '250', PATH: path.dirname(process.execPath) + ':' + process.env.PATH };
  let app, w, errs = [];
  const ouvrir = async () => { app = await electron.launch({ timeout: 90000, executablePath: ELECTRON, args: [APP, '--no-sandbox', '--lang=fr-FR', `--user-data-dir=${UD}`], env }); await app.evaluate(({ dialog }) => { dialog.showMessageBox = async () => ({ response: 1 }); }); w = await app.firstWindow(); w.setDefaultTimeout(30000); await w.waitForLoadState('domcontentloaded'); w.on('pageerror', e => errs.push(String(e.stack || e)));
    await w.evaluate(() => { window.MOT = gloseNative.tr; window.EV = []; window.ET = []; MOT.onTache(t => EV.push(t)); MOT.onEtat(e => ET.push(e)); }); };
  const tr = (n, ...a) => w.evaluate(async ([n, a]) => { try { return await MOT[n](...a); } catch (e) { return { refus: e.message }; } }, [n, a]);
  const jusqua = async (id, ph, ms = 40000) => { for (const z = Date.now() + ms; Date.now() < z; await new Promise(r => setTimeout(r, 120))) { const t = (await tr('file')).find(x => x.id === id); if (t && [].concat(ph).includes(t.phase)) return t; } return { delai: id + ' ' + ph, file: await tr('file') }; };
  await ouvrir();
  // les fichiers doivent venir d'un dossier ouvert par l'utilisateur
  const refus = await tr('ajouter', { id: 'x0', nom: 'x', parties: [{ chemin: '/etc/hostname' }] }); T(refus.refus && !(await tr('file')).length, 'un fichier hors des dossiers ouverts est refusé', refus);
  await app.evaluate(({ dialog }, p) => { dialog.showOpenDialog = async () => ({ canceled: false, filePaths: [p] }); }, TMP); await w.evaluate(() => gloseNative.pickDir({}));
  // 1. installation
  let e = await tr('etat'); T(e.phase === 'absent' && !e.modele && e.modeles.large.octets > 1e9 && !e.voix, 'au départ, aucun modèle', e); T(['large', 'turbo'].includes(e.conseil?.modele) && e.conseil.raison && e.conseil.memoire > 0, 'un modèle est conseillé pour cet ordinateur', e.conseil);
  await tr('ajouter', { id: 'sans', nom: 'Sans modèle', parties: [{ chemin: TMP + '/suite.wav' }] }); let t = await jusqua('sans', 'erreur'); T(t.code === 'modele-absent' && /Installez/.test(t.message), 'sans modèle, la tâche le dit', t); await tr('oublier', 'sans');
  await w.evaluate(() => { MOT.installer('turbo'); }); await w.waitForFunction(() => ET.some(x => x.recu > 1e6), null, { polling: 30 }); await tr('annulerInstallation');
  e = await tr('etat'); const part = UD + '/transcription/transcription-1/turbo/modele.bin.part', deja = fs.existsSync(part) ? fs.statSync(part).size : 0; T(e.phase === 'absent' && deja > 5e5 && deja < 6e6, 'installation interrompue : ce qui est reçu reste', { e, deja });
  await w.evaluate(() => { ET.length = 0; }); e = await tr('installer', 'turbo'); const saut = await w.evaluate(() => Math.max(...ET.map((x, i) => i ? x.recu - ET[i - 1].recu : 0))); T(e.phase === 'pret' && e.modele === 'turbo' && e.modeles.turbo.installe && !e.modeles.large.installe && !fs.existsSync(part), 'reprise puis modèle prêt', e); T(saut >= deja, 'reprise au même octet', { saut, deja });
  T(fs.statSync(UD + '/transcription/transcription-1/moteur/whisper-cli').mode & 0o100, 'le moteur est exécutable');
  await tr('supprimer', 'turbo'); T(!fs.existsSync(UD + '/transcription/transcription-1') && (await tr('etat')).phase === 'absent', 'suppression : plus rien sur le disque');
  { const f = fs.readdirSync(TMP + '/pub').find(x => /turbo/.test(x)), b = fs.readFileSync(TMP + '/pub/' + f); fs.unlinkSync(TMP + '/pub/' + f); const c = Buffer.from(b); c[1000] = 9; fs.writeFileSync(TMP + '/pub/' + f, c); e = await tr('installer', 'turbo'); T(e.phase === 'erreur' && e.code === 'fichier-altere' && !fs.existsSync(UD + '/transcription/transcription-1/turbo/modele.bin'), 'un fichier abîmé est refusé', e); fs.writeFileSync(TMP + '/pub/' + f, b); }
  e = await tr('installer', 'turbo'); T(e.phase === 'pret', 'réinstallé', e);
  // 2. un entretien en deux fichiers, avec une panne du moteur, une boucle, un bloc vide et un bloc incertain
  await w.evaluate(() => { EV.length = 0; }); await tr('ajouter', { id: 'a', nom: 'Entretien 1', parties: [{ chemin: TMP + '/long.wav' }, { chemin: TMP + '/suite.wav', debut: 200 }], langue: 'fr', vocabulaire: 'Mme H., huissière' });
  t = await jusqua('a', ['fini', 'erreur']); T(t.phase === 'fini' && t.reste === 0 && t.fait === t.total, 'entretien transcrit malgré une panne du moteur', t); T(!fs.existsSync(TMP + '/panne'), 'la panne a bien eu lieu');
  const r = await tr('resultat', 'a'), S = r.segments; T(r.complet && r.language === 'fr' && r.parties.length === 2 && r.parties[1].debut === 200 && Math.abs(r.parties[0].duree - 180) < .1 && Math.abs(r.duree - 242) < .1, 'deux parties sur le minutage de l’entretien', { p: r.parties, d: r.duree });
  T(S.every((s, i) => s.end >= s.start && (!i || s.start >= S[i - 1].start)) && S.some(s => s.start >= 200) && !S.some(s => s.start > 180.5 && s.start < 200), 'temps croissants, trou entre les parties respecté', S.map(s => s.start));
  T(S.filter(s => !s.perte).every(s => s.words.length && s.words.every((m, i) => m.end >= m.start && (!i || m.start >= s.words[i - 1].start - .001))), 'chaque mot a son heure');
  T(S.filter(s => /Non\./.test(s.text)).length <= 1 && S.some(s => s.perte && /^\[passage non transcrit par Whisper : \d+ s\]$/.test(s.text)), 'la boucle est refaite, et ce qui reste perdu est signalé', S.filter(s => s.perte || /Non/.test(s.text)));
  const ev = await w.evaluate(() => EV.filter(x => x.id === 'a')), ph = [...new Set(ev.map(x => x.phase))]; T(ph.join() === 'attente,preparation,transcription,fini', 'étapes annoncées dans l’ordre', ph);
  T(ev.filter(x => x.phase === 'transcription').every((x, i, L) => !i || x.fait >= L[i - 1].fait) && ev.some(x => x.reste > 0) && ev.some(x => x.segments?.length), 'avancement croissant, temps restant et texte au fil de l’eau', ev.slice(-4));
  const imp = await w.evaluate(j => { const x = transcriptExtract(JSON.stringify(j), 'json'); return { t: x.text.slice(0, 300), d: x.douteux.length, tr: x.transcript }; }, r); T(/^\[00:00:0\d\]/.test(imp.t) && imp.d > 3 && imp.tr.timed, 'le résultat s’importe tel quel, avec ses passages à réécouter', imp);
  T(!fs.existsSync(UD + '/transcription/taches/a/son.wav'), 'le son de travail est effacé à la fin'); await tr('oublier', 'a'); T(!fs.existsSync(UD + '/transcription/taches/a') && await tr('resultat', 'a') === null, 'oubli : plus aucune trace sur le disque');
  // 3. pause, passage prioritaire, fermeture
  await tr('ajouter', { id: 'b', nom: 'Entretien 2', parties: [{ chemin: TMP + '/long.wav' }] }); await tr('ajouter', { id: 'c', nom: 'Entretien 3', parties: [{ chemin: TMP + '/suite.wav' }] }); await w.waitForFunction(() => EV.some(x => x.id === 'b' && x.phase === 'transcription' && x.fait > 20), null, { polling: 50 });
  await tr('pause', 'b'); const fb = (await tr('file')).find(x => x.id === 'b'); T(fb.phase === 'pause' && fb.fait > 0, 'pause', fb); t = await jusqua('c', 'fini'); T(t.phase === 'fini', 'pendant la pause, la file continue', t);
  const part1 = await tr('resultat', 'b'); T(!part1.complet && part1.segments.length > 0, 'texte partiel lisible pendant la pause', part1.segments?.length);
  await tr('reprendre', 'b'); await jusqua('b', 'transcription'); await tr('ajouter', { id: 'p', nom: 'Entretien 2', parties: [{ chemin: TMP + '/long.wav' }], plage: { debut: 61, fin: 79 } }); t = await jusqua('p', 'fini');
  const rp = await tr('resultat', 'p'), etb = (await tr('file')).find(x => x.id === 'b'); T(rp.segments.length && rp.segments[0].start >= 60.7 && rp.segments.at(-1).end <= 79.1 && etb.phase !== 'fini', 'un passage à refaire passe devant, sur le minutage de l’entretien', { p: rp.segments.map(s => [s.start, s.end]), etb });
  await jusqua('b', 'transcription'); const mots = UD + '/transcription/taches/b/mots', n0 = fs.readdirSync(mots).length, tm = Math.max(...fs.readdirSync(mots).map(f => fs.statSync(mots + '/' + f).mtimeMs)); await app.evaluate(({ app }) => { app.exit(0); }).catch(() => { }); await new Promise(r => setTimeout(r, 800));
  await ouvrir(); t = await jusqua('b', 'fini'); T(t.phase === 'fini' && n0 > 0 && fs.readdirSync(mots).filter(f => fs.statSync(mots + '/' + f).mtimeMs <= tm).length === n0, 'après une fermeture brutale, la transcription reprend sans refaire ce qui l’était', { t, n0 });
  const rb = await tr('resultat', 'b'); T(rb.complet && rb.segments.at(-1).end > 170, 'et va jusqu’au bout', rb.segments?.at(-1)?.end);
  // 4. erreurs de son
  for (const [f, c] of [['muet.wav', 'son-vide'], ['abime.mp3', 'son-illisible'], ['absent.m4a', 'son-introuvable']]) { const id = 'e' + c.slice(4, 7) + f.length; await tr('ajouter', { id, nom: f, parties: [{ chemin: TMP + '/' + f }] }); t = await jusqua(id, ['erreur', 'fini']); T(t.code === c && t.message, `${f} : ${c}`, t); }
  // 5. voix demandées mais non installées : la transcription se fait quand même
  await tr('ajouter', { id: 'v', nom: 'v', parties: [{ chemin: TMP + '/suite.wav' }], voix: 'auto' }); t = await jusqua('v', ['fini', 'erreur']); T(t.phase === 'fini', 'voix absentes : la transcription n’en dépend pas', t);
  // 6. quitter pendant la lecture d'un long son : Glose se ferme tout de suite, et le son n'est pas déclaré illisible
  fs.writeFileSync(TMP + '/tres-long.wav', wav(1500, 44100)); const proc = app.process(), sortie = new Promise(r => proc.once('exit', () => r(true)));
  await tr('ajouter', { id: 'q', nom: 'q', parties: [{ chemin: TMP + '/tres-long.wav' }] }); await jusqua('q', 'preparation'); const z = Date.now(); await app.evaluate(({ app }) => { app.quit(); }).catch(() => { });
  const ferme = await Promise.race([sortie, new Promise(r => setTimeout(() => r(false), 6000))]), tq = JSON.parse(fs.readFileSync(UD + '/transcription/taches/q/tache.json', 'utf8')); T(ferme && ['attente', 'preparation'].includes(tq.phase), 'quitter pendant la lecture du son : fermeture immédiate, tâche intacte', { ferme, ms: Date.now() - z, tq });
  if (!ferme) proc.kill('SIGKILL'); await ouvrir(); t = await jusqua('q', ['transcription', 'erreur'], 60000); T(t.phase === 'transcription', 'et la transcription reprend à la réouverture', t); await tr('oublier', 'q');
  T(!errs.length, 'aucune erreur dans la page', errs); await app.close();
  console.log(`${ok} vérifications, ${ko} échec(s)`); process.exit(ko ? 1 : 0);
})().catch(e => { console.error('ÉCHEC', e); process.exit(1); });
