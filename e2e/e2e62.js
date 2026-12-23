// Interface seule, dans Chromium, avec un disque simulé : projet piégé, exports confidentiels, traces laissées pour Claude, tableur trafiqué.
const { chromium } = require('playwright'); const fs = require('fs'), path = require('path');
const HTML = process.env.GLOSE_HTML || path.join(process.env.GLOSE_APP || path.join(__dirname, '../desktop'), 'app/index.html');
let ok = 0, ko = 0; const T = (c, m, x) => { if (c) { ok++; console.log('✓ ' + m); } else { ko++; console.log('✗ ' + m + (x !== undefined ? ' ' + JSON.stringify(x).slice(0, 1500) : '')); } };
(async () => {
  const b = await chromium.launch(); const errs = [], csp = [];
  const page = async html => {
    const p = await b.newPage({ viewport: { width: 1440, height: 900 } }); p.on('pageerror', e => errs.push(String(e).slice(0, 300))); p.on('console', m => { if (/Content Security|Refused/i.test(m.text())) csp.push(m.text().slice(0, 250)); });
    await p.addInitScript(() => {
      window.__xss = []; window.__x = c => __xss.push(c);
      localStorage.setItem('glose:toured', '1'); localStorage.setItem('glose:ia', 'off'); localStorage.setItem('glose:prefs', JSON.stringify({ updates: false, ia: 'off' }));
      const F = window.__F = new Map(), enc = d => typeof d === 'string' ? new TextEncoder().encode(d) : new Uint8Array(d); window.__lire = q => new TextDecoder().decode(F.get(q) || new Uint8Array());
      const B = { platform: 'darwin', info: async () => ({ host: 'h', version: '4.2.95', shell: 9, platform: 'darwin', keys: [] }), bridgeDir: async () => '/pont', pickSave: async n => '/export/' + n, pickDir: async () => '/export', uiReady: async () => null,
        readFile: async q => F.has(q) ? { data: F.get(q), mtime: 1, size: F.get(q).length } : null, stat: async q => F.has(q) ? { size: F.get(q).length, mtime: 1, isDir: false } : [...F.keys()].some(k => k.startsWith(q + '/')) ? { size: 0, mtime: 1, isDir: true } : null,
        list: async q => { const m = new Map(); for (const k of F.keys()) if (k.startsWith(q + '/')) { const r = k.slice(q.length + 1).split('/'); m.set(r[0], r.length > 1); } return [...m].map(([name, dir]) => ({ name, dir })); },
        mkdir: async () => { }, writeAtomic: async (q, d) => { F.set(q, enc(d)); return { size: 1, mtime: 1 }; }, remove: async q => { for (const k of [...F.keys()]) if (k === q || k.startsWith(q + '/')) F.delete(k); }, copyFile: async (a, c) => { F.set(c, F.get(a)); }, pathForFile: () => null };
      B.trash = B.remove; window.gloseNative = new Proxy(B, { get: (o, k) => k in o ? o[k] : typeof k === 'string' && /^(ia|tr|ponct|prevenir|then)$/.test(k) ? undefined : /^on[A-Z]/.test(k) ? () => { } : async () => null });
    });
    await p.goto('file://' + path.resolve(html)); await p.waitForTimeout(600); return p;
  };
  const nue = path.join(require('os').tmpdir(), 'glose-sans-csp.html'); fs.writeFileSync(nue, fs.readFileSync(HTML, 'utf8').replace(/<meta http-equiv="Content-Security-Policy"[^>]*>/, ''));

  // 1. un projet sain n'est pas touché
  let p = await page(HTML);
  const ancien = fs.readFileSync(path.join(__dirname, 'fixtures/projet-3.9.json'), 'utf8');
  const sain = await p.evaluate(s => { P = buildDemo(); const demo = JSON.parse(JSON.stringify(P)), a = JSON.stringify(demo), n1 = assainir(demo), o = JSON.parse(s), c = JSON.stringify(o), n2 = assainir(o); P = null; return [n1, a === JSON.stringify(demo), n2, c === JSON.stringify(o)]; }, ancien);
  T(sain[0] === 0 && sain[1] && sain[2] === 0 && sain[3], 'projet d’exemple et projet de la 3.9 : aucune valeur touchée', sain);
  const libre = await p.evaluate(() => { const t = `<b>l'"entretien"</b> & \\ été 🙂 =1+1`, o = buildDemo(); o.name = t; o.documents[0].name = t; o.documents[0].memo = t; o.codes[0].name = t; o.memos[0].text = t; o.settings.pseudoTable = [{ from: t, to: t }]; o.documents[0].speakers = { [t]: { role: 'enquete', pseudonym: t, caseId: '' } }; const a = JSON.stringify(o); return [assainir(o), a === JSON.stringify(o)]; });
  T(libre[0] === 0 && libre[1], 'les textes écrits par le chercheur gardent guillemets, chevrons et signes', libre);
  T(await p.evaluate(() => { const o = buildDemo(); o.documents = { a: 1 }; try { assainir(o); return false; } catch (e) { return /abîmé/.test(e.message); } }), 'projet dont la liste des sources est illisible : refusé plutôt qu’ouvert vide');
  await p.close();

  // 2. un projet piégé n'exécute rien. Le verrou et le contrôle à l'ouverture sont essayés l'un sans l'autre.
  const tour = p => p.evaluate(async () => {
    const at = ms => new Promise(z => setTimeout(z, ms)), X = `"'><img src=x onerror=__x(1)>`, o = buildDemo(), d = o.documents[0], cid = o.codes[0].id; o.id = 'pPiege';
    o.folders.push({ id: 'f1', name: 'f', parentId: null, docIds: [d.id], color: '#222222' }); d.edited = { n: 1, last: 1 }; d.ocr = { date: 1, lang: 'fra', confidence: 80 }; d.douteux = [{ s: 3, e: 8 }]; d.media = { path: 'm.mp3', name: 'm', type: 'audio/mpeg' };
    o.snapshots.push({ id: 's1', t: 1, label: 'l', codes: [{ id: cid, name: 'n', depth: 0, refs: 1, color: '#111111' }] });
    const nb = o.refs.filter(r => r.codeId === cid).length, N = JSON.parse(JSON.stringify(o).replaceAll(JSON.stringify(cid), JSON.stringify(cid + X)));
    const saute = /\.(id|docId|codeId|linkId|caseId|typeId|parentId|start|end|s|e|text|t|a|b)$|\.(docIds|codeIds|caseIds|marks|ptypes)\./; let mis = 0;
    (function v(x, ch) { for (const k of Object.keys(x)) { const c = ch + '.' + k; if (x[k] && typeof x[k] === 'object') v(x[k], c); else if (!saute.test(c) && !/^\.(schema|app|palette|type)$/.test(c) && typeof x[k] !== 'boolean') { x[k] = X; mis++; } } })(N, '');
    N.settings.readSize = X; N.settings.margin = X; N.settings.ocrLang = '../x'; N.documents[1].path = '../../../etc/passwd'; N.journal.push({ t: X, kind: X, text: X });
    __F.set('/p/projet-glose.json', new TextEncoder().encode(JSON.stringify(N))); let err = ''; await openProject(new NDir('/p')).catch(e => { err = e.message; }); if (!P) return { ouvert: false, err };
    document.getElementById('start').style.display = 'none'; const vus = new Set(), fait = f => { try { f(); return true; } catch { return false; } };
    for (const v of ['code', 'ana', 'cases', 'search', 'method', 'export']) { UI.view = v; if (fait(renderAll)) vus.add(v); await at(40); }
    for (const t of ['matrix', 'cooc', 'net', 'time', 'lex', 'frame']) { UI.view = 'ana'; A.tab = t; fait(renderAll); await at(30); }
    for (const D of P.documents) { UI.view = 'code'; UI.docId = D.id; UI.insp = { type: 'doc', id: D.id }; fait(renderAll); await at(50); }
    for (const [type, L] of [['code', P.codes], ['case', P.cases.items], ['ref', P.refs], ['memo', P.memos]]) for (const x of L.slice(0, 2)) { UI.insp = { type, id: x.id }; fait(renderInspector); await at(20); }
    await at(200); return { ouvert: true, mis, vues: vus.size, xss: __xss.length, refs: nb > 0 && P.refs.filter(x => x.codeId === P.codes[0].id).length === nb, chemin: P.documents[1].path, note: P.journal.some(j => /contrôlé à l.ouverture/.test(j.text)), copie: [...__F.keys()].some(k => /avant-controle/.test(k)) };
  });
  p = await page(nue); let r = await tour(p); await p.close();
  T(r.ouvert && r.mis > 100 && r.vues >= 5 && r.xss === 0 && r.refs && !r.chemin && r.note && r.copie, 'projet piégé, contrôle à l’ouverture seul : il s’ouvre, rien ne s’exécute, les codages suivent leur code, l’original est gardé', r);
  p = await page(HTML); r = await tour(p);
  T(r.ouvert && r.xss === 0, 'projet piégé, avec le verrou de la page', r);
  const verrou = await p.evaluate(async () => { __xss.length = 0; const b = document.createElement('div'); b.innerHTML = '<img src=x onerror="__x(2)">'; document.body.append(b); const s = document.createElement('script'); s.textContent = '__x(3)'; document.body.append(s); let ev = 'refusé'; try { (0, eval)('1'); ev = 'permis'; } catch { } const net = await fetch('https://exemple.invalid/').then(() => 'permis', () => 'refusé'); await new Promise(z => setTimeout(z, 300)); return { xss: [...__xss], net, regle: /script-src 'sha256-/.test(document.querySelector('meta[http-equiv="Content-Security-Policy"]')?.content || '') && !/script-src[^;]*unsafe/.test(document.querySelector('meta[http-equiv="Content-Security-Policy"]').content), ev }; });
  T(!verrou.xss.length && verrou.regle, 'verrou de la page : un script ajouté après coup ne s’exécute pas', verrou); await p.close(); csp.length = 0;

  // 3. exports confidentiels : chaque fichier écrit est relu
  p = await page(HTML);
  const conf = await p.evaluate(async () => {
    const at = ms => new Promise(z => setTimeout(z, ms)), S = 'Zorglub', MOTS = /.{0,30}(Zorglub|Tartempion|Gaspardine).{0,15}/gi, q = buildDemo(); q.id = 'x1'; __F.set('/p/projet-glose.json', new TextEncoder().encode(JSON.stringify(q))); await openProject(new NDir('/p')); document.getElementById('start').style.display = 'none';
    const [d1, d2, d3, d4] = P.documents; P.settings.pseudoTable = [{ from: S, to: 'Marie' }, { from: 'Jean Tartempion', to: 'Luc Bidon' }];
    P.attributes.push({ id: 'a_v', name: 'Réseau de ' + S, type: 'choice', options: ['ami de ' + S] }); d1.attrs.a_v = 'ami de ' + S; d2.name = 'Doc ' + S; d2.text += '\nJean Tartempion et ' + S + ' parlent, une robe rose, puis Rose est partie.'; const g = d2.text.lastIndexOf('Tartempion'); d2.marks.push({ s: g, e: g + 10, t: 'i' });
    d3.speakers = { ...d3.speakers, Rose: { role: 'enquete', pseudonym: 'Anne' } }; d4.name = 'Notes'; d4.privacy = 'nocite'; d4.speakers = { Gaspardine: { role: 'autre', pseudonym: 'Témoin' } }; P.memos.push({ id: 'm1', title: S, text: 'Gaspardine a dit', links: [], created: 1, modified: 1 });
    P.codes.forEach(c => { c.memo = S; }); P.codes[0].name = 'Code ' + S; P.cases.types[0].name = 'Proches de ' + S; if (P.cases.types[0].attrs[0]) P.cases.types[0].attrs[0].name = 'Lien avec ' + S; P.cases.items[0].name = S; P.journal.push({ t: Date.now(), kind: 'note', text: S });
    for (const c of P.codes) for (const d of P.documents) addRef(d.id, c.id, Math.max(0, d.text.length - 80), d.text.length, { noUndo: true, comment: S }); P.framework.codeIds = [P.codes[0].id]; P.framework.cells[d1.id + '|' + P.codes[0].id] = 'dit ' + S; await save(true);
    EX.conf = true; EX.sel = new Set(P.codes.map(c => c.id)); EX.sub = EX.memos = EX.comments = EX.links = true; EX.scope = {};
    const lire = async u => { if (u[0] !== 80) return new TextDecoder().decode(u); const z = await JSZip.loadAsync(u); let t = ''; for (const f of Object.values(z.files)) if (!f.dir) t += f.name + '\n' + await f.async('string'); return t; };
    const vrai = P, avant = JSON.stringify([P.name, P.codes, P.documents, P.refs, P.memos, P.cases, P.attributes]), out = {}, fuites = [], vides = []; let change = 0;
    const run = async (k, f) => { for (const x of [...__F.keys()]) if (x.startsWith('/export/')) __F.delete(x); try { const v = f(); if (P !== vrai) change++; await v; await at(150); } catch (e) { fuites.push(k + ' ERREUR ' + e.message); } let t = ''; for (const [n, u] of __F) if (n.startsWith('/export/')) t += n + '\n' + (await lire(u)).replace(/<[^>]+>/g, ''); if (t.length < 100) vides.push(k); out[k] = t; const m = t.match(MOTS); if (m) fuites.push(k + ' : ' + m[0]); };
    const clic = s => () => document.querySelector(s).click();
    for (const [k, f] of Object.entries({ exportQuotesMd, exportQuotesDocx, exportCodebookMd, exportCodebookDocx, exportFrameworkDocx, exportRefsCsv, exportObsidian, exportJournalMd, exportReport })) await run(k, f);
    for (const t of ['matrix', 'cooc', 'net']) { UI.view = 'ana'; A.tab = t; renderAll(); await at(150); await run('figure ' + t, () => exportFigure('svg')); }
    A.tab = 'matrix'; renderAnalyses(); await at(50); await run('matrice CSV', clic('#qcsv')); UI.view = 'cases'; renderAll(); await at(50); await run('cas CSV', clic('#caseCsv'));
    const cx = JSON.stringify(aiContext()).match(MOTS); if (cx) fuites.push('Claude : ' + cx[0]);
    const citations = async S => { EX.scope = S; await run('portée', exportReport); const a = out['portée']; await run('portée md', exportQuotesMd); return [(out['portée md'].match(/^> « /gm) || []).length, /portée : .* = ami de Marie/.test(a)]; };
    const portee = await citations({ fAttr: 'a_v', fVal: 'ami de ' + S }); EX.scope = {};
    return { fuites, vides, change, intact: avant === JSON.stringify([P.name, P.codes, P.documents, P.refs, P.memos, P.cases, P.attributes]), portee, rose: /une robe rose, puis Anne est partie/.test(out.exportQuotesMd), exports: Object.keys(out).length };
  });
  T(!conf.fuites.length && !conf.vides.length && conf.exports > 13, `exports confidentiels : ${conf.exports} fichiers relus, aucun nom déclaré`, conf);
  T(!conf.change && conf.intact, 'le projet garde ses vrais noms : la copie masquée ne le remplace jamais', conf);
  T(conf.portee[0] > 0 && conf.portee[1], 'une portée sur une valeur masquée garde ses citations, et s’affiche masquée', conf.portee);
  T(conf.rose, 'un prénom d’une autre source ne remplace pas le mot ordinaire (« une robe rose »)');
  const csv = await p.evaluate(() => [celluleCsv('=1+1'), celluleCsv('-12'), celluleCsv('a "b"'), celluleCsv('-5,2'), celluleCsv('- Bonjour')]);
  T(/'=1\+1/.test(csv[0]) && !/'/.test(csv[1]) && !/'/.test(csv[3]) && /a ""b""/.test(csv[2]), 'CSV : une formule devient du texte, un nombre négatif reste un nombre', csv);
  await p.close();

  // 4. Claude désactivé : plus rien du projet, rien d'ôté aux autres
  p = await page(HTML);
  const cl = await p.evaluate(async () => {
    const at = ms => new Promise(z => setTimeout(z, ms)), E = s => new TextEncoder().encode(s), o = buildDemo(); o.id = 'pA'; __F.set('/p/projet-glose.json', E(JSON.stringify(o))); await openProject(new NDir('/p'));
    const L = (projet, a) => JSON.stringify({ projet, a, t: Date.now(), quoi: 'lecture', outil: 'glose_etat' }) + '\n', deb = L('pB', 1) + L('pA', 2); __F.set('/pont/acces.jsonl', E(deb + L('pB', 3) + L('pA', 4))); localStorage.setItem('glose:aiLogPos:pB', String(deb.length)); localStorage.setItem('glose:aiLogPos:pA', '0');
    __F.set('/pont/suggestions/a.json', E(JSON.stringify({ projet: 'pA', type: 'inconnu' }))); __F.set('/pont/suggestions/b.json', E(JSON.stringify({ projet: 'pB', type: 'inconnu' }))); __F.set('/pont/sens.bin', E('x')); __F.set('/pont/selection.json', E('{}'));
    const oui = setInterval(() => [...document.querySelectorAll('button')].find(b => /^(Activer Claude|Désactiver)$/.test(b.textContent.trim()) && b.offsetParent)?.click(), 50); await aiSetEnabled(true); await at(300); const avant = [...__F.keys()].filter(k => k.startsWith('/pont/')); __F.set('/pont/suggestions/a.json', E(JSON.stringify({ projet: 'pA', type: 'inconnu' }))); __F.set('/pont/sens.bin', E('x'));
    await aiSetEnabled(false); clearInterval(oui); await at(300);
    const reste = __lire('/pont/acces.jsonl'), pos = +localStorage.getItem('glose:aiLogPos:pB'); return { avant, apres: [...__F.keys()].filter(k => k.startsWith('/pont/')), reste, suite: reste.slice(pos), cle: localStorage.getItem('glose:aiLogPos:pA'), etat: JSON.parse(__lire('/pont/etat.json')).enabled };
  });
  T(cl.avant.includes('/pont/contexte.json') && cl.apres.sort().join() === '/pont/acces.jsonl,/pont/etat.json,/pont/suggestions/b.json' && !/pA/.test(cl.reste) && cl.suite.split('\n').filter(Boolean).length === 1 && /"a":3/.test(cl.suite) && cl.cle === null && cl.etat === false, 'désactiver Claude efface ce qui restait du projet, l’autre projet garde le sien et sa place dans la trace', cl);

  const vite = await p.evaluate(async () => { const at = ms => new Promise(z => setTimeout(z, ms)), w = aiWriteState; await closeProject(true).catch(() => { }); P = null; aiWriteState = async (...a) => { await w(...a); await at(120); }; const q = buildDemo(); q.id = 'pV'; __F.set('/v/projet-glose.json', new TextEncoder().encode(JSON.stringify(q))); const f = aiShutdown(); await at(20); await openProject(new NDir('/v')); await f; await at(200); aiWriteState = w; return P?.id; });
  T(vite === 'pV', 'un projet ouvert pendant ce nettoyage reste ouvert', vite);

  // 5. tableur trafiqué, rapport de problème, suppression d'un enregistrement
  const tab = await p.evaluate(async () => {
    const s = XLSX.utils.aoa_to_sheet([['Nom', 'Âge'], ['Ana', 41]]); s.A1.c = [{ a: 'x', t: 'note' }]; const z = await JSZip.loadAsync(XLSX.write({ SheetNames: ['F'], Sheets: { F: s } }, { type: 'array', bookType: 'xlsx' }));
    for (const f of Object.keys(z.files)) if (/comments/.test(f)) z.file(f, (await z.file(f).async('string')).replace(/ref="A1"/, 'ref="__proto__"')); const u = await z.generateAsync({ type: 'uint8array' });
    const brut = (() => { try { XLSX.read(u, { type: 'array' }); } catch { } const k = Reflect.ownKeys(Object.prototype).filter(x => ['c', 't', 'v', 'h', 'w', 'r'].includes(x)); for (const x of k) delete Object.prototype[x]; return k; })();
    const w = lireClasseur(u, { type: 'array' }); return { brut, apres: ['c', 't', 'v', 'h', 'w', 'r'].filter(k => k in {}), lu: XLSX.utils.sheet_to_json(w.Sheets.F) };
  });
  T(!tab.apres.length && tab.lu[0]?.Nom === 'Ana', 'tableur trafiqué : lu, sans rien laisser derrière lui', tab);
  const er = await p.evaluate(() => [errPropre(`Lecture impossible : « Entretien Ana » (/Users/solene/These/Entretien Ana.docx)`), errPropre(`Unexpected token 'M', "Madame X" is not valid JSON`), errPropre('C:\\Users\\Ana\\x.json introuvable'), errPropre("Cannot read properties of undefined (reading 'id')")]);
  T(!/Ana|solene|Madame/.test(er.join()) && /Cannot read properties/.test(er[3]), 'rapport de problème : ni nom de fichier, ni extrait', er);
  T(await p.evaluate(() => ['Enregistrements/../../X', '/etc/x', 'C:\\x', 'file:///x', '..\\x', ''].every(x => !cheminSain(x)) && ['medias-glose/Écoute n°1.m4a', 'a..b/c.wav', 'Séance : 2/x.mp3'].every(cheminSain)), 'chemins : ce qui sort du dossier du projet est refusé, les noms ordinaires passent');
  T(!csp.length, 'le verrou de la page n’a rien bloqué d’utile', csp.slice(0, 5)); T(!errs.length, 'aucune erreur', errs.slice(0, 6));
  await b.close(); fs.rmSync(nue, { force: true }); console.log(`${ok} réussis, ${ko} échec(s)`); process.exit(ko ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
