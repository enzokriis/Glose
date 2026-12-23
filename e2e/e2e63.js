// Citations d'une transcription non relue : signalées dans tous les exports et dans « Citer », jamais dans le texte copié ; paragraphe de méthode sur la transcription.
const { _electron: electron } = require('playwright'); const fs = require('fs'), os = require('os');
const APP = process.env.GLOSE_APP || '/home/claude/glose-app', ELECTRON = require(require.resolve('electron', { paths: [APP] })), JSZip = require(require.resolve('jszip', { paths: [APP + '/../app', APP] }));
const TMP = (process.platform === 'win32' ? os.tmpdir().replace(/\\/g, '/') : '/tmp') + '/g63', UD = TMP + '/ud', PROJ = TMP + '/proj', SHOTS = process.env.GLOSE_SHOTS && process.env.GLOSE_SHOTS + '/e2e63';
let ok = 0, ko = 0; const T = (c, m, x) => { if (c) { ok++; console.log('✓ ' + m); } else { ko++; console.log('✗ ' + m + (x !== undefined ? ' ' + JSON.stringify(x) : '')); } };
const nb = (t, re) => (t.match(re) || []).length, NR = /transcription non relue/g;
(async () => {
  fs.rmSync(TMP, { recursive: true, force: true }); for (const d of [UD, PROJ, SHOTS].filter(Boolean)) fs.mkdirSync(d, { recursive: true });
  const app = await electron.launch({ timeout: 90000, executablePath: ELECTRON, args: [APP, '--no-sandbox', '--lang=fr-FR', `--user-data-dir=${UD}`], env: { ...process.env, ELECTRON_DISABLE_SECURITY_WARNINGS: '1' } });
  const errs = [], w = await app.firstWindow(); w.setDefaultTimeout(20000); await w.waitForLoadState('domcontentloaded'); w.on('pageerror', e => errs.push(String(e.stack || e))); await w.setViewportSize({ width: 1440, height: 900 }).catch(() => { });
  await app.evaluate(({ dialog }, p) => { dialog.showOpenDialog = async () => ({ canceled: false, filePaths: [p] }); }, PROJ);
  await w.evaluate(() => { localStorage.setItem('glose:toured', '1'); localStorage.setItem('glose:prefs', JSON.stringify({ updates: false, ia: 'off' })); localStorage.setItem('glose:ia', 'off'); localStorage.setItem('glose:aiInstalled', '99'); localStorage.setItem('glose:lastVersion', APP_VERSION); localStorage.setItem('glose:lastRelease', APP_RELEASE); });
  await w.reload(); await w.waitForTimeout(900); await w.click('#newNative'); await w.waitForSelector('#npGo'); await w.fill('#npName', 'Relecture'); await w.click('#npGo'); await w.waitForFunction(() => P && !document.documentElement.classList.contains('starting')); await w.waitForTimeout(1200); await w.evaluate(() => { closeModal(); startTour(TOUR.length); });
  // quatre sources : transcription non relue, relue, ancienne (état inconnu), document écrit
  await w.evaluate(() => {
    const doc = (id, name, transcript) => P.documents.push({ id, name, kind: 'txt', text: `Enquêteur : Vous veniez souvent ?\n${name.split(' ')[1]} : Oui, tous les jours avant la séance de ${id}.`, marks: [], ptypes: {}, memo: '', attrs: {}, caseIds: [], speakers: { 'Enquêteur': { role: 'enqueteur', caseId: '', pseudonym: '' }, [name.split(' ')[1]]: { role: 'enquete', caseId: '', pseudonym: '' } }, importedAt: Date.now(), ...(transcript ? { transcript } : {}) });
    const base = { format: 'json', segments: 9, timed: true };
    doc('dA', 'Entretien Solène', { ...base, relue: false, glose: 'large', voix: 'auto', propre: { le: 1, n: 1204, h: 1200, r: 4, ponct: 1 } });
    doc('dB', 'Entretien Karim', { ...base, relue: Date.now(), glose: 'turbo', claude: { c: 3, f: 4, t: 1, non: 2 }, nettoyee: 1 });
    doc('dC', 'Entretien Ancien', { ...base }); doc('dD', 'Note Terrain');
    P.codes.push({ id: 'k1', name: 'Fréquentation', color: '#5B7BA6', parentId: null, memo: '', order: 0, exampleRefId: 'rA' });
    for (const d of P.documents) { const s = d.text.indexOf('Oui'); P.refs.push({ id: 'r' + d.id[1], docId: d.id, codeId: 'k1', start: s, end: d.text.length, comment: '', created: Date.now() }); }
    P.xlinks = [{ id: 'x1', type: XL_TYPES[0][0], note: '', created: Date.now() }]; P.xends = ['dA', 'dB'].map((id, i) => ({ id: 'e' + i, linkId: 'x1', docId: id, start: docById(id).text.indexOf('Oui'), end: docById(id).text.length }));
    for (const d of P.documents) resetDocCaches(d); touch(); renderAll();
    window.SORTIES = {}; saveBlob = async (b, n) => { const u = new Uint8Array(await b.arrayBuffer()); let s = ''; for (const c of u) s += String.fromCharCode(c); SORTIES[n.split('.').pop() + (/^(Livre|Corr|Comp)/.exec(n)?.[0] || '')] = btoa(s); };
    EX.sel = new Set(['k1']); EX.scope = {}; A.cmp.code = 'k1'; A.cmp.docs = null; A.scope = A.scope || {};
  });
  const sortir = async f => { await w.evaluate(async f => { SORTIES = {}; await (0, eval)(f)(); }, f); await w.waitForFunction(() => Object.keys(SORTIES).length); return Buffer.from(await w.evaluate(() => Object.values(SORTIES)[0]), 'base64'); };
  const mot = async b => (await (await JSZip.loadAsync(b)).file('word/document.xml').async('string')).replace(/<\/w:p>/g, '\n').replace(/<[^>]+>/g, '').replace(/&#39;|&apos;/g, "'");
  const ligne = (t, re) => t.split('\n').filter(l => re.test(l));
  // 1. chaque export : la seule transcription non relue est signalée, à côté de la référence, pas dans la citation
  const md = (await sortir('exportQuotesMd')).toString(); T(nb(md, NR) === 1 && /^> — .*Solène.* · transcription non relue$/m.test(md) && /1 citation sur 4 vient d’une transcription/.test(md), 'Markdown', md);
  const dx = await mot(await sortir('exportQuotesDocx')); T(nb(dx, NR) === 1 && ligne(dx, NR)[0].startsWith('— ') && /1 citation sur 4/.test(dx) && /« Oui, tous les jours avant la séance de dA\. »/.test(dx), 'Word', dx);
  const ht = (await sortir('exportReport')).toString(); T(nb(ht, NR) === 1 && /<p class="src">— [^<]*Solène[^<]* · transcription non relue/.test(ht) && /1 citation sur 4/.test(ht), 'rapport HTML');
  const cs = (await sortir('exportRefsCsv')).toString().split('\n').map(l => l.split(';').at(-1)); T(cs[0] === '"Transcription"' && cs.slice(1).sort().join() === '"","","non relue","relue"', 'tableau CSV : une colonne ajoutée à la fin', cs);
  const lc = await mot(await sortir('exportCodebookDocx')); T(nb(lc, NR) === 1, 'livre de codes : l’exemple type', lc);
  const co = await mot(await sortir('exportLinksDocx')); T(nb(co, NR) === 1 && /Solène, § 2 · transcription non relue/.test(co), 'correspondances', co);
  const cp = await mot(await sortir('exportCompareDocx')); T(nb(cp, NR) === 1, 'tableau comparatif', cp);
  const ob = await w.evaluate(() => [...obsidianFiles().values()].join('\n')); T(nb(ob, NR) === 1 && /Solène\]\], § 2 · transcription non relue/.test(ob), 'Obsidian');
  // homonymes : chaque élément garde sa fiche, chaque lien mène à la sienne (« Agent A » et « agent a » sont un même fichier sur Mac et Windows)
  const ho = await w.evaluate(() => {
    const garde = structuredClone(P), conf = EX.conf; EX.conf = true;
    for (const [id, ps, memo] of [['dA', 'Agent A', 'mémo un'], ['dB', 'Agent A', 'mémo deux'], ['dC', 'agent a', 'mémo trois']]) Object.assign(docById(id), { privacy: 'pseudo', pseudonym: ps, memo });
    P.cases.items.push({ id: 'c1', typeId: P.cases.types[0]?.id, name: 'Index', attrs: {}, memo: 'cas un' }, { id: 'c2', typeId: P.cases.types[0]?.id, name: 'Fréquentation', attrs: {}, memo: 'cas deux' }); docById('dA').caseIds = ['c2'];
    for (const [id, l] of [['m1', 'dB'], ['m2', 'dC']]) P.memos.push({ id, title: 'Idée', text: 'texte ' + id, links: [{ t: 'doc', id: l }], created: 1, modified: 1 });
    const f = [...obsidianFiles()]; Object.assign(P, garde); EX.conf = conf; for (const d of P.documents) resetDocCaches(d); renderAll(); return f;
  });
  const noms = ho.map(([n]) => n), bas = noms.map(n => n.split('/').pop().toLowerCase()), fiche = Object.fromEntries(ho), lie = [...new Set(ho.flatMap(([, t]) => [...t.matchAll(/\[\[([^\]]+)\]\]/g)].map(m => m[1])))];
  T(noms.length === 10 && new Set(bas).size === 10 && ['mémo un', 'mémo deux', 'mémo trois', 'cas un', 'cas deux', 'texte m1', 'texte m2'].every(x => ho.filter(([, t]) => t.includes(x)).length === 1), 'Obsidian : aucune fiche n’en écrase une autre', noms);
  T(noms.includes('Sources/Agent A.md') && noms.includes('Sources/Agent A (2).md') && noms.includes('Sources/agent a (3).md') && noms.includes('Cas/Fréquentation (cas).md') && noms.includes('Cas/Index (cas).md') && noms.includes('Mémos/Idée (2).md'), 'Obsidian : homonymes numérotés', noms);
  T(lie.every(l => noms.some(n => n.endsWith('/' + l + '.md'))) && fiche['Mémos/Idée.md']?.includes('[[Agent A (2)]]') && fiche['Mémos/Idée (2).md']?.includes('[[agent a (3)]]') && fiche['Sources/Agent A.md']?.includes('[[Fréquentation (cas)]]'), 'Obsidian : chaque lien mène à la bonne fiche', lie);
  // 2. « Citer » prévient, sans rien ajouter à ce qui se copie
  const citer = id => w.evaluate(async id => { const r = P.refs.find(x => x.docId === id); openCite(r); await new Promise(z => setTimeout(z, 200)); const x = { avis: $('.ctnr')?.textContent || '', c: citeBuild(r, false).plain + noteFor(r, P.settings.noteTpl, false) }; return x; }, id);
  let c = await citer('dA'); T(/réécoutez ce passage/.test(c.avis) && !/relue/.test(c.c), '« Citer » : un avis, rien dans la copie', c); if (SHOTS) await w.screenshot({ path: SHOTS + '/citer.png' });
  T((await citer('dB')).avis === '' && (await citer('dC')).avis === '' && (await citer('dD')).avis === '', 'aucun avis pour un entretien relu, un état inconnu ou un document écrit'); await w.evaluate(() => closeModal());
  // 3. paragraphe de méthode
  const presse = () => app.evaluate(async ({ clipboard }) => { if (clipboard.readHTML) return { text: clipboard.readText(), html: clipboard.readHTML() }; const lire = async t => { for (const x of await clipboard.read()) if (x.types.includes(t)) { const b = await x.getType(t); return typeof b === 'string' ? b : b.text(); } return ''; }; return { text: await lire('text/plain'), html: await lire('text/html') }; });
  let colle; const page = async () => { if (!(await w.evaluate(() => { XP.cur = 'method'; UI.view = 'export'; renderAll(); return !!$('#xmeth'); }))) return ''; await w.click('#xmeth'); await w.waitForFunction(() => /Copié/.test($('#xmeth').textContent)); colle = await presse(); return colle.text; };
  let p = await page(); console.log('  ' + p);
  T(/^2 entretiens ont été transcrits automatiquement avec Whisper \(modèles large-v3 pour 1 entretien et large-v3-turbo pour 1 entretien\)/.test(p) && /1 entretien a été transcrit avec \[outil/.test(p), 'modèles, et part transcrite ailleurs', p);
  T(/1\s200 hésitations et 4 reprises/.test(p) && /non strictement littéral/.test(p) && /ponctuation a été rétablie automatiquement dans 1 entretien/.test(p) && /changements de locuteur ont été repérés automatiquement dans 1 entretien/.test(p), 'nettoyage, ponctuation et locuteurs', p);
  T(/Claude, un modèle de langage en ligne \(Anthropic\)/.test(p) && /8 ont été acceptées et 2 refusées/.test(p), 'Claude : service en ligne, propositions acceptées et refusées', p);
  T(/1 entretien a ensuite été relu \[.*\] ; 1 entretien n’a pas encore été relu ; \[relecture de 1 entretien : à préciser\]\.$/.test(p) && !/Solène|Karim|Ancien/.test(p), 'relecture : relus, non relus, inconnus ; aucun nom', p);
  if (SHOTS) for (const [n, cl] of [['clair', ''], ['sombre', 'dark'], ['contraste', 'hc']]) { await w.evaluate(c => { if (c) document.documentElement.classList.add(c); }, cl); await w.waitForTimeout(300); await w.screenshot({ path: `${SHOTS}/methode-${n}.png` }); await w.evaluate(c => { if (c) document.documentElement.classList.remove(c); }, cl); }
  T(await w.evaluate(() => { const x = $$('.xrow .btn').map(b => b.getBoundingClientRect().right); return x.length === 5 && x.every(v => Math.abs(v - x[0]) < 1); }), 'une ligne comme les autres, bouton aligné');
  T(nb(colle.html, /background:\s*yellow/g) === nb(p, /\[/g) && nb(p, /\[/g) === 4, 'collé dans Word, chaque crochet à compléter est surligné', colle.html);
  // 4. relu : tout disparaît ; annuler le ramène
  await w.evaluate(() => relMarquer(docById('dA'))); T(nb((await sortir('exportQuotesMd')).toString(), /relue/g) === 0 && (await citer('dA')).avis === '', 'marqué comme relu : plus aucune mention'); await w.evaluate(() => closeModal());
  await w.evaluate(() => undo()); T(nb((await sortir('exportQuotesMd')).toString(), NR) === 1, 'annuler : la mention revient');
  await w.evaluate(() => { for (const d of P.documents) if (d.transcript) d.transcript = { ...d.transcript, relue: 5, glose: 'large', voix: undefined, propre: undefined, claude: undefined, nettoyee: undefined }; }); p = await page();
  T(p === '3 entretiens ont été transcrits automatiquement avec Whisper (modèle large-v3), exécuté sur l’ordinateur de travail par le logiciel Glose, sans envoi des enregistrements à un service en ligne. Tous les entretiens transcrits ont ensuite été relus [en réécoutant l’enregistrement : à préciser].', 'cas simple : deux phrases', p);
  await w.evaluate(() => { for (const d of P.documents) delete d.transcript; }); T(await page() === '' && !(await w.$('#xmeth')), 'sans transcription automatique : rien sur la page');
  T(!errs.length, 'aucune erreur dans la page', errs.slice(0, 3)); console.log(`${ok} vérifications, ${ko} échec(s)`); await app.close(); process.exit(ko ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
