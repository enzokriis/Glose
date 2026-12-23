// Discret quand tout va bien : l'état de l'enregistrement ne se montre qu'en cas de problème ; le lecteur se déplie en un seul geste et
// garde sa position ; il est rendu au système quand plus rien ne joue ; « Arrêter » a l'air d'un bouton.
const { _electron: electron } = require('playwright'); const fs = require('fs'), path = require('path'), os = require('os');
const APP = process.env.GLOSE_APP || '/home/claude/glose-app', ELECTRON = require(require.resolve('electron', { paths: [APP] }));
const TMP = (process.platform === 'win32' ? os.tmpdir().replace(/\\/g, '/') : '/tmp') + '/g67', UD = TMP + '/ud', PJ = TMP + '/projet', SHOTS = process.env.GLOSE_SHOTS ? process.env.GLOSE_SHOTS + '/67' : TMP + '/shots';
let ko = 0; const T = (c, m, x) => { if (!c) ko++; console.log((c ? '✓ ' : '✗ ') + m + (c || x === undefined ? '' : ' ' + JSON.stringify(x))); };
function wav(sec) { const n = 8000 * sec, b = Buffer.alloc(44 + n * 2); b.write('RIFF', 0); b.writeUInt32LE(36 + n * 2, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(8000, 24); b.writeUInt32LE(16000, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(n * 2, 40); for (let i = 0; i < n; i++) b.writeInt16LE(Math.round(2000 * Math.sin(i / 6)), 44 + i * 2); return b; }
/* le lecteur tel que le système le voit (MPRIS, sous Linux, quand un bus de session existe) : « Playing », « Paused », « Stopped » */
const { exec } = require('child_process'), sh = c => new Promise(r => exec(c, { timeout: 4000 }, (e, o) => r(e ? '' : o)));
async function systeme() {
  if (process.platform !== 'linux' || !process.env.DBUS_SESSION_BUS_ADDRESS) return null;
  const n = ((await sh('dbus-send --session --print-reply --dest=org.freedesktop.DBus /org/freedesktop/DBus org.freedesktop.DBus.ListNames')).match(/org\.mpris[^"]*/) || [])[0]; if (!n) return 'absent';
  return ((await sh(`gdbus call --session --dest ${n} --object-path /org/mpris/MediaPlayer2 --method org.freedesktop.DBus.Properties.Get org.mpris.MediaPlayer2.Player PlaybackStatus`)).match(/'(\w+)'/) || [])[1];
}
(async () => {
  fs.rmSync(TMP, { recursive: true, force: true }); for (const d of [PJ, UD, SHOTS]) fs.mkdirSync(d, { recursive: true });
  fs.writeFileSync(PJ + '/son.wav', wav(120)); fs.writeFileSync(UD + '/acces-autorises.json', JSON.stringify([path.resolve(PJ)]));
  const a = await electron.launch({ timeout: 90000, executablePath: ELECTRON, args: [APP, '--no-sandbox', '--lang=fr-FR', '--autoplay-policy=no-user-gesture-required', `--user-data-dir=${UD}`], env: { ...process.env, ELECTRON_DISABLE_SECURITY_WARNINGS: '1' } });
  const w = await a.firstWindow(), W = ms => w.waitForTimeout(ms), errs = []; w.on('pageerror', e => errs.push(String(e.stack || e))); await w.waitForLoadState('domcontentloaded');
  await w.setViewportSize({ width: 1440, height: 900 }).catch(() => { });
  await w.evaluate(() => { localStorage.setItem('glose:toured', '1'); localStorage.setItem('glose:prefs', JSON.stringify({ updates: false, ia: 'off', motion: 'on' })); localStorage.setItem('glose:ia', 'off'); localStorage.setItem('glose:lastVersion', '9.9'); localStorage.setItem('glose:lastRelease', '99.0.0'); }); await w.reload(); await W(1200);
  await w.evaluate(async pj => {
    P = newProject('Essai 67', 'entretiens'); FS.dir = new NDir(pj); FS.mode = 'fs'; afterOpen(); document.getElementById('start').style.display = 'none';
    P.documents.push({ id: 'd0', name: 'Entretien 1', kind: 'txt', text: Array.from({ length: 40 }, (_, i) => `Paragraphe ${i + 1} : le service a changé, et personne ne nous a demandé notre avis.`).join('\n'), media: { name: 'son.wav', path: 'son.wav', type: 'audio/wav' }, marks: [], ptypes: {}, attrs: {}, caseIds: [], speakers: {}, privacy: 'normal' });
    openDoc('d0'); touch(); await save(true);
  }, PJ); await W(900);

  // 1. enregistrement
  const vu = () => w.evaluate(() => { const s = $('#status'); return { la: !!s.offsetWidth, c: s.className, t: s.title, mots: $('.st-w', s).textContent, rouge: s.offsetWidth ? getComputedStyle($('.gmarque', s)).color : '' }; });
  let s = await vu(); T(!s.la && s.c === 'ok', 'tout est enregistré : rien ne s’affiche', s);
  const bords = () => w.evaluate(() => $$('header .hright .icon, #palBtn').map(x => Math.round(x.getBoundingClientRect().left))); const b0 = await bords();
  await w.evaluate(() => touch()); s = await vu(); T(!s.la && s.c === 'pending', 'une modification ordinaire ne fait rien clignoter', s); await W(1600);
  await w.evaluate(() => { TARD.delai = 600; window._w = FS.dir.getFileHandle; FS.dir.getFileHandle = () => new Promise(r => window._lache = () => { FS.dir.getFileHandle = _w; r(_w.call(FS.dir, PROJECT_FILE, { create: true })); }); touch(); }); await W(300);
  s = await vu(); T(!s.la, 'rien avant le délai', s); await W(900); s = await vu(); T(s.la && /pas encore enregistrées/.test(s.t + s.mots), 'enregistrement qui tarde : le G apparaît, avec ses mots', s);
  T(JSON.stringify(await bords()) === JSON.stringify(b0), 'les autres commandes ne bougent pas'); await w.screenshot({ path: SHOTS + '/1-tarde.png' });
  await w.waitForFunction(() => window._lache); await w.evaluate(() => _lache()); await W(1500); s = await vu(); T(!s.la && s.c === 'ok', 'il disparaît dès que c’est fait', s);
  await w.evaluate(() => { FS.dir.getFileHandle = async () => { throw new Error('disque débranché'); }; touch(); }); await W(1400);
  s = await vu(); T(s.la && s.c === 'err' && /Non enregistré/.test(s.mots), 'enregistrement impossible : G rouge', s); await w.evaluate(() => touch()); s = await vu(); T(s.la, 'il reste rouge tant que rien n’est enregistré', s);
  await w.click('#status'); await W(400); T(await w.evaluate(() => /auvegarde/.test($('#modal').textContent)), 'un clic ouvre les sauvegardes'); await w.keyboard.press('Escape');
  await w.evaluate(async () => { FS.dir.getFileHandle = _w; await save(true); $('#toast').className = ''; }); await W(400); s = await vu(); T(!s.la, 'réparé : il s’efface', s);

  // 2. lecteur : dépliage
  await w.evaluate(() => { MP.min = true; mpSave(); $$('.mbar').forEach(x => x.classList.add('min')); }); await W(200);
  const suivre = clic => w.evaluate(async clic => {
    const R = x => { const r = x.getBoundingClientRect(); return [r.left, r.top, r.width, r.height]; }, B = $('.mbar'), bt = () => R($(B.classList.contains('min') && !B.classList.contains('anim') ? '.mb-pill .mb-play' : '.mb-full .mb-play', B)), txt = $('#doc .para'), pas = [{ b: R(B), p: bt(), t: R(txt)[1], r: parseFloat(getComputedStyle(B).borderTopLeftRadius) }];
    $(clic, B).click(); const A = B._pli; if (!A) return { pas: null };
    for (const x of A) x.pause(); for (let t = 0; t <= 320; t += 20) { for (const x of A) x.currentTime = Math.min(t, 319.9); pas.push({ b: R(B), p: bt(), t: R(txt)[1], r: parseFloat(getComputedStyle(B).borderTopLeftRadius) }); }
    for (const x of A) x.play(); await new Promise(r => setTimeout(r, 200)); pas.push({ b: R(B), p: bt(), t: R(txt)[1], r: parseFloat(getComputedStyle(B).borderTopLeftRadius), fin: !B.classList.contains('anim') }); return { pas };
  }, clic);
  for (const [clic, nom] of [['[data-mb=max]', 'ouverture'], ['[data-mb=min]', 'fermeture']]) {
    const { pas } = await suivre(clic); if (!pas) { T(false, nom + ' : pas d’animation'); continue; }
    const n = pas.length, ec = (x, y, k) => Math.max(...x[k].map((v, i) => Math.abs(v - y[k][i])));
    T(ec(pas[0], pas[1], 'b') < 2 && ec(pas[0], pas[1], 'p') < 2, nom + ' : part exactement de l’état visible', [pas[0], pas[1]]);
    T(ec(pas[n - 1], pas[n - 2], 'b') < 2 && ec(pas[n - 1], pas[n - 2], 'p') < 2 && pas[n - 1].fin, nom + ' : arrive sans saut', [pas[n - 2], pas[n - 1]]);
    const L = pas.slice(1, -1).map(x => x.b[2]), sens = nom === 'ouverture' ? 1 : -1; T(L.every((v, i) => !i || (v - L[i - 1]) * sens >= -.5) && Math.abs(L[0] - L[L.length - 1]) > 300, nom + ' : la largeur avance dans un seul sens', L);
    T(pas.every(x => Math.abs(x.t - pas[0].t) < 1), nom + ' : le texte ne bouge pas');
    T(nom === 'ouverture' ? pas[1].r > 15 && pas[n - 2].r < 2 : pas[1].r < 2 && pas[n - 2].r > 15, nom + ' : les coins suivent', pas.map(x => x.r));
  }
  await w.click('.mbar [data-mb=max]'); await W(110); await w.screenshot({ path: SHOTS + '/2-ouverture.png' }); await w.evaluate(() => $('.mbar [data-mb=min]').click()); await W(500);
  T(await w.evaluate(() => $('.mbar').className === 'mbar min' && !$('.mbar').getAnimations({ subtree: true }).length), 'refermé en plein geste : la pastille revient, rien ne tourne');
  await w.evaluate(() => document.documentElement.classList.add('nomotion')); await w.click('.mbar [data-mb=max]'); T(await w.evaluate(() => !$('.mbar').classList.contains('min') && !$('.mbar')._pli), 'animations coupées : ouverture immédiate'); await w.evaluate(() => document.documentElement.classList.remove('nomotion'));

  // 2 bis. passages cochés : toutes les commandes tiennent dans le panneau
  const pl = await w.evaluate(() => { const c = createCode('Avis', null, true), d = docById('d0'), I = paras(d).slice(0, 3).map(p => addRef(d.id, c.id, p.start, p.end)).filter(Boolean); UI.insp = { type: 'list', title: 'Avis', items: I }; document.body.classList.remove('noinsp'); renderInspector(); PL.sel.add(0); PL.sel.add(1); renderInspector();
    const r = $('.plbar').getBoundingClientRect(); return { r: [r.left, r.right, r.top, r.bottom], b: $$('.plbar [data-plb]').map(x => { const q = x.getBoundingClientRect(); return [q.left, q.right, q.top, q.bottom, x.scrollWidth - x.clientWidth]; }) }; });
  T(pl.b.length === 3 && pl.b.every(q => q[0] >= pl.r[0] && q[1] <= pl.r[1] && q[2] >= pl.r[2] && q[3] <= pl.r[3] && q[4] < 2), 'passages cochés : déplacer, coder et retirer entiers dans le panneau', pl); await w.screenshot({ path: SHOTS + '/3-coches.png' });

  // 2 ter. barre d'onglets : pastille plus claire que la barre, anneau réservé au clavier
  const nav = () => w.evaluate(() => { const on = $('#nav button.on'), L = e => { const c = document.createElement('canvas').getContext('2d'); c.fillStyle = getComputedStyle(e).backgroundColor; c.fillRect(0, 0, 1, 1); const p = c.getImageData(0, 0, 1, 1).data; return p[3] === 255 ? p[0] + p[1] + p[2] : -1; };
    return { pastille: L(on), barre: L($('#nav')), anneau: getComputedStyle(document.activeElement).outlineStyle, el: document.activeElement.closest('#nav') ? 'nav' : document.activeElement.tagName }; });
  for (const d of [false, true]) { await w.evaluate(d => document.documentElement.classList.toggle('dark', d), d); await W(300); const n = await nav(); T(n.barre > 0 && n.pastille > n.barre, (d ? 'sombre' : 'clair') + ' : la pastille est plus claire que la barre', n); }
  await w.evaluate(() => document.documentElement.classList.remove('dark'));
  await w.click('#nav button.on'); for (const k of ['Shift', 'ArrowDown']) { await w.keyboard.press(k); const n = await nav(); T(n.el === 'nav' && n.anneau === 'none', `cliqué puis ${k} : pas d’anneau`, n); }
  await w.keyboard.press('Tab'); await w.keyboard.press('Shift+Tab'); { const n = await nav(); T(n.el === 'nav' && n.anneau === 'solid', 'revenu au clavier : l’anneau est là', n); } await w.evaluate(() => document.activeElement.blur());

  // 2 quater. Codes, Cas, Mémos et « + » tiennent dans leur barre, même étroite et avec de grands nombres
  for (const L of [1300, 1100]) {
    await a.evaluate(({ BrowserWindow }, L) => BrowserWindow.getAllWindows()[0].setContentSize(L, 800), L); await W(300);
    const o = await w.evaluate(() => { const b = $('.ltabs'), q = b.getBoundingClientRect(), n = $$('button', b); n[0].querySelector('span').textContent = 312; n[1].querySelector('span').textContent = 128; n[2].querySelector('span').textContent = 128;
      return { l: innerWidth, bord: q.right - n[3].getBoundingClientRect().right, coupe: n.slice(0, 3).filter(x => x.scrollWidth > x.clientWidth + 1).length }; });
    T(o.bord >= 1.5 && !o.coupe, `fenêtre de ${L} : le « + » reste dans la barre, aucun nombre coupé`, o);
  }
  await a.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].setContentSize(1440, 860)); await w.evaluate(() => renderLeft()); await W(300);

  // 2 quinquies. Analyses : les exports se voient comme des boutons, « Filtrer » respire autant à gauche qu'un autre
  await w.evaluate(() => { setView('analyses'); A.tab = 'matrix'; renderAnalyses(); }); await W(300);
  const ex = await w.evaluate(() => ({ b: $$('.figb .btn').map(x => { const c = getComputedStyle(x); return c.boxShadow !== 'none' && c.backgroundColor !== 'rgba(0, 0, 0, 0)'; }), f: parseFloat(getComputedStyle($('[data-scopeopen]')).paddingLeft) }));
  T(ex.b.length === 3 && ex.b.every(Boolean) && ex.f >= 10, 'exports en boutons, marge de « Filtrer »', ex);
  const al = await w.evaluate(() => { const q = s => $('#left ' + s).getBoundingClientRect(), axe = s => (q(s).left + q(s).right) / 2; return { g: ['.ltabs', '.ctools .filter', '.cnode'].map(s => q(s).left), d: ['.ltabs', '.cnode'].map(s => q(s).right), axes: ['.lhead .icon:last-of-type', '.ltabs .icon', '.ctools .icon'].map(axe) }; });
  T([al.g, al.d, al.axes].every(v => Math.max(...v) - Math.min(...v) < .6), 'colonne de gauche : barres, recherche et lignes sur un même bord, boutons sur un même axe', al);
  T(await w.evaluate(() => { const c = getComputedStyle($('#left .ditem.on')), s = getComputedStyle($('.ltabs button.on')); return parseFloat(c.borderRadius) >= 14 && c.backgroundColor === s.backgroundColor && c.boxShadow !== 'none'; }), 'source choisie : même pastille que les sélecteurs');
  T(await w.evaluate(() => parseFloat(getComputedStyle($('.toolsw')).borderRadius) >= 14 && parseFloat(getComputedStyle($('.ltabs button.on')).borderRadius) >= 12), 'sélecteurs en pilule');
  const cb = await w.evaluate(() => {
    const c = createCode('Perception de la neutralité du président au fil des séances publiques', null, true); renderLeft(); setView('method');
    const l = $(`.cbtoc a[href="#cb-${c.id}"]`), n = $(`#left .cnode[data-code="${c.id}"]`);
    return { id: c.id, coupe: l.scrollWidth > l.clientWidth + 1, haut: l.offsetHeight, voisin: Math.min(...$$('.cbtoc a').map(x => x.offsetHeight)), marque: getComputedStyle(n.querySelector('.nodef')).display };
  });
  T(!cb.coupe && cb.haut > cb.voisin && cb.marque === 'none', 'livre de codes : nom long sur plusieurs lignes ; colonne : marque absente au repos', cb);
  await w.evaluate(() => { setView('code'); }); await W(300); await w.hover(`#left .cnode[data-code="${cb.id}"] .cn`);
  T(await w.evaluate(id => { const n = $(`#left .cnode[data-code="${id}"]`); return getComputedStyle(n.querySelector('.nodef')).display !== 'none' && n.querySelector('.cn').title.startsWith('Perception'); }, cb.id), 'au survol : la marque et le nom entier'); await w.evaluate(() => { setView('code'); }); await W(300);

  // 3. le système
  await a.evaluate(({ BrowserWindow }) => { const c = BrowserWindow.getAllWindows()[0].webContents, f = c.setAudioMuted; global._rendu = 0; c.setAudioMuted = function (v) { if (v) global._rendu++; return f.call(this, v); }; });
  const rendu = () => a.evaluate(() => global._rendu); await w.evaluate(() => { SON.delai = 900; });
  await w.click('.mb-full .mb-play'); await W(1500); const s1 = await systeme(); T(s1 === null || s1 === 'Playing', 'lecture : le système voit le lecteur', s1);
  await w.click('.mb-full .mb-play'); await W(400); const s2 = await systeme(), t0 = await w.evaluate(() => MEDIA.get('d0').currentTime); T((s2 === null || s2 === 'Paused') && await rendu() === 0, 'courte pause : la touche lecture du clavier peut reprendre', s2);
  await W(1200); const s3 = await systeme(); T(await rendu() === 1 && (s3 === null || s3 === 'Stopped' || s3 === 'absent'), 'plus rien ne joue : le lecteur est rendu au système', s3);
  T(await w.evaluate(t => MEDIA.get('d0').currentTime === t && t > 0, t0) && !await a.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].webContents.isAudioMuted()), 'la position ne bouge pas et le son n’est pas coupé');
  await w.click('.mb-full .mb-play'); await W(1300); const s4 = await systeme(); T((s4 === null || s4 === 'Playing') && await rendu() === 1 && await w.evaluate(t => MEDIA.get('d0').currentTime > t, t0), 'la lecture reprend là où elle était, et le système la revoit', s4);
  await w.click('.mb-full .mb-play'); if (s1 === null) console.log('  (pas de bus de session : l’affichage du système n’est pas lu)');

  T(!errs.length, 'aucune erreur', errs); await a.evaluate(({ app }) => app.exit(0)).catch(() => { }); console.log(ko ? `${ko} ÉCHEC(s)` : 'tout est bon'); process.exit(ko ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
