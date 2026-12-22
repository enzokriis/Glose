// Corriger un nom partout : aperçu, écritures voisines, codages et heures gardés, annulation en une fois, orthographe retenue pour les transcriptions suivantes
const { _electron: electron } = require('playwright'); const fs = require('fs'), os = require('os'), path = require('path');
const APP = process.env.GLOSE_APP || '/home/claude/glose-app', ELECTRON = require(require.resolve('electron', { paths: [APP] }));
const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'g57-')).replace(/\\/g, '/'), UD = TMP + '/ud', PROJ = TMP + '/proj', SHOTS = process.env.GLOSE_SHOTS ? process.env.GLOSE_SHOTS + '/57' : TMP + '/shots';
let ok = 0, ko = 0; const T = (c, m, x) => { if (c) { ok++; console.log('✓ ' + m); } else { ko++; console.log('✗ ' + m + (x !== undefined ? ' ' + JSON.stringify(x) : '')); } };
// noms et entretiens inventés
const json = L => JSON.stringify({ language: 'fr', segments: L.map(([t, x, qui], i) => ({ id: i, start: t, end: t + 3, text: ' ' + x, ...(qui ? { speaker: qui } : {}), words: x.split(' ').map((w, k) => ({ word: ' ' + w, start: t + k * .2, end: t + k * .2 + .15, probability: .9 })) })) });
const E1 = [[0, 'Vous connaissez Decorel depuis longtemps ?', 'Anne'], [5, 'Oui, Decorel est arrivé avant moi.', 'Decorel'], [10, 'Et la maison de Corel, vous y alliez ?', 'Anne'], [15, 'Avec DECOREL et Dekorel, oui. Jean-Decorel aussi, et les decoreltains.', 'Decorel'], [20, 'Merci.', 'Anne'], [24, 'Merci à vous.', 'Decorel']];
const E2 = [[0, 'Decorel nous a aidés, puis Korelt.'], [6, 'C’est Decorel qui le disait.']], E3 = [[0, 'On a revu Decorel hier.'], [5, 'Et Dekorel aussi, avec Deccorel.']];
(async () => {
  for (const d of [UD, PROJ, SHOTS]) fs.mkdirSync(d, { recursive: true });
  const app = await electron.launch({ timeout: 90000, executablePath: ELECTRON, args: [APP, '--no-sandbox', '--lang=fr-FR', `--user-data-dir=${UD}`], env: { ...process.env, ELECTRON_DISABLE_SECURITY_WARNINGS: '1' } });
  const w = await app.firstWindow(); w.setDefaultTimeout(30000); await w.waitForLoadState('domcontentloaded');
  const errs = []; w.on('pageerror', e => errs.push(String(e.stack || e)));
  await w.setViewportSize({ width: 1440, height: 900 }).catch(() => { });
  await app.evaluate(({ dialog }, p) => { dialog.showOpenDialog = async () => ({ canceled: false, filePaths: [p] }); }, PROJ);
  await w.evaluate(() => { localStorage.setItem('glose:toured', '1'); localStorage.setItem('glose:prefs', JSON.stringify({ updates: false, ia: 'off' })); localStorage.setItem('glose:ia', 'off'); localStorage.setItem('glose:aiInstalled', '99'); localStorage.setItem('glose:lastVersion', APP_VERSION); localStorage.setItem('glose:lastRelease', APP_RELEASE); });
  await w.reload(); await w.waitForTimeout(900);
  await w.click('#newNative'); await w.waitForSelector('#npGo'); await w.fill('#npName', 'Noms'); await w.click('#npGo'); await w.waitForFunction(() => P && !document.documentElement.classList.contains('starting')); await w.waitForTimeout(1200);
  await w.evaluate(() => { closeModal(); startTour(TOUR.length); });
  const importer = async (nom, texte, ext = 'json') => { await w.evaluate(() => importDialog()); await w.waitForSelector('#ifiles', { state: 'attached' }); await w.setInputFiles('#ifiles', { name: `${nom}.${ext}`, mimeType: 'text/plain', buffer: Buffer.from(texte) }); await w.waitForFunction(n => P.documents.some(d => d.name === n) && document.querySelector('#modal').style.display !== 'flex', nom); await w.waitForTimeout(400); };
  await importer('Entretien 1', json(E1)); await importer('Entretien 2', json(E2)); await importer('Article', 'Le maire Decorel a signé hier.', 'txt');
  // un codage posé exactement sur le nom, un autre sur la phrase, un pseudonyme, un mémo, une proposition de Claude en attente
  const av = await w.evaluate(() => {
    const [a, b] = P.documents, i = a.text.indexOf('Decorel est'), c = createCode('Personne', null, true).id, d = createCode('Arrivée', null, true).id;
    addRef(a.id, c, i, i + 7); addRef(a.id, d, i, i + 25); a.attrs[P.attributes.find(x => !x.options?.length && x.type !== 'date').id] = 'Paul Decorel'; a.speakers.Decorel.pseudonym = 'Martin'; a.speakers.Decorel.role = 'enquete';
    P.settings.pseudoTable = [{ from: 'Decorel', to: 'Martin' }]; P.memos.push({ id: 'm1', title: 'Piste', text: 'Revoir Decorel.', links: [], created: Date.now(), modified: Date.now() });
    const s = b.text.indexOf('C’est Decorel'); b.props = [{ id: 'pr_1', k: 'c', s, e: s + 13, neu: 'C’est bien Decorel' }]; touch(); openDoc(a.id); renderAll();
    return { textes: P.documents.map(x => x.text), mots: a.mots, n: motsDe(a).length, sp: Object.keys(a.speakers) };
  });
  T(av.n > 20 && av.sp.includes('Decorel'), 'entretien importé avec l’heure des mots et les locuteurs', av);
  // 1. clic droit sur le nom
  const box = await w.evaluate(() => { const d = P.documents[0], i = d.text.indexOf('Decorel est'), r = rangeFor(document.querySelector('article.docview'), i, i + 7).getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; });
  await w.mouse.click(box.x, box.y, { button: 'right' }); await w.waitForSelector('#ctxmenu'); await w.screenshot({ path: SHOTS + '/1-menu.png' });
  await w.click('#ctxmenu .ci:has-text("Corriger « Decorel » partout")'); await w.waitForSelector('#nmVers');
  T(await w.evaluate(() => document.querySelector('#nmDe').value === 'Decorel' && document.activeElement.id === 'nmVers' && document.querySelector('#nmGo').disabled), 'la fenêtre s’ouvre sur le nom, prête à recevoir la bonne écriture');
  await w.fill('#nmVers', 'Deccorel'); await w.waitForTimeout(350);
  const v = await w.evaluate(() => ({ voisins: [...document.querySelectorAll('[data-nmf]')].map(b => [b.dataset.nmf, b.classList.contains('on')]), rangs: [...document.querySelectorAll('.nmo')].map(l => [l.textContent.replace(/\s+/g, ' ').trim(), l.querySelector('input').checked]), go: document.querySelector('#nmGo').textContent, ps: document.querySelector('#nmP').textContent, intact: P.documents[0].text }));
  T(v.intact === av.textes[0], 'rien ne change avant de cliquer');
  T(['DECOREL', 'Dekorel', 'de Corel'].every(x => v.voisins.some(([t, on]) => t === x && !on)) && !v.voisins.some(([t]) => /decoreltains|Korelt/.test(t)), 'écritures voisines proposées, jamais cochées d’avance', v.voisins);
  T(v.rangs.some(([t, on]) => /Jean-/.test(t) && !on) && v.rangs.some(([t, on]) => /Le maire/.test(t) && !on) && v.rangs.some(([t, on]) => /Oui, Decorel/.test(t) && on), 'nom composé et article non cochés, entretiens cochés', v.rangs);
  T(/Martin/.test(v.ps), 'la fenêtre rappelle le pseudonyme', v.ps);
  await w.click('[data-nmf="Dekorel"]'); await w.click('[data-nmf="DECOREL"]'); await w.click('[data-nmf="de Corel"]'); await w.waitForTimeout(200); await w.screenshot({ path: SHOTS + '/2-fenetre.png' });
  for (const [k, cl] of [['sombre', 'dark'], ['contraste', 'hc']]) { await w.evaluate(c => document.documentElement.classList.add(c), cl); await w.waitForTimeout(250); await w.screenshot({ path: `${SHOTS}/2-fenetre-${k}.png` }); await w.evaluate(c => document.documentElement.classList.remove(c), cl); }
  await w.click('#nmGo'); await w.waitForTimeout(500); await w.screenshot({ path: SHOTS + '/3-corrige.png' });
  const ap = await w.evaluate(() => { const [a, b, c] = P.documents, W = motsDe(a); return { a: a.text, b: b.text, c: c.text, refs: P.refs.map(r => [refText(r), !!r.orphan]), n: W.length, mot: W.filter(x => a.text.slice(x.s, x.e).includes('Deccorel')).length, sp: a.speakers, attr: Object.values(a.attrs), memo: P.memos.find(m => m.id === 'm1').text, props: b.props.map(x => [b.text.slice(x.s, x.e), x.neu]), ps: pseudonymize(a.text, a), noms: P.noms, voc: nomVocab(), toast: document.querySelector('#toast').textContent }; });
  T(/Oui, Deccorel est arrivé/.test(ap.a) && /maison Deccorel/.test(ap.a) && /Avec DECCOREL et Deccorel/.test(ap.a) && /Jean-Decorel/.test(ap.a) && /decoreltains/.test(ap.a), 'toutes les écritures choisies corrigées, capitales gardées, le reste intact', ap.a);
  T(/^\S* ?Deccorel nous/.test(ap.b) && /Korelt/.test(ap.b) && ap.c === av.textes[2], 'l’autre entretien suit, l’article ne bouge pas', [ap.b, ap.c]);
  T(ap.refs.some(([t, o]) => t === 'Deccorel' && !o) && ap.refs.every(([, o]) => !o) && ap.refs.some(([t]) => /^Deccorel est arrivé avant/.test(t)), 'les codages suivent, même posés exactement sur le nom', ap.refs);
  T(ap.n >= av.n - 1 && ap.mot >= 4, 'les mots corrigés gardent leur heure', [av.n, ap.n, ap.mot]);
  T(ap.sp.Deccorel?.pseudonym === 'Martin' && ap.sp.Deccorel.role === 'enquete' && !ap.sp.Decorel, 'le locuteur corrigé garde son rôle et son pseudonyme', ap.sp);
  T(ap.attr.includes('Paul Deccorel') && ap.memo === 'Revoir Deccorel.', 'fiches et mémos corrigés', [ap.attr, ap.memo]);
  T(ap.props.length === 1 && ap.props[0][0] === 'C’est Deccorel' && ap.props[0][1] === 'C’est bien Deccorel', 'la proposition de Claude en attente reste, avec le bon nom', ap.props);
  T(!/Deccorel|DECCOREL/.test(ap.ps), 'le nom corrigé reste pseudonymisé', ap.ps);
  T(ap.voc === 'Deccorel' && ap.noms.length === 1 && /12 occurrences corrigées dans 2 sources/.test(ap.toast) && /Annuler/.test(ap.toast), 'orthographe retenue pour Whisper, message avec Annuler', [ap.voc, ap.toast]);
  // 2. annuler en une fois, rétablir
  await w.evaluate(() => undo()); const un = await w.evaluate(() => ({ t: P.documents.map(d => d.text), mots: P.documents[0].mots, memo: P.memos.find(m => m.id === 'm1').text, noms: P.noms, o: P.refs.some(r => r.orphan) }));
  T(JSON.stringify(un.t) === JSON.stringify(av.textes) && un.mots === av.mots && un.memo === 'Revoir Decorel.' && !un.noms.length && !un.o, 'une seule annulation rend tout, orthographe retenue comprise', un.noms);
  await w.evaluate(() => redo()); T(await w.evaluate(t => P.documents[0].text === t && P.noms.length === 1, ap.a), 'rétablir refait tout');
  // 3. la transcription suivante ramène la faute : une barre propose, rien ne change seul
  await importer('Entretien 3', json(E3)); await importer('Entretien 4', json(E2));
  await w.evaluate(() => openDoc(P.documents.find(d => d.name === 'Entretien 3').id)); await w.waitForSelector('.relbar.nmb'); await w.screenshot({ path: SHOTS + '/4-barre.png' });
  const b3 = await w.evaluate(() => ({ t: P.documents.find(d => d.name === 'Entretien 3').text, bar: document.querySelector('.relbar.nmb').textContent.replace(/\s+/g, ' ') }));
  T(/revu Decorel/.test(b3.t) && /« Deccorel » \(2\)/.test(b3.bar), 'la barre annonce les occurrences, le texte est intact', b3);
  await w.click('[data-nm="voir"]'); await w.waitForSelector('#nmGo'); await w.waitForTimeout(300); T(await w.evaluate(() => /^Corriger 4 occurrences$/.test(document.querySelector('#nmGo').textContent)), '« Voir » coche seulement les entretiens nouveaux', await w.evaluate(() => document.querySelector('#nmGo').textContent)); await w.click('[data-mclose]');
  await w.click('[data-nm="go"]'); await w.waitForTimeout(400);
  T(await w.evaluate(() => /revu Deccorel hier/.test(P.documents.find(d => d.name === 'Entretien 3').text) && !document.querySelector('.relbar.nmb') && /Decorel/.test(P.documents.find(d => d.name === 'Entretien 4').text)), '« Corriger ici » ne touche que cet entretien');
  await w.evaluate(() => openDoc(P.documents.find(d => d.name === 'Entretien 4').id)); await w.waitForSelector('.relbar.nmb'); await w.click('[data-nm="fermer"]'); T(await w.evaluate(() => { rerenderViewerKeep(); return !document.querySelector('.relbar.nmb'); }), 'laisser tel quel : la barre ne revient pas');
  // 4. une correction à la main propose la suite
  await w.evaluate(() => { const d = P.documents.find(x => x.name === 'Entretien 2'); openDoc(d.id); editParagraph(d, 0); }); await w.waitForSelector('#edP'); await w.fill('#edP', (await w.inputValue('#edP')).replace('Korelt', 'Kubrick')); await w.click('#edSave'); await w.waitForTimeout(300);
  T(await w.evaluate(() => /« Korelt » apparaît encore 1 fois/.test(document.querySelector('#toast').textContent)), 'corriger un nom dans un paragraphe propose de le corriger ailleurs', await w.evaluate(() => document.querySelector('#toast').textContent));
  await w.click('#toast button'); await w.waitForSelector('#nmGo'); T(await w.evaluate(() => document.querySelector('#nmDe').value === 'Korelt' && document.querySelector('#nmVers').value === 'Kubrick' && !document.querySelector('#nmGo').disabled), 'la fenêtre est déjà remplie');
  // 5. oublier une orthographe, enregistrer et rouvrir
  await w.click('.nmk summary'); await w.click('[data-nmx="Deccorel"]'); T(await w.evaluate(() => nomVocab() === '' && P.noms.length === 1 && !/Deccorel/.test(pseudonymize('Deccorel', null))), 'oublier une orthographe ne lève pas la pseudonymisation'); await w.click('[data-mclose]');
  T(await w.evaluate(async () => { await save(true); const x = migrate(JSON.parse(serialize())); return x.noms.length === 1 && x.noms[0].formes.includes('Dekorel'); }), 'les orthographes sont enregistrées avec le projet');
  // 6. cinquante longs entretiens : la fenêtre et la correction restent rapides
  const vite = await w.evaluate(() => {
    const L = 'le quartier change vite et Bernard Lisle disait que la mairie devait écouter les habitants avant de décider quoi que ce soit'.split(' '), base = P.documents[0];
    for (let k = 0; k < 50; k++) { let t = '', W = []; for (let i = 0; i < 9000; i++) { const m = i % 300 === 7 ? 'Valmonde' : L[(i * 7 + k) % L.length]; W.push({ s: t.length, e: t.length + m.length, t0: i * .4, t1: i * .4 + .3 }); t += m + (i % 60 === 59 ? '\n' : ' '); } const d = { ...base, id: 'gros' + k, name: 'Gros ' + k, text: t.trim(), marks: [], temps: [], douteux: [], props: [], speakers: {}, attrs: { a_type: 'Entretien' }, memo: '' }; delete d.mots; motsPoser(d, W); P.documents.push(d); }
    const a = performance.now(); nomDialogue({ de: 'Valmonde', vers: 'Valmondois' }); const b = performance.now(); const n = document.querySelector('#nmGo').textContent; document.querySelector('#nmGo').click(); return { ouvrir: Math.round(b - a), corriger: Math.round(performance.now() - b), n };
  });
  console.log('  50 entretiens de 9 000 mots :', JSON.stringify(vite)); T(/1.?500/.test(vite.n) && vite.ouvrir < 4000 && vite.corriger < 8000, 'cinquante longs entretiens corrigés sans attente', vite);
  T(!errs.length, 'aucune erreur JavaScript', errs); await app.close(); console.log(`${ok} réussis, ${ko} échoués`); process.exit(ko ? 1 : 0);
})().catch(e => { console.error('ÉCHEC', e); process.exit(1); });
