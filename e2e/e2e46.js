// Nettoyage d'une transcription par Claude : outils de l'extension, propositions dans le texte, accepter / refuser / annuler, passages à réécouter
const { _electron: electron } = require('playwright'); const fs = require('fs'), os = require('os'); const { spawnSync } = require('child_process');
const APP = process.env.GLOSE_APP || '/home/claude/glose-app', CORPUS = process.env.GLOSE_CORPUS || '/home/claude/qda/testcorpus', EXT = process.env.GLOSE_EXT || '/home/claude/glose-ext/server/index.js', ELECTRON = require(require.resolve('electron', { paths: [APP] }));
const TMP = (process.platform === 'win32' ? os.tmpdir().replace(/\\/g, '/') : '/tmp') + '/g46', UD = TMP + '/ud', BR = UD + '/claude', PROJ = TMP + '/proj', SHOTS = process.env.GLOSE_SHOTS ? process.env.GLOSE_SHOTS + '/46' : TMP + '/shots';
let ok = 0, ko = 0; const T = (c, m, x) => { if (c) { ok++; console.log('✓ ' + m); } else { ko++; console.log('✗ ' + m + (x !== undefined ? ' ' + JSON.stringify(x) : '')); } };
function mcp(...calls) {
  const input = calls.map(([name, args], i) => JSON.stringify({ jsonrpc: '2.0', id: i + 1, method: 'tools/call', params: { name, arguments: args || {} } })).join('\n') + '\n';
  return spawnSync(process.execPath, [EXT], { input, env: { ...process.env, GLOSE_BRIDGE: BR }, timeout: 30000 }).stdout.toString().trim().split('\n').map(l => JSON.parse(l).result).map(r => ({ t: r.content[0].text, err: !!r.isError }));
}
// transcription inventée, au format JSON de Whisper avec les mots et leur confiance ; Whisper colle question et réponse dans un même paragraphe
const SEG = [
  [0, 'Bonjour, merci de me recevoir.'], [3, 'Je vous en prie.'], [5, 'Alors, comment êtes-vous arrivée au service ?'], [9, 'Euh, je suis arrivée en 2009, par le cinzeur de l’époque, Mme Marchand.'],
  [16, 'C’était, c’était une autre maison, on faisait tout à la main.'], [22, 'Et les huissiers ?'], [24, 'Les huissiers étaient quatorze, il en reste six.'],
  [50, 'Le règlement a changé avec la réforme, je crois que c’était sous Perrineau.'], [57, 'On nous a dit que ça irait plus vite, et en fait non, pas du tout, c’est devenu plus long.'], [66, 'Moi je le dis comme je le pense, voilà.'],
  [95, 'Sous-titres réalisés par la communauté d’Amara.org'],
];
const json = JSON.stringify({ language: 'fr', segments: SEG.map(([t, x], i) => ({ id: i, start: t, end: t + 2, text: ' ' + x, words: x.split(' ').map((w, k) => ({ word: ' ' + w, start: t + k * .3, end: t + k * .3 + .3, probability: /Perrineau|quatorze/.test(w) ? .2 : .95 })) })) });
(async () => {
  fs.rmSync(TMP, { recursive: true, force: true }); for (const d of [UD, PROJ, SHOTS]) fs.mkdirSync(d, { recursive: true });
  fs.copyFileSync(CORPUS + '/audio.wav', PROJ + '/Entretien 07.wav'); fs.writeFileSync(PROJ + '/Entretien 07.json', json);
  const app = await electron.launch({ timeout: 90000, executablePath: ELECTRON, args: [APP, '--no-sandbox', '--lang=fr-FR', `--user-data-dir=${UD}`], env: { ...process.env, ELECTRON_DISABLE_SECURITY_WARNINGS: '1' } });
  const w = await app.firstWindow(); w.setDefaultTimeout(30000); await w.waitForLoadState('domcontentloaded');
  const errs = []; w.on('pageerror', e => errs.push(String(e.stack || e)));
  await w.setViewportSize({ width: 1440, height: 900 }).catch(() => { });
  await app.evaluate(({ dialog }, p) => { dialog.showOpenDialog = async () => ({ canceled: false, filePaths: [p] }); }, PROJ);
  await w.evaluate(() => { localStorage.setItem('glose:toured', '1'); localStorage.setItem('glose:prefs', JSON.stringify({ updates: false, ia: 'off' })); localStorage.setItem('glose:ia', 'off'); localStorage.setItem('glose:aiInstalled', '99'); localStorage.setItem('glose:lastVersion', APP_VERSION); localStorage.setItem('glose:lastRelease', APP_RELEASE); });
  await w.reload(); await w.waitForTimeout(900);
  await w.click('#newNative'); await w.waitForSelector('#npGo'); await w.fill('#npName', 'Nettoyage'); await w.click('#npGo'); await w.waitForFunction(() => P && !document.documentElement.classList.contains('starting')); await w.waitForTimeout(1200);
  await w.evaluate(() => { closeModal(); startTour(TOUR.length); });
  // 1. import : repères de temps, mots peu sûrs, statut
  await w.evaluate(async j => { const d = await importFile(new File([j], 'Entretien 07.json'), 'Entretien 07.json'); P.settings.pseudoTable = [{ from: 'Marchand', to: 'Lefort' }]; const s = d.text.indexOf('quatorze'); addRef(d.id, createCode('Effectifs', null, true).id, s, s + 8); const q = d.text.indexOf('cinzeur'); addRef(d.id, P.codes[0].id, q, q + 7); touch(); openDoc(d.id); }, json);
  await w.waitForTimeout(400);
  const imp = await w.evaluate(() => { const d = P.documents[0]; return { t: d.text, temps: d.temps.map(([o, s]) => [d.text.slice(o, o + 7), s]), dt: d.douteux.map(x => d.text.slice(x.s, x.e)), tr: d.transcript, st: document.querySelector('.relst')?.textContent, media: d.media?.name }; });
  T(imp.temps.length === SEG.length && imp.temps.every(([a], i) => SEG[i][1].startsWith(a)), 'import : chaque segment garde son instant, à sa place dans le texte', imp.temps);
  T(imp.dt.join() === 'quatorze,Perrineau', 'import : mots peu sûrs de Whisper repérés, sans la ponctuation', imp.dt);
  T(imp.st === 'Non relue · 2 passages à réécouter' && imp.tr.relue === false && imp.media === 'Entretien 07.wav', 'statut discret à côté du titre', imp);
  await w.screenshot({ path: SHOTS + '/1-brute.png' });
  // 2. Claude : liste, règles, propositions, refus signalés
  await w.evaluate(async () => { P.settings.ai = true; await aiSync(); }); await w.waitForTimeout(500);
  const [an, lu] = mcp(['glose_a_nettoyer'], ['glose_lire_source', { source: 'Entretien 07' }]);
  T(/À nettoyer \(1\)/.test(an.t) && /aucun tour de parole/.test(an.t) && /lisible et citable, avec les mots exacts/.test(an.t), 'extension : transcription à nettoyer et règles', an.t);
  const par = lu.t.split('\n').filter(l => /^§/.test(l)).map(l => l.replace(/^§ \d+ — /, '')); T(/Mme Lefort/.test(lu.t) && !/Marchand/.test(lu.t), 'extension : texte pseudonymisé');
  const n = x => par.findIndex(p => p.includes(x)) + 1;
  const [tr, co] = mcp(
    ['glose_proposer_locuteurs', { source: 'Entretien 07', locuteurs: [{ nom: 'Enquêtrice', role: 'enqueteur' }, { nom: 'Enquêtée', role: 'enquete' }], tours: [{ paragraphe: 1, locuteur: 'Enquêtrice' }, { paragraphe: 1, locuteur: 'Enquêtée', debut: 'Je vous en prie' }, { paragraphe: 1, locuteur: 'Enquêtrice', debut: 'Alors, comment' }, { paragraphe: 1, locuteur: 'Enquêtée', debut: 'Euh, je suis' }, { paragraphe: n('huissiers ?'), locuteur: 'Enquêtrice', debut: 'Et les huissiers' }, { paragraphe: n('huissiers ?'), locuteur: 'Enquêtée', debut: 'Les huissiers étaient' }, { paragraphe: 1, locuteur: 'Enquêtée', debut: 'phrase inventée' }] }],
    ['glose_proposer_corrections', { source: 'Entretien 07', corrections: [{ paragraphe: 1, avant: "le cinzeur de l'époque, Mme Lefort", apres: 'le censeur de l’époque, Mme Lefort', raison: 'mot mal entendu' }, { paragraphe: n('Amara'), avant: 'Sous-titres réalisés par la communauté d’Amara.org', apres: '', raison: 'phrase inventée par Whisper' }, { paragraphe: n('en fait'), avant: 'et en fait non, pas du tout', apres: 'et en fait, non, pas du tout' }, { paragraphe: n('autre maison'), avant: 'était', apres: 'est' }, { paragraphe: 1, avant: 'Euh, je suis', apres: 'Je suis' }, { paragraphe: n('autre maison'), avant: 'C’était, c’était une', apres: 'C’était une' }, { paragraphe: n('comme je le pense'), avant: 'comme je le pense', apres: 'comme je le pense', a_verifier: true, raison: 'voix couverte' }] }]);
  T(/^6 tour/.test(tr.t) && /1 refusée/.test(tr.t) && /introuvables/.test(tr.t), 'tours : ce qui n’est pas dans le texte est refusé et signalé à Claude', tr.t);
  T(/^5 correction\(s\) et 1 passage/.test(co.t) && /plusieurs fois/.test(co.t), 'corrections : extrait ambigu refusé et signalé', co.t);
  await w.waitForFunction(() => P.documents[0].props?.length === 11, null, { timeout: 12000 }).catch(() => { }); await w.waitForTimeout(400);
  const pr = await w.evaluate(() => { const d = P.documents[0]; return { L: d.props.map(x => x.k === 't' ? [x.lab, d.text.slice(x.s, x.s + 12)] : [d.text.slice(x.s, x.e), x.neu]), dt: d.douteux.length, st: document.querySelector('.relst').textContent, n: document.querySelectorAll('.pr-t').length, txt: d.text }; });
  T(pr.L.length === 11 && pr.L.some(x => x[0] === 'cinzeur' && x[1] === 'censeur'), 'propositions posées dans le texte, réduites aux mots qui changent', pr.L);
  T(pr.txt === imp.t && pr.dt === 3 && pr.n === 6 && pr.st === 'Non relue · 2 corrections, 3 retouches et 6 tours de parole', 'le texte n’a pas bougé ; statut à jour', pr.st);
  T(fs.readdirSync(BR + '/suggestions').length === 0 && JSON.parse(fs.readFileSync(PROJ + '/projet-glose.json', 'utf8')).documents[0].props.length === 11, 'propositions enregistrées dans le projet avant de vider le dossier d’échange');
  if (process.env.GLOSE_SHOTS) for (const [nom, cl, l] of [['sombre', 'dark', 1440], ['contraste', 'hc', 1280], ['etroit', '', 1100]]) {
    await w.setViewportSize({ width: l, height: 900 }); await w.evaluate(c => { relPas(P.documents[0], 0); if (c) document.documentElement.classList.add(c); }, cl); await w.waitForTimeout(350); await w.screenshot({ path: `${SHOTS}/2-${nom}.png` }); await w.evaluate(c => { if (c) document.documentElement.classList.remove(c); REL.cur = null; }, cl); await w.setViewportSize({ width: 1440, height: 900 });
  }
  const sel = await w.evaluate(() => { const d = P.documents[0], s = d.text.indexOf('Mme Marchand'); selectOffsets(s, s + 12, d.id); const c = currentSelectionOffsets(); getSelection().removeAllRanges(); return c && d.text.slice(c.start, c.end); });
  T(sel === 'Mme Marchand', 'le texte proposé ne décale pas la sélection', sel);
  await w.screenshot({ path: SHOTS + '/2-propositions.png' });
  // 3. une par une : clic, Entrée, refuser, annuler
  await w.click('.pr-c:has-text("cinzeur")'); await w.waitForTimeout(200); await w.screenshot({ path: SHOTS + '/3-une.png' });
  T(await w.evaluate(() => document.querySelector('.relbar .relw').textContent) === 'mot mal entendu', 'la barre donne la raison de Claude');
  await w.keyboard.press('Enter'); await w.waitForTimeout(300);
  let s = await w.evaluate(() => { const d = P.documents[0]; return { t: d.text, n: d.props.length, ref: P.refs.map(r => [r.orphan, d.text.slice(r.start, r.end)]), cur: REL.cur != null }; });
  T(/le censeur de l’époque, Mme Marchand/.test(s.t) && s.n === 10 && s.cur, 'Entrée accepte et passe à la suivante ; le vrai nom reste en place', s);
  T(s.ref.every(r => !r[0]) && s.ref[1][1] === 'censeur', 'un codage posé sur le mot corrigé le suit', s.ref);
  await w.evaluate(() => { const d = P.documents[0]; relAller(d, d.props.find(x => /fait/.test(x.neu || ''))); }); await w.click('[data-rel="non"]'); await w.waitForTimeout(200);
  T(await w.evaluate(() => P.documents[0].props.length) === 9, 'refuser une proposition');
  await w.evaluate(() => undo()); await w.waitForTimeout(200); T(await w.evaluate(() => P.documents[0].props.length) === 10, 'annuler rend la proposition');
  // 4. tout accepter
  await w.click('[data-rel="ouitout"]'); await w.waitForTimeout(500);
  s = await w.evaluate(() => { const d = P.documents[0]; return { L: d.text.split('\n'), n: d.props.length, spk: Object.entries(d.speakers).map(([k, v]) => k + ':' + v.role), ref: P.refs.map(r => [r.orphan, d.text.slice(r.start, r.end)]), dt: d.douteux.map(x => d.text.slice(x.s, x.e)), temps: d.temps.map(([o]) => d.text.slice(o, o + 7)), bar: document.querySelector('.relbar b')?.textContent, claude: d.transcript.claude }; });
  T(s.L[0] === 'Enquêtrice : [00:00:00] Bonjour, merci de me recevoir.' && s.L[1] === 'Enquêtée : [00:00:03] Je vous en prie.' && s.L[2].startsWith('Enquêtrice : [00:00:05] Alors') && s.L[3].startsWith('Enquêtée : [00:00:09] Je suis arrivée') && s.L.some(l => /C’était une autre maison/.test(l) && !/, c’était/.test(l)), 'tout accepter : paragraphes coupés aux tours de parole, chacun horodaté', s.L);
  T(!s.L.some(l => /Amara/.test(l)) && !s.L.some(l => /^\[[\d:]+\]$/.test(l.trim())), 'phrase inventée par Whisper : le paragraphe entier est retiré', s.L);
  T(s.spk.join() === 'Enquêtrice:enqueteur,Enquêtée:enquete' && s.ref.every(r => !r[0]) && s.ref[0][1] === 'quatorze' && s.dt.join() === 'quatorze,Perrineau,comme je le pense', 'locuteurs, codages et passages à réécouter recalés', s);
  T(s.temps.length === SEG.length - 1 && s.temps.every((a, i) => SEG[i][1].replace('Euh, je', 'Je').startsWith(a)), 'repères de temps recalés', s.temps);
  T(s.n === 0 && s.bar === 'À réécouter' && s.claude.c === 2 && s.claude.f === 3 && s.claude.t === 6, 'les passages à réécouter s’ouvrent ; décompte gardé pour la méthode', s);
  await w.screenshot({ path: SHOTS + '/4-reecouter.png' });
  // 5. réécoute : juste, corriger, marquer comme relue
  await w.keyboard.press('Enter'); await w.waitForTimeout(250); T(await w.evaluate(() => P.documents[0].douteux.length) === 2, 'Entrée : « c’est juste »');
  await w.fill('.relin', 'Perrinot'); await w.keyboard.press('Enter'); await w.waitForTimeout(300);
  s = await w.evaluate(() => { const d = P.documents[0]; return [/sous Perrinot\./.test(d.text), d.douteux.map(x => d.text.slice(x.s, x.e))]; }); T(s[0] && s[1].join() === 'comme je le pense', 'un mot corrigé dans la barre est corrigé dans le texte', s);
  await w.click('[data-rel="relue"]'); await w.waitForTimeout(300);
  s = await w.evaluate(() => ({ st: document.querySelector('.relst'), bar: document.querySelector('.relbar'), r: P.documents[0].transcript.relue > 0, ctx: aiContext().sources[0].transcription })); T(!s.st && !s.bar && s.r && s.ctx.relue === true, 'relue : plus aucun signe à l’écran', s);
  // 6. confidentialité : une correction ne traverse pas un passage masqué
  const conf = await w.evaluate(() => { const d = P.documents[0], a = d.text.indexOf('six'); P.restricted.push({ id: 'x1', docId: d.id, start: a, end: a + 3 }); const p = paras(d)[paraIndexAt(d, a)], v = relVue(d, p.start, p.end); const i = v.text.indexOf(AI_REDACT); return { same: v.text === aiSlice(d, p.start, p.end), in: v.raw(i, i + 5), av: d.text.slice(...v.raw(i - 6, i - 1)) }; });
  T(conf.same && conf.in === null && conf.av === 'reste', 'passage confidentiel : intouchable, positions justes autour', conf);
  // 7. extension embarquée dans l'interface
  const ext = await w.evaluate(async () => { const z = await JSZip.loadAsync(__GLOSE_EXT.b64, { base64: true }); return { v: __GLOSE_EXT.v, f: Object.keys(z.files), m: JSON.parse(await z.file('manifest.json').async('string')).version }; });
  T(ext.v === ext.m && ext.f.includes('server/index.js') && ext.f.includes('server/nettoyage.js') && ext.f.includes('icon.png'), 'extension embarquée complète', ext);
  T(errs.length === 0, 'aucune erreur de page', errs);
  await app.close(); console.log(`\n${ok} réussis, ${ko} échoués`); process.exit(ko ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
