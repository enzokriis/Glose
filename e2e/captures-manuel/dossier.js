// Captures du mode d'emploi qui demandent un vrai dossier de projet : premiers pas, import, lecteur, vidéo, reprise, sauvegardes, mise à jour.
// Usage, depuis e2e : xvfb-run -a -s "-screen 0 2400x1500x24" node captures-manuel/dossier.js   (ffmpeg requis)
const { ouvrir, lancer, fs } = require('./commun.js'), { execFileSync } = require('child_process');
const L = ['Enquêteur : Merci de me recevoir. Pouvez-vous rappeler votre parcours au sein du secrétariat général ?', 'Enquêtée : Je suis arrivée en 2009, au service de la séance, puis j’ai rejoint le cabinet du secrétaire général en 2017.', 'Enquêteur : Comment le rappel à l’ordre est-il perçu aujourd’hui ?', 'Enquêtée : Il est devenu presque banal. Certains députés le recherchent même, pour la visibilité que cela leur donne sur les réseaux sociaux.', 'Enquêteur : Et la censure ?', 'Enquêtée : Elle reste rare. Elle suppose un vote, et la majorité hésite à créer des martyrs.', 'Enquêteur : Le règlement a-t-il évolué ?', 'Enquêtée : Oui, en 2019 puis en 2023, avec des retenues financières plus lourdes et une procédure plus rapide.', 'Enquêteur : Est-ce efficace ?', 'Enquêtée : Difficile à dire. Les incidents n’ont pas disparu, ils ont changé de forme.'];
const h = s => `${String(Math.floor(s / 3600)).padStart(2, '0')}:${String(Math.floor(s / 60) % 60).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
/* une image d'entretien filmé, dessinée : deux silhouettes à une table */
const plan = () => { const c = document.createElement('canvas'); c.width = 640; c.height = 360; const g = c.getContext('2d'), r = (f, ...a) => { g.fillStyle = f; g.fillRect(...a); }, q = (f, x, y, t) => { g.fillStyle = f; g.beginPath(); g.arc(x, y, t, 0, 7); g.fill(); g.beginPath(); g.ellipse(x, y + 3.6 * t, 2 * t, 2.3 * t, 0, 0, 7); g.fill(); }; r('#cfc6b6', 0, 0, 640, 360); r('#e9e3d7', 400, 40, 150, 130); q('#5d6b7a', 215, 150, 42); q('#a0533f', 455, 165, 38); r('#8b7a66', 0, 290, 640, 70); return c.toDataURL('image/png').split(',')[1]; };
lancer(async () => {
  const o = await ouvrir('dossier'), { w, va, photo, W } = o, ici = o.PROJ + '/', fenetre = (n, m = 22) => photo(n, '#modal .mbox', m);
  // ---------- projet neuf ----------
  await o.projet('Entretiens 2026', false); await va(() => { if ($('#modal').style.display === 'flex') closeModal(); }); { const r = await o.zone('#right'); await photo('firststeps', { x: r.x - 6, y: r.y + 36, width: r.width + 12, height: 600 }); }
  await va(() => deleteProjectDialog(FS.dir.path, P.name), null, 600); await fenetre('delete'); await va(() => closeModal(), null, 200);
  // ---------- import d'une transcription faite ailleurs ----------
  const srt = L.map((t, i) => `${i + 1}\n${h(i * 47)},000 --> ${h(i * 47 + 40)},000\n${t}\n`).join('\n'); fs.writeFileSync(ici + 'Entretien 07.srt', srt); fs.writeFileSync(ici + 'Entretien 07.txt', L.join('\n'));
  await va(() => importDialog(), null, 900); await fenetre('whisper-import'); await va(() => closeModal(), null, 200); for (const x of ['srt', 'txt']) fs.unlinkSync(ici + 'Entretien 07.' + x);
  // ---------- lecteur ----------
  const mots = L.map((t, i) => { const s = i * 47, [, qui, dit] = t.match(/^(\S+) : (.*)$/), M = dit.split(' '); return { start: s, end: s + 40, speaker: qui, text: ' ' + dit, avg_logprob: -.1, words: M.map((m, k) => ({ word: ' ' + m, start: s + 40 * k / M.length, end: s + 40 * (k + 1) / M.length, probability: .95 })) }; });
  fs.writeFileSync(ici + 'Entretien SG.json', JSON.stringify({ language: 'fr', text: L.join(' '), segments: mots })); fs.writeFileSync(ici + 'Entretien vidéo.txt', L.slice(0, 6).map((t, i) => `[${h(i * 9)}] ${t}`).join('\n'));
  const ff = a => execFileSync('ffmpeg', ['-y', '-loglevel', 'error', ...a]); ff(['-f', 'lavfi', '-i', 'sine=frequency=140:duration=470:sample_rate=16000', '-af', 'volume=0.02', ici + 'Entretien SG.ogg']);
  fs.writeFileSync(o.T + '/plan.png', Buffer.from(await w.evaluate(plan), 'base64'));
  ff(['-loop', '1', '-i', o.T + '/plan.png', '-f', 'lavfi', '-i', 'sine=frequency=140:sample_rate=48000', '-t', '58', '-r', '5', '-pix_fmt', 'yuv420p', '-c:v', 'libvpx', '-b:v', '300k', '-c:a', 'libopus', ici + 'Entretien vidéo.webm']);
  await va(() => importDialog(), null, 900); await w.click('#idoit'); await w.waitForFunction(() => P.documents.length >= 2); await W(1500); await va(() => { if ($('#modal').style.display === 'flex') closeModal(); });
  await va(() => {
    const d = P.documents.find(x => /SG/.test(x.name)), t = (c, a) => { const s = d.text.indexOf(a), e = d.text.indexOf('.', s) + 1; addRef(d.id, createCode(c, null, true).id, s, e); };
    t('Visibilité recherchée', 'Certains députés'); t('Rareté de la censure', 'Elle suppose un vote'); t('Réforme du règlement', 'en 2019 puis'); d.transcript.relue = true; touch(); openDoc(d.id); UI.insp = { type: 'doc', id: d.id }; renderAll();
  }, null, 1200);
  await o.hauteur(640); await w.click('.mb-full [data-mb="play"]'); await W(400); await w.evaluate(() => { MEDIA.get(UI.docId).currentTime = 152; }); await W(1200); await w.evaluate(() => MEDIA.get(UI.docId).pause()); await W(500); await w.mouse.move(700, 2);
  await photo('player', { x: 300, y: 54, width: 840, height: 586 }); await photo('player-bar', '.mbar', -4);
  await va(() => openDoc(P.documents.find(x => /vidéo/.test(x.name)).id), null, 1200); await w.click('.mb-full [data-mb="play"]'); await W(2000); await w.evaluate(() => MEDIA.get(UI.docId).pause()); await w.hover('.mvid'); await W(300); await photo('video', { x: 300, y: 54, width: 840, height: 586 });
  // ---------- reprendre la lecture ----------
  await w.evaluate(async () => { const d = P.documents.find(x => /SG/.test(x.name)); openDoc(d.id); await new Promise(r => setTimeout(r, 600)); const s = $('#docscroll'); s.scrollTop = s.scrollHeight * .55; await new Promise(r => setTimeout(r, 1000)); UI.docId = UI.docId2 = null; UI.insp = null; renderAll(); }); await W(900); await photo('reprendre', '.empty-center', [24, 40, 24, 40]);
  await o.hauteur(900);
  // ---------- sauvegardes, mise à jour complète ----------
  await w.evaluate(async () => { const s = ms => new Promise(r => setTimeout(r, ms)); await save(true); await backup('jalon-Avant-Glose-4-3'); await s(1100); await backup('jalon-Version envoyée au directeur'); await s(1100); await backup('auto'); showBackups(); }); await W(1200); await fenetre('backups'); await va(() => closeModal(), null, 200);
  await va(() => { const f = { version: '4.4.0', date: '2027-04-15', notes: ['Exemple : une recherche plus rapide', 'Exemple : corrections diverses'], full: { assisted: true, size: 138e6, dmg: { size: 141e6 } }, url_arm64: '#', page: '#' }, i = { platform: 'darwin', arch: 'arm64', version: '4.3.0' }; showFullAssisted(f, i, `<p>Glose ${esc(f.version)}, publiée le ${esc(frDate(f.date))}. Vous utilisez la ${esc(i.version)}.</p>${updateNotes(f)}`, '<button class="btn" id="upLater">Me le rappeler dans une semaine</button>', () => { }); }, null, 900); await fenetre('update');
  await o.fin();
});
