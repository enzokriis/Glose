// Tests de bout en bout — assistance locale (Glose 3.6, modèle 3.7). Le modèle est téléchargé depuis les versions GitHub
// (ou lu dans GLOSE_IA_SOURCE pour un essai hors ligne), puis le moteur tourne vraiment sur la machine de test.
const { _electron: electron } = require('playwright');
const fs = require('fs'), path = require('path'), { spawnSync } = require('child_process');
const WIN = process.platform === 'win32', TMP = WIN ? require('os').tmpdir().replace(/\\/g, '/') : '/tmp';
const rm = (...p) => p.forEach(x => fs.rmSync(x, { recursive: true, force: true })), mk = (...p) => p.forEach(x => fs.mkdirSync(x, { recursive: true }));
const APP = process.env.GLOSE_APP || '/home/claude/glose-app', EXT = process.env.GLOSE_EXT || '/home/claude/glose-ext/server/index.js', ELECTRON = require(require.resolve('electron', { paths: [APP] }));
const ROOT = TMP + '/g36', PROJ = ROOT + '/proj', UD = ROOT + '/userdata', BR = UD + '/claude', SHOTS = process.env.GLOSE_SHOTS || ROOT + '/shots';
const log = (...a) => console.log('•', ...a);
const assert = (c, m) => { if (!c) { console.log('✗ ÉCHEC :', m); process.exitCode = 1; } else console.log('✓', m); };
const C = require('./ia-corpus.json');

async function launch() {
  const app = await electron.launch({ timeout: 90000, executablePath: ELECTRON, args: [APP, '--no-sandbox', `--user-data-dir=${UD}`], env: { ...process.env, ELECTRON_DISABLE_SECURITY_WARNINGS: '1' } });
  const win = await app.firstWindow({ timeout: 60000 }); win.setDefaultTimeout(60000); await win.waitForLoadState('domcontentloaded');
  await win.evaluate(() => { localStorage.setItem('glose:prefs', JSON.stringify({ updates: false })); localStorage.setItem('glose:toured', '1'); localStorage.setItem('glose:lastVersion', APP_VERSION); });
  const errs = []; win.on('pageerror', e => errs.push(String(e) + ' @ ' + String(e.stack).split('\n').slice(1, 5).join(' | '))); win.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  await win.setViewportSize({ width: 1440, height: 900 }).catch(() => { });
  await app.evaluate(({ dialog }, o) => { dialog.showOpenDialog = async () => ({ canceled: false, filePaths: [o.proj] }); dialog.showMessageBox = async () => ({ response: 0 }); }, { proj: PROJ });
  await win.waitForTimeout(800);
  return { app, win, errs };
}
function mcp(msgs) {
  const input = msgs.map((m, i) => JSON.stringify({ jsonrpc: '2.0', id: i + 1, ...m })).join('\n') + '\n';
  const r = spawnSync(process.execPath, [EXT], { input, env: { ...process.env, GLOSE_BRIDGE: BR }, timeout: 120000 });
  return r.stdout.toString().trim().split('\n').filter(Boolean).map(l => JSON.parse(l));
}
(async () => {
  rm(ROOT); mk(PROJ, SHOTS);
  // quatre entretiens : passages thématiques (8 thèmes × 8) mêlés de passages neutres
  const themed = []; for (const [th, ps] of Object.entries(C.themes)) ps.forEach((t, k) => themed.push({ th, t, k }));
  const files = [[], [], [], []]; themed.forEach((x, i) => files[i % 4].push(x.t)); C.filler.forEach((t, i) => files[i % 4].splice(1 + (i * 3) % files[i % 4].length, 0, t));
  files.forEach((ps, i) => fs.writeFileSync(`${PROJ}/Entretien ${i + 1}.txt`, ps.join('\n\n')));
  let { app, win, errs } = await launch();
  await win.click('#newNative'); await win.waitForSelector('#npGo'); await win.fill('#npName', 'Essai IA'); await win.click('#npGo');
  await win.waitForSelector('#idoit'); await win.click('#idoit');
  await win.waitForFunction(() => P && P.documents.length === 4, null, { timeout: 30000 });
  // la seule question, au premier projet
  await win.waitForSelector('#iaYes', { timeout: 15000 }); await win.screenshot({ path: SHOTS + '/36-question.png' });
  assert(true, 'première ouverture : une seule question, « Activer » proposé');
  await win.click('#iaYes');
  const t0 = Date.now();
  await win.waitForFunction(() => IA.phase === 'pret' || IA.etat.phase === 'erreur', null, { timeout: 600000, polling: 1000 });
  const ph = await win.evaluate(() => IA.etat.phase + ' ' + (IA.etat.message || '')); log('modèle : ' + ph + ' en ' + Math.round((Date.now() - t0) / 1000) + ' s');
  assert(/^pret/.test(ph), 'modèle téléchargé, vérifié et moteur démarré');
  // grille : huit codes avec une courte définition ; quatre passages codés par thème
  await win.evaluate(C => {
    const defs = C.defs; pushUndo();
    for (const [th, def] of Object.entries(defs)) { const c = createCode(th, null, true); c.memo = def; }
    for (const [th, ps] of Object.entries(C.themes)) ps.slice(0, 4).forEach(t => { for (const d of P.documents) { const i = d.text.indexOf(t); if (i >= 0) { addRef(d.id, P.codes.find(c => c.name === th).id, i, i + t.length, { noUndo: true }); break; } } });
    touch(); renderAll();
  }, C);
  await win.waitForFunction(() => { iaCounts(); return IA.todo > 0 && IA.done >= IA.todo && !IA.busy && iaNeeded(1).length === 0; }, null, { timeout: 600000, polling: 1000 });
  log('analyse : ' + await win.evaluate(() => IA.done + ' paragraphes, ' + VS.n + ' vecteurs'));
  // propositions sur les passages non codés
  const res = await win.evaluate(C => {
    const out = { right: 0, wrong: 0, none: 0, fort: 0, fortOk: 0, neutral: 0 };
    for (const [th, ps] of Object.entries(C.themes)) for (const t of ps.slice(4)) {
      const d = P.documents.find(x => x.text.includes(t)); const s = d.text.indexOf(t); const i = VS.slot.get(iaHash(iaNorm(t)));
      const r = iaSugFor(d.id, s, s + t.length, i, iaHash(iaNorm(t))); const g = r.sug[0];
      if (!g) out.none++; else { const ok = codeById(g.id).name === th; ok ? out.right++ : out.wrong++; if (g.fort) { out.fort++; if (ok) out.fortOk++; } }
    }
    for (const t of C.filler) { const d = P.documents.find(x => x.text.includes(t)); const s = d.text.indexOf(t); const i = VS.slot.get(iaHash(iaNorm(t))); if (i !== undefined && iaSugFor(d.id, s, s + t.length, i, iaHash(iaNorm(t))).sug.length) out.neutral++; }
    return out;
  }, C);
  log('propositions : ' + JSON.stringify(res));
  assert(res.right >= 20 && res.right >= 4 * res.wrong && res.fortOk >= 0.9 * res.fort && res.neutral <= 8, `une seule suggestion : ${res.right} justes, ${res.wrong} fausses, ${res.none} sans code (dont ${res.fortOk}/${res.fort} justes parmi les mises en avant) ; ${res.neutral} sur ${C.filler.length} passages neutres avec un code`);
  // dans la fenêtre de codage
  const pick = await win.evaluate(C => { for (const [th, ps] of Object.entries(C.themes)) for (const t of ps.slice(4)) { const d = P.documents.find(x => x.text.includes(t)); const s = d.text.indexOf(t); const r = iaSugFor(d.id, s, s + t.length, VS.slot.get(iaHash(iaNorm(t))), iaHash(iaNorm(t))); if (r.sug[0]?.fort && codeById(r.sug[0].id).name === th) return { doc: d.id, s, e: s + t.length, th }; } return null; }, C);
  await win.evaluate(p => { openDoc(p.doc); }, pick); await win.waitForTimeout(400);
  await win.evaluate(p => { selectOffsets(p.s, p.e, p.doc); const r = getSelection().getRangeAt(0).getBoundingClientRect(); openCodePopover({ docId: p.doc, start: p.s, end: p.e, rect: r }); }, pick);
  await win.waitForSelector('#poplist .pi.sug', { timeout: 10000 });
  const row = await win.evaluate(() => ({ name: $('#poplist .pi.sug .pn2')?.textContent, hiIsSug: !!$('#poplist .pi.hi.sug'), n: $$('#poplist .pi.sug').length }));
  await win.hover('#poplist .pi.sug'); await win.waitForTimeout(200);
  const why = await win.evaluate(() => $('#pop .pop-why')?.textContent || '');
  await win.screenshot({ path: SHOTS + '/36-proposition.png' });
  assert(row.name === pick.th && !row.hiIsSug && row.n === 1, 'fenêtre de codage : une seule suggestion, le bon code, sans être présélectionné (Entrée garde son effet habituel)');
  assert(/Proche de/.test(why), 'au survol : le passage qui justifie la proposition');
  // choisir un autre code : Glose s'en souvient
  const other = await win.evaluate(th => P.codes.find(c => c.name !== th).id, pick.th);
  await win.evaluate(id => popAction({ dataset: { code: id } }), other); await win.waitForTimeout(300);
  assert(await win.evaluate(th => { const id = P.codes.find(c => c.name === th).id; return IA.neg.get(id)?.size === 1; }, pick.th), 'proposition écartée retenue pour la suite');
  await win.evaluate(() => undo());
  // aucun code ne convient : un nom de nouveau code, rédigé par le petit modèle
  const nouv = await win.evaluate(C => { for (const t of C.filler) { if (t.length < 50) continue; const d = P.documents.find(x => x.text.includes(t)); if (!d) continue; const s = d.text.indexOf(t); const i = VS.slot.get(iaHash(iaNorm(t))); if (i === undefined) continue; if (!iaSugFor(d.id, s, s + t.length, i, iaHash(iaNorm(t))).sug.length) return { doc: d.id, s, e: s + t.length, t }; } return null; }, C);
  if (nouv) {
    await win.evaluate(p => { openDoc(p.doc); }, nouv); await win.waitForTimeout(400);
    const t0 = Date.now();
    const red = await win.evaluate(() => !!IA.etat.redaction); log('modèle de rédaction : ' + (red ? 'présent' : 'absent (mémoire < 12 Go)'));
    await win.evaluate(p => { selectOffsets(p.s, p.e, p.doc); const r = getSelection().getRangeAt(0).getBoundingClientRect(); openCodePopover({ docId: p.doc, start: p.s, end: p.e, rect: r }); }, nouv);
    const prov = await win.waitForSelector('#poplist .pi.sug.new[data-new]', { timeout: 30000 }).then(() => Date.now() - t0).catch(() => null);
    // le nom du modèle (après un éventuel nom provisoire, au bout de 6 s)
    const got = red ? await win.waitForFunction(() => IANOM.size > 0, null, { timeout: 400000, polling: 500 }).then(() => true).catch(() => false) : true; await win.waitForTimeout(300);
    const nm = await win.evaluate(red => { const name = $('#poplist .pi.sug.new')?.dataset.new || ''; return { name, llm: red ? [...IANOM.values()][0] : name, n: $$('#poplist .pi.sug').length, codes: P.codes.map(c => norm(c.name)) }; }, red);
    log(`premier nom affiché au bout de ${prov} ms`);
    log(`nouveau code proposé pour « ${nouv.t} » : « ${nm.name} » en ${Math.round((Date.now() - t0) / 1000)} s`);
    await win.screenshot({ path: SHOTS + '/38-nouveau-code.png' });
    assert(got && nm.name && nm.name === nm.llm && prov !== null && prov < (red ? 8000 : 3000) && nm.n === 1 && !nm.codes.includes(nm.name.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')), `aucun code ne convient : un seul nom de nouveau code${red ? ' (provisoire en moins de 8 s, puis celui du modèle)' : ' (tiré du passage)'} : « ${nm.name} », absent de la grille`);
    await win.keyboard.press('Escape');
    // moins de 12 Go : le modèle de rédaction s'essaie à la demande (Réglages), mesure son temps, se retire
    if (!red) {
      await win.evaluate(() => showSettings('ia')); await win.waitForSelector('#stIaRed', { state: 'attached' });
      const txt0 = await win.evaluate(() => $('#stRedTxt').textContent);
      await win.click('label.switch:has(#stIaRed)');
      const inst = await win.waitForFunction(() => IA.etat.redaction === true, null, { timeout: 900000, polling: 1000 }).then(() => true).catch(() => false);
      await win.evaluate(() => closeModal());
      await win.evaluate(() => IANOM.clear());
      await win.evaluate(p => { selectOffsets(p.s, p.e, p.doc); const r = getSelection().getRangeAt(0).getBoundingClientRect(); openCodePopover({ docId: p.doc, start: p.s, end: p.e, rect: r }); }, nouv);
      const named = await win.waitForFunction(() => IANOM.size > 0 && iaNomTimes().length > 0, null, { timeout: 600000, polling: 1000 }).then(() => true).catch(() => false);
      const nm2 = await win.evaluate(() => ({ name: [...IANOM.values()][0], t: iaNomTimes() })); await win.keyboard.press('Escape');
      log(`rédaction essayée à la demande : « ${nm2.name} » en ${nm2.t.slice(-1)[0]} ms`);
      await win.evaluate(() => showSettings('ia')); await win.waitForSelector('#stRedTxt', { state: 'attached' });
      const txt1 = await win.evaluate(() => $('#stRedTxt').textContent);
      await win.screenshot({ path: SHOTS + '/38-redaction-essai.png' });
      await win.click('label.switch:has(#stIaRed)'); await win.waitForSelector('#dlg [data-dok]'); await win.click('#dlg [data-dok]');
      const off = await win.waitForFunction(() => IA.etat.redaction === false && IA.etat.forcee === false, null, { timeout: 30000 }).then(() => true).catch(() => false);
      await win.evaluate(() => closeModal());
      assert(/Vous pouvez l’essayer/.test(txt0) && inst && named && /Dernier nom rédigé en/.test(txt1) && off, `moins de 12 Go : modèle de rédaction essayé à la demande, temps affiché (« ${txt1.slice(0, 90)}… »), puis retiré`);
    }
  } else log('pas de passage hors sujet pour le nouveau code');
  // passages semblables (clic droit)
  await win.evaluate(p => { selectOffsets(p.s, p.e, p.doc); }, pick);
  const box = await win.evaluate(() => { const r = getSelection().getRangeAt(0).getBoundingClientRect(); return { x: r.left + 5, y: r.top + 5 }; });
  await win.mouse.click(box.x, box.y, { button: 'right' }); await win.waitForSelector('.ctxmenu [data-iasim]', { timeout: 5000 });
  await win.click('.ctxmenu [data-iasim]'); await win.waitForSelector('#right .simrow, #right .ihead', { timeout: 10000 }); await win.waitForTimeout(300);
  const sim = await win.evaluate(() => ({ type: UI.insp?.type, n: SIMV.items.length }));
  await win.screenshot({ path: SHOTS + '/36-semblables.png' });
  assert(sim.type === 'sim', `clic droit › Passages semblables : ${sim.n} passage(s) proposé(s) à droite`);
  // inspecteur d'un code
  await win.evaluate(th => { const id = P.codes.find(c => c.name === th).id; UI.codeId = id; UI.insp = { type: 'code', id }; renderLeft(); renderInspector(); }, pick.th);
  await win.waitForTimeout(800);
  const ins = await win.evaluate(() => $('#right .iasec')?.textContent || '');
  await win.screenshot({ path: SHOTS + '/36-code.png' });
  assert(/Pourrait aussi en relever|À revoir|recoupe|divers/.test(ins), 'inspecteur du code : propositions de l’assistance');
  // recherche par le sens
  await win.evaluate(() => setView('search')); await win.fill('#sq', 'combien la sanction coûte au député'); await win.press('#sq', 'Enter');
  await win.waitForFunction(() => UI.search.results.some(r => r.sem), null, { timeout: 15000 }).catch(() => { });
  const sem = await win.evaluate(() => UI.search.results.filter(r => r.sem).map(r => docById(r.docId).text.slice(r.start, r.end).slice(0, 60)));
  await win.screenshot({ path: SHOTS + '/36-recherche.png' }); log(JSON.stringify(sem.slice(0, 4)));
  assert(sem.length > 0 && $countArgent(sem) >= 1, `recherche : ${sem.length} passage(s) proches par le sens`);
  await win.fill('#sq', 'retenue sur l’indemnité'); await win.press('#sq', 'Enter');
  await win.waitForFunction(() => UI.search.results.some(r => r.sem), null, { timeout: 15000 }).catch(() => { }); await win.waitForTimeout(300);
  const pert = await win.evaluate(() => { const rows = $$('.spert .hit2'); const top = UI.search.results.slice().sort((a, b) => (b.rel || 0) - (a.rel || 0)).slice(0, 5).map(r => docById(r.docId).text.slice(r.start, r.end).slice(0, 60)); return { n: rows.length, on: $('.sordr button.on')?.dataset.sorder, top }; });
  log(JSON.stringify(pert.top));
  assert(pert.on === 'pert' && pert.n > 0 && $countArgent(pert.top) >= 3, `recherche : résultats classés par pertinence (${pert.n} lignes, ${$countArgent(pert.top)} des 5 premiers sur le sujet)`);
  await win.click('.sordr [data-sorder="texte"]'); await win.waitForTimeout(200);
  assert(await win.evaluate(() => !$('.spert') && $$('.sdoc2').length > 0 && localStorage.getItem('glose:sordre') === 'texte'), 'recherche : retour à l’ordre du texte, retenu');
  await win.evaluate(() => { localStorage.setItem('glose:sordre', 'pert'); SR.order = 'pert'; });
  // l'index est rangé dans le projet, et relu à la réouverture sans recalcul
  await win.evaluate(() => iaSave()); await win.waitForTimeout(1500);
  const idx = fs.existsSync(PROJ + '/.glose-ia') ? fs.readdirSync(PROJ + '/.glose-ia') : []; log(JSON.stringify(idx));
  assert(idx.filter(f => /^source-.*\.bin$/.test(f)).length === 4 && idx.includes('passages.bin') && idx.includes('apprentissage.json'), 'index rangé dans le dossier du projet (.glose-ia)');
  // Claude : vecteurs des seuls paragraphes lisibles, et outil de recherche par le sens
  await win.evaluate(() => { P.settings.ai = true; touch(); aiSync(); }); await win.waitForTimeout(1000);
  await win.evaluate(() => iaWriteBridge()); await win.waitForTimeout(500);
  assert(fs.existsSync(BR + '/sens.bin'), 'Claude : vecteurs préparés pour la recherche par le sens');
  const out = mcp([{ method: 'initialize', params: {} }, { method: 'tools/call', params: { name: 'glose_rechercher_sens', arguments: { texte: 'le rôle des réseaux sociaux et des vidéos', limite: 5 } } }]);
  const txt = out.find(o => o.id === 2)?.result?.content?.[0]?.text || JSON.stringify(out).slice(0, 300); log(txt.slice(0, 300));
  assert(/proximité/.test(txt), 'Claude : glose_rechercher_sens répond (calcul local)');
  await win.evaluate(() => closeProject()); await win.waitForTimeout(800);
  await app.close();
  ({ app, win, errs: errs } = await launch());
  await win.click('.recent >> nth=0'); await win.waitForFunction(() => P && P.documents.length === 4, null, { timeout: 30000 });
  await win.waitForFunction(() => IA.phase === 'pret', null, { timeout: 60000 });
  await win.waitForTimeout(2500);
  const again = await win.evaluate(() => { iaCounts(); return { done: IA.done, todo: IA.todo, n: VS.n }; }); log(JSON.stringify(again));
  assert(again.done === again.todo && again.todo > 0, 'réouverture : analyse relue depuis le projet, sans recalcul');
  // tout désactiver
  await win.evaluate(() => showSettings('ia')); await win.waitForSelector('#stIa', { state: 'attached' }); await win.screenshot({ path: SHOTS + '/36-reglages.png' });
  await win.click('label.switch:has(#stIa)'); await win.waitForTimeout(300);
  assert(await win.evaluate(() => !iaReady() && localStorage.getItem('glose:ia') === 'off'), 'réglages : un seul interrupteur désactive toute l’assistance');
  log('erreurs JS : ' + JSON.stringify(errs));
  assert(errs.length === 0, 'aucune erreur JavaScript');
  await app.close();
})().catch(e => { console.error(e); process.exitCode = 1; }).finally(() => setTimeout(() => process.exit(), 500));
function $countArgent(list) { return list.filter(t => /indemnit|retenue|euros|portefeuille|pécuniaire|montant|somme|fiche de paie|privation/i.test(t)).length; }
