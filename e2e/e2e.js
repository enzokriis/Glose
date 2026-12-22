// Tests de bout en bout de l'application Electron (Linux sous xvfb ou macOS)
const { _electron: electron } = require('playwright');
const fs = require('fs'), path = require('path'), { execSync, spawnSync } = require('child_process');
const WIN = process.platform === 'win32', TMP = WIN ? require('os').tmpdir().replace(/\\/g, '/') : '/tmp', PY = WIN ? 'python' : 'python3';
const rm = (...p) => p.forEach(x => fs.rmSync(x, { recursive: true, force: true })), mk = (...p) => p.forEach(x => fs.mkdirSync(x, { recursive: true }));
const APP = process.env.GLOSE_APP || '/home/claude/glose-app', CORPUS = process.env.GLOSE_CORPUS || '/home/claude/qda/testcorpus', EXT = process.env.GLOSE_EXT || '/home/claude/glose-ext/server/index.js', ELECTRON = require(require.resolve('electron', { paths: [APP] })), ROOT = TMP + '/gt', PROJ = ROOT + '/proj', OUT = ROOT + '/exports', SHOTS = process.env.GLOSE_SHOTS || '/home/claude/etest/shots';
const log = (...a) => console.log('•', ...a);
const assert = (c, m) => { if (!c) { console.log('✗ ÉCHEC :', m); process.exitCode = 1; } else console.log('✓', m); };
async function launch(userData) {
  const app = await electron.launch({ timeout: 90000, executablePath: ELECTRON, args: [APP, '--no-sandbox', `--user-data-dir=${userData}`], env: { ...process.env, ELECTRON_DISABLE_SECURITY_WARNINGS: '1' } });
  console.log('• lancement'); const win = await app.firstWindow({ timeout: 60000 }); win.setDefaultTimeout(60000); console.log('• fenêtre ouverte'); await win.waitForLoadState('domcontentloaded'); await win.evaluate(() => { localStorage.setItem('glose:prefs', JSON.stringify({ updates: false })); localStorage.setItem('glose:ia', 'off'); }); const errs = [];
  win.on('pageerror', e => errs.push(String(e))); win.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  await win.setViewportSize({ width: 1440, height: 900 }).catch(() => { });
  await app.evaluate(({ dialog }, o) => {
    global.__next = []; dialog.showOpenDialog = async () => ({ canceled: false, filePaths: [global.__next.shift() || o.proj] });
    dialog.showSaveDialog = async (w, opts) => ({ canceled: false, filePath: o.out + '/' + String((opts || w).defaultPath).split(/[\\/]/).pop() });
    dialog.showMessageBox = async () => ({ response: 0 });
  }, { proj: PROJ, out: OUT });
  await win.waitForTimeout(800);
  return { app, win, errs };
}
const dlgOk = async win => { await win.waitForSelector('#dlg [data-dok], #dlg [data-dc]', { timeout: 8000 }); await win.click('#dlg [data-dok], #dlg [data-dc]'); };
(async () => {
  rm(ROOT, SHOTS); mk(PROJ, OUT, SHOTS); for (const f of fs.readdirSync(CORPUS)) if (/\.(docx|pdf|md)$/.test(f)) fs.copyFileSync(path.join(CORPUS, f), PROJ + '/' + f);
  const UD = ROOT + '/userdata';
  let { app, win, errs } = await launch(UD);
  await win.screenshot({ path: SHOTS + '/00-start.png' });
  // nouveau projet
  await win.click('#newNative'); await win.waitForSelector('#npGo'); await win.fill('#npName', 'Thèse — test'); await win.click('#npGo'); await win.waitForFunction(() => P && !document.documentElement.classList.contains('starting'));
  await win.waitForSelector('#idoit'); await win.click('#idoit');
  await dlgOk(win); // OCR du PDF scanné
  await win.waitForFunction(() => P && P.documents.length >= 5, null, { timeout: 120000 });
  await win.waitForTimeout(1500);
  // un deuxième import dans la même session (4.2.0 à 4.2.3 : il ne faisait rien, sans message)
  const nAvant = await win.evaluate(() => P.documents.length); fs.writeFileSync(ROOT + '/deuxieme import.txt', 'Un deuxième import.');
  await win.evaluate(() => { if (document.getElementById('modal').style.display === 'flex') closeModal(); return importDialog(); }); await win.setInputFiles('#ifiles', ROOT + '/deuxieme import.txt'); await win.waitForTimeout(1500);
  assert(await win.evaluate(n => P.documents.length === n + 1 && P.documents.at(-1).name === 'deuxieme import', nAvant), 'deuxième import dans la même session');
  await win.evaluate(() => { P.documents.pop(); UI.docId = P.documents.at(-1).id; UI.insp = { type: 'doc', id: UI.docId }; touch(); renderAll(); });
  await win.evaluate(() => startTour(TOUR.length));
  const docs = await win.evaluate(() => P.documents.map(d => ({ n: d.name, k: d.kind, ocr: !!d.ocr, t: d.text.slice(0, 80) })));
  log(JSON.stringify(docs));
  const scan = docs.find(d => d.n.includes('scannées'));
  assert(scan && scan.ocr && /censure|Cachin|président/i.test(await win.evaluate(() => P.documents.find(d => d.name.includes('scannées')).text)), 'OCR du PDF scanné : texte reconnu');
  assert(fs.existsSync(PROJ + '/projet-glose.json'), 'fichier projet écrit sur le disque');
  assert(fs.existsSync(PROJ + '/.glose-verrou.json'), 'verrou de dossier présent pendant le travail');
  // barre du haut : l'indicateur d'enregistrement ne doit jamais être coupé net (« Enregistré · 00:0 »)
  for (const w of [1380, 1440]) {
    await win.setViewportSize({ width: w, height: 900 }).catch(() => { }); await win.waitForTimeout(150);
    const st = await win.evaluate(() => { setStatus('Enregistré · 00:05', 'ok'); const s = $('#status'); return { cw: s.clientWidth, sw: s.scrollWidth, iw: innerWidth }; });
    assert(st.sw <= st.cw, `indicateur « Enregistré · heure » entier à ${st.iw} px de large (${st.cw}/${st.sw})`);
  }
  await win.setViewportSize({ width: 1440, height: 900 }).catch(() => { });
  assert(fs.readdirSync(PROJ + '/sauvegardes-glose').length >= 1, 'sauvegarde horodatée créée');
  // codage clavier : favoris et R
  await win.evaluate(() => { const d = P.documents.find(x => x.name.includes('riche')); openDoc(d.id); });
  await win.waitForTimeout(300);
  await win.evaluate(() => { const c1 = createCode('Procédure'); c1.fav = true; c1.favOrder = 1; const c2 = createCode('Bureau'); c2.fav = true; c2.favOrder = 2; renderLeft(); });
  const sel = async (t, partial) => win.evaluate(([t, partial]) => { const d = docById(UI.docId); let s = d.text.indexOf(t); let e = s + t.length; if (partial) { s += 5; e -= 2; } selectOffsets(s, e, d.id); }, [t, partial]);
  await sel('La censure est rarement prononcée', true); await win.keyboard.press('1'); await win.waitForTimeout(200);
  await sel('Ensuite le Bureau statue.'); await win.keyboard.press('2'); await win.waitForTimeout(200);
  await sel('C’est une étape essentielle.'); await win.keyboard.press('r'); await win.waitForTimeout(200);
  const refs = await win.evaluate(() => P.refs.map(r => codeById(r.codeId).name + ' = ' + refText(r)));
  log(refs.join(' | '));
  assert(refs.some(r => r === 'Procédure = censure est rarement prononcée'), 'touche 1 + ajustement au mot entier (sélection « nsure … prononc » → « censure … prononcée »)');
  assert(refs.some(r => r.startsWith('Bureau = C’est une étape')), 'touche R répète le dernier code');
  // popover + glisser vers un code
  await sel('Le rappel à l’ordre est plus courant.'); await win.evaluate(() => document.querySelector('#doc').dispatchEvent(new MouseEvent('mouseup', { bubbles: true })));
  await win.waitForSelector('#pop', { state: 'visible' }); await win.keyboard.type('Sanctions courantes'); await win.keyboard.press('Enter'); await win.waitForTimeout(300);
  assert(await win.evaluate(() => P.codes.some(c => c.name === 'Sanctions courantes')), 'création de code depuis la fenêtre de codage');
  // clic droit dans le coin : le menu reste entier dans la fenêtre, mesuré une fois son animation d'ouverture finie ; trop haut, il défile
  const coin = await win.evaluate(async () => {
    docMenu(P.documents[0], innerWidth - 4, innerHeight - 4); const m = $('#ctxmenu'), pause = () => new Promise(r => setTimeout(r, 250)); await pause();
    const r = m.getBoundingClientRect(), o = { bas: innerHeight - r.bottom, droite: innerWidth - r.right };
    for (let i = 0; i < 60; i++) m.appendChild($('.ci', m).cloneNode(true)); placeCtx(m); await pause();
    const l = m.getBoundingClientRect(); o.haut2 = l.top; o.bas2 = innerHeight - l.bottom; o.defile = m.scrollHeight > m.clientHeight; closeCtx(); return o; });
  assert(coin.bas >= 5 && coin.droite >= 5, 'menu du clic droit entier dans la fenêtre ' + JSON.stringify(coin));
  assert(coin.haut2 >= 5 && coin.bas2 >= 5 && coin.defile, 'menu plus haut que la fenêtre : il défile ' + JSON.stringify(coin));
  // fenêtre à sa plus petite largeur : les onglets ne passent pas sur les flèches, même avec un état long et des suggestions de Claude
  const taille = await win.evaluate(() => ({ width: innerWidth, height: innerHeight }));
  await win.setViewportSize({ width: 1000, height: 700 }); await win.waitForFunction(() => innerWidth <= 1000, null, { timeout: 5000 }).catch(() => { });
  const barre = await win.evaluate(() => { const st = $('#status'), h = st.innerHTML, c = st.className, a = $('#aiBtn'), ah = a?.innerHTML, ad = a?.style.display; if (a) { a.style.display = ''; a.innerHTML = '<span class="aidot"></span>Claude <b>12</b>'; }
    const o = ['Enregistré · 13:30', 'Modifications…', 'Non enregistré — cliquer ici'].map(t => { setStatus(t); return Math.round($('#nav').getBoundingClientRect().left - $('.navbtns').getBoundingClientRect().right); }); const fin = innerWidth - $('.hright').lastElementChild.getBoundingClientRect().right;
    const nom = ['code', 'search', 'ana', 'cases', 'method', 'export'].map(v => { setView(v); return Math.round($('#pname').getBoundingClientRect().width); }); setView('code');
    st.innerHTML = h; st.className = c; if (a) { a.innerHTML = ah; a.style.display = ad; } return { l: innerWidth, o, fin, nom }; });
  assert(barre.l <= 1000 && barre.o.every(x => x >= 16) && barre.fin >= 0, 'fenêtre étroite : au moins 16 px entre les flèches et les onglets ' + JSON.stringify(barre));
  assert(barre.nom.every(x => x === 0 || x >= 40), 'fenêtre étroite : nom du projet lisible ou absent, dans chaque vue ' + JSON.stringify(barre.nom));
  await win.setViewportSize(taille); await win.waitForTimeout(300);
  // près du bas de l'écran, la fenêtre de codage s'ouvre au-dessus de la sélection, et y reste en tapant
  const low = await win.evaluate(async () => { const mg = P.settings.margin; P.settings.margin = 'stripes'; renderAll(); const d = docById(UI.docId); const vh = innerHeight, vw = innerWidth; const rect = { left: vw - 160, right: vw - 40, top: vh - 34, bottom: vh - 16, width: 120, height: 18 };
    openCodePopover({ docId: d.id, start: 0, end: 10, rect }); await new Promise(r => setTimeout(r, 200)); const a = $('#pop').getBoundingClientRect();
    $('#popq').value = 'z'; $('#popq').dispatchEvent(new Event('input')); await new Promise(r => setTimeout(r, 200)); const b = $('#pop').getBoundingClientRect(); closePop();
    const hi = { left: 300, right: 400, top: 120, bottom: 138, width: 100, height: 18 }; openCodePopover({ docId: d.id, start: 0, end: 10, rect: hi }); await new Promise(r => setTimeout(r, 200)); const c = $('#pop').getBoundingClientRect(); closePop();
    // fenêtre large et codes en marge : elle se pose dans la marge, sans couvrir le texte
    P.settings.margin = 'labels'; renderAll(); let enMarge = null; if (vw >= 1200) { const t = $('.para .ptext').getBoundingClientRect(); openCodePopover({ docId: d.id, start: 0, end: 10, rect: new DOMRect(t.left, 300, 100, 18) }); await new Promise(r => setTimeout(r, 200)); const m = $('#pop').getBoundingClientRect(); closePop(); enMarge = m.left >= t.right && m.right <= vw && m.top >= 0 && m.bottom <= vh; }
    P.settings.margin = mg; renderAll(); return { enMarge, vh, vw, a: [a.left, a.top, a.right, a.bottom], b: [b.top, b.bottom], c: [c.top], selTop: rect.top, hiBottom: hi.bottom }; });
  log('fenêtre de codage en bas : ' + JSON.stringify(low));
  assert(low.enMarge !== false, 'fenêtre de codage : dans la marge quand la fenêtre est large, à côté du texte');
  assert(low.a[3] <= low.selTop && low.a[1] >= 0 && low.a[2] <= low.vw && low.b[1] <= low.selTop && low.b[0] >= 0 && low.c[0] >= low.hiBottom, 'fenêtre de codage : au-dessus de la sélection près du bas de l’écran (même en tapant), en dessous sinon, toujours dans l’écran');
  await win.screenshot({ path: SHOTS + '/10-code.png' });
  // média
  await win.setInputFiles('#docMedia', CORPUS + '/audio.wav'); await win.waitForTimeout(1500);
  assert(fs.existsSync(PROJ + '/medias-glose') && fs.readdirSync(PROJ + '/medias-glose').length === 1, 'média copié dans le dossier du projet');
  await win.waitForSelector('.mbar', { timeout: 5000 }); await win.click('span.ts >> nth=1'); await win.waitForTimeout(500);
  assert(await win.evaluate(() => [...MEDIA.values()].some(m => m.currentTime > 0)), 'lecture du média depuis un horodatage');
  // vue double
  await win.evaluate(() => { UI.docId2 = P.documents.find(d => d.name.includes('Séance AN')).id; renderAll(); }); await win.waitForTimeout(300);
  await win.screenshot({ path: SHOTS + '/11-split.png' });
  assert(await win.evaluate(() => document.querySelectorAll('article.docview').length === 2), 'vue côte à côte');
  await win.evaluate(() => { UI.docId2 = null; renderAll(); });
  // position de lecture : texte et média retenus par source (vérifiés à la réouverture plus bas)
  const wav = (() => { const sr = 8000, n = sr * 30, b = Buffer.alloc(44 + n * 2); b.write('RIFF', 0); b.writeUInt32LE(36 + n * 2, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(sr, 24); b.writeUInt32LE(sr * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(n * 2, 40); const f = ROOT + '/entretien-30s.wav'; fs.writeFileSync(f, b); return f; })();
  const lpBig = async on => { await win.setViewportSize({ width: 1440, height: on ? 560 : 900 }).catch(() => { }); await win.evaluate(on => { if (on) { UI._rs = P.settings.readSize; P.settings.readSize = 34; } else if (UI._rs) P.settings.readSize = UI._rs; if (UI.view === 'code') renderViewer(); }, on); await win.waitForTimeout(300); };
  await lpBig(true);   // corpus de test court : gros caractères et fenêtre basse pour avoir de quoi défiler
  const lpName = await win.evaluate(() => { const d = P.documents.filter(x => !x.media).sort((a, b) => b.text.length - a.text.length)[0]; openDoc(d.id); return d.name; }); await win.waitForTimeout(400);
  await win.setInputFiles('#docMedia', wav); await win.waitForSelector('.mbar', { timeout: 5000 }); await win.waitForTimeout(800);
  const lp = await win.evaluate(async () => { const pause = ms => new Promise(r => setTimeout(r, ms)); const m = await mediaEl(docById(UI.docId)); m.currentTime = 17; await pause(500);
    const sc = $('#docscroll'); sc.scrollTop = sc.scrollHeight * 0.6; await pause(800); return { doc: UI.docId, i: viewAnchor(sc).i, t: m.currentTime, scrollable: sc.scrollHeight > sc.clientHeight * 1.5 }; });
  log('position de lecture notée : ' + JSON.stringify(lp));
  assert(lp.scrollable && lp.i > 3, 'source assez longue pour tester la position de lecture');
  await win.evaluate(() => { openDoc(P.documents.find(x => x.id !== UI.docId).id); }); await win.waitForTimeout(300);
  await win.evaluate(id => openDoc(id), lp.doc); await win.waitForTimeout(400);
  assert(Math.abs(await win.evaluate(() => viewAnchor($('#docscroll')).i) - lp.i) <= 1, 'position du texte retrouvée en revenant à une source dans la même séance');
  await lpBig(false);
  // cas : import xlsx + resynchro
  fs.copyFileSync(path.join(CORPUS, 'sanctions.xlsx'), ROOT + '/sanctions.xlsx');
  await win.evaluate(() => setView('cases')); await win.setInputFiles('#caseImport', ROOT + '/sanctions.xlsx'); await win.waitForSelector('#ciGo'); await win.click('#ciGo'); await win.waitForTimeout(500);
  const n1 = await win.evaluate(() => P.cases.items.length);
  execSync(`${PY} -c "import openpyxl,datetime;wb=openpyxl.load_workbook('${ROOT}/sanctions.xlsx');ws=wb.active;ws.append(['M. Cachin',datetime.date(1923,6,14),'PCF','Censure','Gauche']);ws.append(['Vaillant Couturier',datetime.date(1923,3,12),'PCF','Censure','Gauche']);wb.save('${ROOT}/sanctions.xlsx')"`);
  await win.click('.cmore summary'); await win.click('#caseResync'); await win.waitForTimeout(600);
  const n2 = await win.evaluate(() => P.cases.items.length);
  assert(n2 === n1 + 2, `resynchronisation du tableau de cas (${n1} → ${n2})`);
  await win.click('.cmore summary'); await win.click('#caseDups'); await win.waitForTimeout(300); const dups = await win.$$eval('[data-dm]', b => b.length);
  assert(dups >= 2, 'détection des doublons probables');
  await win.click('[data-dm] >> nth=0'); await win.waitForTimeout(200); await win.keyboard.press('Escape');
  assert(await win.evaluate(() => P.cases.items.length) === n2 - 1, 'fusion de cas');
  await win.screenshot({ path: SHOTS + '/20-cases.png' });
  // analyses + figures
  await win.evaluate(() => { localStorage.removeItem('glose:anaLast'); UI.ana.tab = 'home'; setView('ana'); }); await win.waitForTimeout(300);
  assert(await win.$$eval('.acard[data-atab]', b => b.length) === 8, 'accueil des analyses : 8 outils en cartes');
  await win.click('.acard[data-atab="matrix"]'); await win.waitForTimeout(300);
  await win.selectOption('#qpct', 'row'); await win.waitForTimeout(200);
  await win.click('[data-fig="svg"]'); await win.waitForTimeout(500); await win.click('[data-fig="png"]');
  const outs = () => fs.readdirSync(OUT);
  // le PNG est rendu puis enregistré de façon asynchrone : sur un runner macOS chargé, cela dépasse parfois 1,5 s
  for (let i = 0; i < 40 && !(outs().some(f => f.endsWith('.svg')) && outs().some(f => f.endsWith('.png'))); i++) await win.waitForTimeout(250);
  assert(outs().some(f => f.endsWith('.svg')) && outs().some(f => f.endsWith('.png')), 'figures SVG et PNG exportées');
  await win.click('td[data-cell]:not(.z) >> nth=0'); await win.waitForTimeout(300);
  assert(await win.evaluate(() => UI.insp?.type === 'list'), 'passages d’une case affichés dans l’inspecteur');
  await win.screenshot({ path: SHOTS + '/30-matrix.png' });
  // navigation retour
  await win.click('#right .ref >> nth=0'); await win.waitForTimeout(300);
  assert(await win.evaluate(() => UI.view === 'code'), 'ouverture du passage dans sa source');
  await win.evaluate(() => navBack()); await win.waitForTimeout(300);
  assert(await win.evaluate(() => UI.view === 'ana'), 'bouton Retour revient à l’analyse');
  // livre de codes : versions
  await win.evaluate(() => { setView('method'); }); await win.waitForTimeout(200);
  await win.click('#snapNew'); await dlgOk(win); await win.waitForTimeout(200);
  await win.evaluate(() => { const c = P.codes.find(x => x.name === 'Bureau'); c.name = 'Bureau de l’Assemblée'; c.memo = 'Organe collégial.'; createCode('Nouveau thème'); touch(); renderMethod(); });
  await win.click('#snapCmp'); await win.waitForTimeout(300);
  const diffTxt = await win.$eval('.diffgrid', e => e.textContent);
  assert(/Nouveau thème/.test(diffTxt) && /Bureau de l’Assemblée/.test(diffTxt), 'comparaison des versions du livre de codes');
  await win.screenshot({ path: SHOTS + '/40-diff.png' }); await win.keyboard.press('Escape');
  // exports
  await win.evaluate(() => { XP.cur = null; setView('export'); }); await win.waitForTimeout(200);
  assert(await win.$$eval('.xcard[data-xp]', b => b.length) === 6, 'galerie des exports');
  await win.click('.xcard[data-xp="quotes"]'); await win.waitForTimeout(200);
  for (const id of ['#xdocx', '#xmd']) { await win.click(id); await win.waitForTimeout(900); }
  await win.click('.toolsw [data-xp="report"]'); await win.waitForTimeout(200); await win.click('#xrep'); await win.waitForTimeout(900);
  await win.click('.toolsw [data-xp="data"]'); await win.waitForTimeout(200);
  for (const id of ['#xqdpx', '#xcsv']) { await win.click(id); await win.waitForTimeout(900); }
  log('exports : ' + outs().join(', '));
  assert(outs().some(f => f.endsWith('.docx')) && outs().some(f => f.endsWith('.html')) && outs().some(f => f.endsWith('.qdpx')) && outs().some(f => f.endsWith('.csv')), 'exports Word, Markdown, rapport HTML, REFI-QDA, CSV via la fenêtre d’enregistrement');
  const md = fs.readFileSync(path.join(OUT, outs().find(f => f.startsWith('Citations') && f.endsWith('.md'))), 'utf8');
  assert(/\*\*rarement\*\*/.test(md), 'mise en forme (gras) conservée dans les citations Markdown');
  await win.screenshot({ path: SHOTS + '/50-export.png' });
  // fermeture propre : une modification non encore écrite doit être enregistrée
  await win.evaluate(() => { P.name = 'Thèse — test (fermeture)'; touch(); });
  await app.close();
  const saved = JSON.parse(fs.readFileSync(PROJ + '/projet-glose.json', 'utf8'));
  assert(saved.name === 'Thèse — test (fermeture)', 'modification enregistrée à la fermeture de l’application');
  assert(!fs.existsSync(PROJ + '/.glose-verrou.json'), 'verrou retiré à la fermeture');
  assert(!fs.readdirSync(PROJ).some(f => f.endsWith('.tmp')), 'aucun fichier temporaire laissé');
  // plantage : modification non écrite, processus tué
  ({ app, win, errs } = await launch(UD));
  await win.click('.recent >> nth=0'); await win.waitForTimeout(1500);
  const home = await win.evaluate(() => ({ empty: !!$('#center .empty-center'), docId: UI.docId, resume: $('.lp-resume')?.textContent || '' }));
  log('accueil du projet à la réouverture : ' + JSON.stringify(home));
  assert(home.empty && !home.docId && home.resume.includes(lpName), 'réouverture : page d’accueil, aucune source ouverte d’office, « Reprendre la lecture » proposé');
  await lpBig(true); await win.click('.lp-resume'); await win.waitForTimeout(800);
  const back = await win.evaluate(async () => { const m = MEDIA.get(UI.docId) || await mediaEl(docById(UI.docId)); for (let k = 0; k < 30 && m.readyState < 1; k++) await new Promise(r => setTimeout(r, 100)); return { doc: UI.docId, i: viewAnchor($('#docscroll')).i, t: m.currentTime }; });
  log('position de lecture retrouvée : ' + JSON.stringify(back));
  assert(back.doc === lp.doc && Math.abs(back.i - lp.i) <= 1, 'réouverture : le texte reprend au paragraphe où l’on s’était arrêté');
  assert(Math.abs(back.t - (lp.t - 2)) < 0.6, 'réouverture : l’audio reprend là où on l’avait laissé (2 s en arrière)');
  await lpBig(false);
  await win.evaluate(() => { createCode('Code avant plantage'); });
  await win.waitForTimeout(150); // le miroir est écrit, le fichier pas encore
  await win.evaluate(async () => { const o = JSON.parse(serialize()); await idbSet('mirror:' + P.id, { modified: P.modified, name: P.name, data: JSON.stringify(o) }); });
  const pid = app.process().pid; if (WIN) spawnSync('taskkill', ['/F', '/T', '/PID', String(pid)]); else process.kill(pid, 'SIGKILL'); await new Promise(r => setTimeout(r, WIN ? 3000 : 1000));
  ({ app, win, errs } = await launch(UD));
  await win.click('.recent >> nth=0');
  let prompts = [];
  for (let i = 0; i < 3; i++) { const ok = await win.waitForSelector('#dlg [data-dok]', { timeout: 4000 }).catch(() => null); if (!ok) break; prompts.push(await win.$eval('#dlg h2', e => e.textContent)); await win.click('#dlg [data-dok]'); await win.waitForTimeout(300); }
  log('fenêtres à la réouverture : ' + JSON.stringify(prompts));
  await win.waitForTimeout(1500);
  const recovered = await win.evaluate(() => P && P.codes.some(c => c.name === 'Code avant plantage'));
  assert(recovered, 'reprise après plantage : rien de perdu');
  // import REFI-QDA dans un nouveau projet
  const q = path.join(OUT, outs().find(f => f.endsWith('.qdpx')));
  mk(ROOT + '/proj2');
  await app.evaluate((_e, p) => { global.__next.push(p); }, ROOT + '/proj2');
  await win.evaluate(() => closeProject()); await win.waitForTimeout(500);
  await win.click('#newNative'); await win.waitForSelector('#npGo'); await win.click('#npGo'); await win.waitForFunction(() => P && !document.documentElement.classList.contains('starting')); await win.waitForTimeout(800);
  if (await win.$('#modal .mhead')) await win.keyboard.press('Escape');
  const qb = Array.from(fs.readFileSync(q)); await win.evaluate((bytes) => { window.__imp = importQdpx(new File([new Uint8Array(bytes)], 'test.qdpx')).catch(e => { window.__impErr = e.message; }); }, qb);
  await win.waitForSelector('#dlg [data-dok]', { timeout: 5000 }).then(() => win.click('#dlg [data-dok]')).catch(() => { });
  await win.waitForTimeout(1500);
  const imp = await win.evaluate(() => ({ d: P.documents.length, c: P.codes.length, r: P.refs.length, k: P.cases.items.length }));
  log('REFI importé : ' + JSON.stringify(imp));
  assert(imp.d >= 5 && imp.c >= 3 && imp.r >= 3, 'import REFI-QDA : sources, codes et passages');
  // thème sombre + palette
  await win.evaluate(() => { localStorage.setItem('glose:theme', 'dark'); applyTheme(); openDoc(P.documents[1].id); });
  await win.waitForTimeout(300); await win.screenshot({ path: SHOTS + '/60-dark.png' });
  await win.evaluate(() => openPalette()); await win.keyboard.type('anal'); await win.waitForTimeout(200); await win.screenshot({ path: SHOTS + '/61-palette.png' }); await win.keyboard.press('Enter'); await win.waitForTimeout(200);
  assert(await win.evaluate(() => UI.view === 'ana'), 'palette de commandes');
  await win.evaluate(() => { localStorage.setItem('glose:theme', 'light'); applyTheme(); });
  // nouveautés à la première ouverture après une mise à jour : selon la version d'où l'on vient
  const news = async (lastV, lastR, shot) => { const r = await win.evaluate(([v, r]) => { closeModal(); localStorage.setItem('glose:lastVersion', v); if (r) localStorage.setItem('glose:lastRelease', r); else localStorage.removeItem('glose:lastRelease'); const shown = whatsNew(); const M = $('#modal'); return { shown, news: !!M.querySelector('.mbox.news'), title: M.querySelector('.nw-title')?.textContent, cards: M.querySelectorAll('.nw-card').length, h5: [...M.querySelectorAll('.nw-sec > h5')].map(h => h.textContent), past: !!M.querySelector('.nw-past'), items: M.querySelectorAll('.nw-list li').length, go: M.querySelectorAll('[data-nwgo]').length, again: (closeModal(), whatsNew()) }; }, [lastV, lastR]);
    if (shot) { await win.evaluate(([v, r]) => { localStorage.setItem('glose:lastVersion', v); if (r) localStorage.setItem('glose:lastRelease', r); else localStorage.removeItem('glose:lastRelease'); whatsNew(); }, [lastV, lastR]); await win.waitForTimeout(700); if (shot === '71-nouveautes-sautees') await win.evaluate(() => { const d = $('.nw-past'); if (d) d.open = true; }); await win.screenshot({ path: SHOTS + '/' + shot + '.png' }); await win.evaluate(() => closeModal()); }
    return r; };
  const nw1 = await news('3.8', null, '70-nouveautes'); log('depuis la 3.8 : ' + JSON.stringify(nw1));
  assert(nw1.shown && nw1.news && nw1.title.includes('4.2') && nw1.cards === 4 && nw1.past && nw1.again === false, 'nouveautés depuis la 3.8 : la 4.2 en cartes, les versions précédentes repliées');
  const nw2 = await news('3.9', '3.9.1', '72-nouveautes-corrective'); log('depuis la 3.9.1 : ' + JSON.stringify(nw2));
  assert(nw2.shown && nw2.cards === 4 && nw2.items === 65 && nw2.h5[0] === 'Aussi dans la 4.2' && nw2.h5.includes('4.0 · Une nouvelle allure') && nw2.past, 'nouveautés depuis la 3.9.1 : la 4.2 en cartes et sa liste, de la 4.1.5 à la 4.0 repliées');
  const nw2b = await news('4.0', '4.0.0', '73-nouveautes-401'); log('depuis la 4.0.0 : ' + JSON.stringify(nw2b));
  assert(nw2b.shown && nw2b.cards === 4 && nw2b.items === 55 && nw2b.title.includes('4.2') && nw2b.h5.some(h => h.startsWith('4.0.1')) && !nw2b.h5.some(h => h.startsWith('4.0 ')), 'nouveautés depuis la 4.0.0 : la 4.2 en cartes, puis les 4.1.5 à 4.0.1');
  const nw2c = await news('4.1', '4.1.5'); log('depuis la 4.1.5 : ' + JSON.stringify(nw2c));
  assert(nw2c.shown && nw2c.cards === 4 && nw2c.items === 20 && nw2c.h5.length === 6 && ['4.2.5', '4.2.4', '4.2.3', '4.2.2', '4.2.1'].every((v, i) => nw2c.h5[i + 1].startsWith('Et dans la ' + v)) && !nw2c.past && nw2c.go === 1, 'nouveautés depuis la 4.1.5 (version publiée) : la 4.2 en cartes et sa liste, puis les 4.2.5 à 4.2.1');
  const nw2e = await news('4.2', '4.2.0'); log('depuis la 4.2.0 : ' + JSON.stringify(nw2e));
  assert(nw2e.shown && nw2e.title.includes('4.2.5') && nw2e.items === 11 && nw2e.h5.length === 4 && ['4.2.4', '4.2.3', '4.2.2', '4.2.1'].every((v, i) => nw2e.h5[i].startsWith(v)) && nw2e.past, 'nouveautés depuis la 4.2.0 : la 4.2.5, les 4.2.4 à 4.2.1 repliées');
  const nw2f = await news('4.2', '4.2.1'); log('depuis la 4.2.1 : ' + JSON.stringify(nw2f));
  assert(nw2f.shown && nw2f.title.includes('4.2.5') && nw2f.items === 10 && nw2f.h5.length === 3 && ['4.2.4', '4.2.3', '4.2.2'].every((v, i) => nw2f.h5[i].startsWith(v)) && nw2f.past, 'nouveautés depuis la 4.2.1 : la 4.2.5, les 4.2.4 à 4.2.2 repliées');
  const nw2g = await news('4.2', '4.2.2'); log('depuis la 4.2.2 : ' + JSON.stringify(nw2g));
  assert(nw2g.shown && nw2g.title.includes('4.2.5') && nw2g.items === 6 && nw2g.h5.length === 2 && ['4.2.4', '4.2.3'].every((v, i) => nw2g.h5[i].startsWith(v)) && nw2g.past, 'nouveautés depuis la 4.2.2 : la 4.2.5, les 4.2.4 et 4.2.3 repliées');
  const nw2h = await news('4.2', '4.2.3'); log('depuis la 4.2.3 : ' + JSON.stringify(nw2h));
  assert(nw2h.shown && nw2h.title.includes('4.2.5') && nw2h.items === 3 && nw2h.h5.length === 1 && nw2h.h5[0].startsWith('4.2.4') && nw2h.past, 'nouveautés depuis la 4.2.3 : la 4.2.5, la 4.2.4 repliée');
  const nw2i = await news('4.2', '4.2.4'); log('depuis la 4.2.4 : ' + JSON.stringify(nw2i));
  assert(nw2i.shown && nw2i.title.includes('4.2.5') && nw2i.items === 2 && !nw2i.past, 'nouveautés depuis la 4.2.4 : la 4.2.5 seule');
  const nw2d = await news('4.1', '4.1.95'); log('depuis la préversion 4.1.95 : ' + JSON.stringify(nw2d));
  assert(nw2d.shown && nw2d.cards === 4 && nw2d.title.includes('4.2'), 'nouveautés depuis la préversion 4.1.95 : la 4.2 aussi');
  const nw3 = await news('3.6', null, '71-nouveautes-sautees'); log('depuis la 3.6 : ' + JSON.stringify(nw3));
  assert(nw3.shown && nw3.cards === 4 && nw3.past, 'nouveautés depuis la 3.6 : la 4.2 en cartes, les versions sautées repliées');
  const nw4 = await win.evaluate(() => { localStorage.setItem('glose:lastVersion', APP_VERSION); localStorage.setItem('glose:lastRelease', APP_RELEASE); return whatsNew(); });
  assert(nw4 === false, 'nouveautés : rien quand la version n’a pas changé');
  log('erreurs JS : ' + JSON.stringify(errs));
  assert(errs.length === 0, 'aucune erreur JavaScript');
  await app.close();
})().catch(e => { console.error(e); process.exitCode = 1; }).finally(() => setTimeout(() => process.exit(), 500));
