// Instantanés de l'interface (sans Electron) : Chromium ouvre app/dist/Glose.html, charge le projet d'exemple,
// parcourt les onglets, inspecteurs, menus, outils d'analyse, exports et réglages, et relève le HTML de chaque écran.
// Sert de filet pendant la refonte des couches v31–v38 : un déplacement de code sans changement de comportement
// doit laisser tous les écrans identiques. Rien n'est rangé dans le dépôt : on compare deux constructions.
//   GLOSE_HTML=<avant>/Glose.html node instantanes.js --enregistrer=/tmp/avant
//   node instantanes.js --comparer=/tmp/avant      (échec si un écran a changé ; GLOSE_SHOTS reçoit les écrans changés)
// GLOSE_CHROMIUM : chemin d'un Chromium déjà installé, si Playwright n'a pas téléchargé le sien.
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const HTML = process.env.GLOSE_HTML || path.join(__dirname, '..', 'app', 'dist', 'Glose.html');
const arg = k => process.argv.find(a => a.startsWith(`--${k}=`))?.slice(k.length + 3);
const SAVE = arg('enregistrer'), CMP = arg('comparer');

// le HTML d'un écran, rendu comparable : les identifiants et dates viennent d'un hasard et d'une horloge figés,
// il ne reste qu'à aplatir les blancs et à retirer les éléments de bibliothèques embarquées
// la hauteur estimée d'une fiche hors écran (contain-intrinsic-size) ne se voit pas : elle ne compte pas comme un écart
const norm = h => h.replace(/<script[\s\S]*?<\/script>/g, '').replace(/(<div class="ref"[^>]*) style="contain-intrinsic-size: auto [\d.]+px;"/g, "$1").replace(/>\s+</g, '><').replace(/\s+/g, ' ').replace(/></g, '>\n<').trim() + '\n';

async function grab(p, sels = ['#app', '#pop', '#modal', '#dlg', '#palette', '#tour', '#toast']) {
  // l'application, puis les fenêtres et menus visibles (ceux qui sont cachés gardent le contenu de l'écran précédent)
  return p.evaluate(sels => {
    const shown = e => getComputedStyle(e).display !== 'none' && e.innerHTML.trim();
    const out = [];
    for (const s of sels) { const e = document.querySelector(s); if (e && (s === '#app' || shown(e))) out.push(`<!-- ${s} -->` + e.outerHTML); }
    for (const e of document.body.children) if (!sels.includes('#' + e.id) && !['SCRIPT', 'STYLE'].includes(e.tagName) && e.id !== 'start' && shown(e)) out.push(`<!-- body>${e.tagName.toLowerCase()}${e.id ? '#' + e.id : ''} -->` + e.outerHTML);
    return out.join('\n');
  }, sels);
}

(async () => {
  const b = await chromium.launch(process.env.GLOSE_CHROMIUM ? { executablePath: process.env.GLOSE_CHROMIUM } : {}); const ctx = await b.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1, locale: 'fr-FR', timezoneId: 'Europe/Paris', reducedMotion: 'reduce' });
  const p = await ctx.newPage();
  const errs = []; p.on('pageerror', e => errs.push(String(e))); p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  await p.clock.setFixedTime(new Date('2026-03-02T10:00:00+01:00'));
  await p.addInitScript(() => {
    // hasard reproductible (mulberry32) : identifiants et couleurs identiques d'un passage à l'autre
    let s = 0x9e3779b9; Math.random = () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
    localStorage.setItem('glose:prefs', JSON.stringify({ updates: false })); localStorage.setItem('glose:ia', 'off'); localStorage.setItem('glose:toured', '1');
  });
  await p.goto('file://' + HTML); await p.waitForSelector('#demo');
  const settle = () => p.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(r, 120)))));
  // fermer ce qu'un écran a ouvert, comme le fait l'application (les fenêtres se cachent par style.display)
  const close = () => p.evaluate(() => { try { closeCtx(); } catch { } try { closePop(); } catch { } if (document.querySelector('#modal')?.style.display === 'flex') closeModal(); for (const s of ['#dlg', '#palette']) { const e = document.querySelector(s); if (e) e.style.display = 'none'; } });
  const shots = [];
  const shot = async (name, fn) => {
    if (fn) await fn(); await settle(); shots.push([name, norm(await grab(p))]); await close(); await settle();
  };

  await shot('00-accueil', async () => { });
  await p.click('#demo'); await settle();
  const docs = await p.evaluate(() => P.documents.map(d => d.id)), codes = await p.evaluate(() => P.codes.filter(c => !c.parentId).slice(0, 3).map(c => c.id));
  await shot('01-codage-source', async () => { });
  for (const [i, id] of docs.entries()) await shot(`02-source-${i + 1}`, () => p.evaluate(id => { UI.docId = id; UI.insp = { type: 'doc', id }; renderAll(); }, id));
  for (const [i, id] of codes.entries()) await shot(`03-inspecteur-code-${i + 1}`, () => p.evaluate(id => { UI.insp = { type: 'code', id }; showInspector(); renderInspector(); }, id));
  for (const t of ['docs', 'codes', 'cases', 'memos']) await shot(`04-volet-gauche-${t}`, () => p.evaluate(t => { UI.leftTab = t; renderLeft(); }, t));
  await p.evaluate(id => { UI.leftTab = 'docs'; UI.docId = id; UI.insp = { type: 'doc', id }; renderAll(); }, docs[0]);
  await shot('05-menu-source', () => p.evaluate(id => docMenu(docById(id), 200, 200), docs[0]));
  await shot('05-menu-texte', async () => { const para = await p.$('article.docview .para:nth-of-type(3)'); const bx = await para.boundingBox(); await p.mouse.click(bx.x + 30, bx.y + 6, { button: 'right' }); });
  await shot('06-fenetre-codage', () => p.evaluate(() => { const d = docById(UI.docId); const i = d.text.indexOf('rappel'); openCodePopover({ docId: d.id, start: i, end: i + 20 }); }));
  await shot('07-palette', () => p.click('#palBtn'));
  for (const v of ['search', 'ana', 'cases', 'method', 'export']) {
    await shot(`10-vue-${v}`, () => p.evaluate(v => setView(v), v));
    // chaque carte ou outil propre à la vue
    const tools = await p.evaluate(() => [...document.querySelectorAll('#center [data-atab], #center [data-mtab], #center [data-xp]')].map(e => { const a = [...e.attributes].find(a => a.name.startsWith('data-')); return [a.name, a.value]; }));
    for (const [k, val] of tools.slice(0, 12)) await shot(`11-${v}-${val}`, async () => { const e = await p.$(`#center [${k}="${val}"]`); if (!e) throw new Error(`${k}=${val} introuvable`); await e.click({ timeout: 5000 }); });
    await p.evaluate(() => setView('code')); await settle();
  }
  await shot('12-recherche-texte', () => p.evaluate(() => { setView('search'); const q = document.querySelector('#center input[type=search], #center input'); if (q) { q.value = 'sanction'; q.dispatchEvent(new Event('input', { bubbles: true })); } if (typeof runSearch === 'function') runSearch(); }));
  await p.evaluate(() => setView('code')); await settle();
  const stabs = await p.evaluate(() => ST_TABS.map(t => t[0]));
  for (const t of stabs) await shot(`20-reglages-${t}`, () => p.evaluate(t => showSettings(t), t));

  await b.close();
  if (errs.length) { console.log('✗ erreurs JavaScript :', errs); process.exitCode = 1; }
  if (!SAVE && !CMP) { console.log(`${shots.length} écrans relevés ; --enregistrer=<dossier> ou --comparer=<dossier>`); return; }
  const DIR = SAVE || CMP; fs.mkdirSync(DIR, { recursive: true });
  let ok = 0, ko = 0; const seen = new Set();
  for (const [n, h] of shots) {
    const f = path.join(DIR, n + '.html'); seen.add(n + '.html');
    if (SAVE) { fs.writeFileSync(f, h); ok++; continue; }
    const old = fs.existsSync(f) ? fs.readFileSync(f, 'utf8') : null;
    if (old === h) { ok++; continue; }
    ko++; const a = (old || '').split('\n'), c = h.split('\n'); let i = 0; while (i < a.length && a[i] === c[i]) i++;
    console.log(`✗ ${n} : ${old == null ? 'écran absent de la référence' : 'différent, ligne ' + (i + 1)}`);
    if (old != null) console.log('   avant : ' + (a[i] || '').slice(0, 200) + '\n   après : ' + (c[i] || '').slice(0, 200));
    if (process.env.GLOSE_SHOTS) { fs.mkdirSync(process.env.GLOSE_SHOTS, { recursive: true }); fs.writeFileSync(path.join(process.env.GLOSE_SHOTS, n + '.apres.html'), h); if (old != null) fs.writeFileSync(path.join(process.env.GLOSE_SHOTS, n + '.avant.html'), old); }
  }
  if (CMP) for (const f of fs.readdirSync(DIR)) if (!seen.has(f)) { ko++; console.log(`✗ ${f} : écran de la référence qui n’a pas été relevé`); }
  console.log(`${SAVE ? 'enregistrés' : 'identiques'} : ${ok}, différents : ${ko}, écrans : ${shots.length}`);
  if (ko) process.exitCode = 1;
})().catch(e => { console.error(e); process.exit(1); });
