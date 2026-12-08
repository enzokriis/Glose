// Glose 4.0 : migration des couleurs, légende repliée, fenêtre de codage, horodatages, pluriels, verre
const { _electron: electron } = require('playwright'); const fs = require('fs');
const APP = '/home/claude/glose-app', ELECTRON = require(require.resolve('electron', { paths: [APP] }));
let ok = 0, ko = 0; const T = (c, m, x) => { if (c) { ok++; console.log('✓ ' + m); } else { ko++; console.log('✗ ' + m + (x !== undefined ? ' ' + JSON.stringify(x) : '')); } };
(async () => {
  const UD = '/tmp/da/ud-e40'; fs.rmSync(UD, { recursive: true, force: true });
  const app = await electron.launch({ executablePath: ELECTRON, args: [APP, '--no-sandbox', `--user-data-dir=${UD}`] });
  const win = await app.firstWindow(); await win.waitForLoadState('domcontentloaded'); await win.setViewportSize({ width: 1440, height: 900 });
  const errs = []; win.on('pageerror', e => errs.push(String(e)));
  await win.evaluate(() => { localStorage.setItem('glose:toured', '1'); localStorage.setItem('glose:prefs', JSON.stringify({ updates: false })); localStorage.setItem('glose:lastVersion', APP_VERSION); localStorage.setItem('glose:lastRelease', APP_RELEASE); });
  await win.reload(); await win.waitForTimeout(900);
  // 1. harmonisation des couleurs (sans doublon, sous-codes en nuances, une seule fois)
  const h = await win.evaluate(() => {
    const o = { codes: [{ id: 'a', name: 'A', color: '#c8553d' }, { id: 'b', name: 'B', color: '#d1495b' }, { id: 'c', name: 'C', color: '#2f6690' }, { id: 'd', name: 'D', color: '#5c80bc' }, { id: 'a1', name: 'A1', parentId: 'a', color: '#3a7d44' }, { id: 'a2', name: 'A2', parentId: 'a', color: '#7b4b94' }], refs: [], journal: [] };
    harmonizeColors(o); const top = o.codes.filter(c => !c.parentId).map(c => c.color);
    const kids = o.codes.filter(c => c.parentId).map(c => c.color);
    return { top, kids, inPal: top.every(c => PALETTE.includes(c)), uniq: new Set(top).size === top.length, kidsDiff: kids[0] !== kids[1] && !kids.includes(o.codes[0].color), parent: o.codes[0].color, kidDist: kids.map(k => hueDist(k, o.codes[0].color)) };
  });
  T(h.inPal && h.uniq, 'harmonisation : codes de premier niveau dans la palette, sans doublon', h);
  T(h.kidsDiff && h.kidDist.every(d => d < .6), 'harmonisation : sous-codes en nuances distinctes de la teinte du parent', h);
  T(await win.evaluate(() => pl(0, 'passage(s) codé(s)') === '0 passage codé' && pl(1, 'source(s)') === '1 source' && pl(3, 'passage(s) codé(s)') === '3 passages codés'), 'pluriels exacts');
  T(await win.evaluate(() => fmtRel(Date.now() - 5 * 36e5) === 'Il y a 5 h' && fmtRel(Date.now() - 3 * 864e5) === 'Il y a 3 jours'), 'dates relatives');
  T(await win.evaluate(() => { const c = { id: 'x', parentId: null, color: PALETTE[0] }; const codes = [c]; const k1 = codeColorFor('x', codes); codes.push({ id: 'y', parentId: 'x', color: k1 }); const k2 = codeColorFor('x', codes); return k1 !== k2 && k1 !== c.color && codeColorFor(null, codes) !== c.color; }), 'nouveau code : teinte libre ; nouveau sous-code : nuance du parent');
  T(await win.evaluate(() => getComputedStyle(document.getElementById('app')).visibility === 'hidden'), 'accueil : l’interface vide ne transparaît pas derrière la fenêtre de bienvenue');
  // 2. projet d'exemple : migration appliquée
  await win.click('#demo'); await win.waitForTimeout(1200); await win.evaluate(() => document.getElementById('iaNo')?.click()); await win.waitForTimeout(300);
  T(await win.evaluate(() => getComputedStyle(document.getElementById('app')).visibility === 'visible'), 'projet ouvert : l’interface réapparaît');
  const mig = await win.evaluate(() => ({ v: P.palette === PALETTE_V, top: P.codes.filter(c => !c.parentId).every(c => PALETTE.includes(c.color)), journal: P.journal.some(j => /harmonisées/.test(j.text)) }));
  T(mig.v && mig.top, 'projet d’exemple : couleurs harmonisées à l’ouverture', mig);
  // 3. légende repliée
  await win.evaluate(() => { const d = docById(UI.docId); openDoc(d.id); });
  await win.waitForTimeout(600);
  const pill = await win.evaluate(() => { const b = document.querySelector('.legpill'); return b ? b.textContent.trim() : null; });
  T(pill && /\d+ codes/.test(pill), 'légende : une pastille « N codes » dans la barre de la source', pill);
  T(await win.evaluate(() => !document.querySelector('.legend') || getComputedStyle(document.querySelector('.legend')).display === 'none'), 'légende : plus de ligne sous la barre');
  await win.click('.legpill'); await win.waitForTimeout(250);
  const lp = await win.evaluate(() => { const p = document.querySelector('.legpop'); return p ? { rows: p.querySelectorAll('.lrow').length, seg: p.querySelectorAll('[data-hl]').length } : null; });
  T(lp && lp.rows >= 1 && lp.seg === 3, 'légende : la pastille ouvre le surlignage et la liste des codes', lp);
  await win.click('.legpop [data-hl="none"]'); await win.waitForTimeout(400);
  T(await win.evaluate(() => UI.hlMode === 'none' && !document.querySelector('.legpop') && !document.querySelector('#doc .ptext span.hl')), 'légende : « Aucun » masque le surlignage');
  await win.click('.legpill'); await win.waitForTimeout(250); await win.click('.legpop [data-hl="all"]'); await win.waitForTimeout(400);
  T(await win.evaluate(() => UI.hlMode === 'all' && document.querySelectorAll('#doc .ptext span.hl').length > 3), 'légende : « Tous » rétablit le surlignage');
  await win.click('.legpill'); await win.waitForTimeout(250); await win.keyboard.press('Escape'); await win.waitForTimeout(200);
  T(await win.evaluate(() => !document.querySelector('.legpop')), 'légende : Échap referme la fenêtre');
  // 4. surlignage + soulignement toujours visibles, même avec un passage actif
  await win.evaluate(() => { const d = docById(UI.docId); const r = P.refs.find(x => x.docId === d.id && x.end - x.start > 60); openDoc(d.id, { start: r.start, end: r.end }); UI.insp = { type: 'refs', ids: [r.id] }; renderAll(); });
  await win.waitForTimeout(600);
  const hl = await win.evaluate(() => { const other = [...document.querySelectorAll('#doc .ptext span.hl:not(.act)')][0], act = document.querySelector('#doc .ptext span.hl.act'); const bg = e => getComputedStyle(e).backgroundColor; return { other: other && bg(other), act: act && bg(act), sh: other && getComputedStyle(other).boxShadow }; });
  const alpha = c => { const m = /rgba?\(([^)]+)\)/.exec(c || ''); if (!m) return /color\(srgb/.test(c) ? +(/\/ ([\d.]+)/.exec(c)?.[1] ?? 1) : 0; const p = m[1].split(',').map(Number); return p.length > 3 ? p[3] : 1; };
  T(hl.other && alpha(hl.other) > 0.05 && hl.sh && hl.sh !== 'none', 'passage actif : les autres passages gardent surlignage et soulignement', hl);
  T(hl.act && alpha(hl.act) > alpha(hl.other), 'passage actif : son surlignage est renforcé', hl);
  // 5. horodatages discrets, non cliquables sans média
  const ts = await win.evaluate(() => { const t = document.querySelector('#doc .ptext .ts'); return t ? { txt: t.textContent, data: t.hasAttribute('data-t'), col: getComputedStyle(t).color } : null; });
  T(ts && /^\[\d/.test(ts.txt) && !ts.data, 'horodatages en retrait (sans média : non cliquables)', ts);
  // 6. fenêtre de codage : actions sur le passage en haut, une seule ligne en bas
  await win.evaluate(() => { const d = docById(UI.docId); const t = 'Financièrement, elles pèsent peu.'; const s = d.text.indexOf(t); selectOffsets(s, s + t.length, d.id); openCodePopover({ docId: d.id, start: s, end: s + t.length, rect: getSelection().getRangeAt(0).getBoundingClientRect() }); });
  await win.waitForTimeout(400);
  const pop = await win.evaluate(() => { const p = document.getElementById('pop'); const f = p.querySelector('.pop-foot'); return { acts: p.querySelectorAll('.pop-acts [data-pop]').length, icons: p.querySelectorAll('.pop-acts svg').length, footH: f.getBoundingClientRect().height, rx: !!p.querySelector('.pop-acts [data-pop=rx]'), parentAfter: [...p.querySelectorAll('.pi')].some(pi => pi.querySelector('.pp')?.textContent && getComputedStyle(pi.querySelector('.pp')).order === '2') }; });
  T(pop.acts === 2 && pop.icons === 2 && pop.rx, 'fenêtre de codage : « Non citable » et « Mémo » en icônes près de l’extrait', pop);
  T(pop.footH < 56, 'fenêtre de codage : le pied tient sur une ligne', pop);
  T(pop.parentAfter, 'fenêtre de codage : le code d’abord, son parent ensuite', pop);
  await win.keyboard.press('Escape'); await win.waitForTimeout(200);
  // 6 bis. nuancier de l'inspecteur d'un code : les sous-codes suivent
  const sw = await win.evaluate(() => { const p = P.codes.find(c => !c.parentId && childrenOf(c.id).length); UI.view = 'code'; UI.insp = { type: 'code', id: p.id }; renderAll(); const n = document.querySelectorAll('#right .swatches .sw').length; const target = PALETTE.find(h => h !== p.color); document.querySelector(`#right [data-sw="${target}"]`).click(); const kids = childrenOf(p.id); return { n, ok: p.color === target, kids: kids.every((k, i) => k.color === nuance(target, i)) }; });
  T(sw.n === 12 && sw.ok && sw.kids, 'nuancier : douze teintes ; changer la couleur d’un code recolore ses sous-codes en nuances', sw);
  // 7. verre : opaque hors macOS / Windows 11
  T(await win.evaluate(() => !document.documentElement.classList.contains('vibrant')), 'Linux : fenêtre opaque (pas de translucidité)');
  // 8. pas de « (s) » visible dans les écrans principaux
  const leaks = [];
  for (const v of ['code', 'search', 'ana', 'cases', 'method', 'export']) { await win.click(`#nav [data-view=${v}]`); await win.waitForTimeout(600); const t = await win.evaluate(() => document.getElementById('app').innerText); const m = t.match(/[^\n]{0,30}\(s\)[^\n]{0,20}/g); if (m) leaks.push(v + ': ' + m.slice(0, 3).join(' | ')); }
  T(!leaks.length, 'aucun « (s) » à l’écran', leaks);
  T(!errs.length, 'aucune erreur JavaScript', errs);
  console.log(`${ok} ✓, ${ko} ✗`); await app.close(); process.exitCode = ko ? 1 : 0;
})().catch(e => { console.error(e); process.exitCode = 1; });
