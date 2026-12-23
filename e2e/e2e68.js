// Exports confidentiels : une personne de la table est masquée sous toutes ses écritures, dans chaque sortie ; aucun mot ordinaire n'est remplacé.
const { chromium } = require('playwright'); const fs = require('fs'), path = require('path');
const HTML = process.env.GLOSE_HTML || path.join(process.env.GLOSE_APP || path.join(__dirname, '../desktop'), 'app/index.html');
let ok = 0, ko = 0; const T = (c, m, x) => { if (c) { ok++; console.log('✓ ' + m); } else { ko++; console.log('✗ ' + m + (x !== undefined ? ' ' + JSON.stringify(x).slice(0, 2500) : '')); } };
(async () => {
  const b = await chromium.launch(), errs = [], p = await b.newPage({ viewport: { width: 1440, height: 900 } }); p.on('pageerror', e => errs.push(String(e).slice(0, 300)));
  await p.addInitScript(() => {
    localStorage.setItem('glose:toured', '1'); localStorage.setItem('glose:ia', 'off'); localStorage.setItem('glose:prefs', JSON.stringify({ updates: false, ia: 'off' }));
    const F = window.__F = new Map(), enc = d => typeof d === 'string' ? new TextEncoder().encode(d) : new Uint8Array(d);
    const B = { platform: 'darwin', info: async () => ({ host: 'h', version: '4.3.0', shell: 9, platform: 'darwin', keys: [] }), bridgeDir: async () => '/pont', pickSave: async n => '/export/' + n, pickDir: async () => '/export', uiReady: async () => null,
      readFile: async q => F.has(q) ? { data: F.get(q), mtime: 1, size: F.get(q).length } : null, stat: async q => F.has(q) ? { size: F.get(q).length, mtime: 1, isDir: false } : [...F.keys()].some(k => k.startsWith(q + '/')) ? { size: 0, mtime: 1, isDir: true } : null,
      list: async q => { const m = new Map(); for (const k of F.keys()) if (k.startsWith(q + '/')) { const r = k.slice(q.length + 1).split('/'); m.set(r[0], r.length > 1); } return [...m].map(([name, dir]) => ({ name, dir })); },
      mkdir: async () => { }, writeAtomic: async (q, d) => { F.set(q, enc(d)); return { size: 1, mtime: 1 }; }, remove: async q => { for (const k of [...F.keys()]) if (k === q || k.startsWith(q + '/')) F.delete(k); }, copyFile: async (a, c) => { F.set(c, F.get(a)); }, pathForFile: () => null };
    B.trash = B.remove; window.gloseNative = new Proxy(B, { get: (o, k) => k in o ? o[k] : typeof k === 'string' && /^(ia|tr|ponct|prevenir|then|clipWrite)$/.test(k) ? undefined : /^on[A-Z]/.test(k) ? () => { } : async () => null });
  });
  await p.goto('file://' + path.resolve(HTML)); await p.waitForTimeout(600);

  const r = await p.evaluate(async () => {
    const at = ms => new Promise(z => setTimeout(z, ms)), q = buildDemo(); q.id = 'x1'; __F.set('/p/projet-glose.json', new TextEncoder().encode(JSON.stringify(q))); await openProject(new NDir('/p')); document.getElementById('start').style.display = 'none';
    const [d1, d2] = P.documents, enq = P.attributes.find(a => a.name.startsWith('Enquêté')).id, cid = P.codes[0].id;
    P.name = 'Thèse_Kibouz_2026'; P.settings.pseudoTable = [{ from: 'Bernard Kibouz', to: 'Agent A' }, { from: 'Odile Varentin', to: 'Collègue B' }, { from: 'Paul Petit', to: 'Cadre C' }, { from: 'Hélène de Kervézan', to: 'Voisine D' }, { from: 'Marie Lebrac-Zuntz', to: 'Élue E' }];
    d1.privacy = 'pseudo'; d1.pseudonym = 'Agent A'; d1.attrs[enq] = 'Bernard Kibouz'; d1.name = 'Kibouz_entretien_2.docx'; d1.speakers = { ...d1.speakers };
    const pos = (d, t) => { const s = d.text.length + 1; d.text += '\n' + t; addRef(d.id, cid, s, s + t.length, { noUndo: true, comment: 'Vu avec Kibouz et Odile' }); return s; };
    const L = ['Merci Monsieur Kibouz, dit Madame Varentin.', 'Bernard et Odile sont venus avec KIBOUZ [Kibouz].', 'Madame de Kervezan, HELENE, puis Kervézan et Mme Lebrac.', 'Petit, il allait à la ferme avec un petit chien. Hier, Petit est venu.', 'Une robe rose, une marche ; Jean-Bernard et la rue des Lilas.'];
    L.forEach(t => pos(d1, t)); L.forEach(t => pos(d2, t)); const g = d2.text.lastIndexOf('Varentin'); d2.marks.push({ s: g, e: g + 4, t: 'i' });
    P.codes[0].memo = 'Selon Kibouz, puis Varentin.'; P.codes[1].name = 'Conflit Kibouz'; P.memos.push({ id: 'm1', title: 'Appel de Varentin', text: 'Odile rappelle Bernard', links: [], created: 1, modified: 1 });
    P.cases.items[0].name = 'Odile Varentin'; P.cases.items[0].memo = 'amie de Kibouz'; P.framework.codeIds = [cid]; P.framework.cells[d1.id + '|' + cid] = 'Kibouz résiste';
    const J = (text, kind = 'auto') => P.journal.push({ t: Date.now(), kind, text });
    J('Source importée : « Brute Zorglub.docx » (docx)'); J('Source renommée : « Brute Zorglub.docx » → « Kibouz_entretien_2.docx »'); J('Média associé à « Kibouz_entretien_2.docx » : zorglub-kibouz 3.m4a'); J('Source importée : « Tartempion.docx » (docx)'); J('Source retirée du projet : « Tartempion.docx » (3 codages)');
    J('Copie de sauvegarde hors du projet : /Volumes/Tartempion/x (3 fichiers, 2 Mo)'); J('Transcription lancée sur cet ordinateur : « Kibouz_entretien_2.docx » (Tartempion.m4a, b.m4a)'); J('Revoir Kibouz', 'note'); J('Locuteur retiré de « Tartempion.docx » : Jeanne Tartempion'); J('Tours de parole attribués dans « Tartempion.docx » : 3 paragraphe(s) (Jeanne Tartempion, E1)'); J('Source « Tartempion.docx » rattachée au cas « Zoé Tartempion »'); J('Source importée : « Famille » (docx)'); J('Source retirée du projet : « Famille » (0 codages)'); J('Code créé : « Famille »'); J('Correspondance « écho » : Brute Zorglub.docx § 2 ⇄ Kibouz_entretien_2.docx § 3');
    P.xlinks.push({ id: 'xl1', type: XL_TYPES[0][0], note: 'Kibouz répond', created: 1 }); P.xends.push({ id: 'xe1', linkId: 'xl1', docId: d1.id, start: d1.text.indexOf(L[0]), end: d1.text.indexOf(L[0]) + L[0].length }, { id: 'xe2', linkId: 'xl1', docId: d2.id, start: d2.text.indexOf(L[1]), end: d2.text.indexOf(L[1]) + L[1].length });
    P.snapshots.push({ id: 's1', t: 1, label: 'avant Kibouz', codes: [{ id: cid, name: 'Kibouz', depth: 0, refs: 1, color: '#111111' }] }); await save(true);
    EX.conf = true; EX.sel = new Set(P.codes.map(c => c.id)); EX.sub = EX.memos = EX.comments = EX.links = true; EX.scope = {};
    const MOTS = /.{0,40}(kibouz|varentin|bernard(?<!Jean-Bernard)|odile|kerv[ée]zan|h[ée]l[èe]ne|lebrac|zuntz|zorglub|tartempion).{0,20}/gi, lire = async u => { if (u[0] !== 80) return new TextDecoder().decode(u); const z = await JSZip.loadAsync(u); let t = ''; for (const f of Object.values(z.files)) if (!f.dir) t += f.name + '\n' + await f.async('string'); return t; };
    const vrai = P, avant = JSON.stringify([P.name, P.codes, P.documents, P.refs, P.memos, P.journal]), out = {}, fuites = {}, vides = [];
    const run = async (k, f) => { for (const x of [...__F.keys()]) if (x.startsWith('/export/')) __F.delete(x); try { await f(); await at(150); } catch (e) { fuites[k] = 'ERREUR ' + e.message; } let t = ''; for (const [n, u] of __F) if (n.startsWith('/export/')) t += n + '\n' + (await lire(u)).replace(/<\/w:p>/g, '\n').replace(/<[^>]+>/g, ''); if (t.length < 60) vides.push(k); out[k] = t; const m = t.match(MOTS); if (m) fuites[k] = m; };
    const clic = s => () => document.querySelector(s).click();
    for (const [k, f] of Object.entries({ exportQuotesMd, exportQuotesDocx, exportCodebookMd, exportCodebookDocx, exportFrameworkDocx, exportRefsCsv, exportObsidian, exportJournalMd, exportReport, exportLinksXlsx, exportLinksDocx })) await run(k, f);
    for (const t of ['matrix', 'cooc', 'net']) { UI.view = 'ana'; A.tab = t; renderAll(); await at(150); await run('figure ' + t, () => exportFigure('svg')); }
    A.tab = 'matrix'; renderAnalyses(); await at(50); await run('matrice CSV', clic('#qcsv')); A.tab = 'lex'; renderAnalyses(); await at(300); await run('lexique CSV', clic('#lxCsv')); UI.view = 'cases'; renderAll(); await at(50); await run('cas CSV', clic('#caseCsv'));
    const claude = aiContext(), sel = JSON.stringify(claude), mc = sel.match(MOTS); if (mc) fuites['extension Claude'] = mc;
    const note = ['noteFor', 'citeBuild'].map(k => JSON.stringify(k === 'noteFor' ? noteFor({ docId: d1.id, start: d1.text.indexOf(L[0]), end: d1.text.indexOf(L[0]) + 20 }, '{document}, {locuteur}, § {§}', true) : citeBuild({ docId: d1.id, start: d1.text.indexOf(L[0]), end: d1.text.indexOf(L[0]) + L[0].length }, true))).join(); if (MOTS.test(note)) fuites['citer un passage'] = note;
    // retour : ce que Claude a lu masqué se retrouve dans le texte, et une correction rend le nom tel qu'il était écrit
    const loc = aiLocate(d1, 'Merci Monsieur Agent A, dit Madame Collègue B.'), n = paraIndexAt(d1, d1.text.indexOf(L[0])) + 1, texte = claude.sources.find(s => s.id === d1.id).paragraphes[n - 1];
    const ap = 'Merci bien Monsieur Agent A'; relPoser(d1, 'corrections', { paragraphes: [{ paragraphe: n, texte, corrections: [{ at: 0, len: 'Merci Monsieur Agent A'.length, apres: ap }] }] }); const prop = (d1.props || []).map(x => d1.text.slice(0, x.s).slice(-200) + x.neu + d1.text.slice(x.e, x.e + 40)).join(); d1.props = [];
    // avant l'export : ce qui reste incertain est dit
    d2.text += '\nPetit disait non. Petit, viens. Et Kibous aussi. Kibouze encore.'; UI.view = 'export'; XP.cur = 'quotes'; renderExport(); await at(600); const dit = document.querySelector('.xlim')?.textContent || ''; document.querySelector('#xconf').click(); await at(50); const cache = document.querySelector('.xlim')?.hidden; document.querySelector('#xconf').click();
    XP.cur = 'data'; renderExport(); await at(400); const ditData = document.querySelector('.xlim')?.textContent || ''; document.querySelector('#xqdpx').click(); await at(250); const qd = [...document.querySelectorAll('.modal,[role=dialog],dialog')].map(x => x.textContent).join(' ');
    return { fuites, vides, md: out.exportQuotesMd.match(/> « .*/g), journal: out.exportJournalMd.split('\n').slice(-18), nom: out.exportQuotesMd.split('\n')[0], loc: loc?.err || d1.text.slice(loc.start, loc.end), prop, dit, cache, ditData, qd, n: Object.keys(out).length, avant: P === vrai && P.journal.some(j => /Tartempion/.test(j.text)) };
  });
  T(!Object.keys(r.fuites).length && !r.vides.length && r.n >= 17, `${r.n} fichiers relus, l’extension Claude et la citation copiée : aucun nom seul, en capitales, sans accent ou annoté`, { f: r.fuites, v: r.vides, n: r.n });
  const a = r.md.join('\n'), a2 = t => a.includes(t);
  T(a2('Merci Monsieur Agent A, dit Madame Collègue B.') && a2('[prénom masqué] et Collègue B sont venus avec AGENT A [Agent A].') && a2('Madame Voisine D, VOISINE D, puis Voisine D et Mme Élue E.'), 'chaque écriture reçoit le bon pseudonyme ; un prénom que portent deux personnes à masquer devient [prénom masqué]', r.md);
  T(a2('Petit, il allait à la ferme avec un petit chien. Hier, Cadre C est venu.') && a2('Une robe rose, une marche ; Jean-Bernard et la rue des Lilas.'), 'aucun mot ordinaire ni autre prénom n’est remplacé', r.md);
  T(/\[source retirée\]/.test(r.journal.join()) && r.journal.filter(l => /\[fichier\]/.test(l)).length === 2 && /\[dossier\] \(3 fichiers/.test(r.journal.join()) && /« Agent A »/.test(r.journal.join()) && /Code créé : « Famille »/.test(r.journal.join()), 'journal : anciens noms, sources retirées, fichiers son et dossiers masqués', r.journal);
  T(!/kibouz/i.test(r.nom) && /Agent A/.test(r.nom), 'le nom du fichier est masqué', r.nom);
  T(r.loc === 'Merci Monsieur Kibouz, dit Madame Varentin.', 'une citation lue par Claude se retrouve dans le texte', r.loc);
  T(/Merci bien Monsieur Kibouz, dit/.test(r.prop) && !/Bernard Kibouz, dit/.test(r.prop), 'une correction de Claude rend le nom tel qu’il était écrit', r.prop);
  T(/mal transcrit/.test(r.dit) && /«\sPetit\s» \(\d+ fois/.test(r.dit) && /«\sKibous\s»/.test(r.dit) && r.cache === true && /mal transcrit/.test(r.ditData), 'avant l’export, Glose dit ce qu’il ne garantit pas', [r.dit, r.cache, r.ditData]);
  T(/ne respecte pas la confidentialité/.test(r.qd), '.qdpx : prévient que ce format garde les vrais noms', r.qd);
  T(r.avant, 'le projet garde ses vrais noms'); T(!errs.length, 'aucune erreur', errs);
  await b.close(); console.log(`${ok} réussis, ${ko} échec(s)`); process.exit(ko ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
