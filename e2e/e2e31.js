// Tests de bout en bout — nouveautés Glose 3.1 (application Electron, sous xvfb)
const { _electron: electron } = require('playwright');
const fs = require('fs'), path = require('path'), { execSync, spawnSync } = require('child_process');
const WIN = process.platform === 'win32', TMP = WIN ? require('os').tmpdir().replace(/\\/g, '/') : '/tmp', PY = WIN ? 'python' : 'python3';
const rm = (...p) => p.forEach(x => fs.rmSync(x, { recursive: true, force: true })), mk = (...p) => p.forEach(x => fs.mkdirSync(x, { recursive: true }));
const APP = process.env.GLOSE_APP || '/home/claude/glose-app', CORPUS = process.env.GLOSE_CORPUS || '/home/claude/qda/testcorpus', EXT = process.env.GLOSE_EXT || '/home/claude/glose-ext/server/index.js', ELECTRON = require(require.resolve('electron', { paths: [APP] })), ROOT = TMP + '/g31', PROJ = ROOT + '/proj', SHOTS = process.env.GLOSE_SHOTS ? process.env.GLOSE_SHOTS + '/31' : '/home/claude/etest/shots31';
const UD = ROOT + '/userdata', BR = UD + '/claude';
const log = (...a) => console.log('•', ...a);
const assert = (c, m) => { if (!c) { console.log('✗ ÉCHEC :', m); process.exitCode = 1; } else console.log('✓', m); };
async function launch() {
  const app = await electron.launch({ timeout: 90000, executablePath: ELECTRON, args: [APP, '--no-sandbox', `--user-data-dir=${UD}`], env: { ...process.env, ELECTRON_DISABLE_SECURITY_WARNINGS: '1' } });
  console.log('• lancement'); const win = await app.firstWindow({ timeout: 60000 }); win.setDefaultTimeout(60000); console.log('• fenêtre ouverte'); await win.waitForLoadState('domcontentloaded'); await win.evaluate(() => { localStorage.setItem('glose:prefs', JSON.stringify({ updates: false })); localStorage.setItem('glose:ia', 'off'); }); const errs = [];
  win.on('pageerror', e => errs.push(String(e) + ' @ ' + String(e.stack).split('\n').slice(1, 6).join(' | '))); win.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  await win.setViewportSize({ width: 1440, height: 900 }).catch(() => { });
  await app.evaluate(({ dialog, shell }, o) => {
    global.__next = []; dialog.showOpenDialog = async () => ({ canceled: false, filePaths: [global.__next.shift() || o.proj] });
    dialog.showMessageBox = async () => ({ response: 0 });
    dialog.showSaveDialog = async (w, opts) => ({ canceled: false, filePath: o.root + '/' + String((opts || w).defaultPath).split(/[\\/]/).pop() });
    global.__trashed = []; shell.trashItem = async p => { global.__trashed.push(p); const fs = process.mainModule.require('fs'); fs.renameSync(p, p + '.corbeille'); };
  }, { proj: PROJ, root: ROOT });
  await win.waitForTimeout(800);
  return { app, win, errs };
}
const dlgOk = async win => { await win.waitForSelector('#dlg [data-dok]', { timeout: 8000 }); await win.click('#dlg [data-dok]'); };
function mcp(msgs) {
  const input = msgs.map((m, i) => JSON.stringify({ jsonrpc: '2.0', id: i + 1, ...m })).join('\n') + '\n';
  const r = spawnSync('node', [EXT], { input, env: { ...process.env, GLOSE_BRIDGE: BR } });
  return r.stdout.toString().trim().split('\n').map(l => JSON.parse(l));
}
const tool = (name, args = {}) => ({ method: 'tools/call', params: { name, arguments: args } });
(async () => {
  rm(ROOT, SHOTS); mk(PROJ, SHOTS);
  // corpus Whisper : SRT diarisé + même chose en TXT + audio de même nom ; TXT brut sans locuteurs
  const srt = [];
  const lines = [['SPEAKER_00', 'Bonjour, merci de me recevoir.'], ['SPEAKER_01', 'Je vous en prie, asseyez-vous.'], ['SPEAKER_00', 'Pouvez-vous me parler des sanctions disciplinaires ?'], ['SPEAKER_01', 'Oui. La censure est rarement prononcée.'], ['SPEAKER_01', 'Le rappel à l’ordre est bien plus courant, surtout depuis 2017.'], ['SPEAKER_00', 'Et le Bureau ?'], ['SPEAKER_01', 'Le Bureau statue sur les cas les plus graves, ce qui reste exceptionnel.']];
  lines.forEach(([s, t], i) => srt.push(`${i + 1}\n00:00:${String(i * 5).padStart(2, '0')},000 --> 00:00:${String(i * 5 + 4).padStart(2, '0')},000\n[${s}]: ${t}\n`));
  fs.writeFileSync(PROJ + '/Entretien 01.srt', srt.join('\n'));
  fs.writeFileSync(PROJ + '/Entretien 01.txt', lines.map(l => l[1]).join('\n'));
  fs.copyFileSync(CORPUS + '/audio.wav', PROJ + '/Entretien 01.wav');
  const raw = []; for (let i = 0; i < 30; i++) raw.push(i % 6 === 5 ? `et c’est pour cela que le règlement a changé en ${2000 + i}.` : `alors la question des sanctions revient souvent ligne ${i}`);
  fs.writeFileSync(PROJ + '/Entretien 02.txt', raw.join('\n'));
  fs.copyFileSync(CORPUS + '/Entretien riche (test).docx', PROJ + '/Confidentiel.docx');

  let { app, win, errs } = await launch();
  await win.click('#newNative'); await win.waitForSelector('#npGo'); await win.fill('#npName', 'Test 3.1'); await win.click('#npGo'); await win.waitForFunction(() => P && !document.documentElement.classList.contains('starting'));
  await win.waitForSelector('#idoit');
  const checked = await win.$$eval('[data-fi]', els => els.map(e => [e.parentElement.textContent.trim(), e.checked]));
  log(JSON.stringify(checked));
  assert(checked.some(([t, c]) => t.includes('Entretien 01.srt') && c) && checked.some(([t, c]) => t.includes('Entretien 01.txt') && !c), 'import : doublon Whisper (.txt à côté du .srt) décoché');
  await win.click('#idoit');
  await win.waitForFunction(() => P && P.documents.length >= 3, null, { timeout: 30000 }); await win.waitForTimeout(800);
  await win.evaluate(() => startTour(TOUR.length));
  const d1 = await win.evaluate(() => { const d = P.documents.find(x => x.name === 'Entretien 01'); return { t: d.text, spk: Object.keys(d.speakers), media: d.media?.name, tr: d.transcript, type: d.attrs.a_type }; });
  log(JSON.stringify(d1).slice(0, 400));
  assert(d1.spk.includes('Locuteur 1') && d1.spk.includes('Locuteur 2'), 'Whisper SRT : locuteurs reconnus (SPEAKER_00 → Locuteur 1)');
  assert(d1.media === 'Entretien 01.wav', 'Whisper : enregistrement de même nom associé automatiquement');
  assert(/\[00:00:15\]/.test(d1.t) && d1.t.split('\n').length === 6, 'Whisper : segments regroupés en tours de parole horodatés');
  const d2 = await win.evaluate(() => { const d = P.documents.find(x => x.name === 'Entretien 02'); return d.text.split('\n').length; });
  assert(d2 > 1 && d2 < 15, `Whisper TXT brut : 30 lignes regroupées en ${d2} paragraphes`);

  // attribution des tours de parole (Entretien 02) : alterner
  await win.evaluate(() => openDoc(P.documents.find(x => x.name === 'Entretien 02').id)); await win.waitForTimeout(300);
  await win.click('.ditem.on', { button: 'right' }); await win.waitForSelector('.ctxmenu');
  await win.screenshot({ path: SHOTS + '/01-ctx.png' });
  await win.click('.ctxmenu .ci:has-text("tours de parole")'); await win.waitForSelector('#asList');
  await win.click('#asAlt'); await win.waitForTimeout(100);
  await win.screenshot({ path: SHOTS + '/02-speakers.png' });
  await win.click('#asApply'); await win.waitForTimeout(400);
  const sp2 = await win.evaluate(() => { const d = docById(UI.docId); return { spk: d.speakers, first: d.text.slice(0, 40) }; });
  log(JSON.stringify(sp2));
  assert(sp2.spk['Enquêteur']?.role === 'enqueteur' && sp2.spk['Enquêté']?.role === 'enquete' && sp2.first.startsWith('Enquêteur : '), 'attribution des tours de parole : libellés écrits et rôles enregistrés');
  // renommer Locuteur 1 → Enquêteur dans Entretien 01
  await win.evaluate(() => { openDoc(P.documents.find(x => x.name === 'Entretien 01').id); assignSpeakers(docById(UI.docId)); });
  await win.waitForSelector('[data-lname="0"]'); await win.fill('[data-lname="0"]', 'Enquêteur'); await win.selectOption('[data-lrole="0"]', 'enqueteur'); await win.fill('[data-lname="1"]', 'M. Dupont'); await win.selectOption('[data-lrole="1"]', 'enquete');
  await win.click('#asApply'); await win.waitForTimeout(300);
  const ren = await win.evaluate(() => { const d = docById(UI.docId); return [Object.keys(d.speakers), d.text.split('\n')[1].slice(0, 30)]; });
  assert(ren[0].includes('M. Dupont') && !ren[0].includes('Locuteur 2') && ren[1].startsWith('M. Dupont : '), 'renommage des locuteurs dans tout le texte');
  // 3.8 : retirer un locuteur (fausse détection) sans toucher au texte, puis annuler
  await win.evaluate(() => { const d = docById(UI.docId); UI.insp = { type: 'doc', id: d.id }; renderInspector(); });
  await win.waitForSelector('#right [data-spkdel="M. Dupont"]', { state: 'attached' });
  const txt0 = await win.evaluate(() => docById(UI.docId).text);
  await win.evaluate(() => document.querySelector('#right [data-spkdel="M. Dupont"]').click()); await win.waitForTimeout(200);
  const del = await win.evaluate(() => { const d = docById(UI.docId); return { spk: Object.keys(d.speakers), turns: speakerTurns(d).filter(t => t?.label === 'M. Dupont').length, ign: d.spkIgnore, txt: d.text }; });
  await win.evaluate(() => { const d = docById(UI.docId); d.speakers = detectSpeakers(d, d.speakers); });
  const still = await win.evaluate(() => Object.keys(docById(UI.docId).speakers).includes('M. Dupont'));
  await win.evaluate(() => undo()); await win.waitForTimeout(200);
  const back = await win.evaluate(() => Object.keys(docById(UI.docId).speakers).includes('M. Dupont'));
  assert(!del.spk.includes('M. Dupont') && del.turns === 0 && del.ign.includes('M. Dupont') && del.txt === txt0 && !still && back, 'locuteur retiré (texte intact, ignoré à la redétection), annulable');

  // codage + édition de texte : recalage
  await win.evaluate(() => { const d = docById(UI.docId); const c = createCode('Censure'); const t = 'La censure est rarement prononcée.'; const s = d.text.indexOf(t); addRef(d.id, c.id, s, s + t.length); rerenderViewerKeep(); });
  await win.evaluate(() => { const d = docById(UI.docId); const i = 0; const p = paras(d)[i]; const txt = d.text.slice(p.start, p.end); replaceRangeMinimal(d, p.start, p.end, txt.replace('Bonjour', 'Bonjour Monsieur')); afterTextEdit(d); });
  const ra = await win.evaluate(() => { const r = P.refs[0]; return [refText(r), docById(r.docId).edited?.n, P.journal.slice(-1)[0].text]; });
  const n0 = 1;
  log(JSON.stringify(ra));
  // 3.8 : « Parent › Nom » dans la fenêtre de codage crée le code sous son parent
  await win.evaluate(() => { const d = docById(UI.docId); const p = paras(d)[2]; selectOffsets(p.start, p.end, d.id); const r = getSelection().getRangeAt(0).getBoundingClientRect(); openCodePopover({ docId: d.id, start: p.start, end: p.end, rect: r }); });
  await win.fill('#popq', 'Cens › Exclusion temporaire'); await win.waitForTimeout(200);
  const pn = await win.evaluate(() => { const el = document.querySelector('#poplist .pi.new[data-new]'); return el ? { name: el.dataset.new, parent: codeById(el.dataset.parent)?.name } : null; });
  await win.keyboard.press('Escape');
  assert(pn && pn.name === 'Exclusion temporaire' && pn.parent === 'Censure', 'fenêtre de codage : « Parent › Nom » crée le code sous son parent');
  assert(ra[0] === 'La censure est rarement prononcée.' && ra[1] === 2 && /Monsieur/.test(ra[2]), 'modification du texte : codage recalé, modification notée');
  // bornes : ± mot
  await win.evaluate(() => { UI.insp = { type: 'refs', ids: [P.refs[0].id] }; showInspector(); renderInspector(); }); await win.waitForTimeout(200);
  await win.click('[data-bd$="|e|1"]'); await win.waitForTimeout(150); await win.click('[data-bd$="|s|1"]'); await win.waitForTimeout(150);
  const b = await win.evaluate(() => refText(P.refs[0]));
  log(b); assert(b === 'censure est rarement prononcée. Le', 'étendre / rétrécir un codage d’un mot');
  assert(await win.locator('.hdl').count() === 2, 'poignées de glissement affichées sur le codage actif');
  await win.screenshot({ path: SHOTS + '/03-bounds.png' });
  // vue stable : défiler, modifier l'annotation, re-rendu complet
  await win.evaluate(() => { openDoc(P.documents.find(x => x.name === 'Confidentiel').id); }); await win.waitForTimeout(300);
  await win.evaluate(() => { P.settings.readSize = 22; P.settings.readWidth = 560; rerenderViewerKeep(); }); await win.waitForTimeout(200);
  await win.evaluate(() => { const sc = document.querySelector('#docscroll'); sc.scrollTop = sc.scrollHeight / 2; }); await win.waitForTimeout(200);
  const top0 = await win.evaluate(() => document.querySelector('#docscroll').scrollTop);
  await win.evaluate(() => { const d = docById(UI.docId); const c = createCode('Test vue'); const p = paras(d)[Math.floor(paras(d).length / 2)]; addRef(d.id, c.id, p.start, p.end); renderAll(); });
  await win.waitForTimeout(200);
  const top1 = await win.evaluate(() => document.querySelector('#docscroll').scrollTop);
  log('défilement', top0, top1); assert(Math.abs(top0 - top1) < 3, 'la vue ne saute pas lors d’un re-rendu complet');

  // ⌘F dans la source
  const menu = (top, label) => app.evaluate(({ Menu }, [t, l]) => Menu.getApplicationMenu().items.find(i => i.label === t).submenu.items.find(i => i.label === l).click(), [top, label]);
  await menu('Édition', 'Rechercher dans la source'); await win.waitForSelector('#findq'); await win.keyboard.type('censure'); await win.waitForTimeout(400);
  const fc = await win.textContent('#fcount'); log('recherche : ' + fc);
  assert(/\d+ \/ \d+/.test(fc), 'recherche dans la source ouverte (Ctrl/⌘F)');
  await win.screenshot({ path: SHOTS + '/04-find.png' });
  await win.keyboard.press('Escape');

  // statut traité
  await win.click('.ditem.on', { button: 'right' }); await win.click('.ctxmenu .ci:has-text("Marquer comme traitée")'); await win.waitForTimeout(1500);
  const onDisk = JSON.parse(fs.readFileSync(PROJ + '/projet-glose.json', 'utf8'));
  assert(onDisk.documents.find(d => d.name === 'Confidentiel').status === 'done' && await win.locator('.dst.done').count() === 1, 'statut « traitée » : coche verte et enregistrement');
  assert(onDisk.schema === 4, 'format de projet 4');

  // citer : presse-papiers riche
  await win.evaluate(() => { const d = docById(UI.docId); const i = d.marks.find(m => m.t === 'i'); const s = Math.max(0, i.s - 20), e = i.e + 10; selectOffsets(s, e, d.id); });
  await menu('Édition', 'Citer la sélection…'); await win.waitForSelector('#ctQ'); await win.click('#ctQ'); await win.waitForTimeout(300);
  const clip = await app.evaluate(async ({ clipboard }) => { const items = await clipboard.read(); const it = items.find(i => i.types.includes('text/html')); return { t: await clipboard.readText(), h: it ? await (await it.getType('text/html')).text() : '' }; });
  log(JSON.stringify(clip).slice(0, 300));
  assert(clip.t.startsWith('« ') && clip.t.endsWith(' »') && /<i>/.test(clip.h), 'citer : guillemets français et italique conservé dans le presse-papiers');
  await win.click('#ctN'); await win.waitForTimeout(200);
  const note = await app.evaluate(async ({ clipboard }) => clipboard.readText()); log('note : ' + note);
  assert(note.length > 3 && !note.includes('{'), 'citer : note de bas de page');
  await win.screenshot({ path: SHOTS + '/05-cite.png' });
  await win.evaluate(() => closeModal());

  // Claude : confidentialité + extension MCP
  await win.evaluate(() => { const d = P.documents.find(x => x.name === 'Entretien 02'); d.privacy = 'nocite'; const e = P.documents.find(x => x.name === 'Entretien 01'); const t = 'surtout depuis 2017'; const s = e.text.indexOf(t); P.restricted.push({ id: 'x_1', docId: e.id, start: s, end: s + t.length }); P.settings.pseudoTable = [{ from: 'Dupont', to: 'Durand' }]; touch(); });
  assert(!fs.existsSync(BR + '/contexte.json'), 'Claude désactivé par défaut : rien dans le dossier d’échange');
  await win.click('#aiBtn'); await win.click('.ctxmenu .ci:has-text("Activer Claude")'); await dlgOk(win); await win.waitForTimeout(1200);
  if (await win.$('#modal .mhead')) await win.evaluate(() => closeModal());
  const ctx = JSON.parse(fs.readFileSync(BR + '/contexte.json', 'utf8')); const all = JSON.stringify(ctx);
  assert(!ctx.sources.some(s => s.nom === 'Entretien 02') && ctx.sources_non_communiquees === 1, 'Claude : source « ne jamais citer » absente');
  assert(!all.includes('surtout depuis 2017') && all.includes('[passage non communiqué]'), 'Claude : passage non citable masqué');
  assert(!all.includes('Dupont') && all.includes('Durand'), 'Claude : pseudonymisation appliquée');
  const r = mcp([{ method: 'initialize', params: { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 't', version: '1' } } }, { method: 'tools/list' }, tool('glose_etat'), tool('glose_lire_source', { source: 'Entretien 01' }), tool('glose_proposer_codages', { propositions: [{ source: 'Entretien 01', paragraphe: 4, citation: 'Le rappel à l’ordre est bien plus courant', code: 'Rappel à l’ordre', justification: 'sanction la plus fréquente' }] })]);
  log(r[3].result.content[0].text.slice(0, 200).replace(/\n/g, ' ⏎ '));
  assert(r[1].result.tools.length === 17 && /Durand/.test(r[3].result.content[0].text) && !/2017/.test(r[3].result.content[0].text), 'extension MCP : lecture filtrée');
  await win.waitForFunction(() => AI.sugs.length === 1, null, { timeout: 10000 });
  await win.waitForFunction(() => P.journal.some(j => j.kind === 'claude' && /a lu « Entretien 01 »/.test(j.text)), null, { timeout: 10000 });
  assert(true, 'accès de Claude notés dans le journal');
  // une fenêtre ouverte entre-temps (vue sous Windows en CI) bloquerait le clic : on la nomme dans le journal, puis on la ferme
  const stray = await win.evaluate(() => document.querySelector('#modal .mhead') && document.getElementById('mTitle')?.textContent);
  if (stray) { log('fenêtre ouverte avant les suggestions : ' + stray); await win.evaluate(() => closeModal()); }
  await win.click('#aiBtn'); await win.click('.ctxmenu .ci:has-text("Suggestions")'); await win.waitForSelector('[data-sok]');
  await win.screenshot({ path: SHOTS + '/06-suggestions.png' });
  await win.click('[data-sok]'); await win.waitForTimeout(400);
  const acc = await win.evaluate(() => { const r = P.refs.find(x => x.by === 'claude'); return r ? [codeById(r.codeId).name, refText(r)] : null; });
  log(JSON.stringify(acc));
  assert(acc && acc[0] === 'Rappel à l’ordre' && acc[1] === 'Le rappel à l’ordre est bien plus courant', 'suggestion de Claude acceptée : nouveau code et passage localisé');
  assert(fs.readdirSync(BR + '/suggestions').length === 0, 'suggestion traitée retirée du dossier d’échange');
  // 3.3 : correspondances proposées par Claude
  const rc = mcp([tool('glose_proposer_correspondances', { propositions: [{ source_a: 'Entretien 01', paragraphe_a: 2, citation_a: 'Pouvez-vous me parler des sanctions disciplinaires ?', source_b: 'Entretien 01', paragraphe_b: 4, citation_b: 'Le rappel à l’ordre est bien plus courant', type: 'precise', justification: 'la réponse précise la question' }] }), tool('glose_proposer_correspondances', { propositions: [{ source_a: 'Entretien 02', citation_a: 'alors la question', source_b: 'Entretien 01', citation_b: 'Bonjour', type: 'confirme' }] })]);
  assert(/transmise/.test(rc[0].result.content[0].text), 'MCP : correspondance proposée');
  await win.waitForFunction(() => AI.sugs.some(s => s.type === 'correspondances'), null, { timeout: 10000 });
  await win.evaluate(() => closeModal()); await win.waitForTimeout(200);
  await win.click('#aiBtn'); await win.click('.ctxmenu .ci:has-text("Suggestions")'); await win.waitForSelector('.sug [data-sok]');
  await win.screenshot({ path: SHOTS + '/08-sug-corresp.png' });
  const dis = await win.$$eval('.sug [data-sok]', b => b.map(x => x.disabled)); log('relier désactivé : ' + JSON.stringify(dis));
  await win.click('.sug [data-sok]:not([disabled])'); await win.waitForTimeout(400);
  const xl = await win.evaluate(() => { const l = P.xlinks[0]; if (!l) return null; const e = P.xends.filter(x => x.linkId === l.id); return [l.type, l.by, e.map(x => docById(x.docId).text.slice(x.start, x.end))]; });
  log(JSON.stringify(xl));
  assert(xl && xl[0] === 'precise' && xl[1] === 'claude' && xl[2][1] === 'Le rappel à l’ordre est bien plus courant', 'correspondance de Claude acceptée et localisée');
  assert(dis.includes(true), 'correspondance vers une source non communiquée : impossible à accepter');
  await win.waitForTimeout(2500); let cx; for (let i = 0; i < 40; i++) { cx = mcp([tool('glose_correspondances')]); if (/précise/.test(cx[0].result.content[0].text)) break; await win.waitForTimeout(250); }   // machine lente : la vue transmise suit de près la modification log(cx[0].result.content[0].text.slice(0, 160).replace(/\n/g, ' ⏎ ')); assert(/précise/.test(cx[0].result.content[0].text), 'MCP : Claude lit les correspondances');
  await win.evaluate(() => closeModal?.());
  // des propositions attendent encore : Glose demande avant de les effacer
  await win.evaluate(() => { aiSetEnabled(false); }); await win.waitForSelector('#dlg [data-dok]'); await win.click('#dlg [data-dok]'); await win.waitForTimeout(600);
  const off = mcp([tool('glose_sources')]);
  assert(!fs.existsSync(BR + '/contexte.json') && off[0].result.isError && /désactivé/.test(off[0].result.content[0].text), 'interrupteur : Claude désactivé, plus aucun accès');

  // 3.3 : renommer, dossiers, fiche, comparer, table des pseudonymes
  await win.evaluate(() => { setView('code'); openDoc(P.documents.find(x => x.name === 'Confidentiel').id); }); await win.waitForTimeout(300);
  await win.dblclick('.ditem.on .dn'); await win.waitForSelector('#dlgIn'); await win.fill('#dlgIn', 'Entretien 03'); await win.click('#dlg [data-dok]'); await win.waitForTimeout(200);
  assert(await win.evaluate(() => P.documents.some(d => d.name === 'Entretien 03') && !P.documents.some(d => d.name === 'Confidentiel')), 'renommer une source (double-clic)');
  await win.click('[data-act="srcmenu"]'); await win.click('.ctxmenu .ci:has-text("Nouveau dossier")'); await win.waitForSelector('#dlgIn'); await win.fill('#dlgIn', 'Assemblée'); await win.click('#dlg [data-dok]'); await win.waitForTimeout(200);
  await win.evaluate(() => { const f = P.folders[0]; addDocToFolder(P.documents.find(d => d.name === 'Entretien 01').id, f.id); addDocToFolder(P.documents.find(d => d.name === 'Entretien 03').id, f.id); P.folders.push({ id: 'f_q', name: 'Questeurs', parentId: f.id, order: Date.now(), docIds: [] }); addDocToFolder(P.documents.find(d => d.name === 'Entretien 03').id, 'f_q'); renderLeft(); });
  await win.waitForTimeout(300);
  const tree = await win.$$eval('#left .fold .fn', e => e.map(x => x.textContent)); log(JSON.stringify(tree));
  assert(tree.includes('Assemblée') && tree.includes('Questeurs') && await win.evaluate(() => docsInFolder(P.folders[0].id, true).size === 2 && foldersOfDoc(P.documents.find(d => d.name === 'Entretien 03')).length === 2), 'dossiers : arborescence, une source dans plusieurs dossiers');
  await win.screenshot({ path: SHOTS + '/09-dossiers.png' });
  await win.evaluate(() => { UI.insp = { type: 'doc', id: P.documents.find(d => d.name === 'Entretien 03').id }; showInspector(); renderInspector(); document.querySelector('.isec.fiche')?.classList.remove('folded'); });
  await win.fill('[data-fiche="duree"]', '1 h 20'); await win.dispatchEvent('[data-fiche="duree"]', 'change'); await win.waitForTimeout(150);
  assert(await win.evaluate(() => P.documents.find(d => d.name === 'Entretien 03').fiche?.duree === '1 h 20'), 'fiche de l’entretien : durée enregistrée');
  await win.evaluate(() => { UI.ana.tab = 'cmp'; UI.ana.cmp.sub = 'links'; setView('ana'); renderAnalyses(); }); await win.waitForTimeout(300);
  assert(await win.$$eval('.xlrow', r => r.length) === 1, 'Comparer : la correspondance est listée');
  await win.screenshot({ path: SHOTS + '/10-comparer.png' });
  for (const s of ['table', 'prox', 'conv']) { await win.click(`[data-cmps="${s}"]`); await win.waitForTimeout(200); }
  await win.evaluate(() => { XP.cur = 'pseudo'; setView('export'); renderExport(); }); await win.waitForTimeout(200);
  await win.click('#xpseudo'); await dlgOk(win); await win.waitForTimeout(1200);
  const px = fs.readdirSync(ROOT).find(f => /pseudonymes.*\.xlsx$/.test(f)); log('table : ' + px);
  const py = px ? spawnSync(PY, ['-c', `import openpyxl,sys; wb=openpyxl.load_workbook(sys.argv[1]); print(wb.sheetnames, wb.worksheets[0]['A1'].value)`, ROOT + '/' + px], { env: { ...process.env, PYTHONIOENCODING: 'utf-8' } }).stdout.toString() : '';
  log(py.trim());
  assert(/CONFIDENTIEL/.test(px || '') && /Enquêtés/.test(py) && /CONFIDENTIEL/.test(py), 'table des enquêtés et pseudonymes (.xlsx) avec avertissement');

  // 3.4 : lecteur, mémos en marge, retour à la source, barres continues, recodage depuis une liste
  await win.evaluate(() => { setView('code'); openDoc(P.documents.find(x => x.name === 'Entretien 01').id); }); await win.waitForTimeout(500);
  assert(!(await win.$('#dstBtn')) && !!(await win.$('.mbar .mb-play')), '3.4 : lecteur en bas du texte, plus de coche dans l’en-tête');
  await win.click('.mb-full [data-mb="play"]'); await win.waitForTimeout(2500);
  const pl = await win.evaluate(() => { const m = MEDIA.get(UI.docId); return [m.currentTime, [...document.querySelectorAll('.mbar')].map(b => b.dataset.doc === UI.docId ? 'ok:' + b.querySelector('.mb-cur').textContent : 'autre')]; }); log(JSON.stringify(pl));
  assert(pl[0] > 0.1, '3.4 : lecture depuis la barre');
  await win.evaluate(() => MEDIA.get(UI.docId).pause());
  await win.evaluate(() => { P.settings.margin = 'stripes'; renderViewer(); }); // ces vérifications portent sur les bandes (les nouveaux projets affichent la glose)
  const mm = await win.evaluate(() => { const d = docById(UI.docId); const ps = paras(d); const a = createCode('Continu', null, true); addRef(d.id, a.id, ps[1].start, ps[2].end); newMemo('Mémo de test', [{ t: 'pos', id: d.id, start: ps[1].start, end: ps[1].end }]).text = 'Texte'; touch(); return a.id; });
  await win.waitForTimeout(500);
  const seg = await win.evaluate(id => [...document.querySelectorAll(`#doc .seg[data-stcode="${id}"]`)].map(g => (g.classList.contains('cu') ? 'u' : '') + (g.classList.contains('cd') ? 'd' : '')).join(','), mm);
  log('barres : ' + seg); assert(seg === 'd,u', '3.4 : un passage sur deux paragraphes garde une barre continue');
  await win.click('.mmchip'); await win.waitForSelector('#mmpop.on'); await win.click('#mmpop .mm-text'); await win.keyboard.press('End'); await win.keyboard.type(' modifié'); await win.waitForTimeout(700); await win.keyboard.press('Escape');
  assert(await win.evaluate(() => P.memos.some(m => m.text === 'Texte modifié')), '3.4 : mémo ouvert et modifié depuis la marge');
  await win.evaluate(() => { const r = P.refs.find(x => codeById(x.codeId)?.name === 'Continu'); UI.insp = { type: 'refs', ids: [r.id] }; showInspector(); renderInspector(); }); await win.waitForTimeout(200);
  const pt = await win.evaluate(() => { const s = [...document.querySelectorAll('#doc .ptext span[data-s]')].find(x => !x.className.includes('hl') && !x.className.includes('ts') && !x.className.includes('spk') && x.textContent.trim().length > 6); const r = s.getBoundingClientRect(); return [r.left + 4, r.top + r.height / 2]; });
  await win.mouse.click(pt[0], pt[1]); await win.waitForTimeout(300);
  assert(await win.evaluate(() => UI.insp?.type === 'doc' && !UI.activeRef && !document.querySelector('.hdl')), '3.4 : clic dans le texte → volet sur la source, poignées retirées');
  await win.evaluate(id => { setView('ana'); showList('Continu', P.refs.filter(r => r.codeId === id)); }, mm); await win.waitForTimeout(300);
  await win.hover('.plitem .ref'); await win.waitForTimeout(200);
  assert(await win.evaluate(() => { const it = document.querySelector('.plitem'), bar = it.querySelector('.placts').getBoundingClientRect(); return [...it.querySelectorAll('.ctxb')].every(b => { const r = b.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2; return document.elementFromPoint(x, y)?.closest('.ctxb') === b && (r.right <= bar.left || r.bottom <= bar.top || r.left >= bar.right || r.top >= bar.bottom); }); }), '3.4 : au survol, la barre de recodage laisse « ± contexte » et « citer » cliquables');
  await win.click('.plitem [data-pla="move"]'); await win.waitForSelector('.cpk'); await win.fill('.cpk-q', 'Recodé'); await win.keyboard.press('Enter'); await win.waitForTimeout(300);
  assert(await win.evaluate(() => P.refs.some(r => codeById(r.codeId)?.name === 'Recodé') && !P.refs.some(r => codeById(r.codeId)?.name === 'Continu') && !!document.querySelector('.plfrom')), '3.4 : passage déplacé vers un nouveau code depuis la liste');
  await win.evaluate(() => setView('code'));
  const many = await win.evaluate(async () => { const d = docById(UI.docId); const ps = paras(d); for (let k = 0; k < 18; k++) { const c = createCode('Nombreux ' + k, null, true); const p = ps[k % ps.length]; addRef(d.id, c.id, p.start, p.end, { noUndo: true }); } renderViewer(); await new Promise(r => setTimeout(r, 300)); document.querySelectorAll('#doc .para').forEach(p => fitStripes(p));
    return P.refs.filter(r => r.docId === d.id && !r.orphan).filter(r => !document.querySelector(`#doc .seg[data-s="${r.start}"][data-e="${r.end}"][data-stcode="${r.codeId}"]`)).length; });
  assert(many === 0, '3.4.1 : chaque passage a sa barre, même avec plus de quatorze codes');
  // 3.4.2 : saisir une date au clavier sans perdre le champ
  await win.evaluate(() => { UI.insp = { type: 'doc', id: UI.docId }; showInspector(); renderInspector(); }); await win.waitForTimeout(200);
  const dIn = await win.$('#right input[type="date"]');
  if (dIn) {
    await dIn.click({ position: { x: 12, y: 10 } }); for (const k of '12032024') { await win.keyboard.type(k); await win.waitForTimeout(40); }
    const still = await win.evaluate(() => document.activeElement?.type === 'date'); await win.keyboard.press('Tab'); await win.waitForTimeout(200);
    const dv = await win.evaluate(() => { const a = P.attributes.find(x => x.type === 'date'); return docById(UI.docId).attrs?.[a.id] || ''; }); log('date : ' + dv);
    assert(still && /^2024-/.test(dv), '3.4.2 : une date se saisit au clavier jusqu’au bout, puis s’enregistre');
  } else log('pas d’attribut date dans ce projet');
  assert(await win.evaluate(() => document.querySelectorAll('.gi').length > 5 && !document.querySelector('.ptext .gi')), '3.4.2 : icônes dessinées, texte des sources intact');


  // 3.5 : onglets repensés
  await win.evaluate(() => { UI.search.q = ''; UI.search.results = []; SR.order = 'texte'; setView('search'); renderSearch(); }); await win.waitForTimeout(200);
  await win.fill('#sq', 'e'); await win.press('#sq', 'Enter'); await win.waitForTimeout(300);
  const nHits = await win.evaluate(() => UI.search.results.length);
  if (nHits) {
    await win.evaluate(() => { UI.search.results.forEach(r => r.on = false); renderSearch(); });
    await win.focus('.hit2'); await win.keyboard.press('ArrowDown'); await win.keyboard.press(' '); await win.waitForTimeout(150);
    const k = await win.evaluate(() => UI.search.results.filter(r => r.on).length);
    await win.check('[data-sdocall] >> nth=0'); await win.waitForTimeout(200);
    const k2 = await win.evaluate(() => { const d = UI.search.results[0].docId; return UI.search.results.filter(r => r.docId === d).every(r => r.on); });
    assert(k === 1 && k2 && await win.evaluate(() => /^Coder \d+/.test(document.querySelector('#sgo').textContent)), '3.5 recherche : clavier (↓ Espace), cocher une source entière, bouton « Coder n »');
  }
  await win.evaluate(() => { if (!P.cases.items.length) { const t = ensureCaseType('Personne'); t.attrs.push({ id: 'a_' + uid(), name: 'Rôle', type: 'text', options: [] }); for (const n of ['Alma', 'Basile', 'Céleste']) P.cases.items.push({ id: 'k_' + uid(), typeId: t.id, name: n, attrs: {} }); UI.caseType = t.id; touch(); } setView('cases'); }); await win.waitForTimeout(200);
  if (await win.$('.cases2t')) {
    await win.click('.cases2t th[data-csort="name"]'); await win.waitForTimeout(150);
    const desc = await win.evaluate(() => { const n = [...document.querySelectorAll('.cases2t td.nm input')].map(i => i.value); return n.length < 2 || n.every((v, i) => !i || collator.compare(n[i - 1], v) >= 0); });
    const t = await win.evaluate(() => caseTypeById(UI.caseType)); const aid = t.attrs[0]?.id;
    await win.check('#cAll'); await win.waitForTimeout(150);
    if (aid) { await win.selectOption('#cbAttr', aid); await win.fill('#cbVal', 'Valeur-lot'); await win.click('#cbSet'); await win.waitForTimeout(200); }
    const all = await win.evaluate(aid => P.cases.items.filter(k => k.typeId === UI.caseType).every(k => !aid || k.attrs?.[aid] === 'Valeur-lot'), aid);
    await win.evaluate(() => undo()); await win.waitForTimeout(150);
    assert(desc && all, '3.5 cas : tri par colonne, modification en lot');
    await win.evaluate(() => { CS.sel.clear(); renderCases(); });
    await win.click('.cases2t tbody tr td.num >> nth=0'); await win.waitForTimeout(200);
    assert(await win.evaluate(() => UI.insp?.type === 'case' && !document.body.classList.contains('noinsp')), '3.5 cas : le détail s’ouvre à droite au clic');
    await win.click('#right .inspx'); await win.waitForTimeout(150);
    assert(await win.evaluate(() => document.body.classList.contains('noinsp')), '3.5 : le volet de droite se ferme');
  }
  await win.evaluate(() => { UI.insp = null; setView('export'); }); await win.waitForTimeout(150);
  assert(await win.evaluate(() => document.body.classList.contains('noinsp')), '3.5 : volet de droite absent quand il n’a rien à montrer');
  const lb = await win.evaluate(() => document.body.classList.contains('noleft')); await win.keyboard.press(process.platform === 'darwin' ? 'Meta+Backslash' : 'Control+Backslash'); await win.waitForTimeout(150);
  assert(lb !== await win.evaluate(() => document.body.classList.contains('noleft')), '3.5 : colonne de gauche repliable (⌘\\)');
  await win.evaluate(() => { UI.method.tab = 'codebook'; setView('method'); renderMethod(); }); await win.waitForTimeout(200);
  const cbOk = await win.evaluate(() => { const t = document.querySelector('.cbdoc textarea[data-cb$="|memo"]'); if (!t) return false; t.value = 'Définition 3.5'; t.dispatchEvent(new Event('input')); return true; }); await win.waitForTimeout(600);
  assert(cbOk && await win.evaluate(() => P.codes.some(c => c.memo === 'Définition 3.5')), '3.5 livre de codes : édition en place');
  await win.evaluate(() => { UI.method.tab = 'journal'; renderMethod(); }); await win.waitForTimeout(150);
  await win.fill('#jNote', 'Note 3.5 très singulière'); await win.keyboard.press(process.platform === 'darwin' ? 'Meta+Enter' : 'Control+Enter'); await win.waitForTimeout(200);
  await win.click('[data-jf="note"]'); await win.waitForTimeout(150); await win.fill('#jq', 'singulière'); await win.waitForTimeout(450);
  assert(await win.evaluate(() => document.querySelectorAll('.jent2').length === 1 && /singulière/.test(document.querySelector('.jent2').textContent)), '3.5 journal : ajout au clavier, filtres et recherche');
  await win.evaluate(() => { UI.method.tab = 'codebook'; }); await win.screenshot({ path: SHOTS + '/35-journal.png' });


  // 3.6 : fenêtre de réglages
  await win.evaluate(() => showSettings('general')); await win.waitForSelector('.mbox.settings .stnav');
  const nTabs = await win.$$eval('.stnav button', b => b.length);
  await win.click('#stTheme [data-v="dark"]'); await win.waitForTimeout(150);
  const dark = await win.evaluate(() => localStorage.getItem('glose:theme') === 'dark' && document.documentElement.classList.contains('dark'));
  await win.click('#stTheme [data-v="auto"]');
  // contraste augmenté : désactivé par défaut, s'active et se retire depuis les réglages
  const hcOff = await win.evaluate(() => !document.documentElement.classList.contains('hc') && document.querySelector('#stContrast [data-v="normal"]').classList.contains('on'));
  await win.click('#stContrast [data-v="high"]'); await win.waitForTimeout(150);
  const hcOn = await win.evaluate(() => prefs().contrast === 'high' && document.documentElement.classList.contains('hc') && getComputedStyle(document.documentElement).getPropertyValue('--mute').trim() === '#46423c');
  await win.click('#stContrast [data-v="normal"]'); await win.waitForTimeout(150);
  const hc = hcOff && hcOn && !(await win.evaluate(() => document.documentElement.classList.contains('hc')));
  await win.click('.stnav [data-st="lecture"]'); await win.waitForSelector('#stSize', { state: 'attached' });
  await win.evaluate(() => { const r = document.querySelector('#stSize'); r.value = 18; r.dispatchEvent(new Event('input')); });
  const size = await win.evaluate(() => P.settings.readSize === 18 && prefs().readSize === 18 && document.querySelector('#stPrev').style.fontSize === '18px');
  await win.click('.stnav [data-st="projet"]'); await win.waitForSelector('#stBk', { state: 'attached' });
  await win.screenshot({ path: SHOTS + '/36-reglages.png' });
  await win.evaluate(() => { const r = P.settings; r.readSize = 16.5; savePref('readSize', 16.5); closeModal(); });
  assert(nTabs === (await win.evaluate(() => trPont ? 7 : 6)) && dark && size, 'réglages : ses rubriques (« Transcription » seulement avec le moteur), thème, taille du texte avec aperçu');
  assert(hc, 'réglages : contraste augmenté désactivé par défaut, activable puis retiré');

  // fermer pendant un enregistrement automatique : le dernier changement est écrit aussi, sans fausse alerte
  const fermeture = await win.evaluate(async () => {
    SAVE.dirty = true; const p1 = save(); await Promise.resolve(); const enCours = SAVE.saving; P.descriptionEssai = 'dernier mot'; const ok = await save(true); await p1; return { enCours, ok }; });
  const ecrit = JSON.parse(fs.readFileSync(PROJ + '/projet-glose.json', 'utf8')).descriptionEssai;
  assert(fermeture.enCours && fermeture.ok && ecrit === 'dernier mot', 'fermer pendant un enregistrement : rien n’est perdu, pas de fausse alerte');
  await win.evaluate(() => { delete P.descriptionEssai; });
  // garde de version
  mk(ROOT + '/futur'); fs.writeFileSync(ROOT + '/futur/projet-glose.json', JSON.stringify({ app: 'glose', schema: 99, id: 'zz', name: 'Futur', documents: [], codes: [], refs: [] }));
  await win.evaluate(() => closeProject()); await win.waitForTimeout(400);
  await app.evaluate((_e, p) => { global.__next.push(p); }, ROOT + '/futur');
  await win.click('#openNative'); await win.waitForSelector('#dlg h2'); const vt = await win.textContent('#dlg h2'); await win.click('#dlg [data-dok]');
  assert(/trop ancienne/.test(vt) && await win.evaluate(() => !P), 'garde de version : projet d’une version plus récente refusé');
  // suppression du projet (Glose seulement)
  await win.click('.recent >> nth=0', { button: 'right' }); await win.click('.ctxmenu .ci:has-text("Supprimer le projet")');
  await win.waitForSelector('#delGo'); await win.screenshot({ path: SHOTS + '/07-delete.png' }); await win.click('#delGo'); await win.waitForTimeout(800);
  const left = fs.readdirSync(PROJ); log(JSON.stringify(left));
  assert(!left.includes('projet-glose.json') && left.includes('projet-glose.json.corbeille') && left.includes('Confidentiel.docx') && left.includes('Entretien 01.wav'), 'suppression du projet : fichiers Glose à la Corbeille, sources conservées');
  assert(await win.evaluate(() => !recentList().some(r => r.path.endsWith('/proj'))), 'projet supprimé retiré des récents');
  log('erreurs JS : ' + JSON.stringify(errs));
  assert(errs.length === 0, 'aucune erreur JavaScript');
  await app.close();
})().catch(e => { console.error(e); process.exitCode = 1; }).finally(() => setTimeout(() => process.exit(), 500));
