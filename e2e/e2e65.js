// Un dossier de projet dupliqué garde le même identifiant : la copie de secours de l'un ne doit jamais être proposée pour l'autre,
// ni sa sauvegarde hors du projet écrasée. Un projet déplacé, un plantage et les copies de secours des versions 4.2.5 et antérieures restent couverts.
const { _electron: electron } = require('playwright'); const fs = require('fs'), path = require('path'), os = require('os');
const APP = process.env.GLOSE_APP || '/home/claude/glose-app', ELECTRON = require(require.resolve('electron', { paths: [APP] }));
const TMP = (process.platform === 'win32' ? os.tmpdir().replace(/\\/g, '/') : '/tmp') + '/g65', UD = TMP + '/ud', PJ = TMP + '/projets', A = PJ + '/these', B = PJ + '/these copie', C = PJ + '/these rangee', EXT = PJ + '/cle';
let ko = 0; const T = (c, m, x) => { if (!c) ko++; console.log((c ? '✓ ' : '✗ ') + m + (c || x === undefined ? '' : ' ' + JSON.stringify(x))); };
const lire = d => JSON.parse(fs.readFileSync(d + '/projet-glose.json', 'utf8')), codes = d => lire(d).codes.map(c => c.name).sort().join();
let a, w;
async function lancer() {
  a = await electron.launch({ timeout: 90000, executablePath: ELECTRON, args: [APP, '--no-sandbox', `--user-data-dir=${UD}`], env: { ...process.env } });
  w = await a.firstWindow(); w.setDefaultTimeout(30000); await w.waitForLoadState('domcontentloaded');
  await w.evaluate(() => { localStorage.setItem('glose:toured', '1'); localStorage.setItem('glose:ia', 'off'); localStorage.setItem('glose:prefs', JSON.stringify({ updates: false, ia: 'off' })); localStorage.setItem('glose:aiInstalled', '99'); localStorage.setItem('glose:lastVersion', '9.9'); localStorage.setItem('glose:lastRelease', '99.0.0'); });
  await w.reload(); await w.waitForTimeout(700);
}
const quitter = () => a.evaluate(({ app }) => app.exit(0)).catch(() => { });
/* ouvrir un dossier ; rep : réponse à la fenêtre de reprise si elle se présente. Renvoie le texte de cette fenêtre, ou '' */
async function ouvrir(dir, rep = true) {
  await w.evaluate(d => { window.__fini = false; openProject(new NDir(d)).then(() => { window.__fini = true; }, e => { window.__fini = String(e); }); }, dir);
  let vu = '';
  for (let i = 0; i < 100; i++) {
    const e = await w.evaluate(() => ({ fini: window.__fini, d: $('#dlg').style.display === 'flex' ? $('#dlg').textContent : '' }));
    if (e.d && !vu) { vu = e.d; if (rep === 'Entrée') await w.waitForTimeout(150).then(() => w.keyboard.press('Enter')); else if (rep === null) await w.keyboard.press('Escape'); else await w.click(await w.$('#dlg [data-dc]') ? `#dlg [data-dc="${rep ? 1 : 0}"]` : rep ? '#dlg [data-dok]' : '#dlg [data-dx]'); } else if (e.fini) { if (e.fini !== true) throw new Error(e.fini); return vu; }
    await w.waitForTimeout(100);
  }
  throw new Error('ouverture sans fin');
}
const coder = nom => w.evaluate(async n => { SAVE.lastMirror = 0; createCode(n, null, true); touch(); return save(true); }, nom);
const fermer = () => w.evaluate(() => closeProject(true)), pause = () => new Promise(r => setTimeout(r, 1300));
(async () => {
  fs.rmSync(TMP, { recursive: true, force: true }); for (const d of [UD, A, EXT]) fs.mkdirSync(d, { recursive: true }); fs.writeFileSync(UD + '/acces-autorises.json', JSON.stringify([path.resolve(PJ)]));
  await lancer();
  await w.evaluate(async d => { P = newProject('Thèse', 'entretiens'); FS.dir = new NDir(d); FS.mode = 'fs'; afterOpen(); createCode('Original', null, true); touch(); await save(true); }, A); await fermer();
  // 1. dupliquer, travailler dans la copie, quitter, rouvrir l'original
  fs.cpSync(A, B, { recursive: true }); await pause();
  await ouvrir(B); await coder('Dans la copie'); await fermer(); await quitter(); await lancer();
  let q = await ouvrir(A);
  T(!q, 'original rouvert après un travail dans la copie : aucune reprise proposée', q);
  T(codes(A) === 'Original', 'l’original garde son contenu', codes(A)); T(codes(B) === 'Dans la copie,Original', 'la copie garde le sien', codes(B));
  if (process.env.SEULEMENT_1) { await quitter(); process.exit(ko ? 1 : 0); }
  // 2. plantage dans la copie : la reprise n'est proposée que là
  await fermer(); await pause(); await ouvrir(B);
  await w.evaluate(async () => { const g = FS.dir.getFileHandle.bind(FS.dir); FS.dir.getFileHandle = async () => { throw new Error('disque débranché (essai)'); }; createCode('Non enregistré', null, true); touch(); await save(true); });
  await quitter(); await lancer(); q = await ouvrir(A); T(!q && codes(A) === 'Original', 'plantage dans la copie : rien n’est proposé à l’original', q);
  await fermer(); q = await ouvrir(B); T(/Reprendre la version la plus récente/.test(q) && codes(B).includes('Non enregistré'), 'et la copie retrouve ce qui n’avait pas été enregistré', [q, codes(B)]);
  // 3. plantage, puis dossier déplacé : la reprise suit, en disant d'où elle vient
  await pause(); await w.evaluate(async () => { FS.dir.getFileHandle = async () => { throw new Error('disque débranché (essai)'); }; createCode('Avant déplacement', null, true); touch(); await save(true); });
  await quitter(); fs.renameSync(B, C); await lancer(); q = await ouvrir(C);
  T(q.includes('these copie') && codes(C).includes('Avant déplacement'), 'dossier renommé après un plantage : la reprise est proposée et nomme l’ancien dossier', [q, codes(C)]);
  // 4. copie déplacée ou débranchée, mais bien enregistrée : rien à proposer à l'original
  await pause(); await coder('Enregistré ailleurs'); await fermer(); fs.renameSync(C, PJ + '/debranche'); q = await ouvrir(A);
  T(!q && codes(A) === 'Original', 'copie débranchée après un enregistrement réussi : rien n’est proposé à l’original', q);
  // 5. copie de secours d'une version publiée, sans dossier connu : proposée avec l'avertissement ; un refus ne touche à rien
  const vieux = () => w.evaluate(async () => { const o = JSON.parse(serialize()); o.modified = Date.now() + 5000; o.codes.push({ ...o.codes[0], id: uid(), name: 'Version publiée' }); await idbSet('mirror:' + P.id, { modified: o.modified, name: P.name, data: JSON.stringify(o) }); });
  const ecartees = () => fs.readdirSync(A + '/sauvegardes-glose').filter(f => /version-ecartee/.test(f));
  await vieux(); await fermer(); q = await ouvrir(A, null); T(/copie de ce projet/.test(q) && codes(A) === 'Original' && !ecartees().length && !(await w.evaluate(() => P)), 'copie de secours d’une version publiée : le doute est dit ; Échap n’ouvre rien et ne change rien', [q, codes(A)]);
  q = await ouvrir(A, 'Entrée'); T(q && codes(A) === 'Original', 'touche Entrée : le dossier est gardé tel quel', [q, codes(A)]);
  T(ecartees().length === 1 && JSON.parse(fs.readFileSync(A + '/sauvegardes-glose/' + ecartees()[0], 'utf8')).codes.some(c => c.name === 'Version publiée'), 'la version écartée est rangée dans les sauvegardes', ecartees());
  await fermer(); await quitter(); await lancer(); q = await ouvrir(A); T(!q && codes(A) === 'Original', 'et la question ne revient pas, même après avoir relancé Glose', q);
  await vieux();
  await fermer(); q = await ouvrir(A, true); T(codes(A).includes('Version publiée') && fs.readdirSync(A + '/sauvegardes-glose').some(f => /avant-reprise/.test(f)), 'accepter la reprend, l’état d’avant va dans les sauvegardes', [q, codes(A)]);
  await fermer(); q = await ouvrir(A); T(!q, 'elle n’est pas proposée deux fois', q);
  // 6. sauvegarde hors du projet : la copie d'un autre dossier n'est pas remplacée sans le dire
  const copier = () => w.evaluate(async () => { window.__c = null; copyOut().then(r => { window.__c = r; }, e => { window.__c = String(e); }); });
  const choix = async n => { await w.waitForSelector('#dlg [data-dc], #dlg [data-dok]'); const t = await w.$eval('#dlg', e => e.textContent); await w.click(n == null ? '#dlg [data-dx]' : `#dlg [data-dc="${n}"]`); return t; };
  const cible = EXT + '/these (copie Glose)'; await w.evaluate(c => copySetState({ folder: c, label: 'clé' }), cible); await copier(); await w.waitForFunction(() => window.__c !== null); T(codes(cible) === codes(A), 'sauvegarde de l’original sur la clé', codes(cible));
  await w.evaluate(() => closeModal()); await fermer(); fs.cpSync(A, B, { recursive: true }); await ouvrir(B); await coder('Encore la copie'); await copier(); const t = await choix(null); await w.waitForFunction(() => window.__c !== null);
  T(/these/.test(t) && !codes(cible).includes('Encore la copie'), 'depuis le dossier dupliqué : Glose le dit, et ne remplace rien sans accord', t);
  await copier(); await choix(1); await w.waitForFunction(() => window.__c !== null); T(codes(cible).includes('Encore la copie'), 'avec l’accord, elle est mise à jour');
  await quitter(); console.log(ko ? `${ko} échec(s)` : 'tout est bon'); process.exit(ko ? 1 : 0);
})().catch(async e => { console.error(e); await quitter(); process.exit(1); });
