// Les voix d'un entretien : écouter, nommer, réunir, corriger une limite, séparer à partir du son (moteur simulé), annuler
const { _electron: electron } = require('playwright'); const fs = require('fs'), os = require('os');
const APP = process.env.GLOSE_APP || '/home/claude/glose-app', ELECTRON = require(require.resolve('electron', { paths: [APP] }));
const TMP = (process.platform === 'win32' ? os.tmpdir().replace(/\\/g, '/') : '/tmp') + '/g48', UD = TMP + '/ud', PROJ = TMP + '/proj', SHOTS = process.env.GLOSE_SHOTS ? process.env.GLOSE_SHOTS + '/48' : TMP + '/shots';
let ok = 0, ko = 0; const T = (c, m, x) => { if (c) { ok++; console.log('✓ ' + m); } else { ko++; console.log('✗ ' + m + (x !== undefined ? ' ' + JSON.stringify(x) : '')); } };
function wav(sec) { const n = Math.round(8000 * sec), b = Buffer.alloc(44 + n * 2); b.write('RIFF', 0); b.writeUInt32LE(36 + n * 2, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(8000, 24); b.writeUInt32LE(16000, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(n * 2, 40); for (let i = 0; i < n; i++) b.writeInt16LE(Math.round(2000 * Math.sin(i / 6)), 44 + i * 2); return b; }
// transcription fictive ; la quatrième phrase déborde d'un tour sur l'autre
const L = [[0, 4, 'Bonjour, merci d’avoir accepté. Depuis combien de temps travaillez-vous ici ?', 'SPEAKER_00'], [4, 10, 'Ça fait dix-sept ans maintenant. Je suis entrée en 2009 au service de la séance.', 'SPEAKER_01'],
  [10, 13, 'Et qu’est-ce qui a changé ? Les rappels', 'SPEAKER_00'], [13, 20, 'à l’ordre, on en voit beaucoup plus. Avant, le président faisait ça avec un regard.', 'SPEAKER_01'], [20, 22, 'Je confirme, c’est exact.', 'SPEAKER_02'], [22, 25, 'Et à chaque fois c’est filmé ?', 'SPEAKER_00'], [25, 30, 'Toujours. Tout est gardé.', 'SPEAKER_01']];
const json = (L, spk) => JSON.stringify({ language: 'fr', segments: L.map(([a, b, x, s], i) => ({ id: i, start: a, end: b, text: ' ' + x, ...(spk ? { speaker: s } : {}) })) });
(async () => {
  fs.rmSync(TMP, { recursive: true, force: true }); for (const d of [UD, PROJ, SHOTS]) fs.mkdirSync(d, { recursive: true });
  fs.writeFileSync(PROJ + '/Entretien A.json', json(L, true)); fs.writeFileSync(PROJ + '/Entretien A.wav', wav(30));
  fs.writeFileSync(PROJ + '/Entretien B.json', json(L, false)); fs.writeFileSync(PROJ + '/Entretien B.wav', wav(30));
  const app = await electron.launch({ timeout: 90000, executablePath: ELECTRON, args: [APP, '--no-sandbox', '--lang=fr-FR', '--autoplay-policy=no-user-gesture-required', `--user-data-dir=${UD}`], env: { ...process.env, ELECTRON_DISABLE_SECURITY_WARNINGS: '1' } });
  const w = await app.firstWindow(); w.setDefaultTimeout(10000); await w.waitForLoadState('domcontentloaded');
  const errs = []; w.on('pageerror', e => errs.push(String(e.stack || e)));
  await w.setViewportSize({ width: 1440, height: 900 }).catch(() => { });
  await app.evaluate(({ dialog }, p) => { dialog.showOpenDialog = async () => ({ canceled: false, filePaths: [p] }); }, PROJ);
  await w.evaluate(() => { localStorage.setItem('glose:toured', '1'); localStorage.setItem('glose:prefs', JSON.stringify({ updates: false, ia: 'off' })); localStorage.setItem('glose:ia', 'off'); localStorage.setItem('glose:aiInstalled', '99'); localStorage.setItem('glose:lastVersion', APP_VERSION); localStorage.setItem('glose:lastRelease', APP_RELEASE); });
  await w.reload(); await w.waitForTimeout(900);
  await w.click('#newNative'); await w.waitForSelector('#npGo'); await w.fill('#npName', 'Voix'); await w.click('#npGo'); await w.waitForFunction(() => P && !document.documentElement.classList.contains('starting')); await w.waitForTimeout(1200);
  await w.evaluate(() => { closeModal(); startTour(TOUR.length); importDialog(); }); await w.waitForSelector('#idoit'); await w.waitForTimeout(800); await w.click('#idoit');
  await w.waitForFunction(() => P.documents.length === 2 && $('#modal').style.display !== 'flex'); await w.waitForTimeout(500);
  const etat = () => w.evaluate(() => { const d = docById(UI.docId); return { sp: Object.fromEntries(Object.entries(d.speakers).map(([l, s]) => [l, s.role])), t: d.text.split('\n') }; });
  const ouvrir = n => w.evaluate(n => { const d = P.documents.find(x => x.name.endsWith(n)); openDoc(d.id); UI.insp = { type: 'doc', id: d.id }; showInspector(); renderAll(); }, n);

  // 1. fiche : voix à nommer
  await ouvrir('A'); await w.waitForSelector('.vxv'); let e = await etat();
  T(Object.keys(e.sp).join() === 'Locuteur 1,Locuteur 2,Locuteur 3' && e.sp['Locuteur 1'] === 'enqueteur' && e.sp['Locuteur 2'] === 'enquete', 'trois voix, y compris celle entendue une seule fois ; rôles d’après les questions', e.sp);
  T(await w.evaluate(() => $$('.vxv').length === 3 && !$('.spk-list') && /3 voix à nommer/.test($('#right').textContent)), 'la fiche propose de les nommer');
  await w.evaluate(() => $('.vxv').scrollIntoView({ block: 'start' })); await w.screenshot({ path: SHOTS + '/1-nommer.png' });
  // écoute
  await w.click('[data-vxplay="Locuteur 2"]'); await w.waitForTimeout(700);
  const j = await w.evaluate(() => { const m = MEDIA.get(UI.docId); return { on: !m.paused, t: m.currentTime, b: $('[data-vxplay="Locuteur 2"]').classList.contains('on') }; });
  T(j.on && j.b && j.t > 3.5, 'écouter un extrait lance la lecture au bon endroit', j);
  await w.click('[data-vxplay="Locuteur 2"]'); await w.waitForTimeout(200);
  T(await w.evaluate(() => MEDIA.get(UI.docId).paused && !$('.vxp.on')), 'un second clic arrête');
  // réunir, annuler
  await w.click('[data-vxmenu="Locuteur 3"]'); await w.click('.ctxmenu >> text=Même personne que Locuteur 2'); e = await etat();
  T(Object.keys(e.sp).length === 2 && e.t[4].startsWith('Locuteur 2 : '), 'deux voix réunies', e);
  await w.evaluate(() => undo()); e = await etat(); T(Object.keys(e.sp).length === 3 && e.t[4].startsWith('Locuteur 3 : '), 'annulé', e.sp);

  // 2. limite décalée : « Les rappels » appartient au tour suivant
  await w.evaluate(() => { const d = docById(UI.docId), c = createCode('Test', null, true), i = d.text.indexOf('à l’ordre'); addRef(d.id, c.id, i, i + 9); });
  const cible = await w.evaluate(() => { const d = docById(UI.docId), o = d.text.indexOf('Les rappels') + 2, s = $$('.ptext [data-s]').find(x => +x.dataset.s <= o && +x.dataset.s + x.textContent.length > o), r = document.createRange(); r.setStart(s.firstChild, o - +s.dataset.s); r.setEnd(s.firstChild, o - +s.dataset.s + 1); const b = r.getBoundingClientRect(); return [b.x + 1, b.y + b.height / 2]; });
  await w.mouse.click(cible[0], cible[1], { button: 'right' }); await w.waitForSelector('.ctxmenu'); await w.screenshot({ path: SHOTS + '/2-menu.png' });
  const m2 = await w.evaluate(() => $$('.ctxmenu .cil').map(x => x.textContent).filter(x => /parle/.test(x)));
  T(m2.join('|') === 'Locuteur 2 parle jusqu’ici|Locuteur 2 parle à partir d’ici|Locuteur 3 parle à partir d’ici', 'menu : les deux sens de la correction', m2);
  await w.click('.ctxmenu >> text=Locuteur 2 parle à partir d’ici'); e = await etat();
  T(e.t[2] === 'Locuteur 1 : [00:00:10] Et qu’est-ce qui a changé ?' && /^Locuteur 2 : \[00:00:1[123]\] Les rappels à l’ordre, on en voit/.test(e.t[3]) && e.t.length === 7, 'les mots passent au tour suivant, sans paragraphe en trop', e.t);
  T(await w.evaluate(() => { const r = P.refs[0], d = docById(r.docId); return !r.orphan && d.text.slice(r.start, r.end); }) === 'à l’ordre', 'le codage voisin a suivi');
  T(await w.evaluate(() => { const v = $('.docview').textContent, t = docById(UI.docId).text; return /changé \?/.test(t) && !/\u00a0/.test(t) && /changé\u00a0\?/.test(v) && !/ [?!:;»]/.test(v); }), 'un « ? » n’est jamais seul à la ligne ; le texte enregistré garde ses espaces');
  T(await w.evaluate(() => { const d = docById(UI.docId); return d.temps.length === 7 && d.temps.every(([o]) => /\S/.test(d.text[o]) && /\s/.test(d.text[o - 1])); }), 'les repères de temps tombent toujours sur un mot');
  await w.evaluate(() => { const d = docById(UI.docId), c = vxCouper(d, d.text.indexOf('Avant, le'), 3); vxAPartirDIci(d, 3, c.w, 'Locuteur 3'); }); e = await etat();
  T(e.t.length === 7 && /^Locuteur 3 : \[00:00:1\d\] Avant, le président.*regard\. Je confirme/.test(e.t[4]), 'couper un tour au milieu : la suite rejoint le tour voisin de la même voix', e.t);
  await w.evaluate(() => { const d = docById(UI.docId), c = vxCouper(d, d.text.indexOf('faisait'), 4); vxJusquIci(d, 4, c.w); }); e = await etat();
  T(/Avant, le président$/.test(e.t[3]) && /^Locuteur 3 : \[00:00:1\d\] faisait/.test(e.t[4]), 'le début d’un tour rejoint celui d’avant', e.t);
  await w.evaluate(() => { undo(); undo(); });
  // 3. un tour entier : clic sur le nom
  await w.click('.para[data-i="5"] .spk'); await w.click('.ctxmenu >> text=C’est Locuteur 3 qui parle'); e = await etat(); T(e.t[5].startsWith('Locuteur 3 : '), 'clic sur un nom : le tour change de voix', e.t[5]); await w.evaluate(() => undo());

  // 4. nommer
  await w.fill('[data-vxnom="Locuteur 2"]', 'huissière : 07'); await w.selectOption('[data-vxrole="Locuteur 3"]', 'enquete');
  T(await w.evaluate(() => { renderInspector(); return $('[data-vxnom="Locuteur 2"]').value; }) === 'huissière : 07', 'ce qui est tapé survit à un redessin');
  await w.click('[data-vx="valider"]'); await w.waitForTimeout(200); e = await etat();
  T(JSON.stringify(e.sp) === JSON.stringify({ 'Enquêteur': 'enqueteur', 'Huissière 07': 'enquete', 'Enquêté': 'enquete' }) && e.t[1].startsWith('Huissière 07 : [') && e.t[4].startsWith('Enquêté : '), 'noms validés ; sans nom, celui du rôle', e);
  T(await w.evaluate(() => !$('.vxv') && $$('.spk-b').length === 3), 'la fiche redevient comme avant'); await w.screenshot({ path: SHOTS + '/3-nommees.png' });

  // 5. séparer à partir du son, moteur simulé
  await w.evaluate(() => { window.__q = []; const f = { etat: async () => VX.etat, file: async () => [], oublier: async () => { }, annuler: async id => { __q.push('annuler'); }, annulerInstallation: async () => { }, installer: async () => { __q.push('installer'); VX.etat = { ...VX.etat, voix: true }; }, ajouter: async t => { __q.push(t); return t; }, resultat: async () => ({ complet: true, duree: 30, tours: window.__tours }) }; vxTr = () => f; VX.etat = { phase: 'absent', voix: false }; });
  await ouvrir('B'); await w.waitForSelector('[data-vx="separer"]'); T(!(await etat()).sp['Voix 1'], 'transcription sans voix : « Séparer les voix… » est proposé');
  await w.click('[data-vx="separer"]'); await w.waitForSelector('#vxGo'); await w.click('[data-vxn="5"]'); T(/corriger/.test(await w.textContent('#vxAide')), 'à quatre ou plus, la fenêtre prévient'); await w.click('[data-vxn="3"]'); await w.waitForTimeout(350); await w.screenshot({ path: SHOTS + '/4-dialogue.png' }); await w.click('#vxGo'); await w.waitForTimeout(300);
  const q = await w.evaluate(() => __q); T(q[0] === 'installer' && q[1]?.seulement === 'voix' && q[1].voix === 3 && /Entretien B\.wav$/.test(q[1].parties[0].chemin) && /^voix-[\w-]+$/.test(q[1].id), 'le modèle est installé, puis la tâche lancée', q);
  await w.evaluate(id => vxSuivre({ id, phase: 'voix', fait: 12, total: 30, reste: 95 }), q[1].id); await w.waitForSelector('.vxprog'); await w.waitForTimeout(300); await w.evaluate(() => $('.vxprog').scrollIntoView({ block: 'center' })); await w.screenshot({ path: SHOTS + '/5-avance.png' });
  T(await w.evaluate(() => /Écoute des voix/.test($('.vxl').textContent) && /encore 1 min 35/.test($('.vxr').textContent)), 'avancement et temps restant');
  await w.evaluate(async id => { window.__tours = [{ start: 0, end: 4, voix: 0 }, { start: 4, end: 10, voix: 1 }, { start: 10, end: 12, voix: 0 }, { start: 12.1, end: 20, voix: 1 }, { start: 20, end: 22, voix: 2 }, { start: 22, end: 25, voix: 0 }, { start: 25, end: 30, voix: 1 }]; await vxSuivre({ id, phase: 'fini', fait: 30, total: 30 }); }, q[1].id);
  e = await etat(); T(e.t.length === 7 && e.t[2].endsWith('a changé ?') && /^Voix 2 : \[00:00:1[123]\] Les rappels à l’ordre/.test(e.t[3]) && e.t[4].startsWith('Voix 3 : [00:00:20] Je confirme') && Object.keys(e.sp).length === 3, 'tours posés, calés sur la fin de la question', e);
  await w.waitForSelector('.vxv'); await w.evaluate(() => $('.vxv').scrollIntoView({ block: 'start' })); await w.waitForTimeout(200); await w.screenshot({ path: SHOTS + '/6-separees.png' });
  await w.fill('[data-vxnom="Voix 2"]', 'Mme H.'); await w.click('[data-vx="valider"]'); await w.waitForTimeout(150);
  // refaire avec deux voix : le nom donné reste
  await w.evaluate(async id => { window.__tours = [{ start: 0, end: 4, voix: 0 }, { start: 4, end: 10, voix: 1 }, { start: 10, end: 12, voix: 0 }, { start: 12.1, end: 22, voix: 1 }, { start: 22, end: 25, voix: 0 }, { start: 25, end: 30, voix: 1 }]; await vxSuivre({ id, phase: 'fini' }); }, q[1].id);
  e = await etat(); T(Object.keys(e.sp).sort().join() === 'Enquêteur,Mme H.' && e.sp['Enquêteur'] === 'enqueteur' && !e.t.some(x => /Voix|Enquêté :/.test(x)), 'refaire : les noms donnés restent à leur voix', e);
  await w.evaluate(() => undo()); e = await etat(); T(Object.keys(e.sp).length === 3, 'annuler rend les tours d’avant', e.sp);
  const n1 = await w.evaluate(async id => { const d = docById(UI.docId), t = d.text; window.__tours = [{ start: 0, end: 30, voix: 0 }]; await vxSuivre({ id, phase: 'fini' }); return d.text === t; }, q[1].id); T(n1, 'une seule voix entendue : rien ne change');
  await w.evaluate(async id => { VX.taches.clear(); await vxSuivre({ id, phase: 'erreur', message: 'Son illisible.' }); }, q[1].id); T(await w.evaluate(() => /Son illisible/.test(document.body.textContent) && !$('.vxprog')), 'une erreur se dit et rend la main');
  // enveloppe sans moteur : nommer reste possible, séparer disparaît
  T(await w.evaluate(() => { vxTr = () => null; renderInspector(); return !$('[data-vx="separer"]'); }), 'sans moteur dans l’enveloppe, rien n’est proposé');
  await ouvrir('A'); for (const c of ['dark', 'hc']) { await w.evaluate(c => { while (!Object.keys(docById(UI.docId).speakers).some(l => /^Loc/.test(l))) undo(); document.documentElement.classList.add(c); renderAll(); $('.vxv')?.scrollIntoView({ block: 'start' }); }, c); await w.waitForTimeout(300); await w.screenshot({ path: `${SHOTS}/7-${c}.png` }); await w.evaluate(c => document.documentElement.classList.remove(c), c); }
  T(!errs.length, 'aucune erreur', errs.slice(0, 3)); 
  // quitter pendant un enregistrement : Glose attend qu'il finisse, sans annoncer à tort que le projet n'a pas pu être enregistré
  await app.evaluate(({ dialog }) => { globalThis.__dit = []; dialog.showMessageBox = async (_w, o) => { globalThis.__dit.push(o.message); return { response: 1 }; }; });
  await w.evaluate(() => { const f = FS.dir.getFileHandle.bind(FS.dir); FS.dir.getFileHandle = async (...a) => { await new Promise(r => setTimeout(r, 1200)); return f(...a); }; save(true); });
  await app.evaluate(({ BrowserWindow, app }) => { const w = BrowserWindow.getAllWindows()[0]; globalThis.__ferme = new Promise(r => w.on('closed', r)); app.removeAllListeners('window-all-closed'); app.on('window-all-closed', () => { }); w.close(); });
  const dit = await app.evaluate(async () => { await globalThis.__ferme; return globalThis.__dit; }); T(!dit.length, 'quitter pendant un enregistrement : rien d’alarmant', dit);
  console.log(`${ok} réussis, ${ko} échoués`); await app.close(); process.exit(ko ? 1 : 0);
})().catch(e => { console.error('✗', e); process.exit(1); });
