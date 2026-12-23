// Captures du mode d'emploi pour la transcription et la relecture (chapitres 6 et 7) : moteur simulé, entretien fictif.
// Usage, depuis e2e : xvfb-run -a -s "-screen 0 2400x1500x24" node captures-manuel/transcription.js
const { ouvrir, lancer, fs } = require('./commun.js'), simule = require('../moteur-simule.js');
/* un son grave et doux, seulement pour que le lecteur ait une durée */
const wav = sec => { const n = 8000 * sec, b = Buffer.alloc(44 + n * 2); b.write('RIFF', 0); b.writeUInt32LE(36 + n * 2, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(8000, 24); b.writeUInt32LE(16000, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(n * 2, 40); for (let i = 0; i < n; i++) b.writeInt16LE(Math.round(300 * Math.sin(i / 12)), 44 + i * 2); return b; };
/* « ?mot » : mot dont le modèle doute */
const seg = (start, end, texte, voix) => { const M = texte.split(' '); return { start, end, speaker: 'Voix ' + voix, text: M.map(m => m.replace(/^\?(?=.)/, '')).join(' '), avg_logprob: -.2, words: M.map((m, i) => ({ word: ' ' + m.replace(/^\?(?=.)/, ''), start: start + (end - start) * i / M.length, end: start + (end - start) * (i + 1) / M.length, probability: /^\?./.test(m) ? .18 : .93 })) }; };
const TEXTE = [
  seg(2, 11, 'Merci de me recevoir. Pour commencer, pouvez-vous me dire depuis quand vous travaillez au service de la séance ?', 1),
  seg(12, 29, 'Depuis 2009. J’ai commencé avec madame Delcour, qui dirigeait le service à l’époque. Elle m’a tout appris, en particulier la patience.', 2),
  seg(30, 36, 'Et qu’est-ce qui a changé depuis, dans la manière de sanctionner ?', 1),
  seg(37, 58, 'Le rythme. Avant, le président réglait beaucoup de choses d’un regard. Aujourd’hui, un incident est filmé, partagé, et il faut répondre dans l’heure. On ne prend plus le temps de la ?conciliation.', 2),
  seg(59, 64, 'Vous diriez que la sanction a changé de sens ?', 1),
  seg(65, 90, 'Oui. Elle s’adresse autant au public qu’au député. Madame Delcour disait toujours qu’une bonne sanction est une sanction dont personne ne parle. C’est devenu impossible.', 2),
  seg(91, 97, 'Est-ce que les députés la craignent encore ?', 1),
  seg(98, 121, 'Certains, oui. D’autres la recherchent. J’en ai vu un sortir de l’hémicycle en souriant, avec sa ?retenue sur indemnité déjà commentée sur son téléphone.', 2),
  seg(122, 127, 'Qui décide, concrètement, au moment de l’incident ?', 1),
  seg(128, 150, 'Le président de séance, seul. Nous, nous lui passons la note avec les précédents. Il a parfois trente secondes pour lire et pour choisir.', 2)];
lancer(async () => {
  // ---------- écran d'accueil : projets récents, puis la proposition de transcrire ----------
  const T = { recent: JSON.stringify([['Entretiens de thèse', 'These/Entretiens', 5, ['#3579b4', '#c86678', '#439458']], ['Archives parlementaires', 'These/Archives', 72, ['#cfa441', '#875ca5']], ['Corpus du séminaire', 'Cours/Seminaire', 504, ['#1f9197', '#d68549', '#964b78']]].map(([name, p, h, cols]) => ({ path: '/Users/camille/' + p, name, t: Date.now() - 36e5 * h, cols }))) };
  const o = await ouvrir('transcription', { prets: T }), { w, va, photo, W } = o; await photo('start', '#start .scard, #start > div', 60).catch(() => photo('start', { x: 200, y: 200, width: 1040, height: 520 }));
  await va(simule); await va(async () => { SIM.S.conseil = { modele: 'large', raison: 'Il tourne bien sur cet ordinateur.' }; await trLire(); trAccueil(); }, null, 700);
  await photo('tr-accueil', '#trAcc', [0, 30, 8, 30]);
  await va(async () => { localStorage.setItem('glose:recent', '[]'); trModele('large'); SIM.telecharge(1); }, null, 600);

  // ---------- fenêtre de transcription ----------
  for (const [n, s] of [['Entretien Delcourt.wav', 156], ['Entretien greffier 1.wav', 60], ['Entretien greffier 2.wav', 45]]) fs.writeFileSync(o.PROJ + '/' + n, wav(s));
  await o.projet('Entretiens 2026', false); await va(simule); await va(() => { SIM.S.conseil = { modele: 'large', raison: 'Il tourne bien sur cet ordinateur.' }; if (!SIM.S.installe.length) SIM.S.installe.push('large'); return trLire(); });
  const fenetre = (n, m = 22) => photo(n, '#modal .mbox', m), dialogue = L => va(L => trDialogue(L.map(n => ({ nom: n, path: n }))), L, 900);
  await dialogue(['Entretien Delcourt.wav']); await w.fill('#trVo', 'Delcourt, Valmonde, Questure'); await w.click('#trVx [data-v="2"]'); await W(300); await fenetre('tr-fenetre');
  await va(() => closeModal(), null, 200); await dialogue(['Entretien greffier 1.wav', 'Entretien greffier 2.wav']); if (await w.evaluate(() => document.querySelectorAll('#trl .trg').length) > 1) { await w.focus('[data-g="1"] [data-tg=reunir]'); await w.keyboard.press('Enter'); } await W(500); await fenetre('tr-parties'); await va(() => closeModal(), null, 200);

  // ---------- pendant : la page se remplit ----------
  await dialogue(['Entretien Delcourt.wav']); await w.fill('#trVo', ''); await w.click('#trGo'); await w.waitForFunction(() => P.documents.length === 1 && P.documents[0].tr); await W(500);
  const id = await w.evaluate(() => P.documents[0].tr.id), tours = TEXTE.map(s => ({ start: s.start, end: s.end, voix: +s.speaker.slice(-1) - 1 }));
  await va(i => { openDoc(P.documents[0].id); SIM.va(i, { phase: 'voix', total: 156, fait: 100, reste: 95 }); }, id); await va(([i, t]) => SIM.va(i, { phase: 'transcription', total: 156, fait: 0, reste: 80, tours: t }), [id, tours]);
  await va(([i, s]) => SIM.va(i, { fait: 64, reste: 47 }, s), [id, TEXTE.slice(0, 5)], 3800); await w.waitForFunction(() => $$('.docview .para').length >= 5); await W(600); await photo('tr-attente');

  // ---------- fini : les voix à nommer ----------
  await va(([i, s]) => SIM.va(i, { phase: 'fini', fait: 156, reste: 0 }, s), [id, TEXTE.slice(5)], 600); await w.waitForFunction(() => P.documents[0].transcript && !P.documents[0].tr, null, { timeout: 15000 }); await W(1200);
  await va(() => { UI.insp = { type: 'doc', id: UI.docId }; $('#docscroll').scrollTop = 0; renderAll(); }, null, 800);
  await w.evaluate(() => { const i = $$('[data-vxnom]'); for (const [k, v] of [[0, 'Enquêtrice'], [1, 'Mme Aubry']]) if (i[k]) { i[k].value = v; i[k].dispatchEvent(new Event('input', { bubbles: true })); } }); await W(200);
  await photo('tr-voix', '.isec:has(.vxs)', [8, 10, 12, 10]); await w.click('[data-vx=valider]'); await W(900); await o.calme();
  await w.click('.docview .para:nth-of-type(4) .spk').catch(() => w.click('.docview .spk >> nth=3')); await w.waitForSelector('#ctxmenu'); await W(300); { const r = await o.zone('#ctxmenu', 0); await photo('tr-tour', { x: r.x - 75, y: r.y - 62, width: 400, height: 210 }); } await w.keyboard.press('Escape'); await va(() => closeCtx(), null, 200);

  // ---------- relire ----------
  await o.hauteur(640);
  await w.click('.relst'); await w.waitForSelector('#ctxmenu'); await W(300); await photo('rel-menu', ['#ctxmenu', '.relst'], [16, 26, 24, 60]); await w.keyboard.press('Escape'); await va(() => closeCtx(), null, 200);
  await va(() => relVerifier(docById(UI.docId)), null, 900); await photo('rel-doutes', { x: 300, y: 54, width: 840, height: 586 });
  await va(() => { P.settings.ai = true; relAide(); }, null, 500); await fenetre('rel-claude'); await va(() => closeModal(), null, 200);
  await va(() => {
    const d = docById(UI.docId), p = (t, neu, raison) => { const s = d.text.indexOf(t); return { id: 'pr_' + s, k: 'c', s, e: s + t.length, neu, raison }; };
    d.props = [p('dans l’heure', 'dans l’heure qui suit', 'Tournure plus probable'), p('patience', 'prudence', 'Le mot revient plus loin ; à vérifier à l’écoute'), p('il faut répondre', 'il faut y répondre', '')].sort((a, b) => a.s - b.s); touch(); renderAll(); relOuvrir(d);
  }, null, 900); await photo('rel-props', { x: 300, y: 54, width: 840, height: 586 }); await va(() => { const d = docById(UI.docId); delete d.props; touch(); renderAll(); });

  await o.hauteur(900);
  // ---------- corriger un nom partout ----------
  await va(() => nomDialogue({ de: 'Delcour', vers: 'Delcourt' }), null, 700); if (!(await w.inputValue('#nmVers'))) { await w.fill('#nmVers', 'Delcourt'); await W(500); } await fenetre('noms'); await va(() => closeModal(), null, 200);
  // le paragraphe de méthode donné en exemple au chapitre 7
  console.log('méthode :', await w.evaluate(() => methodeTranscription().texte));
  await o.fin();
});
