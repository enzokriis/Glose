// Captures du mode d'emploi prises dans le projet d'exemple (données fictives) : codage, recherche, analyses, cas, méthode, exports, Claude.
// Usage, depuis e2e : xvfb-run -a -s "-screen 0 2400x1500x24" node captures-manuel/ecrans.js   (ONLY=matrix,cooc pour n'en refaire que quelques-unes)
const { ouvrir, lancer } = require('./commun.js');
lancer(async () => {
  const o = await ouvrir('ecrans'), { w, va, photo, zone, W } = o; await o.demo();
  const inspecteur = async (n, max = 880) => { const r = await zone('#right'), f = await zone('#right .isec, #right .btnrow, #right .ihead'); await photo(n, { x: r.x - 6, y: r.y - 6, width: r.width + 12, height: Math.min(f.y + f.height - r.y + 22, r.height + 12, max) }); };
  /* une page, coupée au bas de son contenu (sels), au plus haute comme la fenêtre */
  const page = async (n, sels, droite = 1350) => { await w.mouse.move(700, 2); await W(200); const f = await zone(sels); await photo(n, { x: 88, y: 58, width: droite - 88, height: Math.min(842, f.y + f.height + 24 - 58) }); };
  const FIN = ['#center button', '#center table', '#center p', '#center li', '#center blockquote', '#center small'];
  const fenetre = (n, marge = 22) => photo(n, '#modal .mbox', marge), fermer = () => va(() => { if ($('#modal').style.display === 'flex') closeModal(); }, null, 200);

  // ---------- écran de travail ----------
  await va(() => { const d = docById(UI.docId), ps = paras(d), i = ps.findIndex((p, k) => k > 3 && p.end - p.start > 160), m = newMemo('Publicité des sanctions', [{ t: 'pos', id: d.id, start: ps[i].start + 10, end: ps[i].end }]); m.text = 'Les deux entretiens convergent : la sanction donne une visibilité recherchée. À confronter aux annales de 1923 (Varenne).'; touch(); UI.leftTab = 'codes'; UI.insp = { type: 'doc', id: d.id }; renderAll(); });
  await photo('code'); await photo('stripes', { x: 330, y: 330, width: 800, height: 330 });
  await photo('lefttree', await w.evaluate(() => { const l = $('#left').getBoundingClientRect(), t = $('.ltabs').getBoundingClientRect(); return { x: l.left - 6, y: t.top - 14, width: l.width + 12, height: 290 }; }));
  await w.click('.legpill'); await W(400); await photo('legend', ['.legpill', '.legpop'], [14, 18, 18, 260]); await w.keyboard.press('Escape'); await W(200);
  await w.evaluate(() => $('.mmchip').scrollIntoView({ block: 'center' })); await W(300); await w.click('.mmchip'); await w.waitForSelector('#mmpop.on'); await W(300); await photo('memo-bubble', ['#mmpop', '.mmchip'], 30); await w.keyboard.press('Escape');
  await va(() => { $('#docscroll').scrollTop = 0; openPalette(); }, null, 300); await w.keyboard.type('durc'); await W(400); await photo('palette', '#palette .pbox', 26); await w.keyboard.press('Escape'); await W(200);
  // clic droit sur une source
  await w.click('.ditem >> nth=1', { button: 'right' }); await w.waitForSelector('#ctxmenu'); await W(250); await photo('ctxdoc', ['#ctxmenu', '.ditem', '#left .lsec'], [12, 20, 16, 14]).catch(() => photo('ctxdoc', ['#ctxmenu', '.ditem'], [60, 20, 16, 14])); await w.keyboard.press('Escape'); await va(() => closeCtx(), null, 200);
  // fiche de l'entretien et locuteurs
  await va(() => { const d = docById(UI.docId); d.fiche = { duree: '1 h 05', mode: 'présentiel', enreg: 'oui', consent: 'accord oral, citation pseudonymisée', presents: 'l’enquêtée et l’enquêteur', contact: 'par courriel, via le cabinet', notes: 'Bureau de la secrétaire générale. Interruption de dix minutes (appel).' }; const f = foldState(); f.delete('doc:Fiche de l’entretien'); localStorage.setItem('glose:fold', JSON.stringify([...f])); UI.insp = { type: 'doc', id: d.id }; renderInspector(); });
  await w.evaluate(() => $('.isec.fiche').scrollIntoView({ block: 'center' })); await W(300); await photo('fiche', '.isec.fiche', [10, 12, 10, 12]);
  await va(() => { const f = foldState(); f.add('doc:Fiche de l’entretien'); localStorage.setItem('glose:fold', JSON.stringify([...f])); renderInspector(); const h = $$('#right h4').find(x => /^Locuteurs/.test(x.textContent)); h.scrollIntoView({ block: 'start' }); $('#right').scrollBy(0, -56); });
  { const r = await zone('#right'); await photo('docinsp', { x: r.x - 6, y: r.y + 40, width: r.width + 12, height: 500 }); }
  // recherche dans la source ouverte
  await va(() => { UI.insp = { type: 'doc', id: UI.docId }; openFind('sanction'); }, null, 600); await photo('find', { x: 300, y: 54, width: 840, height: 400 }); await va(() => closeFind());
  // deux sources côte à côte
  await va(() => { UI.docId2 = P.documents.find(d => d.id !== UI.docId && /Entretien/.test(d.name)).id; renderAll(); }, null, 900); await photo('split'); await va(() => { UI.docId2 = null; renderAll(); });
  // dossiers
  await va(() => { const D = r => P.documents.find(x => r.test(x.name)).id, f = (id, name, parentId, ...docIds) => ({ id, name, parentId, order: Date.now(), docIds }); P.folders = [f('f1', 'Assemblée', null, D(/député B/)), f('f2', 'Services', 'f1', D(/secrétaire/)), f('f3', 'Archives', null, D(/Compte rendu/))]; UI.srcMode = 'folders'; renderAll(); });
  await photo('folders', await w.evaluate(() => { const l = $('#left').getBoundingClientRect(), t = $('.ltabs').getBoundingClientRect(); return { x: l.left - 4, y: l.top + 40, width: l.width + 8, height: t.top - l.top - 48 }; }));
  await va(() => { P.folders = []; UI.srcMode = 'type'; renderAll(); });

  // ---------- coder ----------
  await va(() => { for (const [i, n] of ['Usage politique de la sanction', 'Stigmate et tribune', 'Censure', 'Rappel à l’ordre', 'Déontologie', 'Publicité et médias'].entries()) { const c = P.codes.find(x => x.name === n); if (c) c.fav = i + 1; } touch(); renderAll(); });
  const coder = async () => { await va(() => { const d = docById(UI.docId), t = 'Financièrement, elles pèsent peu.', s = d.text.indexOf(t); $(`.para[data-i="${paraIndexAt(d, s)}"]`).scrollIntoView({ block: 'center' }); selectOffsets(s, s + t.length); openCodePopover({ docId: d.id, start: s, end: s + t.length, rect: getSelection().getRangeAt(0).getBoundingClientRect() }); }, null, 600); };
  await coder(); await photo('popover', ['#pop', '.para.sel, #pop'], [70, 20, 20, 330]); await w.keyboard.press('Escape'); await W(200);
  const passage = () => va(() => { getSelection().removeAllRanges(); const d = docById(UI.docId), r = P.refs.find(x => x.docId === d.id && /inscription au procès-verbal/.test(refText(x))); openDoc(d.id, { start: r.start, end: r.end }); UI.insp = { type: 'refs', ids: [r.id] }; renderAll(); $(`.para[data-i="${paraIndexAt(d, r.start)}"]`).scrollIntoView({ block: 'nearest' }); $('#docscroll').scrollTop = 60; }, null, 700);
  await passage(); await inspecteur('refs'); await photo('bounds', { x: 300, y: 54, width: 1140, height: 500 });
  await va(() => { UI.insp = { type: 'memo', id: P.memos[0].id }; renderAll(); }, null, 600); await inspecteur('memo');
  await va(() => { const d = docById(UI.docId), s = d.text.indexOf('Certains en font d’ailleurs'), e = d.text.indexOf('.', s) + 1; openCite({ docId: d.id, start: s, end: e }); }, null, 500); await w.evaluate(() => { const x = $('#modal details'); if (x) x.open = true; }); await W(300); await fenetre('cite'); await fermer();
  await va(() => editParagraph(docById(UI.docId), 2)); await fenetre('editpara'); await fermer();
  await va(() => assignSpeakers(docById(UI.docId), 3)); await fenetre('speakers'); await fermer();
  // correspondances
  await va(() => {
    const A = P.documents.find(d => /secrétaire/.test(d.name)), B = P.documents.find(d => /député B/.test(d.name)), C = P.documents.find(d => /Compte rendu/.test(d.name)), r = (d, t) => { const p = paras(d).find(p => d.text.slice(p.start, p.end).includes(t)), s = d.text.indexOf(t, p.start); return { docId: d.id, start: s, end: d.text.indexOf('.', s) + 1 }; };
    const L = t => paras(t).map(p => t.text.slice(p.start, p.end)); window._r = { A, B, C, r };
    UI.linkFrom = r(A, 'certains présidents de groupe'); linkDialog(r(B, L(B).find(x => /majorité/.test(x)) ? 'La majorité' : L(B)[2].slice(-40)));
    $('#xlNote').value = 'L’instrumentalisation partisane, vue de l’administration et vue de l’opposition.';
  }); await fenetre('relier'); await w.click('#xlOk'); await W(400);
  await va(() => { const { A, B, C, r } = _r, q = d => { const x = P.refs.filter(y => y.docId === d.id); return x; }; const a = q(A), b = q(B), c = q(C); createLink(a.at(-1), c.at(-1), 'formule', 'Le même registre, à un siècle d’écart.'); createLink(a.find(x => /publicité/.test(refText(x))) || a[2], b[1], 'precise', ''); });

  // ---------- recherche ----------
  await va(() => { UI.insp = null; UI.leftTab = 'codes'; setView('search'); }); await w.fill('#sq', 'sanction'); await w.press('#sq', 'Enter'); await W(500);
  await va(() => { UI.search.results.forEach((r, i) => r.on = i % 3 !== 2); renderSearch(); }); await photo('search');

  // ---------- analyses ----------
  const ana = (t, ms = 500) => va(t => { UI.insp = null; UI.ana.tab = t; setView('ana'); renderAll(); }, t, ms);
  await va(() => { UI.insp = null; UI.ana.tab = 'home'; setView('ana'); renderAnalyses(); }); await page('ana-home', FIN);
  await ana('matrix'); await w.click('td[data-cell]:not(.z) >> nth=0'); await W(500); await photo('matrix');
  await ana('cooc'); await page('cooc', FIN, 860); await ana('net', 1200); await photo('net', { x: 88, y: 58, width: 860, height: 800 }); await ana('time'); await page('time', FIN, 860);
  await va(() => { const c = n => P.codes.find(x => x.name === n).id; A.tab = 'query'; A.q.rows = [{ code: c('Usage politique de la sanction'), sub: true }, { op: 'and', code: c('Publicité et médias'), sub: true }]; A.q.unit = 'para'; A.q.near = '0'; setView('ana'); renderAll(); runQuery(); renderAll(); }, null, 900); await page('query', FIN);
  for (const [s, n] of [['links', 'cmp-links'], ['table', 'cmp-table'], ['prox', 'cmp-prox']]) { await va(s => { UI.insp = null; A.tab = 'cmp'; A.cmp.sub = s; A.cmp.code = P.codes.find(x => x.name === 'Régime disciplinaire').id; setView('ana'); renderAll(); }, s, 700); await page(n, FIN, s === 'prox' ? 900 : 1350); }
  // recoder depuis une liste de passages
  await va(() => { UI.ana.tab = 'matrix'; setView('ana'); const c = P.codes.find(x => P.refs.filter(r => r.codeId === x.id).length >= 3); showList(c.name + ' — tout le corpus', P.refs.filter(r => r.codeId === c.id)); }, null, 600);
  const R = await zone('#right'); await w.hover('.plitem >> nth=0 >> .ref'); await W(900); await photo('recode', { x: R.x - 6, y: R.y + 40, width: R.width + 12, height: 470 });
  await w.click('.plitem >> nth=1 >> [data-pla="move"]', { force: true }); await w.waitForSelector('.cpk'); await W(350); await photo('recode-pick', { x: R.x - 126, y: R.y + 40, width: R.width + 132, height: 560 }); await w.keyboard.press('Escape');
  await w.evaluate(() => { $$('[data-plc]').slice(0, 2).forEach(c => { c.checked = true; c.dispatchEvent(new Event('change')); }); }); await W(350); await photo('recode-multi', { x: R.x - 6, y: R.y + 40, width: R.width + 12, height: 470 });

  // ---------- cas, méthode, exports ----------
  await va(() => { UI.insp = null; setView('cases'); }); await page('cases', FIN); await w.click('tr[data-krow] td.num >> nth=0'); await W(500); await inspecteur('caseinsp');
  await va(() => { UI.insp = null; renderAll(); }); await w.check('[data-ksel] >> nth=0'); await w.check('[data-ksel] >> nth=2'); await W(300); await photo('cases-bulk', { x: 88, y: 58, width: 1262, height: 370 }); await va(() => { CS.sel.clear(); renderCases(); });
  const met = t => va(t => { UI.insp = null; UI.method.tab = t; setView('method'); renderMethod(); }, t);
  await met('codebook'); await photo('m_codebook', { x: 88, y: 58, width: 1262, height: 780 }); await met('journal'); await photo('m_journal', { x: 88, y: 58, width: 960, height: 640 }); await met('rel');
  await w.evaluate(() => { for (const c of $$('[data-rc]')) if (['Durcissement', 'Usage politique de la sanction'].includes(codeById(c.dataset.rc || c.value)?.name) && !c.checked) c.click(); const n = $('#rN'); if (n) { n.value = 6; for (const e of ['input', 'change']) n.dispatchEvent(new Event(e, { bubbles: true })); } }); await W(300); await page('m_relsteps', FIN, 1050);
  await w.click('#rStart'); await W(700); await w.evaluate(() => { const b = $('#center input[type=checkbox]'); if (b && !b.checked) b.click(); }); await W(300); await page('m_relrun', FIN, 1050);
  for (let i = 0; i < 8 && await w.$('#rNext'); i++) { await w.evaluate(k => { const b = $$('#center input[type=checkbox]')[k % 2]; if (b && !b.checked) b.click(); }, i); await w.click('#rNext'); await W(300); }
  await W(500); await w.evaluate(() => $('#center').scrollTo(0, 0)); await photo('m_relres', { x: 88, y: 58, width: 962, height: 842 });
  await va(() => { const s = snapshotNow('Première version'); s.t = Date.now() - 21 * 864e5; P.snapshots.push(s); const c = P.codes.find(x => x.name === 'Censure'); c.name = 'Censure (simple et avec exclusion)'; c.memo = 'Sanction votée par l’Assemblée ; inclut désormais la censure avec exclusion temporaire.'; createCode('Tribune médiatique', P.codes.find(x => x.name === 'Usage politique de la sanction').id, true); UI.method.tab = 'codebook'; setView('method'); compareSnapshots(); }, null, 800); await fenetre('diff'); await fermer();
  await va(() => { XP.cur = null; setView('export'); }); await page('export', FIN); await va(() => { XP.cur = 'quotes'; renderExport(); }); await page('export-quotes', FIN);

  // ---------- réglages, Claude ----------
  await va(() => { setView('code'); showSettings('lecture'); }); await fenetre('reglages-lecture', 1); await fermer();
  await va(() => { P.settings.ai = true; aiSettings(); }, null, 600); await fenetre('aiset'); await fermer();
  await va(() => {
    AI.sugs = [
      { type: 'codages', file: 'a', i: 0, date: Date.now(), it: { code: 'Déontologie', source: P.documents[0].name, paragraphe: 8, citation: 'Le régime disciplinaire classique n’était pas fait pour cela', justification: 'Oppose explicitement discipline et déontologie.' } },
      { type: 'codages', file: 'a', i: 1, date: Date.now(), it: { code: 'Objets de la sanction', source: P.documents[0].name, paragraphe: 5, citation: 'On a vu des sanctions pour des tenues, pour des pancartes brandies dans l’hémicycle.', justification: 'Énumère les comportements sanctionnés : nouveau code possible.' } },
      { type: 'definition', file: 'b', i: 0, date: Date.now(), it: { code: 'Stigmate et tribune', definition: 'Usage de la sanction comme ressource symbolique : le sanctionné la revendique auprès de ses soutiens.', inclusion: 'Le sanctionné ou un tiers présente la sanction comme une distinction.', exclusion: 'Simple récit de la sanction (voir Régime disciplinaire).' } }]; aiPoll = async () => { }; aiShowSuggestions();
  }, null, 600); await fenetre('aisug'); await fermer();
  await o.fin();
});
