// Mise au propre d'une transcription à l'import : hésitations, reprises, ponctuation rétablie sur l'ordinateur (modèle simulé), paragraphes, retour au brut
const { _electron: electron } = require('playwright'); const fs = require('fs'), os = require('os'), path = require('path');
const APP = process.env.GLOSE_APP || '/home/claude/glose-app', ELECTRON = require(require.resolve('electron', { paths: [APP] }));
const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'g56-')).replace(/\\/g, '/'), UD = TMP + '/ud', PROJ = TMP + '/proj', SHOTS = process.env.GLOSE_SHOTS ? process.env.GLOSE_SHOTS + '/56' : TMP + '/shots';
let ok = 0, ko = 0; const T = (c, m, x) => { if (c) { ok++; console.log('✓ ' + m); } else { ko++; console.log('✗ ' + m + (x !== undefined ? ' ' + JSON.stringify(x) : '')); } };
// entretien inventé : d'abord ponctué, puis Whisper perd la ponctuation et coupe toutes les deux secondes
const DEBUT = [[0, 'Bonjour, merci de me recevoir.'], [3, 'Euh, je suis arrivée à à la bibliothèque en 2009.'], [8, 'C’était, c’était une autre maison, vous vous souvenez.'], [12, 'On prépare la salle des lecteurs. La salle des lecteurs est au premier.'], [17, 'C’est très très calme le matin.'], [20, 'On range les livres. On range les livres.'], [24, 'hum'], [26, 'Le soir копé on ferme.']];
const SUITE = 'les lecteurs viennent surtout le samedi et on ouvre plus tôt pour eux avec deux collègues à l’accueil qui connaissent bien le quartier | comment vous choisissez les livres que vous achetez pour la salle du premier étage ? | on lit les revues on écoute les demandes et on en parle ensemble le lundi matin avant l’ouverture | parfois on se trompe mais ce n’est pas grave parce que les livres circulent entre les bibliothèques de la ville | les enfants demandent toujours les mêmes albums et on les rachète quand ils sont trop abîmés';
const phrases = SUITE.split(' | ').map(p => p.replace(' ?', '')), fins = SUITE.split(' | ').map(p => / \?$/.test(p) ? '?' : '.'), mots = phrases.flatMap(p => p.split(' ')), signes = phrases.flatMap((p, i) => p.split(' ').map((_, k, L) => k === L.length - 1 ? fins[i] : ''));
const seg = []; for (let i = 0; i < mots.length; i += 6) seg.push([30 + i / 3, mots.slice(i, i + 6).join(' ')]);
const json = JSON.stringify({ language: 'fr', segments: [...DEBUT, ...seg].map(([t, x], i) => ({ id: i, start: t, end: t + 2, text: ' ' + x, avg_logprob: -.2 })) });
(async () => {
  for (const d of [UD, PROJ, SHOTS]) fs.mkdirSync(d, { recursive: true });
  const app = await electron.launch({ timeout: 90000, executablePath: ELECTRON, args: [APP, '--no-sandbox', '--lang=fr-FR', `--user-data-dir=${UD}`], env: { ...process.env, ELECTRON_DISABLE_SECURITY_WARNINGS: '1' } });
  const w = await app.firstWindow(); w.setDefaultTimeout(30000); await w.waitForLoadState('domcontentloaded');
  const errs = []; w.on('pageerror', e => errs.push(String(e.stack || e)));
  await w.setViewportSize({ width: 1440, height: 900 }).catch(() => { });
  await app.evaluate(({ dialog, ipcMain, BrowserWindow }, { p, mots, signes }) => {
    dialog.showOpenDialog = async () => ({ canceled: false, filePaths: [p] });
    const E = global.__pon = { phase: 'absent', recu: 0, total: 0, message: '', echec: true }, dire = () => BrowserWindow.getAllWindows()[0].webContents.send('ponct-etat', { ...E }), dors = n => new Promise(r => setTimeout(r, n));
    for (const c of ['etat', 'installer', 'ponctuer']) ipcMain.removeHandler('ponct:' + c);
    ipcMain.handle('ponct:etat', () => ({ ...E }));
    ipcMain.handle('ponct:installer', async () => {
      Object.assign(E, { phase: 'telechargement', total: 3e8, message: '' }); for (const r of [0, 1e8, 2e8]) { E.recu = r; dire(); await dors(250); }
      Object.assign(E, E.echec ? { phase: 'erreur', message: 'Le téléchargement s’est interrompu.', echec: false } : { phase: 'pret' }); dire(); return { ...E };
    });
    ipcMain.handle('ponct:ponctuer', async (_e, M) => { global.__recu = M; const a = M.findIndex((_, i) => mots.slice(0, 5).every((x, k) => M[i + k] === x)); return M.map((_, i) => signes[i - a] || ''); });
  }, { p: PROJ, mots, signes });
  await w.evaluate(() => { localStorage.setItem('glose:toured', '1'); localStorage.setItem('glose:prefs', JSON.stringify({ updates: false, ia: 'off' })); localStorage.setItem('glose:ia', 'off'); localStorage.setItem('glose:aiInstalled', '99'); localStorage.setItem('glose:lastVersion', APP_VERSION); localStorage.setItem('glose:lastRelease', APP_RELEASE); });
  await w.reload(); await w.waitForTimeout(900);
  await w.click('#newNative'); await w.waitForSelector('#npGo'); await w.fill('#npName', 'Propre'); await w.click('#npGo'); await w.waitForTimeout(1200);
  await w.evaluate(() => { closeModal(); startTour(TOUR.length); });
  const importer = async nom => { await w.evaluate(() => importDialog()); await w.waitForSelector('#ifiles', { state: 'attached' }); await w.setInputFiles('#ifiles', { name: nom + '.json', mimeType: 'application/json', buffer: Buffer.from(json) }); await w.waitForFunction(n => P.documents.some(d => d.name === n && d.transcript.propre) && document.querySelector('#modal').style.display !== 'flex', nom); await w.waitForTimeout(400); };
  // en cas de clic impossible : ce qui cache le bouton (un échec rare sous Windows n'a pas dit pourquoi)
  const cliquer = async sel => {
    await w.evaluate(s => {
      const J = window.__suivi = [], t0 = Date.now(), dire = x => { if (J.at(-1)?.[1] !== x) J.push([Date.now() - t0, x]); };
      if (!window.__rel) { window.__rel = relMonter; relMonter = function () { const r = window.__rel.apply(this, arguments); window.__suivi.push([Date.now() - t0, 'relMonter ' + new Error().stack.split('\n').slice(2, 6).map(l => l.trim().split(' ')[1]).join(' < ')]); return r; }; }
      clearInterval(window.__suivre); window.__suivre = setInterval(() => {
        const L = []; for (let x = document.querySelector(s); x && x.parentElement; x = x.parentElement) { const c = getComputedStyle(x), r = x.getBoundingClientRect(); if (c.display === 'none' || c.visibility !== 'visible' || c.contentVisibility !== 'visible' || !r.width || !r.height) L.push(`${x.tagName}.${x.className}#${x.id} ${c.display} ${c.visibility} ${Math.round(r.width)}x${Math.round(r.height)}`); }
        const d = docById(UI.docId); dire(JSON.stringify([!!document.querySelector(s), L, UI.view, UI.docId, P?.documents.map(x => [x.id, x.name, x.transcript?.propre?.manque]), PRO.etat.phase, PRO.cours, [...PRO.ferme], innerWidth, document.hidden, document.querySelector('#toast')?.textContent.slice(0, 80), d ? paras(d).length : null]));
      }, 50);
    }, sel);
    await w.click(sel).catch(async e => { console.log('ÉTAT', await Promise.race([w.evaluate(() => JSON.stringify(window.__suivi, null, 1)), new Promise(r => setTimeout(() => r('la page ne répond plus'), 5000))])); throw e; });
  };
  // 1. à l'import, sans modèle : hésitations et reprises
  await importer('Entretien 1');
  const a = await w.evaluate(() => { const d = P.documents[0]; return { t: d.text, x: d.transcript.propre, dt: d.douteux.map(y => d.text.slice(y.s, y.e)), bar: document.querySelector('.relbar')?.textContent, toast: document.querySelector('#toast').textContent, temps: d.temps.every(([o]) => o <= d.text.length) }; });
  T(/Je suis arrivée à la bibliothèque/.test(a.t) && !/euh|hum/i.test(a.t), 'hésitations et reprises retirées, majuscule rendue', a.t);
  T(/c’était une autre maison/i.test(a.t) && !/C’était, c’était/i.test(a.t) && /vous vous souvenez/.test(a.t) && /très très calme/.test(a.t), '« vous vous » et « très très » restent');
  T(/des lecteurs\. La salle des lecteurs est/.test(a.t), 'une phrase qui reprend les mots de la précédente n’est pas une reprise');
  T((a.t.match(/On range les livres/g) || []).length === 1, 'une phrase entière dite deux fois n’est gardée qu’une fois');
  T(a.dt.includes('копé'), 'caractères d’un autre alphabet : à réécouter', a.dt);
  T(/Ponctuation manquante/.test(a.bar || '') && /300 Mo/.test(a.bar) && a.x.manque > 20, 'la ponctuation perdue est annoncée, avec un bouton', a);
  T(/reprise/.test(a.toast) && /brut/.test(a.toast), 'l’import dit ce qui a été retiré et propose de garder le brut', a.toast);
  await w.screenshot({ path: SHOTS + '/1-import.png' });
  // 2. téléchargement qui échoue, puis réussit
  await cliquer('[data-pro="go"]'); await w.waitForSelector('.relbar.pro .stbar'); await w.waitForTimeout(300); await w.screenshot({ path: SHOTS + '/2-telechargement.png' });
  await w.waitForFunction(() => /interrompu/.test(document.querySelector('.relbar')?.textContent)); T(await w.evaluate(t => P.documents[0].text === t, a.t), 'téléchargement interrompu : message clair, texte intact');
  await cliquer('[data-pro="go"]'); await w.waitForFunction(() => P.documents[0].transcript.propre.ponct); await w.waitForTimeout(400);
  const b = await w.evaluate(() => { const d = P.documents[0]; return { t: d.text, ps: paras(d).map(p => d.text.slice(p.start, p.end)), bar: !!document.querySelector('.relbar.pro'), temps: d.temps.filter(([o]) => o && !/\s/.test(d.text[o - 1])).length, insp: document.querySelector('#inspector, #right')?.textContent || document.body.textContent }; });
  const nus = t => t.replace(/\[[\d:]+\]/g, '').toLowerCase().match(/[\p{L}\p{N}’]+/gu).join(' ');
  T(nus(a.t) === nus(b.t), 'la ponctuation n’a changé aucun mot');
  T(/quartier\. Les lecteurs|quartier\./.test(b.t) && /Comment vous choisissez/.test(b.t) && /étage \?/.test(b.t), 'points, majuscules et points d’interrogation rétablis', b.t);
  T(b.ps.some(p => /^\[[\d:]+\] Comment vous choisissez.*étage \?$/.test(p)), 'la question posée a son propre paragraphe, horodaté', b.ps);
  T(!b.bar && b.temps === 0 && /ponctuation rétablie/.test(b.insp), 'bandeau parti, repères de temps en place, trace dans la fiche', { bar: b.bar, temps: b.temps });
  await w.screenshot({ path: SHOTS + '/3-ponctue.png' });
  await w.evaluate(() => undo()); T(await w.evaluate(t => P.documents[0].text === t, a.t), 'annuler rend le texte d’avant la ponctuation');
  // 3. modèle déjà là : tout se fait à l'import ; puis retour au brut et remise au propre à la demande
  await importer('Entretien 2');
  T(await w.evaluate(t => { const d = P.documents.find(x => x.name === 'Entretien 2'); return d.text === t && !d.transcript.propre.manque; }, b.t), 'deuxième import : ponctué sans rien demander');
  await w.click('#toast button'); await w.waitForTimeout(400);
  T(await w.evaluate(() => { const d = P.documents.find(x => x.name === 'Entretien 2'); return /Euh, je suis/.test(d.text) && /à à la/.test(d.text) && d.temps.length > 20; }), '« Garder le texte brut » rend exactement le texte du fichier');
  await w.evaluate(async () => { const d = P.documents.find(x => x.name === 'Entretien 2'); await proLancer(d); });
  T(await w.evaluate(t => P.documents.find(x => x.name === 'Entretien 2').text === t, b.t), '« Mettre au propre » refait le même travail à la demande');
  // 4. un codage posé sur un mot répété n'est pas perdu
  T(await w.evaluate(async () => { const d = P.documents.find(x => x.name === 'Entretien 2'); await proBrut([d]); const s = d.text.indexOf('Euh'); addRef(d.id, createCode('Hésitation', null, true).id, s, s + 3); await proLancer(d); return P.refs.every(r => !r.orphan) && d.text.includes('Euh') && !d.text.includes('à à la'); }), 'un codage posé sur une hésitation la protège');
  T(!errs.length, 'aucune erreur JavaScript', errs); await app.close(); console.log(`${ok} réussis, ${ko} échoués`); process.exit(ko ? 1 : 0);
})().catch(e => { console.error('ÉCHEC', e); process.exit(1); });
