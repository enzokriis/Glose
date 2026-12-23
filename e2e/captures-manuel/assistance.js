// Captures du mode d'emploi pour l'assistance locale, avec le vrai modèle et le corpus fictif des tests (e2e/ia-corpus.json).
// Usage, depuis e2e : GLOSE_IA_SOURCE=… xvfb-run -a -s "-screen 0 2400x1500x24" node captures-manuel/assistance.js
// GLOSE_IA_SOURCE : dossier où sont déjà téléchargés les fichiers de la version « ia-4 » (manifeste.json et les .gz) ; sinon, ils viennent de GitHub.
const { ouvrir, lancer, fs } = require('./commun.js'), C = require('../ia-corpus.json');
lancer(async () => {
  const o = await ouvrir('assistance', { assistance: true }), { w, va, photo, zone, W } = o, F = [[], [], [], []], N = ['Entretien, député A', 'Entretien, députée B', 'Entretien, député C', 'Entretien, secrétaire général'];
  Object.values(C.themes).flat().forEach((t, i) => F[i % 4].push(t)); C.filler.forEach((t, i) => F[i % 4].splice(1 + (i * 3) % F[i % 4].length, 0, t));
  F.forEach((L, i) => fs.writeFileSync(`${o.PROJ}/${N[i]}.txt`, L.map((p, k) => (k % 3 ? '' : 'Enquêté : ') + p).join('\n\n')));
  await w.click('#newNative'); await w.waitForSelector('#npGo'); await w.fill('#npName', 'Discipline parlementaire'); await w.click('#npGo'); await w.waitForSelector('#idoit'); await w.click('#idoit');
  await w.waitForSelector('#iaYes'); await W(500); await photo('ia-question', '#modal .mbox', 22); await w.click('#iaYes');
  await w.waitForFunction(() => IA.phase === 'pret', null, { timeout: 120000, polling: 500 });
  await va(C => {
    startTour(TOUR.length); for (const [t, def] of Object.entries(C.defs)) createCode(t, null, true).memo = def;
    for (const [t, L] of Object.entries(C.themes)) L.slice(0, 4).forEach(p => { const d = P.documents.find(d => d.text.includes(p)), i = d.text.indexOf(p); addRef(d.id, P.codes.find(c => c.name === t).id, i, i + p.length, { noUndo: true }); }); touch(); renderAll();
  }, C);
  await w.waitForFunction(() => { iaCounts(); return IA.todo > 0 && IA.done >= IA.todo && !IA.busy && !iaNeeded(1).length; }, null, { timeout: 180000, polling: 500 });
  const p = await w.evaluate(C => { for (const th of ['Médias', 'Argent', 'Humour', 'Président', 'Groupe', 'Procédure']) for (const t of C.themes[th].slice(4)) { const d = P.documents.find(x => x.text.includes(t)), s = d.text.indexOf(t), h = iaHash(iaNorm(t)), r = iaSugFor(d.id, s, s + t.length, VS.slot.get(h), h); if (r.sug[0]?.fort && codeById(r.sug[0].id).name === th) return { doc: d.id, s, e: s + t.length, th }; } return null; }, C);
  const montrer = () => va(p => { UI.insp = { type: 'doc', id: p.doc }; setView('code'); openDoc(p.doc); $(`.para[data-i="${paraIndexAt(docById(p.doc), p.s)}"]`).scrollIntoView({ block: 'center' }); }, p, 600);
  await montrer(); await va(p => { selectOffsets(p.s, p.e, p.doc); openCodePopover({ docId: p.doc, start: p.s, end: p.e, rect: getSelection().getRangeAt(0).getBoundingClientRect() }); }, p);
  await w.waitForSelector('#poplist .pi.sug'); await w.hover('#poplist .pi.sug'); await W(400); await photo('ia-proposition', '#pop', [50, 20, 20, 330]); await w.keyboard.press('Escape');
  await montrer(); await va(p => iaSimilarFrom(p.doc, p.s, p.e), p, 900); const R = await zone('#right'), droite = (n, h) => photo(n, { x: R.x - 6, y: R.y + 40, width: R.width + 12, height: h });
  await droite('ia-semblables', 600);
  await va(t => { const id = P.codes.find(c => c.name === t).id; UI.codeId = id; UI.insp = { type: 'code', id }; renderLeft(); renderInspector(); }, p.th, 1000); await w.evaluate(() => { document.querySelector('#right .iasec').scrollIntoView({ block: 'start' }); document.querySelector('#right .iasec').closest('#right').scrollBy?.(0, -60); }); await W(300); await droite('ia-code', 640);
  await va(() => { iaEchoes(); UI.insp = null; A.tab = 'cmp'; A.cmp.sub = 'links'; setView('ana'); renderAll(); }, null, 1200);
  if (await w.$('.echosug')) { await w.evaluate(() => document.querySelector('.echosug').scrollIntoView({ block: 'start' })); await W(300); const e = await zone('.echosug', 14); await photo('ia-echos', { ...e, height: Math.min(e.height, 470) }); } else console.log('pas d’écho à montrer');
  await va(() => { UI.insp = null; UI.leftTab = 'codes'; SR.order = 'pert'; setView('search'); }); await w.fill('#sq', 'retenue sur l’indemnité'); await w.press('#sq', 'Enter'); await w.waitForFunction(() => UI.search.results.some(r => r.sem), null, { timeout: 15000 }); await W(500); await photo('ia-recherche', { x: 0, y: 0, width: 1440, height: 640 });
  await va(() => showSettings('ia'), null, 600); await photo('ia-reglages', '#modal .mbox', 1);
  await o.fin();
});
