// L'écran de transcription, avec un moteur simulé : dépôt groupé, téléchargement du modèle, avancement, texte partiel codable, pause, erreurs,
// arrêt, reprise après fermeture, passage retranscrit. Le vrai moteur a ses propres tests.
const { _electron: electron } = require('playwright'); const fs = require('fs'), os = require('os'); const simule = require('./moteur-simule.js');
const APP = process.env.GLOSE_APP || '/home/claude/glose-app', ELECTRON = require(require.resolve('electron', { paths: [APP] }));
const TMP = (process.platform === 'win32' ? os.tmpdir().replace(/\\/g, '/') : '/tmp') + '/g48', UD = TMP + '/ud', PROJ = TMP + '/proj', SHOTS = process.env.GLOSE_SHOTS ? process.env.GLOSE_SHOTS + '/48' : TMP + '/shots';
let ok = 0, ko = 0; const T = (c, m, x) => { if (c) { ok++; console.log('✓ ' + m); } else { ko++; console.log('✗ ' + m + (x !== undefined ? ' ' + JSON.stringify(x) : '')); } };
function wav(sec) { const n = Math.round(8000 * sec), b = Buffer.alloc(44 + n * 2); b.write('RIFF', 0); b.writeUInt32LE(36 + n * 2, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(8000, 24); b.writeUInt32LE(16000, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(n * 2, 40); for (let i = 0; i < n; i++) b.writeInt16LE(Math.round(2000 * Math.sin(i / 6)), 44 + i * 2); return b; }
const seg = (start, end, text, speaker, p = .9) => ({ start, end, text, ...(speaker ? { speaker } : {}), avg_logprob: -.2, words: text.split(' ').map((w, i, L) => ({ word: ' ' + w, start: start + (end - start) * i / L.length, end: start + (end - start) * (i + 1) / L.length, probability: p })) });
const Q = 'Voix 1', R = 'Voix 2';
const A = [seg(0, 6, 'Bonjour, merci d’avoir accepté. Depuis combien de temps travaillez-vous ici ?', Q), seg(7, 14, 'Ça fait dix-sept ans maintenant. Je suis rentrée en 2009 au service de la séance.', R)];
const B = [seg(15, 19, 'Et qu’est-ce qui a changé, selon vous, dans la discipline ?', Q), seg(20, 31, 'Les rappels à l’ordre, on en voit beaucoup plus.', R)], B2 = [seg(31, 38, 'Avant, le président faisait ça avec un regard.', R)];
const C = [{ start: 40, end: 58, perte: 18, text: '[passage non transcrit : 18 s]' }, seg(60, 66, 'Nous reprenons après l’appel. On parlait des incidents ?', Q), seg(67, 80, 'Oui, il y a une note pour chacun.', R)];
(async () => {
  fs.rmSync(TMP, { recursive: true, force: true }); for (const d of [UD, PROJ, SHOTS, TMP + '/dehors']) fs.mkdirSync(d, { recursive: true });
  fs.writeFileSync(PROJ + '/entretien-07a.wav', wav(59.5)); fs.writeFileSync(PROJ + '/entretien-07b.wav', wav(40)); fs.writeFileSync(PROJ + '/entretien-08.wav', wav(20)); fs.writeFileSync(PROJ + '/deja.wav', wav(1)); fs.writeFileSync(PROJ + '/deja.txt', 'Déjà transcrit.');
  fs.writeFileSync(TMP + '/dehors/entretien-09.wav', wav(30));
  const lancer = async () => {
    const app = await electron.launch({ timeout: 90000, executablePath: ELECTRON, args: [APP, '--no-sandbox', '--lang=fr-FR', '--autoplay-policy=no-user-gesture-required', `--user-data-dir=${UD}`], env: { ...process.env, ELECTRON_DISABLE_SECURITY_WARNINGS: '1' } });
    const w = await app.firstWindow(); w.setDefaultTimeout(20000); await w.waitForLoadState('domcontentloaded'); w.on('pageerror', e => errs.push(String(e.stack || e))); await w.setViewportSize({ width: 1440, height: 900 }).catch(() => { });
    await app.evaluate(({ dialog }, p) => { dialog.showOpenDialog = async () => ({ canceled: false, filePaths: [p] }); }, PROJ); return [app, w];
  };
  const errs = []; let [app, w] = await lancer(); const shot = async n => { await w.waitForTimeout(350); await w.screenshot({ path: `${SHOTS}/${n}.png` }); }, W = ms => w.waitForTimeout(ms);
  await w.evaluate(() => { localStorage.setItem('glose:toured', '1'); localStorage.setItem('glose:prefs', JSON.stringify({ updates: false, ia: 'off' })); localStorage.setItem('glose:ia', 'off'); localStorage.setItem('glose:aiInstalled', '99'); localStorage.setItem('glose:lastVersion', APP_VERSION); localStorage.setItem('glose:lastRelease', APP_RELEASE); });
  await w.reload(); await W(900); await w.click('#newNative'); await w.waitForSelector('#npGo'); await w.fill('#npName', 'Transcrire'); await w.click('#npGo'); await W(1200); await w.evaluate(() => { closeModal(); startTour(TOUR.length); });
  // 0. sans moteur (coquille plus ancienne), rien n'apparaît
  await w.evaluate(() => { trPont = null; }); await w.evaluate(() => importDialog()); await W(500);
  T(await w.evaluate(() => !$('#itr') && !/wav/.test($('#ifiles').accept)), 'sans moteur, l’import ne parle pas de transcription'); await w.evaluate(() => closeModal());
  await w.evaluate(simule); await W(200);
  // 1. choisir
  await w.evaluate(() => importDialog()); await w.waitForSelector('#itr'); T(/^3 enregistrements sans/.test(await w.textContent('.trimp span')), 'import : les enregistrements sans transcription du dossier sont proposés', await w.textContent('.trimp')); await shot('1-import');
  await w.click('#itr'); await w.waitForSelector('#trl'); await W(700); await shot('2-dialogue');
  const g = () => w.evaluate(() => $$('#trl .trg').map(x => $('b', x).textContent + ':' + $$('.trfn', x).map(y => y.textContent.replace('entretien-', '').replace('.wav', '')).join('+')).join(' '));
  T(await g() === 'entretien-07:07a+07b entretien-08:08', 'fichiers regroupés d’après leur nom', await g());
  await w.click('[data-tg=separer]'); T(await g() === 'entretien-07a:07a entretien-07b:07b entretien-08:08', 'séparer', await g());
  await w.focus('[data-g="1"] [data-tg=reunir]'); await w.keyboard.press('Enter'); T((await g()).startsWith('entretien-07:07a+07b'), 'réunir au clavier', await g());
  await w.click('[data-f="1"] [data-tg=monter]', { force: true }); T((await g()).includes('07b+07a'), 'changer l’ordre', await g()); await w.click('[data-f="0"] [data-tg=monter]', { force: true });
  await w.dragAndDrop('[data-f="2"]', '[data-f="0"]'); T((await g()).split(' ').length === 1, 'glisser un fichier sur un entretien l’y ajoute', await g()); await w.click('[data-tg=separer]'); await w.focus('[data-g="1"] [data-tg=reunir]'); await w.keyboard.press('Enter');
  T(await w.textContent('#trGo') === 'Télécharger et transcrire 2 entretiens' && /1,1\sGo/.test(await w.textContent('#trd')), 'le téléchargement du modèle est annoncé avec sa taille', await w.textContent('#trd'));
  await w.fill('#trVo', 'Varène, Questure'); await w.click('#trGo'); await w.waitForFunction(() => P.documents.length === 2 && $('.trpied[data-phase="modele"]'));
  // 2. modèle
  const pas = await w.evaluate(async () => { const L = [], b = $('.trbar i'); SIM.telecharge(.5); const t = performance.now(); while (performance.now() - t < 420) { L.push(b.getBoundingClientRect().width); await new Promise(requestAnimationFrame); } return L; });
  T(new Set(pas.map(Math.round)).size > 5 && pas.every((x, i) => !i || x >= pas[i - 1] - .01), 'la barre glisse, image par image, sans saut ni recul', pas.filter((x, i) => i % 4 === 0)); await shot('3-modele');
  let v = await w.evaluate(() => ({ t: $('.trt').textContent, now: $('.trbar').getAttribute('aria-valuenow'), l: parseFloat($('.trbar i').style.width), row: $$('.ditem .trc').map(x => x.textContent), n: SIM.S.appels.length }));
  T(/540\sMo sur 1,1\sGo/.test(v.t) && v.now === '50' && v.l > 30 && v.l < 40 && v.row.join() === 'en attente,en attente' && v.n === 1, 'téléchargement visible : quantités vraies, barre à la courbe commune', v);
  await w.click('[data-tr=modele-stop]'); await w.waitForSelector('[data-tr=modele]'); T(true, 'arrêter le téléchargement laisse les sources prêtes à reprendre'); await w.click('[data-tr=modele]'); await W(100); await w.evaluate(() => SIM.coupe('Connexion perdue.')); T(/Connexion perdue/.test(await w.textContent('.trt')), 'coupure du réseau expliquée'); await shot('4-reseau');
  await w.click('[data-tr=modele]'); await W(100); await w.evaluate(() => SIM.telecharge(1)); await W(400);
  const ids = await w.evaluate(() => P.documents.map(d => d.tr.id)), aj = await w.evaluate(() => SIM.S.appels.filter(x => x[0] === '{').map(JSON.parse));
  T(aj.length === 2 && aj[0].parties.length === 2 && aj[0].parties[1].debut === 60 && aj[0].parties[0].chemin.endsWith('/entretien-07a.wav') && aj[0].voix === 2 && aj[0].langue === 'fr' && aj[0].vocabulaire === 'Varène, Questure' && aj[0].modele === 'large' && ids.every(i => /^[\w-]+$/.test(i)), 'le moteur reçoit les entretiens, leurs parties et les réglages', aj);
  // 3. texte partiel
  await w.evaluate(([i, s]) => { SIM.va(i, { phase: 'voix', total: 100 }); SIM.va(i, { phase: 'transcription', fait: 14, reste: 1500 }, s); }, [ids[0], A]); await w.waitForFunction(() => $$('.docview .para').length === 2);
  T(await w.textContent('.ditem .trc') === 'reste 25 min' && await w.textContent('.relst') .then(x => /Transcription en cours/.test(x)), 'temps restant dans la liste, état à côté du titre');
  await w.evaluate(([i, s]) => SIM.va(i, { fait: 31, reste: 1400 }, s), [ids[0], B]); await w.waitForFunction(() => $$('.docview .para').length === 4, null, { timeout: 6000 });
  const code = await w.evaluate(() => { const d = docById(UI.docId), s = d.text.indexOf('dix-sept ans'), c = createCode('Ancienneté', null, true), t = d.text.indexOf('Les rappels'); addRef(d.id, c.id, s, s + 12); rerenderRange(d.id, s, s + 12); pushUndo([d.id]); d.memo = 'x'; const p = $$('.docview .para')[0]; p._meme = 1; const sc = $('#docscroll'); selectOffsets(t, t + 11); return { spk: d.speakers, busy: $('.docview').getAttribute('aria-busy') }; });
  T(code.spk[Q]?.role === 'enqueteur' && code.spk[R]?.role === 'enquete' && code.busy === 'true', 'voix reconnues comme locuteurs, rôles devinés', code);
  await w.evaluate(([i, s]) => SIM.va(i, { fait: 38, reste: 1300 }, s), [ids[0], B2]); await W(3500);
  T(await w.evaluate(() => getSelection().toString() === 'Les rappels' && !docById(UI.docId).text.includes('regard')), 'un passage en cours de sélection n’est pas redessiné sous la souris');
  await w.evaluate(() => getSelection().removeAllRanges()); await w.waitForFunction(() => docById(UI.docId).text.includes('regard'), null, { timeout: 6000 });
  v = await w.evaluate(() => { const d = docById(UI.docId), r = P.refs[0]; editParagraph(d, 0); return { ref: d.text.slice(r.start, r.end), meme: $$('.docview .para')[0]._meme, n: $$('.docview .para').length, dom: $$('.docview .ptext').map(x => x.textContent).join('\n') === d.text, modal: $('#modal').style.display === 'flex', ia: iaChunks(d).length, cl: aiDocAllowed(d) }; });
  T(v.ref === 'dix-sept ans' && v.meme === 1 && v.n === 4 && v.dom, 'le texte s’allonge par la fin : codage intact, paragraphes déjà lus non redessinés', v); T(!v.modal && !v.ia && !v.cl, 'texte non modifiable, Claude et assistance locale attendent la fin', v); await W(400); await shot('5-partiel');
  for (const [n, c] of [['sombre', 'dark'], ['contraste', 'hc']]) { await w.evaluate(c => document.documentElement.classList.add(c), c); await shot('5-partiel-' + n); await w.evaluate(c => document.documentElement.classList.remove(c), c); }
  // 4. pause, erreur, reprise après fermeture
  await w.click('[data-tr=pause]'); await w.waitForSelector('[data-tr=reprendre]'); T(await w.textContent('.ditem .trc') === 'en pause', 'mettre en pause'); await w.click('[data-tr=reprendre]'); await W(200);
  await w.evaluate(i => SIM.va(i, { phase: 'erreur', code: 'disque-plein', message: 'Le disque est plein. Libérez de la place, puis réessayez.' }), ids[0]); await W(200); T(/disque est plein/.test(await w.textContent('.trt')) && await w.textContent('[data-tr=reprendre]') === 'Réessayer', 'une erreur dit quoi faire'); await shot('6-erreur'); await w.click('[data-tr=reprendre]');
  await w.evaluate(() => save(true)); await W(300); await app.close(); [app, w] = await lancer(); await W(1200);
  await w.evaluate(simule); await w.evaluate(([i, s]) => { const t = SIM.S.taches[i]; t.phase = 'fini'; t.fait = 100; t.segs.push(...s); }, [ids[0], C]);
  await w.click('.recent'); await w.waitForFunction(() => P?.documents.length === 2 && P.documents.some(d => d.transcript), null, { timeout: 10000 }); await W(800);
  v = await w.evaluate(() => { const d = P.documents.find(x => /07/.test(x.name)), r = P.refs[0]; openDoc(d.id); return { tr: d.tr, t: d.transcript, ref: d.text.slice(r.start, r.end), pos: d.text.slice(d.parties[1].pos).slice(0, 60), nb: P.documents.length, dt: d.douteux.map(x => d.text.slice(x.s, x.e)), o: SIM.S.appels.filter(x => /^oublier/.test(x)).length, autre: P.documents.find(x => /08/.test(x.name)).tr.id }; });
  T(!v.tr && v.t.relue === false && v.t.glose === 'large' && v.t.perdu === 18 && v.ref === 'dix-sept ans' && v.o === 1, 'finie pendant que Glose était fermé : reprise à l’ouverture, codage intact, travail du moteur effacé après enregistrement', v);
  T(/^Voix 1 : \[00:01:00\] Nous reprenons/.test(v.pos) && v.dt.some(x => /non transcrit/.test(x)), 'la seconde partie commence son paragraphe, le trou est signalé', v); T(v.autre === ids[1], 'l’autre entretien garde sa tâche'); await W(400); await shot('7-finie');
  // 5. annuler ne ramène pas le texte incomplet
  v = await w.evaluate(async ([i, s]) => { const d = P.documents.find(x => x.tr); SIM.va(i, { phase: 'transcription', total: 20, fait: 6, reste: 30 }, s.slice(0, 1)); await trSync(d); pushUndo([d.id]); d.memo = 'note'; SIM.va(i, { phase: 'fini', fait: 20 }, s.slice(1)); await new Promise(r => setTimeout(r, 1500)); const n = d.text.length; undo(); const e = docById(d.id); return { n, m: e.text.length, memo: e.memo, tr: e.tr }; }, [ids[1], A]);
  T(v.n === v.m && !v.memo && !v.tr, 'annuler après la fin garde le texte complet', v);
  // 6. fichier du dehors, arrêt en gardant le texte, retrait puis annulation
  await w.evaluate(() => importDialog()); await w.waitForSelector('#ifiles', { state: 'attached' }); await w.setInputFiles('#ifiles', TMP + '/dehors/entretien-09.wav'); await w.waitForSelector('#trGo'); await W(400); T(await w.textContent('#trGo') === 'Transcrire l’entretien', 'fichier choisi ailleurs : la fenêtre s’ouvre, sans téléchargement'); await w.click('#trGo');
  await w.waitForFunction(() => P.documents.length === 3); await W(600); const i9 = await w.evaluate(() => docById(UI.docId).tr.id);
  T(fs.readdirSync(PROJ + '/medias-glose').some(x => /entretien-09/.test(x)), 'l’enregistrement est copié dans le projet');
  await w.evaluate(async ([i, s]) => { SIM.va(i, { phase: 'transcription', total: 30, fait: 14, reste: 90 }, s); await trSync(docById(UI.docId)); }, [i9, A]);
  await w.evaluate(async () => { doAct('deldoc'); }); await w.click('[data-dok]'); await W(1200); T(await w.evaluate(i => SIM.S.taches[i].phase, i9) === 'pause', 'source retirée : sa transcription s’arrête'); await w.evaluate(() => undo()); await W(1200); T(await w.evaluate(i => SIM.S.taches[i].phase, i9) === 'attente', '« Annuler » la rend et la relance');
  await w.evaluate(i => { openDoc(P.documents.find(d => d.tr).id); SIM.va(i, { phase: 'transcription' }); }, i9); await w.click('[data-tr=arreter]'); await W(200); await shot('8-arreter'); await w.click('[data-dc="0"]'); await W(1200);
  v = await w.evaluate(() => { const d = docById(UI.docId); return { tr: d.tr, t: d.text.slice(-60), p: d.transcript.perdu, n: SIM.S.appels.slice(-2) }; });
  T(await w.evaluate(() => Object.keys(docById(UI.docId).speakers).join()) === 'Voix 1,Voix 2', 'une voix entendue une seule fois est bien un locuteur');
  T(!v.tr && /\[passage non transcrit : 16 s\]$/.test(v.t) && v.p === 16 && /^annuler/.test(v.n[0]), 'arrêter en gardant le texte : le manque est signalé', v);
  // 7. « Retranscrire ce passage » (retranscrire.js)
  await w.evaluate(() => relVerifier(docById(UI.docId))); await w.waitForSelector('[data-ret]'); await shot('9-retranscrire'); await w.click('[data-ret]'); await W(200);
  const p = await w.evaluate(() => JSON.parse(SIM.S.appels.at(-1))); T(p.plage.debut === 14 && p.plage.fin === 30 && p.voix === null, 'seul le passage manquant est redemandé', p);
  await w.evaluate(i => SIM.va(i, { phase: 'transcription', total: 16, fait: 8, reste: 20 }), p.id); await W(350); T(await w.evaluate(() => $('.retb.prog').getAttribute('style')).then(s => parseFloat(s.slice(4)) > .3), 'le bouton montre l’avancement'); await shot('9-retranscrire-encours');
  await w.evaluate(([i, s]) => SIM.va(i, { phase: 'fini', fait: 16 }, s), [p.id, [seg(15, 22, 'On a retrouvé la fin de la phrase.'), seg(22, 29, 'Et voilà pour la séance.')]]); await W(900);
  v = await w.evaluate(() => { const d = docById(UI.docId), r = { t: d.text, p: d.transcript.perdu, k: d.temps.map(([o, t]) => [d.text.slice(o, o + 6), t]).slice(-2), reste: Object.keys(SIM.S.taches).length, dom: $$('.docview .ptext').map(x => x.textContent).join('\n') === d.text }; undo(); r.u = /non transcrit/.test(docById(UI.docId).text); return r; });
  T(/\[00:00:15\] On a retrouvé la fin de la phrase\. Et voilà/.test(v.t) && !/non transcrit/.test(v.t) && v.p === undefined && v.k[0][1] === 15 && v.k[0][0] === 'On a r' && v.reste === 0 && v.u && v.dom, 'le passage est remplacé, minuté, et on peut annuler', v);
  // 8. réglages, petite fenêtre
  await w.evaluate(() => showSettings('transcription')); await shot('10-reglages'); T(await w.evaluate(() => $$('[data-trm]').map(x => x.dataset.trm).join()) === 'sup:large,ins:turbo', 'réglages : modèles installés ou non'); await w.evaluate(() => closeModal());
  // 9. glisser des fichiers dans la fenêtre ; fenêtre étroite ; une longue liste
  await w.evaluate(() => { const dt = new DataTransfer(); for (const n of ['terrain-12a.mp3', 'terrain-12b.mp3', 'terrain-13.m4a']) dt.items.add(new File([new Uint8Array(9)], n)); window._dt = dt; document.body.dispatchEvent(new DragEvent('dragover', { bubbles: true, cancelable: true, dataTransfer: dt })); }); await w.screenshot({ path: SHOTS + '/11-depot.png' });
  await w.evaluate(() => document.body.dispatchEvent(new DragEvent('drop', { bubbles: true, cancelable: true, dataTransfer: _dt }))); await w.waitForSelector('#trl'); T(await g() === 'terrain-12:terrain-12a.mp3+terrain-12b.mp3 terrain-13:terrain-13.m4a' && !(await w.evaluate(() => document.body.classList.contains('trdepot'))), 'glisser des fichiers dans Glose ouvre la fenêtre, regroupés', await g()); await w.evaluate(() => closeModal());
  await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].setContentSize(1100, 720)); await w.setViewportSize({ width: 1100, height: 720 }).catch(() => { });
  await w.evaluate(async ([s]) => { const d = P.documents[0], n = { ...JSON.parse(JSON.stringify(d)), id: 'd_long', name: 'entretien-10-huissiere-assemblee', parties: undefined, text: '', temps: [], douteux: [], transcript: undefined, speakers: {}, tr: { id: trPrefixe() + 'long', modele: 'large', langue: 'fr', voix: 2, envoye: false } }; P.documents.push(n); openDoc(n.id); await trEnvoyer(n); SIM.va(n.tr.id, { phase: 'transcription', total: 5400, fait: 2700, reste: 3000 }, s); await trSync(n); }, [A]); await shot('12-etroit');
  T(await w.evaluate(() => { const r = $('.ditem[data-doc=d_long]'), c = $('.trc', r).getBoundingClientRect(), b = r.getBoundingClientRect(); return c.right <= b.right && document.documentElement.scrollWidth <= innerWidth; }), 'fenêtre étroite : rien ne déborde'); await w.evaluate(() => showSettings('transcription')); await shot('13-reglages-file'); await w.evaluate(() => closeModal());
  T(!errs.length, 'aucune erreur dans la page', errs.slice(0, 3)); console.log(`${ok} vérifications, ${ko} échec(s)`); await app.close(); process.exit(ko ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
