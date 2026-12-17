// Glose 4.2.1 : « Sauvegarder une copie vers… » (copie du projet hors de l'ordinateur), copie incrémentale et vérifiée,
// destination débranchée, copie ouverte comme projet, rappel hebdomadaire.
const { _electron: electron } = require('playwright'); const fs = require('fs'), path = require('path'), os = require('os');
const APP = process.env.GLOSE_APP || '/home/claude/glose-app', ELECTRON = require(require.resolve('electron', { paths: [APP] }));
const TMP = (process.platform === 'win32' ? os.tmpdir().replace(/\\/g, '/') : '/tmp') + '/g43', UD = TMP + '/ud';
const PROJ = TMP + '/Thèse', KEY = TMP + '/CLE USB', OTHER = TMP + '/Autre disque';
let ok = 0, ko = 0; const T = (c, m, x) => { if (c) { ok++; console.log('✓ ' + m); } else { ko++; console.log('✗ ' + m + (x !== undefined ? ' ' + JSON.stringify(x) : '')); } };
const COPY = KEY + '/Thèse (copie Glose)';
(async () => {
  fs.rmSync(TMP, { recursive: true, force: true });
  for (const d of [PROJ + '/sources', PROJ + '/medias-glose', PROJ + '/sauvegardes-glose', KEY, OTHER]) fs.mkdirSync(d, { recursive: true });
  fs.writeFileSync(PROJ + '/sources/entretien 1.md', 'Enquêtée : Je suis arrivée en 2019.\n\nEnquêteur : Et ensuite ?');
  fs.writeFileSync(PROJ + '/medias-glose/entretien 1.wav', Buffer.alloc(300000, 7));
  fs.writeFileSync(PROJ + '/sans rapport.txt', 'un fichier du dossier qui ne fait pas partie du projet');
  fs.writeFileSync(PROJ + '/sauvegardes-glose/projet-2026-01-02_10h00m00s-jalon-Version-envoyée.json', '{}');
  // dossiers déjà ouverts dans Glose (comme après un choix dans la fenêtre « Ouvrir »)
  fs.mkdirSync(UD, { recursive: true }); fs.writeFileSync(UD + '/acces-autorises.json', JSON.stringify([PROJ, KEY, OTHER].map(p => path.resolve(p))));
  const app = await electron.launch({ timeout: 90000, executablePath: ELECTRON, args: [APP, '--no-sandbox', `--user-data-dir=${UD}`] });
  const w = await app.firstWindow(); await w.waitForLoadState('domcontentloaded');
  const errs = []; w.on('pageerror', e => errs.push(String(e)));
  await w.evaluate(() => { localStorage.setItem('glose:toured', '1'); localStorage.setItem('glose:prefs', JSON.stringify({ updates: false, ia: 'off' })); localStorage.setItem('glose:iaPref', 'off'); localStorage.setItem('glose:lastVersion', APP_VERSION); localStorage.setItem('glose:lastRelease', APP_RELEASE); });
  await w.reload(); await w.waitForTimeout(900);

  // 0. règles pures
  const pure = await w.evaluate(() => ({
    macSame: copySameDisk('/Users/a/Thèse', '/Users/a/Documents', 'darwin'), macKey: copySameDisk('/Users/a/Thèse', '/Volumes/KINGSTON', 'darwin'),
    macICloud: copySameDisk('/Users/a/Thèse', '/Users/a/Library/Mobile Documents/com~apple~CloudDocs/Sauv', 'darwin'),
    winSame: copySameDisk('C:\\Users\\a\\Thèse', 'C:\\Sauvegardes', 'win32'), winKey: copySameDisk('C:\\Users\\a\\Thèse', 'E:\\', 'win32'),
    winUnc: copySameDisk('C:\\Users\\a\\Thèse', '\\\\serveur\\partage', 'win32'), winOne: copySameDisk('C:\\Users\\a\\Thèse', 'C:\\Users\\a\\OneDrive - Université\\Sauv', 'win32'),
    cloud: [copyCloud('/Users/a/Library/CloudStorage/Dropbox/x'), copyCloud('C:\\Users\\a\\OneDrive - Univ\\x'), copyCloud('/Users/a/Nextcloud/ShareDocs'), copyCloud('/Volumes/KINGSTON')],
    inside: [cpInside('/a/Thèse/sous', '/a/Thèse'), cpInside('/a/Thèse 2', '/a/Thèse')],
  }));
  T(pure.macSame && !pure.macKey && !pure.macICloud, 'même disque (Mac) : dossier local signalé ; clé USB et iCloud acceptés', pure);
  T(pure.winSame && !pure.winKey && !pure.winUnc && !pure.winOne, 'même disque (Windows) : même lettre signalée ; autre lettre, partage, OneDrive acceptés', pure);
  T(pure.cloud[0] === 'Dropbox' && pure.cloud[1] === 'OneDrive' && pure.cloud[2] === null && pure.cloud[3] === null, 'services en ligne reconnus (Nextcloud/ShareDocs et clé USB : pas d’avertissement)', pure.cloud);
  T(pure.inside[0] && !pure.inside[1], 'dossier à l’intérieur du projet reconnu, sans confondre « Thèse 2 »', pure.inside);

  // 1. un projet avec une source et un enregistrement
  const opened = await w.evaluate(async ({ PROJ }) => {
        const o = newProject('Thèse');
    o.documents.push({ id: 'd1', name: 'entretien 1', path: 'sources/entretien 1.md', type: 'md', text: 'Enquêtée : Je suis arrivée en 2019.\n\nEnquêteur : Et ensuite ?', media: { path: 'medias-glose/entretien 1.wav', name: 'entretien 1.wav', type: 'audio/wav' } });
    await NATIVE.writeAtomic(PROJ + '/projet-glose.json', new TextEncoder().encode(JSON.stringify(o)));
    const r = await openProject(new NDir(PROJ)); if (r) { document.getElementById('start').style.display = 'none'; renderAll(); }
    return { r, n: P?.documents.length, avail: copyAvail() };
  }, { PROJ });
  T(opened.r && opened.n === 1 && opened.avail, 'projet ouvert, la copie est proposée', opened);
  // première ouverture dans une nouvelle version de Glose : jalon « Avant Glose x.y », une seule fois
  const jal = () => fs.readdirSync(PROJ + '/sauvegardes-glose').filter(n => /-jalon-Avant-Glose-\d+-\d+\.json$/.test(n));
  const j1 = jal(), lastApp = await w.evaluate(() => P.lastApp === APP_VERSION);
  await w.evaluate(async ({ PROJ }) => { await closeProject(true); await openProject(new NDir(PROJ)); }, { PROJ });
  T(j1.length === 1 && lastApp && jal().length === 1, 'nouvelle version : jalon « Avant Glose » créé à la première ouverture, pas aux suivantes', { j1, lastApp, j2: jal() });
  await w.evaluate(() => { document.getElementById('start').style.display = 'none'; renderAll(); });

  // 2. points d'entrée : fenêtre des sauvegardes, réglages, palette
  await w.evaluate(() => showBackups()); await w.waitForTimeout(400);
  const blk = await w.evaluate(() => { const b = document.querySelector('#modal .cpblock'); return b && { txt: b.textContent, btn: document.getElementById('cpGo')?.textContent }; });
  T(blk && /clé chiffrée/.test(blk.txt) && /APFS \(chiffré\)/.test(blk.txt) && /VeraCrypt/.test(blk.txt), 'conseil de chiffrement de la clé USB, avec des moyens gratuits', blk);
  const menu = await app.evaluate(({ Menu }) => { const f = Menu.getApplicationMenu()?.items.find(i => i.label === 'Fichier'); return f ? f.submenu.items.map(i => i.label) : []; });
  T(menu.includes('Sauvegarder une copie vers…'), 'menu Fichier : « Sauvegarder une copie vers… »', menu);
  T(blk && /Aucune copie hors de/.test(blk.txt) && blk.btn === 'Sauvegarder une copie vers…', 'fenêtre des sauvegardes : bloc « Copie hors de l’ordinateur » avec son bouton', blk);
  await w.evaluate(() => closeModal());
  await w.evaluate(() => showSettings('projet')); await w.waitForTimeout(300);
  T(await w.evaluate(() => !!document.querySelector('[data-stgo="copyout"]') && !!document.getElementById('stCpRem')?.checked), 'réglages du projet : copie et rappel hebdomadaire (activé par défaut)');
  await w.evaluate(() => closeModal());

  // 3. première copie (le choix du dossier est simulé : la clé USB)
  await w.evaluate(async ({ KEY }) => { window.copyPickDest = async () => KEY; }, { KEY });
  const r1 = await w.evaluate(() => copyOut());
  await w.waitForTimeout(300);
  const t1 = await w.evaluate(() => document.getElementById('toast').textContent);
  const has = f => fs.existsSync(COPY + '/' + f);
  T(r1 && has('projet-glose.json') && has('sources/entretien 1.md') && has('medias-glose/entretien 1.wav') && has('sauvegardes-glose/projet-2026-01-02_10h00m00s-jalon-Version-envoyée.json'), 'copie complète : projet, source, enregistrement, jalon', { r1, ls: fs.existsSync(COPY) && fs.readdirSync(COPY) });
  T(!has('sans rapport.txt') && !has('.glose-verrou.json'), 'rien d’autre du dossier n’est copié (ni fichier étranger, ni verrou)', fs.existsSync(COPY) && fs.readdirSync(COPY));
  const man = has('.glose-copie.json') && JSON.parse(fs.readFileSync(COPY + '/.glose-copie.json', 'utf8'));
  T(man && man.projectId && man.from && man.files >= 4 && has('LISEZ-MOI – copie de sauvegarde Glose.txt'), 'copie signée d’une fiche et d’un LISEZ-MOI qui explique comment la reprendre', man);
  T(JSON.parse(fs.readFileSync(COPY + '/projet-glose.json', 'utf8')).id === man.projectId, 'le projet copié se relit');
  T(/Copie à jour dans « CLE USB »/.test(t1), 'message de fin : où, combien', t1);
  T(await w.evaluate(() => P.journal.some(j => /Copie de sauvegarde hors du projet/.test(j.text))), 'la copie est notée dans le journal du projet');

  // 4. deuxième copie : seuls les fichiers modifiés sont recopiés ; les sauvegardes courantes espacées suivent
  const wavT = fs.statSync(COPY + '/medias-glose/entretien 1.wav').mtimeMs;
  await new Promise(r => setTimeout(r, 1100));
  fs.writeFileSync(PROJ + '/sources/entretien 1.md', 'Enquêtée : Je suis arrivée en 2019, à Lyon.');
  fs.writeFileSync(COPY + '/sauvegardes-glose/projet-2025-01-01_10h00m00s-auto.json', '{}');                // espacée depuis dans le projet
  fs.writeFileSync(COPY + '/sauvegardes-glose/projet-2025-01-01_10h00m00s-jalon-Soutenance.json', '{}');    // jalon : jamais effacé
  const r2 = await w.evaluate(() => copyOut());
  await w.waitForTimeout(300);
  const t2 = await w.evaluate(() => document.getElementById('toast').textContent);
  T(r2 && /2019, à Lyon/.test(fs.readFileSync(COPY + '/sources/entretien 1.md', 'utf8')), 'source modifiée recopiée', t2);
  T(fs.statSync(COPY + '/medias-glose/entretien 1.wav').mtimeMs === wavT, 'enregistrement inchangé : pas recopié');
  T(!has('sauvegardes-glose/projet-2025-01-01_10h00m00s-auto.json') && has('sauvegardes-glose/projet-2025-01-01_10h00m00s-jalon-Soutenance.json'), 'sauvegardes courantes espacées comme dans le projet, jalons gardés');

  // 5. destination débranchée : le dire, proposer de réessayer ou d'en choisir une autre
  fs.renameSync(KEY, KEY + ' (débranchée)');
  const p5 = w.evaluate(() => copyOut());
  await w.waitForSelector('#dlg .dbox', { timeout: 5000 }).catch(() => { });
  const d5 = await w.evaluate(() => document.querySelector('#dlg .dbox')?.textContent || '');
  T(/Destination introuvable/.test(d5) && /branchez-le/.test(d5), 'clé débranchée : message clair, « Réessayer » ou « Choisir un autre dossier… »', d5);
  fs.renameSync(KEY + ' (débranchée)', KEY);
  await w.click('#dlg [data-dc="0"]'); const r5 = await p5;
  T(r5 === true, 'clé rebranchée : « Réessayer » termine la copie');

  // 6. rappel hebdomadaire
  await w.evaluate(() => { copySetState({ last: Date.now() - 8 * 864e5, asked: 0 }); document.getElementById('toast').className = ''; copyRemind(); });
  const t6 = await w.evaluate(() => { const t = document.getElementById('toast'); return { txt: t.textContent, show: t.className.includes('show'), btn: t.querySelector('button')?.textContent }; });
  T(t6.show && /Dernière copie de « Thèse » hors de/.test(t6.txt) && t6.btn === 'Mettre à jour', 'rappel après sept jours, avec « Mettre à jour »', t6);
  await w.evaluate(() => { document.getElementById('toast').className = ''; copyRemind(); });
  T(await w.evaluate(() => !document.getElementById('toast').className.includes('show')), 'pas de second rappel dans la foulée');
  await w.evaluate(() => { copySetState({ asked: 0, remind: false }); copyRemind(); });
  T(await w.evaluate(() => !document.getElementById('toast').className.includes('show')), 'rappel désactivé dans les réglages : silence');
  await w.evaluate(() => copySetState({ remind: true }));

  // 7. la copie ouverte comme projet : on le dit, et on refuse de la copier sur elle-même
  const o7 = await w.evaluate(async ({ COPY }) => { const r = await openProject(new NDir(COPY)); await copyOpenedNotice(); return { r, t: document.getElementById('toast').textContent }; }, { COPY });
  T(o7.r && /Ceci est une copie de sauvegarde/.test(o7.t), 'copie ouverte : Glose prévient qu’on travaille dans la copie', o7);
  const p7 = w.evaluate(() => copyOut());
  await w.waitForSelector('#dlg .dbox', { timeout: 5000 }).catch(() => { });
  T(/Vous travaillez dans la copie/.test(await w.evaluate(() => document.querySelector('#dlg .dbox')?.textContent || '')), 'copie de la copie sur elle-même refusée');
  await w.click('#dlg [data-dok]'); T((await p7) === false, '… sans rien écrire');

  T(!errs.length, 'aucune erreur JavaScript', errs);
  await app.close();
  console.log(`\n${ok} réussis, ${ko} échoués`); process.exit(ko ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
