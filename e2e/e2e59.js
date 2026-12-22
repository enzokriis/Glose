// Fin d'une transcription faite par Glose : paragraphe d'un seul tenant, reprises retirées, ponctuation rétablie, mots incertains laissés, tout annulable ;
// conseil de brancher l'ordinateur, temps restant du repérage des voix, assistance locale en attente. Moteur et ponctuation simulés.
const { _electron: electron } = require('playwright'); const fs = require('fs'), os = require('os'); const simule = require('./moteur-simule.js');
const APP = process.env.GLOSE_APP || '/home/claude/glose-app', ELECTRON = require(require.resolve('electron', { paths: [APP] }));
const TMP = (process.platform === 'win32' ? os.tmpdir().replace(/\\/g, '/') : '/tmp') + '/g59', UD = TMP + '/ud', PROJ = TMP + '/proj', SHOTS = process.env.GLOSE_SHOTS ? process.env.GLOSE_SHOTS + '/59' : TMP + '/shots';
let ok = 0, ko = 0; const T = (c, m, x) => { if (c) { ok++; console.log('✓ ' + m); } else { ko++; console.log('✗ ' + m + (x !== undefined ? ' ' + JSON.stringify(x) : '')); } };
function wav(sec) { const n = 3000 * sec, b = Buffer.alloc(44 + n * 2); b.write('RIFF', 0); b.writeUInt32LE(36 + n * 2, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(3000, 24); b.writeUInt32LE(6000, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(n * 2, 40); return b; }
const seg = (start, end, text, speaker, doute = []) => ({ start, end, text, speaker, avg_logprob: -.2, words: text.split(' ').map((w, i, L) => ({ word: ' ' + w, start: start + (end - start) * i / L.length, end: start + (end - start) * (i + 1) / L.length, probability: doute.includes(w) ? .2 : .9 })) });
// entretien inventé. La deuxième voix s'arrête trois secondes au milieu de sa phrase, bégaie, et un mot rare est mal entendu
const Q = 'Voix 1', R = 'Voix 2';
// long passage sans un seul point : le paragraphe se coupe pendant la transcription, puis se recolle
const LONG = Array.from({ length: 9 }, (_, i) => seg(60 + 12 * i, 71 + 12 * i, `et le numéro ${i} on le range avec les autres dans le grand tiroir du fond parce que sinon personne ne le retrouve et il faut alors tout recommencer`, R));
const S = [seg(0, 6, 'Comment se passe la fermeture de l’atelier le soir ?', Q),
seg(7, 16, 'alors on range d’abord les les outils sur le mur et ensuite', R), seg(19, 30, 'on balaie on compte la caisse et le dernier ferme la porte à clé avec euh la grille', R),
seg(30, 44, 'parfois il reste des planches à à planir mais on les laisse pour le lendemain parce que la machine fait trop de bruit pour les voisins', R, ['planir']), seg(46, 50, 'Et pour les outils numérotés ?', Q), ...LONG];
const SIGNES = { alors: ',', mur: ',', balaie: ',', caisse: ',', grille: '.', lendemain: ',' };
(async () => {
  fs.rmSync(TMP, { recursive: true, force: true }); for (const d of [UD, PROJ, SHOTS]) fs.mkdirSync(d, { recursive: true }); fs.writeFileSync(PROJ + '/atelier.wav', wav(1500));
  const app = await electron.launch({ timeout: 90000, executablePath: ELECTRON, args: [APP, '--no-sandbox', '--lang=fr-FR', `--user-data-dir=${UD}`], env: { ...process.env, ELECTRON_DISABLE_SECURITY_WARNINGS: '1' } });
  const w = await app.firstWindow(); w.setDefaultTimeout(20000); await w.waitForLoadState('domcontentloaded'); const errs = []; w.on('pageerror', e => errs.push(String(e.stack || e))); await w.setViewportSize({ width: 1440, height: 900 }).catch(() => { });
  await app.evaluate(({ dialog, ipcMain }, { p, signes }) => {
    dialog.showOpenDialog = async () => ({ canceled: false, filePaths: [p] }); const E = { phase: 'absent', recu: 0, total: 0, message: '' };
    for (const c of ['etat', 'installer', 'ponctuer']) ipcMain.removeHandler('ponct:' + c);
    ipcMain.handle('ponct:etat', () => ({ ...E })); ipcMain.handle('ponct:installer', () => { E.phase = 'pret'; return { ...E }; }); ipcMain.handle('ponct:ponctuer', (_e, M) => M.map(m => signes[m.toLowerCase()] || ''));
  }, { p: PROJ, signes: SIGNES });
  await w.evaluate(() => { localStorage.setItem('glose:toured', '1'); localStorage.setItem('glose:prefs', JSON.stringify({ updates: false, ia: 'off' })); localStorage.setItem('glose:ia', 'off'); localStorage.setItem('glose:aiInstalled', '99'); localStorage.setItem('glose:lastVersion', APP_VERSION); localStorage.setItem('glose:lastRelease', APP_RELEASE); });
  await w.reload(); await w.waitForTimeout(900); await w.click('#newNative'); await w.waitForSelector('#npGo'); await w.fill('#npName', 'Atelier'); await w.click('#npGo'); await w.waitForFunction(() => P && !document.documentElement.classList.contains('starting')); await w.waitForTimeout(1200); await w.evaluate(() => { closeModal(); startTour(TOUR.length); });
  await w.evaluate(simule); await w.waitForTimeout(200);
  // 1. avant de lancer
  const ouvrir = async b => { await w.evaluate(b => { closeModal(); trSurBatterie = b; importDialog(); }, b); await w.click('#itr'); await w.waitForSelector('#trGo'); await w.waitForFunction(() => /25/.test($('.trdu')?.textContent || '')); };
  await ouvrir(false); T(await w.isHidden('#trBr'), 'sur secteur : aucun conseil');
  await ouvrir(true); T(await w.isVisible('#trBr') && /est sur batterie\. Mieux vaut le brancher et le laisser ouvert/.test(await w.textContent('#trBr')), 'long entretien sur batterie : conseil de brancher, sans bloquer', await w.textContent('#trBr'));
  T(await w.isEnabled('#trGo') && /1,4\sGo avec la ponctuation/.test(await w.textContent('#trd')), 'taille annoncée avec la ponctuation', await w.textContent('#trd')); await w.waitForTimeout(400); await w.screenshot({ path: SHOTS + '/1-lancer.png' });
  await w.click('#trGo'); await w.waitForSelector('.trpied[data-phase="modele"]'); await w.evaluate(() => SIM.telecharge(1)); await w.waitForFunction(() => P.documents[0].tr.envoye && PRO.etat.phase === 'pret');
  // 2. repérage des voix
  const id = await w.evaluate(() => P.documents[0].tr.id), va = (x, s) => w.evaluate(([i, x, s]) => SIM.va(i, x, s), [id, x, s]);
  await va({ phase: 'voix', total: 1500, fait: 0 }); await va({ fait: 600, reste: 240 }); await w.waitForTimeout(1200);
  let v = await w.evaluate(() => ({ t: $('.trt').textContent, l: $('.ditem .trc').textContent, b: $('.trbar').getAttribute('aria-valuenow'), n: $('.trbar').getAttribute('aria-label'), w: [$('.trbar i').style.width, $('.ditem .trb b').style.width].join(), a: iaAttend() }));
  T(/^Le texte arrive ensuite\./.test(v.t) && /^environ 4\smin$/.test(await w.textContent('.trreste')) && await w.textContent('.trtete h2') === 'Repérage des voix' && /branchez-le/.test(v.t) && /^voix, 4\smin$/.test(v.l) && v.b === '8' && v.w === '8%,8%' && v.n === 'Avancement de la transcription', 'repérage des voix : barre et temps restant', v); await w.screenshot({ path: SHOTS + '/2-voix.png' });
  T(v.a, 'l’analyse de l’assistance locale attend'); await w.evaluate(() => { trSurBatterie = false; trMajTout(); }); T(!/batterie/.test(await w.textContent('.trt')), 'ordinateur branché : le conseil disparaît');
  await va({ phase: 'transcription', fait: 0, reste: null }); T(await w.getAttribute('.trbar', 'aria-valuenow') === '20', 'la barre du texte poursuit celle des voix, sans repartir de zéro');
  // 3. fin
  await va({ phase: 'fini', fait: 1500, reste: 0 }, S); await w.waitForFunction(() => P.documents[0].transcript?.propre?.ponct); await w.waitForTimeout(800); await w.screenshot({ path: SHOTS + '/3-fini.png' });
  v = await w.evaluate(() => { const d = P.documents[0]; return { p: paras(d).map(p => d.text.slice(p.start, p.end)), dt: d.douteux.map(x => d.text.slice(x.s, x.e)), m: motsDe(d).filter(x => /^(outils|grille|lendemain)/.test(d.text.slice(x.s, x.e))).map(x => [d.text.slice(x.s, x.e), Math.round(x.t0)]), toast: $('#toasts')?.textContent, a: iaAttend() }; });
  const t = v.p.join('\n');
  T(/et ensuite on balaie, on compte/.test(v.p[1]), 'une pause au milieu d’une phrase ne coupe pas le paragraphe', v.p);
  T(/Alors, on range/.test(t) && /d’abord les outils/.test(t) && !/euh/.test(t) && /\. Parfois|\n.*Parfois/.test(t), 'reprises et hésitations retirées, ponctuation et majuscules rétablies', t);
  T(/planches à à planir/.test(t) && v.dt.some(x => /planir/.test(x)), 'un mot mal entendu reste tel quel, signalé, sans correction silencieuse', [t, v.dt]);
  T(v.m.length === 4 && v.m[0][1] >= 7 && v.m[0][1] < 16 && v.m[2][1] >= 30, 'chaque mot garde son moment dans le son', v.m); T(!v.a, 'l’assistance locale peut reprendre');
  T(v.p.length === 4 && /^Voix 2/.test(v.p[3]) && /numéro 0 .*numéro 8/.test(v.p[3]), 'même personne, même phrase : un seul paragraphe, si long soit-il', v.p.slice(3));
  await w.evaluate(() => undo()); T(await w.evaluate(() => /les les outils/.test(P.documents[0].text) && /euh/.test(P.documents[0].text)), 'annuler rend le texte de Whisper');
  T(!errs.length, 'aucune erreur', errs); await app.close(); console.log(`\n${ok} ✓  ${ko} ✗`); process.exit(ko ? 1 : 0);
})().catch(e => { console.log('ÉCHEC', e); process.exit(1); });
