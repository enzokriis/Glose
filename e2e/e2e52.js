// Suivi de lecture : la phrase entendue se souligne, la page défile avec le son et rend la main ; rien sans l'heure des mots
const { _electron: electron } = require('playwright'); const fs = require('fs'), os = require('os');
const APP = process.env.GLOSE_APP || '/home/claude/glose-app', ELECTRON = require(require.resolve('electron', { paths: [APP] }));
const TMP = (process.platform === 'win32' ? os.tmpdir().replace(/\\/g, '/') : '/tmp') + '/g52', UD = TMP + '/ud', PROJ = TMP + '/proj', SHOTS = process.env.GLOSE_SHOTS ? process.env.GLOSE_SHOTS + '/52' : TMP + '/shots';
let ok = 0, ko = 0; const T = (c, m, x) => { if (c) { ok++; console.log('✓ ' + m); } else { ko++; console.log('✗ ' + m + (x !== undefined ? ' ' + JSON.stringify(x) : '')); } };
function wav(sec) { const n = Math.round(8000 * sec), b = Buffer.alloc(44 + n * 2); b.write('RIFF', 0); b.writeUInt32LE(36 + n * 2, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(8000, 24); b.writeUInt32LE(16000, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(n * 2, 40); for (let i = 0; i < n; i++) b.writeInt16LE(Math.round(800 * Math.sin(i / 6)), 44 + i * 2); return b; }
const DIT = [
  'Bonjour, merci d’avoir accepté. Pour commencer, est-ce que vous pouvez me dire depuis combien de temps vous travaillez ici ?',
  'Ça fait, ouh, ça fait dix-sept ans maintenant. Je suis rentrée en 2009 au service de la séance, d’abord comme huissière.',
  'Et qu’est-ce qui a changé, selon vous, dans la discipline en séance ?',
  'Les rappels à l’ordre, on en voit beaucoup plus. Avant, le président de séance, il faisait ça avec un regard. Maintenant c’est la questure qui suit tout, il y a une note pour chaque incident.',
  'Vous parliez des pancartes.',
  'Oui. Quand ça chauffe dans l’hémicycle, c’est nous qu’on envoie les récupérer, les pancartes brandies. Cette année, je dirais six ou sept fois.'];
/* n interventions, 3 mots par seconde ; mots : avec ou sans leur heure */
function parle(n, mots = true) {
  let t = .5; const segments = [];
  for (let i = 0; i < n; i++) { const W = DIT[i % DIT.length].split(' ').map(w => { const a = t; t += .32; return { word: ' ' + w, start: +a.toFixed(2), end: +(t - .02).toFixed(2), probability: .95 }; }); segments.push({ id: i, start: W[0].start, end: W[W.length - 1].end, text: ' ' + DIT[i % DIT.length], speaker: 'SPEAKER_0' + i % 2, avg_logprob: -.1, ...(mots ? { words: W } : {}) }); t += .5; }
  return { json: JSON.stringify({ language: 'fr', segments }), fin: t };
}
(async () => {
  fs.rmSync(TMP, { recursive: true, force: true }); for (const d of [UD, PROJ, SHOTS]) fs.mkdirSync(d, { recursive: true });
  const ecrire = (n, k, m) => { const p = parle(k, m); fs.writeFileSync(`${PROJ}/${n}.json`, p.json); fs.writeFileSync(`${PROJ}/${n}.wav`, wav(p.fin + 1)); return p.fin; };
  ecrire('Entretien 07a', 24); ecrire('Entretien 07b', 6); ecrire('Entretien 08', 12, false);
  const app = await electron.launch({ timeout: 90000, executablePath: ELECTRON, args: [APP, '--no-sandbox', '--lang=fr-FR', '--autoplay-policy=no-user-gesture-required', `--user-data-dir=${UD}`], env: { ...process.env, ELECTRON_DISABLE_SECURITY_WARNINGS: '1' } });
  const w = await app.firstWindow(); w.setDefaultTimeout(30000); await w.waitForLoadState('domcontentloaded');
  const errs = []; w.on('pageerror', e => errs.push(String(e.stack || e)));
  await w.setViewportSize({ width: 1440, height: 900 }).catch(() => { });
  await app.evaluate(({ dialog }, p) => { dialog.showOpenDialog = async () => ({ canceled: false, filePaths: [p] }); }, PROJ);
  await w.evaluate(() => { localStorage.setItem('glose:toured', '1'); localStorage.setItem('glose:prefs', JSON.stringify({ updates: false, ia: 'off', motion: 'on' })); localStorage.setItem('glose:ia', 'off'); localStorage.setItem('glose:aiInstalled', '99'); localStorage.setItem('glose:lastVersion', APP_VERSION); localStorage.setItem('glose:lastRelease', APP_RELEASE); });
  await w.reload(); await w.waitForTimeout(900);
  await w.click('#newNative'); await w.waitForSelector('#npGo'); await w.fill('#npName', 'Suivi'); await w.click('#npGo'); await w.waitForFunction(() => P && !document.documentElement.classList.contains('starting')); await w.waitForTimeout(1200);
  await w.evaluate(() => { closeModal(); startTour(TOUR.length); });
  await w.evaluate(() => importDialog()); await w.waitForSelector('#ifl .igrp'); await w.click('#idoit');
  await w.waitForFunction(() => P.documents.length === 2 && !document.querySelector('#idoit'), null, { timeout: 20000 }).catch(() => { });
  await w.evaluate(async () => { document.documentElement.classList.remove('nomotion'); const d = P.documents.find(x => /07/.test(x.name)); openDoc(d.id); window.D = d; window.M = await mediaEl(d); }); await w.waitForTimeout(500);
  // ce qui est souligné à l'écran, d'après la place des traits
  await w.evaluate(() => {
    window.souligne = () => { const L = $$('.suivi:not(.fini) i').map(x => x.getBoundingClientRect()).filter(r => r.width > 1); if (!L.length) return ''; const el = $('.suivi:not(.fini)').closest('.para'), r = document.createRange(); let out = '';
      for (const n of $$('.ptext span[data-s]', el).map(x => x.firstChild)) for (let i = 0; i < n.length; i++) { r.setStart(n, i); r.setEnd(n, i + 1); const c = r.getBoundingClientRect(), x = c.left + c.width / 2; if (L.some(l => x >= l.left && x <= l.right && l.top >= c.top && l.top <= c.bottom)) out += n.data[i]; } return out.trim(); };
    window.haut = () => { const l = $$('.suivi:not(.fini) i').filter(x => x.getBoundingClientRect().width > 1).pop(), b = $('#docscroll').getBoundingClientRect(); return l ? (l.getBoundingClientRect().top - b.top) / b.height : null; };
    window.mot = k => { const W = motsDe(D); return W[k < 0 ? W.length + k : k]; };
  });
  const E = f => w.evaluate(f);
  // 1. heures
  const h = await E(() => { const W = motsDe(D), k = W.findIndex(x => x.s > D.parties[1].pos); return { n: W.length, mots: (D.text.replace(/^[^:\n]+ : \[[\d:]+\] /gm, '').match(/\S+/g) || []).length, b: [D.text.slice(W[k].s, W[k].e), W[k].t0 - D.parties[1].debut] }; });
  T(h.n === h.mots && h.b[0] === 'Bonjour,' && Math.abs(h.b[1] - .5) < .02, 'chaque mot a son heure, sur le minutage continu des deux enregistrements', h);
  T(await E(() => !$('.suivi') && !!$('[data-mb="follow"].on')), 'avant l’écoute, rien n’est souligné ; le suivi est proposé et actif');
  // 2. le trait avance avec la voix
  await E(() => { M.play(); }); await w.waitForFunction(() => M.currentTime > 1.3);        // le son peut mettre du temps à partir (Mac)
  const a = await E(() => ({ s: souligne(), t: M.currentTime, x: D.text.slice(motsDe(D)[0].s, motA(D, M.currentTime)?.e ?? 0) }));
  T(a.s.length > 5 && a.x.startsWith(a.s.slice(0, -8)) && a.s.length >= a.x.length - 14, 'le trait va jusqu’au mot entendu', a);
  await w.screenshot({ path: SHOTS + '/1-lecture.png' });
  const inv = await E(() => { const p = $('.para[data-i="0"]'); return p.querySelector('.ptext').textContent.replace(/\u00a0/g, ' ') === D.text.split('\n')[0] && !p.querySelector('.ptext .suivi') && !$('.playing.para'); });
  T(inv, 'le texte de la page n’est pas touché, le paragraphe n’est plus coloré');
  // chaque image : le trait ne recule jamais dans une phrase, et avance sans à-coup
  const pas = await E(() => new Promise(res => { const L = []; const f = () => { const e = $('.suivi:not(.fini)'); L.push([SUIVI.get(D.id).ph, e ? $$('i', e).reduce((n, x) => n + x.getBoundingClientRect().width, 0) : 0, performance.now()]); L.length < 150 ? requestAnimationFrame(f) : res(L); }; f(); }));
  const dif = pas.slice(1).map((x, i) => [x[0] === pas[i][0] ? x[1] - pas[i][1] : 0, x[2] - pas[i][2]]);
  T(dif.every(x => x[0] > -.5) && Math.max(...dif.map(x => x[0] / Math.max(16, x[1]) * 16)) < 14, 'le trait avance sans reculer ni sauter', { max: Math.max(...dif.map(x => x[0])), min: Math.min(...dif.map(x => x[0])) });
  // 3. la page défile
  const aller = async (t, ms = 900) => { await w.evaluate(t => { M.currentTime = t; }, t); await w.waitForTimeout(ms); };
  await aller(60); const p1 = await E(() => ({ y: haut(), top: $('#docscroll').scrollTop })); await w.waitForTimeout(6500); const p2 = await E(() => ({ y: haut(), top: $('#docscroll').scrollTop, s: souligne() }));
  T(p1.y > .1 && p1.y < .65 && p1.top > 100, 'un saut dans le son amène la page à la bonne ligne', p1);
  T(p2.top > p1.top + 20 && Math.abs(p2.y - p1.y) < .09, 'la page défile avec le son, la ligne lue reste à la même hauteur', { p1, p2 });
  await w.screenshot({ path: SHOTS + '/2-defilement.png' });
  const vite = await E(async () => {
    M.playbackRate = 2; await new Promise(r => setTimeout(r, 500)); let pire = 0, dy = 0; const y0 = haut();
    for (let i = 0; i < 25; i++) { await new Promise(r => setTimeout(r, 200)); const S = SUIVI.get(D.id), W = motsDe(D), a = suiviPhrases(D, W).L[S.ph][0], g = S.geo.U, k = g.findIndex(x => S.u <= x[1] + .5); pire = Math.max(pire, Math.abs((k < 0 ? g.length - 1 : k) - (motRang(W, M.currentTime) - a))); const y = haut(); if (y != null) dy = Math.max(dy, Math.abs(y - y0)); }
    M.playbackRate = 1; return { pire, dy };
  });
  T(vite.pire <= 1 && vite.dy < .09, 'à 2×, le trait reste au mot entendu, à un mot près, et la ligne lue ne bouge pas', vite);
  // 4. l'utilisateur prend la main
  await w.mouse.move(700, 450); await w.mouse.wheel(0, -2500); await w.waitForTimeout(300); const q1 = await E(() => $('#docscroll').scrollTop); await w.waitForTimeout(2200);
  const q2 = await E(() => ({ top: $('#docscroll').scrollTop, vu: !!$('.suiret.vu') })); await w.waitForTimeout(200); await w.screenshot({ path: SHOTS + '/3-revenir.png' });
  T(Math.abs(q2.top - q1) < 2 && q2.vu, 'après un défilement à la main la page ne bouge plus, « Revenir à la lecture » est proposé', { q1, q2 });
  await w.click('.suiret button'); await w.waitForTimeout(1200);
  T(await E(() => { const y = haut(); return y > .1 && y < .65 && !$('.suiret.vu'); }), '« Revenir à la lecture » ramène à la ligne entendue');
  await w.mouse.wheel(0, 60); await w.waitForTimeout(150); const y3 = await E(() => haut()); await w.waitForTimeout(5000);
  T(Math.abs(await E(() => haut()) - y3) < .09, 'un petit défilement change la hauteur de lecture, et le suivi continue', [y3, await E(() => haut())]);
  await E(() => { const W = motsDe(D), k = motRang(W, M.currentTime); selectOffsets(W[k - 3].s, W[k - 1].e, D.id); }); await w.waitForTimeout(100); const s1 = await E(() => $('#docscroll').scrollTop); await w.waitForTimeout(3500);
  T(Math.abs(await E(() => $('#docscroll').scrollTop) - s1) < 2, 'pendant une sélection, la page ne bouge pas'); await E(() => getSelection().removeAllRanges());
  await E(() => { M.pause(); }); await w.waitForTimeout(400); const u = await E(() => ({ s: souligne(), top: $('#docscroll').scrollTop })); await w.mouse.wheel(0, -900); await w.waitForTimeout(1800);
  T(u.s && await E(() => $('#docscroll').scrollTop) < u.top - 500, 'en pause, le trait reste et la page est libre');
  await E(() => { M.play(); }); await w.waitForTimeout(1200); T(await E(() => { const y = haut(); return y > .1 && y < .65; }), 'relancer l’écoute ramène à la ligne entendue'); await E(() => { M.pause(); });
  // 5. texte corrigé : le trait suit les mots, pas les anciennes positions
  const cor = await E(async () => { const p = paras(D)[3], i = D.text.indexOf('un regard', p.start), t = motsDe(D).find(x => x.s === D.text.indexOf('regard', p.start)).t0; pushUndo([D.id]);
    replaceRangeMinimal(D, p.start, p.end, D.text.slice(p.start, p.end).replace('on en voit beaucoup plus', 'on en voit vraiment beaucoup, beaucoup plus qu’avant').replace('un regard', 'un simple regard')); afterTextEdit(D); M.currentTime = t + .1; await new Promise(r => setTimeout(r, 700)); return souligne(); });
  T(/simple regard?$/.test(cor) && cor.length < 75, 'après une correction, le trait est toujours sous le mot entendu', cor);
  await w.screenshot({ path: SHOTS + '/4-corrige.png' });
  await E(() => undo()); await w.waitForTimeout(300); T(await E(() => motsDe(D).length > 300 && !!souligne()), 'annuler rend les heures d’origine');
  // passage codé, autres thèmes
  await E(async () => { const c = { id: 'c1', name: 'Discipline', color: '#b04a33', parentId: null }, c2 = { id: 'c2', name: 'Regard', color: '#2f7f79', parentId: null }; P.codes.push(c, c2); const p = paras(D)[3], i = D.text.indexOf('il faisait', p.start); P.refs.push({ id: 'r1', docId: D.id, codeId: 'c1', start: i, end: i + 32 }, { id: 'r2', docId: D.id, codeId: 'c2', start: i, end: i + 20 }); rerenderViewerKeep(); });
  for (const [n, k] of [['5-code', ''], ['6-sombre', 'dark'], ['7-contraste', 'hc']]) { await w.evaluate(k => { document.documentElement.classList.remove('dark', 'hc'); if (k) document.documentElement.classList.add(k); }, k); await w.waitForTimeout(450); await w.screenshot({ path: `${SHOTS}/${n}.png` }); }
  await E(() => document.documentElement.classList.remove('dark', 'hc'));
  // le trait est rouge Glose, comme peut l'être un code : il s'en distingue par l'épaisseur et l'écart, sans rien cacher
  const teinte = await E(() => {
    const x = document.createElement('b'); x.style.color = 'var(--rub)'; document.body.append(x); const rouge = getComputedStyle(x).color; x.remove(); const i = $('.suivi:not(.fini) i'), r = i.getBoundingClientRect(), S = SUIVI.get(D.id);
    const ecarts = $$('.ptext .hl', S.para).flatMap(h => [...h.getClientRects()].map(c => [c.bottom - 2 * Math.min(4, (h.style.boxShadow.match(/inset/g) || []).length), c.top])).flatMap(([bas, haut]) => $$('i', S.el).map(t => t.getBoundingClientRect()).filter(t => t.top > haut && t.top < bas + 6).map(t => bas - t.bottom));
    return { trait: getComputedStyle(i).backgroundColor, rouge, h: r.height, fondu: getComputedStyle(S.el).mixBlendMode, ecarts };
  });
  T(teinte.trait === teinte.rouge && teinte.h === 3 && teinte.fondu === 'multiply' && teinte.ecarts.length && teinte.ecarts.every(x => x >= .5), 'le trait est rouge Glose, plus épais que celui d’un code, et ne le touche pas', teinte);
  // phrases : entières, hésitations comprises ; une phrase longue est partagée près de son milieu, jamais un petit bout seul
  const ph = await E(() => {
    const f = (text, trous = {}) => { let t = 0; const W = [...text.matchAll(/\S+/g)].map((m, i) => { const t0 = t + (trous[i] || 0); t = t0 + .3; return { s: m.index, e: m.index + m[0].length, t0, t1: t }; }); const r = suiviPhrases({ text }, W); return r.L.map(([a, b], k) => r.de[a] === k && r.de[b] === k ? text.slice(W[a].s, W[b].e) : 'index faux'); };
    return [f('Oui. Quand ça chauffe dans l’hémicycle, c’est nous qu’on envoie les récupérer, les pancartes brandies. Et voilà.', { 5: 1.2 }), f('Alors moi je suis arrivée au service en 2009, à l’époque on était une douzaine à peu près, et puis petit à petit les gens sont partis sans être remplacés, voilà.'), f(Array(80).fill('mot').join(' '), { 37: .4 })];
  });
  T(ph[0].length === 3 && /^Quand.*brandies\.$/.test(ph[0][1]) && ph[1].length === 2 && ph[1].every(x => x.length >= 40) && ph[2].length > 1 && ph[2].every(x => x.length >= 40 && x.length <= 210), 'la phrase reste entière ; trop longue, elle est partagée sans laisser de petit bout', ph);
  // 6. second enregistrement
  await E(() => { M.currentTime = D.parties[1].debut + 2.2; M.play(); }); await w.waitForTimeout(1200);
  T(await E(() => +$('.suivi:not(.fini)').closest('.para').dataset.start >= D.parties[1].pos && haut() < 1), 'le suivi continue dans le second enregistrement'); await w.screenshot({ path: SHOTS + '/8-partie2.png' });
  // 7. sans animation : la phrase entière, d'un coup
  await E(() => { document.documentElement.classList.add('nomotion'); M.currentTime = 1; }); await w.waitForTimeout(400);
  T(await E(() => souligne()) === 'Bonjour, merci d’avoir accepté', 'sans animation, la phrase est soulignée entière', await E(() => souligne())); 
  const pages = await E(async () => {
    M.currentTime = 40; M.playbackRate = 2; await M.play(); await new Promise(r => setTimeout(r, 600)); const L = []; let y = $('#docscroll').scrollTop, vu = 0;
    for (let i = 0; i < 45; i++) { await new Promise(r => setTimeout(r, 200)); const z = $('#docscroll').scrollTop, h = haut(); if (z !== y) L.push(Math.round(z - y)); y = z; if (h > 0 && h < 1) vu++; }
    M.pause(); M.playbackRate = 1; return { L, vu };
  });
  T(pages.L.length <= 3 && pages.L.every(x => x > 100) && pages.vu >= 44, 'sans animation, à 2×, la page tourne d’un coup, rarement, et la phrase lue reste visible', pages);
  await E(() => document.documentElement.classList.remove('nomotion'));
  // 8. arrêt du suivi
  await w.click('[data-mb="follow"]'); await w.waitForTimeout(500); T(await E(() => !$('.suivi')), 'suivi arrêté : plus rien n’est souligné'); await w.click('[data-mb="follow"]'); await w.waitForTimeout(500); T(await E(() => !!$('.suivi')), 'suivi relancé');
  // 9. sans l'heure des mots : rien
  await E(async () => { const d = P.documents.find(x => /08/.test(x.name)); openDoc(d.id); const m = await mediaEl(d); m.currentTime = 20; await m.play(); }); await w.waitForTimeout(1200);
  T(await E(() => !$('.suivi') && !$('.para.playing') && !$('[data-mb="follow"]') && $('#docscroll').scrollTop === 0), 'sans l’heure des mots, rien ne s’affiche et la page ne défile pas'); await w.screenshot({ path: SHOTS + '/9-sans-heures.png' });
  // 10. commandes de son du système : le logo, un titre neutre, et les touches agissent sur le lecteur affiché
  const son = await E(async () => {
    const x = navigator.mediaSession.metadata, art = await new Promise(r => { const i = new Image(); i.onload = () => r(i.naturalWidth); i.onerror = () => r(0); i.src = x.artwork[0].src; }), dit = JSON.stringify([x.title, x.artist, x.album]);
    return { dit, art, etat: navigator.mediaSession.playbackState, fuite: [P.name, ...P.documents.map(d => d.name)].filter(n => dit.includes(n)) };
  });
  T(son.dit === '["Entretien","Glose",""]' && son.art === 512 && son.etat === 'playing' && !son.fuite.length, 'commandes de son du système : logo de Glose, ni nom de source ni nom de projet', son);
  const touches = await E(async () => {
    const pause = r => new Promise(f => setTimeout(f, r)), d = P.documents.find(x => /08/.test(x.name)), autre = MEDIA.get(d.id), vu = [sonMedia()[1] === autre];
    openDoc(D.id); await pause(500); vu.push(autre.paused && sonMedia()[1] === M); M.currentTime = D.parties[1].debut + 1; await M.play(); await pause(400);
    const t = M.currentTime; mpSkip(sonMedia()[0], -5); vu.push(M.currentTime < t - 4 && M.currentTime < D.parties[1].debut, navigator.mediaSession.playbackState); M.pause(); await pause(100); return [...vu, navigator.mediaSession.playbackState];
  });
  T(JSON.stringify(touches) === '[true,true,true,"playing","paused"]', 'elles suivent la source affichée, et passent d’un enregistrement à l’autre', touches);
  T(!errs.length, 'aucune erreur JavaScript', errs); await app.close();
  console.log(`\n${ok} réussis, ${ko} échoués`); process.exit(ko ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
