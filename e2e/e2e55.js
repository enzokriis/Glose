// Déposer des fichiers n'importe où dans la fenêtre : vrais dépôts venus du système (CDP), sur chaque onglet et sur l'accueil
const { _electron: electron } = require('playwright'); const fs = require('fs'), os = require('os'), path = require('path');
const APP = process.env.GLOSE_APP || '/home/claude/glose-app', ELECTRON = require(require.resolve('electron', { paths: [APP] }));
const TMP = path.join(fs.realpathSync(os.tmpdir()), 'g55'), PROJ = path.join(TMP, 'Thèse'), EXT = path.join(TMP, 'Telechargements'), UD = path.join(TMP, 'ud'), SHOTS = process.env.GLOSE_SHOTS;
let ok = 0, ko = 0; const T = (c, m, x) => { if (c) { ok++; console.log('✓ ' + m); } else { ko++; console.log('✗ ' + m + (x !== undefined ? ' ' + JSON.stringify(x) : '')); } };
const whisper = (...t) => JSON.stringify({ language: 'fr', segments: t.map((text, i) => ({ start: i * 4, end: i * 4 + 4, text })) });
(async () => {
  fs.rmSync(TMP, { recursive: true, force: true });
  for (const d of [PROJ + '/entretiens', EXT + '/un dossier', UD]) fs.mkdirSync(d, { recursive: true });
  const ecrire = (n, c, d = EXT) => { const p = path.join(d, n); fs.writeFileSync(p, c); return p; };
  fs.writeFileSync(UD + '/acces-autorises.json', JSON.stringify([PROJ]));
  const F = {
    json: ecrire('entretien 01.json', whisper('Bonjour, je suis arrivée en 2019.', 'Et ensuite ?')), son1: ecrire('entretien 01.mp3', Buffer.alloc(4000, 1)),
    j2: ecrire('entretien 02.json', whisper('Deuxième entretien.')), s2: ecrire('entretien 02.srt', '1\n00:00:00,000 --> 00:00:04,000\nDeuxième entretien.\n'), t2: ecrire('entretien 02.txt', 'Deuxième entretien.'),
    md: ecrire('note.md', '# Terrain\n\nUne note.'), md2: ecrire('note 2.md', 'Encore une note.'), md3: ecrire('note 3.md', 'Depuis la fenêtre.'), seul: ecrire('dictaphone.m4a', Buffer.alloc(4000, 2)), zip: ecrire('archive.zip', 'x'),
    faux: ecrire('reglages.json', '{"a":1}'), csv: ecrire('personnes.csv', 'Nom;Âge\nAnne;40\nPaul;50\n'), dedans: ecrire('entretien 03.txt', 'Un entretien rangé dans le projet.', PROJ + '/entretiens'),
  };
  const app = await electron.launch({ timeout: 90000, executablePath: ELECTRON, args: [APP, '--no-sandbox', `--user-data-dir=${UD}`] });
  const w = await app.firstWindow(); await w.waitForLoadState('domcontentloaded'); 
  // vraie taille de fenêtre, et non simulée : les dépôts CDP visent la fenêtre réelle
  await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].setContentSize(1200, 760)); await w.waitForTimeout(300);
  const errs = []; w.on('pageerror', e => errs.push(String(e)));
  await w.evaluate(() => { localStorage.setItem('glose:toured', '1'); localStorage.setItem('glose:prefs', JSON.stringify({ updates: false, ia: 'off' })); localStorage.setItem('glose:ia', 'off'); localStorage.setItem('glose:lastVersion', APP_VERSION); localStorage.setItem('glose:lastRelease', APP_RELEASE); });
  await w.reload(); await w.waitForTimeout(900);
  const cdp = await w.context().newCDPSession(w);
  const ev = (type, files, x = 500, y = 400) => cdp.send('Input.dispatchDragEvent', { type, x, y, data: { items: [], files, dragOperationsMask: 1 } });
  const survoler = async (files, x, y) => { await ev('dragEnter', files, x, y); await ev('dragOver', files, x, y); };
  const deposer = async (files, x, y) => { await survoler(files, x, y); await ev('drop', files, x, y); await w.waitForTimeout(900); };
  const bord = await w.evaluate(() => [innerWidth - 20, innerHeight - 14]);
  const voile = () => w.evaluate(() => { const v = document.getElementById('depot'); return v?.classList.contains('on') ? v.textContent : ''; });
  const etat = () => w.evaluate(() => ({ docs: P?.documents.map(d => ({ n: d.name, p: d.path, m: d.media?.path || null, f: d.transcript?.format })), modal: getComputedStyle(document.getElementById('modal')).display !== 'none' && document.getElementById('mTitle')?.textContent, toast: document.getElementById('toast').className.includes('show') ? document.getElementById('toast').textContent : '', view: UI.view, doc: P && docById(UI.docId)?.name }));
  const calme = () => w.evaluate(() => { document.getElementById('toast').className = ''; if (document.getElementById('modal').style.display === 'flex') closeModal(); });

  // 1. accueil
  await survoler([F.json]); T(/sauvegarde Glose/.test(await voile()), 'accueil : le voile dit ce qui peut être déposé', await voile());
  if (SHOTS) { await w.waitForTimeout(300); await w.screenshot({ path: SHOTS + '/depot-accueil.png' }); }
  await ev('drop', [F.json]); await w.waitForTimeout(400);
  T(/Ouvrez ou créez d’abord un projet/.test((await etat()).toast) && !(await voile()), 'accueil : un entretien demande d’abord un projet', await etat());
  await w.evaluate(async D => { await NATIVE.writeAtomic(D + '/projet-glose.json', new TextEncoder().encode(JSON.stringify(newProject('Thèse', 'mixte')))); await openProject(new NDir(D)); document.getElementById('start').style.display = 'none'; renderAll(); }, PROJ.replace(/\\/g, '/'));
  await calme();

  // 2. chaque onglet accepte le dépôt
  const vues = await w.evaluate(() => [...document.querySelectorAll('[data-view]')].map(b => b.dataset.view).filter((v, i, L) => v && L.indexOf(v) === i));
  const sans = []; for (const v of vues) { await w.evaluate(v => setView(v), v); await survoler([F.json]); if (!/Déposez pour importer/.test(await voile())) sans.push(v); await ev('dragCancel', [F.json]); await w.waitForTimeout(450); }
  T(vues.length >= 4 && !sans.length, `le voile paraît sur chaque onglet (${vues.join(', ')})`, sans);
  // l'annulation CDP n'émet pas « dragleave » : c'est le filet (400 ms sans survol) qui referme ; une machine chargée peut prendre plus
  await survoler([F.json]); await ev('dragCancel', [F.json]);
  T(await w.waitForFunction(() => !document.getElementById('depot').classList.contains('on'), null, { timeout: 5000 }).then(() => true, () => false), 'le voile s’en va quand le survol s’arrête');
  const sortie = await w.evaluate(() => { const dt = new DataTransfer(); dt.items.add(new File(['x'], 'x.txt')); const tirer = n => document.body.dispatchEvent(new DragEvent(n, { bubbles: true, cancelable: true, dataTransfer: dt })), on = () => document.getElementById('depot').classList.contains('on'); tirer('dragover'); const avant = on(); tirer('dragleave'); return { avant, apres: on() }; });
  T(sortie.avant && !sortie.apres, 'le voile s’en va aussitôt quand on ressort de la fenêtre', sortie);

  // 3. transcription et enregistrement ensemble, depuis Analyses, sur le bord de la fenêtre
  await deposer([F.json, F.son1], ...bord); let e = await etat();
  T(e.docs.length === 1 && e.docs[0].f === 'json' && /^medias-glose\/.*entretien.01\.mp3$/.test(e.docs[0].m || ''), 'JSON de Whisper et MP3 de même nom : une source, son enregistrement associé', e);
  T(e.view === 'code' && e.doc === 'entretien 01', 'la source importée s’ouvre', e); await calme();

  // 4. deuxième dépôt dans la même session, trois formats du même entretien
  await deposer([F.t2, F.s2, F.j2, F.md]); e = await etat();
  T(e.docs.length === 3 && e.docs.find(d => d.n === 'entretien 02')?.f === 'json', 'deuxième import de la session ; un entretien en trois formats n’entre qu’une fois, en JSON', e);
  T(/seul le plus complet/.test(e.toast), '… et Glose le dit', e.toast); await calme();

  // 5. fichier déjà dans le dossier du projet : suivi, pas copié ; redéposé, il s'ouvre
  await deposer([F.dedans]); e = await etat();
  T(e.docs.find(d => d.n === 'entretien 03')?.p === 'entretiens/entretien 03.txt', 'fichier du dossier du projet : il garde son chemin et reste suivi', e); await calme();
  await deposer([F.dedans, F.md]); e = await etat();
  T(e.docs.length === 4 && /déjà dans le projet/.test(e.toast), 'fichiers déjà importés : pas de doublon', e); await calme();

  // 6. enregistrement seul
  await w.evaluate(() => openDoc(P.documents.find(d => d.name === 'note').id)); await w.waitForTimeout(300);
  // enveloppe qui sait transcrire : le son seul part à la transcription ; sinon (4.2 et avant), il s'associe à la source ouverte
  if (await w.evaluate(() => trDispo())) { await deposer([F.seul]); await w.waitForSelector('#trl', { timeout: 5000 }).catch(() => { }); T(/dictaphone/.test(await w.evaluate(() => document.querySelector('#trl')?.textContent || '')), 'son sans source de ce nom : Glose propose de le transcrire'); await calme(); }
  await w.evaluate(() => { window.__pont = trPont; trPont = null; });
  await deposer([F.seul]); const dlg = await w.evaluate(() => document.querySelector('#dlg .dbox')?.textContent || '');
  T(/source ouverte/.test(dlg) && /dictaphone\.m4a/.test(dlg), 'son sans source de ce nom : Glose propose la source ouverte', dlg);
  T(await w.evaluate(() => depotLieu()) === null, 'question en cours : un autre dépôt est refusé');
  await w.click('#dlg [data-dok]'); await w.waitForTimeout(600); e = await etat();
  T(/dictaphone/.test(e.docs.find(d => d.n === 'note').m || ''), '… et l’associe après accord', e); await calme();
  await w.evaluate(() => setView('search')); await deposer([F.seul]); e = await etat();
  T(e.docs.length === 4 && /aucune source de ce nom/.test(e.toast), 'sans source ouverte : le message dit quoi faire', e.toast); await calme();
  await w.evaluate(() => { trPont = __pont; });

  // 7. refus toujours expliqués, et le reste passe
  await deposer([F.md2, F.zip, path.join(EXT, 'un dossier')]); e = await etat();
  T(e.docs.length === 5 && /archive\.zip/.test(e.toast) && /un dossier/.test(e.toast), 'lot mêlé : la note entre, le zip et le dossier sont signalés', e.toast); await calme();
  await deposer([F.faux]); e = await etat(); T(e.docs.length === 5 && /pas une transcription/.test(e.toast), 'JSON quelconque refusé clairement', e.toast); await calme();

  await deposer([F.faux, F.zip]); e = await etat(); T(/pas une transcription/.test(e.toast) && /archive\.zip/.test(e.toast), 'plusieurs refus : tous dans le même message', e.toast); await calme();

  // 8. tableau de cas, sauvegarde, fenêtre d'import déjà ouverte, autre fenêtre ouverte
  await deposer([F.csv]); e = await etat(); T(!!e.modal && e.docs.length === 5, 'CSV : la fenêtre du tableau de cas s’ouvre', e.modal);
  await survoler([F.md]); T(!(await voile()), 'une autre fenêtre est ouverte : pas de dépôt'); await ev('dragCancel', [F.md]); await calme();
  const sauv = ecrire('sauvegarde.json', await w.evaluate(() => JSON.stringify(P)));
  await deposer([sauv]); e = await etat(); T(e.docs.length === 5 && /sauvegarde de projet Glose/.test(e.toast), 'sauvegarde Glose dans un projet : rien n’est remplacé', e.toast); await calme();
  await w.evaluate(() => importDialog()); await deposer([F.md3]); e = await etat(); T(e.docs.length === 6 && !e.modal, 'dépôt sur la fenêtre d’import ouverte', e); await calme();

  // 9. les glissers internes ne sont pas pris pour des fichiers
  const intern = await w.evaluate(() => { const dt = new DataTransfer(); dt.setData('text/x-code', 'c'); const x = new DragEvent('dragover', { bubbles: true, cancelable: true, dataTransfer: dt }); document.body.dispatchEvent(x); return { p: x.defaultPrevented, v: document.getElementById('depot').classList.contains('on') }; });
  T(!intern.p && !intern.v, 'glisser un code : inchangé', intern);
  if (SHOTS) for (const [n, c] of [['clair', ''], ['sombre', 'dark'], ['contraste', 'hc']]) { await w.evaluate(c => { document.documentElement.classList.remove('dark', 'hc'); if (c) document.documentElement.classList.add(c); openDoc(P.documents[0].id); }, c); await survoler([F.md]); await w.waitForTimeout(250); await survoler([F.md]); await w.screenshot({ path: `${SHOTS}/depot-${n}.png` }); await ev('dragCancel', [F.md]); }

  // 10. accueil : une sauvegarde déposée s'ouvre (le choix du dossier est simulé)
  await w.evaluate(async D => { await closeProject(); window.showDirectoryPicker = async () => new NDir(D); }, PROJ.replace(/\\/g, '/')); await w.waitForTimeout(400);
  await deposer([sauv]); const q = await w.evaluate(() => document.querySelector('#dlg .dbox')?.textContent || '');
  T(/Remplacer le projet de ce dossier/.test(q), 'accueil : la sauvegarde déposée suit « Ouvrir une sauvegarde », avec sa confirmation', q);
  T(!errs.length, 'aucune erreur JavaScript', errs);
  await app.close();
  console.log(`\n${ok} réussis, ${ko} échoués`); process.exit(ko ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
