// Un entretien enregistré en plusieurs fichiers : regroupement à l'import, minutage continu, lecture enchaînée, réunion de deux sources, annuler
const { _electron: electron } = require('playwright'); const fs = require('fs'), os = require('os');
const APP = process.env.GLOSE_APP || '/home/claude/glose-app', ELECTRON = require(require.resolve('electron', { paths: [APP] }));
const TMP = (process.platform === 'win32' ? os.tmpdir().replace(/\\/g, '/') : '/tmp') + '/g47', UD = TMP + '/ud', PROJ = TMP + '/proj', SHOTS = process.env.GLOSE_SHOTS ? process.env.GLOSE_SHOTS + '/47' : TMP + '/shots';
let ok = 0, ko = 0; const T = (c, m, x) => { if (c) { ok++; console.log('✓ ' + m); } else { ko++; console.log('✗ ' + m + (x !== undefined ? ' ' + JSON.stringify(x) : '')); } };
function wav(sec) { const n = Math.round(8000 * sec), b = Buffer.alloc(44 + n * 2); b.write('RIFF', 0); b.writeUInt32LE(36 + n * 2, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(8000, 24); b.writeUInt32LE(16000, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(n * 2, 40); for (let i = 0; i < n; i++) b.writeInt16LE(Math.round(2000 * Math.sin(i / 6)), 44 + i * 2); return b; }
const json = L => JSON.stringify({ language: 'fr', segments: L.map(([t, x, sp], i) => ({ id: i, start: t, end: t + .8, text: ' ' + x, speaker: sp })) });
(async () => {
  fs.rmSync(TMP, { recursive: true, force: true }); for (const d of [UD, PROJ, SHOTS]) fs.mkdirSync(d, { recursive: true });
  fs.writeFileSync(PROJ + '/Entretien 07a.json', json([[0, 'Bonjour, merci de me recevoir.', 'SPEAKER_00'], [1, 'Je vous en prie.', 'SPEAKER_01'], [2, 'On commence par les archives.', 'SPEAKER_00']])); fs.writeFileSync(PROJ + '/Entretien 07a.wav', wav(3.4));
  fs.writeFileSync(PROJ + '/Entretien 07b.json', json([[0, 'Nous reprenons après l’appel.', 'SPEAKER_00'], [1.5, 'La réunion était à 14:30, je crois.', 'SPEAKER_01']])); fs.writeFileSync(PROJ + '/Entretien 07b.wav', wav(3));
  fs.writeFileSync(PROJ + '/Entretien 08.txt', 'Un autre entretien.'); fs.writeFileSync(PROJ + '/Entretien 09.txt', 'Encore un autre.');
  const app = await electron.launch({ timeout: 90000, executablePath: ELECTRON, args: [APP, '--no-sandbox', '--lang=fr-FR', '--autoplay-policy=no-user-gesture-required', `--user-data-dir=${UD}`], env: { ...process.env, ELECTRON_DISABLE_SECURITY_WARNINGS: '1' } });
  const w = await app.firstWindow(); w.setDefaultTimeout(30000); await w.waitForLoadState('domcontentloaded');
  const errs = []; w.on('pageerror', e => errs.push(String(e.stack || e)));
  await w.setViewportSize({ width: 1440, height: 900 }).catch(() => { });
  await app.evaluate(({ dialog }, p) => { dialog.showOpenDialog = async () => ({ canceled: false, filePaths: [p] }); }, PROJ);
  await w.evaluate(() => { localStorage.setItem('glose:toured', '1'); localStorage.setItem('glose:prefs', JSON.stringify({ updates: false, ia: 'off' })); localStorage.setItem('glose:ia', 'off'); localStorage.setItem('glose:aiInstalled', '99'); localStorage.setItem('glose:lastVersion', APP_VERSION); localStorage.setItem('glose:lastRelease', APP_RELEASE); });
  await w.reload(); await w.waitForTimeout(900);
  await w.click('#newNative'); await w.waitForSelector('#npGo'); await w.fill('#npName', 'Parties'); await w.click('#npGo'); await w.waitForFunction(() => P && !document.documentElement.classList.contains('starting')); await w.waitForTimeout(1200);
  await w.evaluate(() => { closeModal(); startTour(TOUR.length); });
  // 1. noms
  const g = await w.evaluate(() => [groupesSuite(['Entretien 07b.m4a', 'Entretien 07a.m4a', 'Entretien 08.m4a']), groupesSuite(['Entretien 01.txt', 'Entretien 02.txt']), groupesSuite(['Mme X partie 1.txt', 'Mme X partie 2.txt']), groupesSuite(['2026_12_01.txt', '2026_12_02.txt']), groupesSuite(['Entretien 07 (2).txt', 'Entretien 07 (3).txt']), groupesSuite(['e3_1.json', 'e3_2.json', 'e3_3.json'])]);
  T(JSON.stringify(g) === '[[[1,0]],[],[[0,1]],[],[],[[0,1,2]]]', 'suites reconnues d’après les noms, sans confondre des entretiens numérotés ni des dates', g);
  // 2. import
  await w.evaluate(() => importDialog()); await w.waitForTimeout(1500); await w.waitForSelector('#ifl .igrp'); await w.waitForTimeout(300); await w.screenshot({ path: SHOTS + '/1-import.png' });
  T(await w.evaluate(() => $$('#ifl .igrp').length === 1 && $$('#ifl .igrp [data-row]').length === 2 && $('.igh b').textContent) === 'Entretien 07', 'import : les deux fichiers sont proposés comme un entretien');
  await w.click('[data-sep]'); T(await w.evaluate(() => $$('#ifl .igrp').length) === 0, 'import : on peut les séparer');
  await w.dragAndDrop('[data-row="1"]', '[data-row="0"]'); await w.waitForTimeout(200);
  T(await w.evaluate(() => $$('#ifl .igrp [data-row]').length) === 2, 'import : glisser un fichier sur un autre les réunit');
  await w.click('#idoit'); await w.waitForFunction(() => P.documents.length === 3 && !document.querySelector('#idoit'), null, { timeout: 20000 }).catch(() => { }); await w.waitForTimeout(500);
  const d = await w.evaluate(() => { const d = P.documents.find(x => /07/.test(x.name)); openDoc(d.id); return { n: P.documents.map(x => x.name), t: d.text, p: d.parties, s: Object.keys(d.speakers), temps: d.temps.map(([o, t]) => [d.text.slice(o, o + 5), t]) }; });
  T(d.n.length === 3 && d.n.includes('Entretien 07'), 'une seule source pour l’entretien', d.n);
  T(d.p.length === 2 && d.p[1].debut === 4 && d.t.slice(d.p[1].pos).includes('Nous reprenons') && !d.t.slice(d.p[1].pos).includes('archives') && d.p[1].media.name === 'Entretien 07b.wav', 'parties : début, texte et enregistrement', d.p);
  T(/00:00:04\][^\n]*Nous reprenons/.test(d.t) && /à 14:30, je crois/.test(d.t), 'minutage continu ; une heure dite dans l’entretien ne bouge pas', d.t);
  T(d.temps.length === 5 && d.temps[3][0] === 'Nous ' && d.temps[3][1] === 4 && d.temps[4][1] === 5.5, 'instants des segments décalés', d.temps);
  T(d.s.length === 4 && d.s.filter(x => /\(partie 2\)$/.test(x)).length === 2, 'les voix numérotées ne sont pas confondues d’un fichier à l’autre', d.s);
  await w.waitForFunction(() => { const m = MEDIA.get(UI.docId); return m && m.duration > 6.9; }, null, { timeout: 8000 }).catch(() => { }); await w.waitForTimeout(300); await w.screenshot({ path: SHOTS + '/2-source.png' });
  const v = await w.evaluate(() => ({ mk: document.querySelector('.partmark')?.textContent, cut: document.querySelectorAll('.mb-cut').length, nm: document.querySelector('.mb-name').textContent, dur: MEDIA.get(UI.docId).duration, li: document.querySelectorAll('.partl li').length }));
  T(/^Partie 2Entretien 07b\.wav/.test(v.mk) && v.cut === 1 && v.nm === 'Partie 1 sur 2' && Math.abs(v.dur - 7) < .1 && v.li === 2, 'séparation dans le texte, sur la barre de lecture et dans la fiche', v);
  // 3. lecture
  await w.evaluate(async () => { const m = MEDIA.get(UI.docId); m.currentTime = 2.6; await new Promise(r => setTimeout(r, 200)); await m.play(); }); await w.waitForTimeout(1900);
  let l = await w.evaluate(() => { const m = MEDIA.get(UI.docId); return { t: m.currentTime, k: m.k, p: m.paused, nm: document.querySelector('.mb-name').textContent, els: m.els.map(e => e.paused) }; });
  T(l.k === 1 && l.t > 4 && l.t < 6 && !l.p && l.nm === 'Partie 2 sur 2' && l.els.join() === 'true,false', 'la lecture enchaîne sur le second fichier', l);
  await w.waitForFunction(() => MEDIA.get(UI.docId).paused, null, { timeout: 6000 }).catch(() => { });
  l = await w.evaluate(async () => { const m = MEDIA.get(UI.docId); const f = m.paused; m.currentTime = 1; await new Promise(r => setTimeout(r, 200)); return { f, t: m.currentTime, k: m.k, reel: m.els[0].currentTime }; });
  T(l.f && l.k === 0 && Math.abs(l.t - 1) < .1 && Math.abs(l.reel - 1) < .1, 'arrêt à la fin, retour dans la première partie', l);
  // 4. réunir deux sources existantes, avec codages ; annuler, rétablir
  const r = await w.evaluate(async () => {
    const a = P.documents.find(x => /08/.test(x.name)), b = P.documents.find(x => /09/.test(x.name)), c = createCode('Autre', null, true); addRef(b.id, c.id, 10, 15); const extrait = b.text.slice(10, 15), ia = a.id, ib = b.id;
    const etat = () => { const x = docById(ia), r = P.refs.find(y => y.codeId === c.id); return [P.documents.length, !!docById(ib), x.parties?.length || 0, r.docId === ia ? 'a' : 'b', docById(r.docId).text.slice(r.start, r.end) === extrait].join(); };
    const L = [etat()]; await joindre(a, b); L.push(etat()); undo(); L.push(etat()); redo(); L.push(etat()); undo(); return L;
  });
  T(r.join(' ') === '3,true,0,b,true 2,false,2,a,true 3,true,0,b,true 2,false,2,a,true', 'réunir, annuler, rétablir : les codages suivent', r);
  await w.evaluate(() => { openDoc(P.documents.find(x => /08/.test(x.name)).id); reunirDialogue(docById(UI.docId)); }); await w.waitForTimeout(300); await w.screenshot({ path: SHOTS + '/3-reunir.png' });
  T(await w.evaluate(() => $('#reuOk').disabled), 'fenêtre de réunion : rien n’est coché d’office quand les noms ne se suivent pas'); await w.evaluate(() => closeModal());
  // 5. suite ajoutée à la main, texte modifié, réouverture
  const s = await w.evaluate(async () => { const d = P.documents.find(x => /07/.test(x.name)); openDoc(d.id); const p = d.parties[1].pos; applyTextEdit(d, 0, 0, 'Note. '); const q = d.parties[1].pos; const f = new File([await (await fetch(MEDIA.get(d.id)?.src || await mediaURL(partieDoc(d, 0)))).blob()], 'suite.wav', { type: 'audio/wav' }); await ajouterPartie(d, f); await save(true); return { dp: q - p, n: d.parties.length, deb: d.parties[2].debut, du: d.parties[2].duree }; });
  T(s.dp === 6 && s.n === 3 && s.deb === 7 && Math.abs(s.du - 3.4) < .1, 'ajouter la suite ; la séparation suit les modifications du texte', s);
  await w.evaluate(() => renderAll()); await w.waitForTimeout(500); await w.evaluate(() => document.querySelector('.partl')?.scrollIntoView({ block: 'center' })); await w.screenshot({ path: SHOTS + '/4-fiche.png' });
  const have = await w.evaluate(async () => { importDialog(); await new Promise(r => setTimeout(r, 900)); const n = $$('#ifl [data-row]').length; closeModal(); return n; });
  T(have === 0, 'les fichiers réunis ne sont plus proposés à l’import', have);
  if (process.env.GLOSE_SHOTS) for (const [nom, cl, lg] of [['sombre', 'dark', 1440], ['contraste', 'hc', 1280], ['etroit', '', 1100]]) { await w.setViewportSize({ width: lg, height: 900 }); await w.evaluate(c => c && document.documentElement.classList.add(c), cl); await w.waitForTimeout(350); await w.screenshot({ path: `${SHOTS}/5-${nom}.png` }); await w.evaluate(c => c && document.documentElement.classList.remove(c), cl); }
  T(!errs.length, 'aucune erreur dans la page', errs.slice(0, 3));
  console.log(`${ok} vérifications, ${ko} échec(s)`); await app.close(); process.exit(ko ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
