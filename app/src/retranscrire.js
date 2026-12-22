/* Glose — © Enzo Jadot. Logiciel libre sous licence CeCILL v2.1 (voir LICENCE à la racine du dépôt). */
/* ---------- « Retranscrire ce passage » : refaire un trou signalé dans une transcription ----------
   Proposition non encore validée par Enzo (décembre 2026). Tout tient ici : pour la retirer, supprimer ce fichier, son nom dans
   build.mjs et la section 7 de e2e51.js ; rien d'autre n'en dépend.
   Le passage à refaire est un doute (d.douteux) qui porte une note ; x.tr = identifiant de la tâche pendant qu'elle tourne. Le doute suit le
   texte (core.js) ; s'il disparaît (passage corrigé à la main), la tâche est abandonnée : la main du chercheur l'emporte. */
const retTrouver = id => { for (const d of P?.documents || []) { const x = d.douteux?.find(y => y.tr === id); if (x) return [d, x]; } return null; };
function retPlage(d, x) {
  const T = d.temps || [], debut = relSec(d, x.s); if (debut == null) return null;
  const n = T.find(t => t[0] >= x.e), fin = n ? n[1] : multi(d) ? partiesTotal(d) : d.transcript?.fin; return fin - debut >= 1 ? { debut, fin } : null;
}
const retPossible = (d, x) => trDispo() && x?.note && !d.props?.length && d.media?.path && (!multi(d) || d.parties.every(p => p.media?.path)) && !!retPlage(d, x);
function retBouton(d, x) {
  const t = x.tr && TR.taches.get(x.tr);
  if (t && t.phase !== 'erreur') { const f = trAvance(t); return `<button class="btn prog retb" disabled aria-busy="true" style="--p:${progAff('tr:' + t.id, f)}"><span class="progt">${t.phase === 'attente' ? 'En attente…' : 'Retranscription…'}</span></button>`; }
  return `<button class="btn retb" data-ret="1" title="Glose réécoute seulement ce passage, sur ${THIS_PC}">Retranscrire ce passage</button>`;
}
/* le bouton suit le champ ; pour un trou, c'est l'action attendue : « Marquer comme relue » lui laisse le rouge */
{ const b = relBarHtml; relBarHtml = function (d) {
  const h = b.apply(this, arguments), x = h && relCourante(d); if (!x || !retPossible(d, x)) return h; const trou = relTrou(d, x), r = retBouton(d, x);
  return (trou ? h.replace('class="btn primary" data-rel="relue"', 'class="btn" data-rel="relue"') : h).replace('<button class="btn" data-rel="juste"', m => (trou ? r.replace('class="btn retb"', 'class="btn primary retb"') : r) + m);
}; }
document.addEventListener('click', async e => {
  const b = e.target.closest('[data-ret]'); if (!b || !P) return; const pane = b.closest('.pane-doc'), d = docById(+pane.dataset.slot === 2 ? UI.docId2 : UI.docId), x = d && relCourante(d), plage = x && retPlage(d, x); if (!plage) return;
  const m = trInstalle(TR.etat.modele) ? TR.etat.modele : ['large', 'turbo'].find(trInstalle);
  if (!m) { if (await askConfirm('Télécharger le modèle de transcription ?', 'Il se télécharge une fois, puis tout se fait sur ' + THIS_PC + '. Relancez ensuite ce passage.', { ok: 'Télécharger' })) { trModele('large'); showSettings('transcription'); } return; }
  const id = trPrefixe() + 'p-' + uid(), L = multi(d) ? d.parties : [{ media: d.media, debut: 0 }]; x.tr = id; TR.taches.set(id, { id, phase: 'attente', plage }); touch(); relMonter();
  try { await trPont.ajouter({ id, nom: d.name, parties: L.map(p => ({ chemin: trChemin(p.media), debut: p.debut })), modele: m, langue: d.transcript?.langue || 'fr', voix: null, reglages: TR_REGLAGES, ...(nomVocab() ? { vocabulaire: nomVocab() } : {}), plage }); }
  catch (err) { delete x.tr; TR.taches.delete(id); touch(); relMonter(); toast('Passage non retranscrit : ' + trMsg(err), 'err'); }
});
function retRecu(t) {
  const c = retTrouver(t.id); if (!c) { if (P && t.id.startsWith(trPrefixe()) && t.phase === 'fini') { trOublier(t.id); } return; } const [d, x] = c;
  if (t.phase === 'fini') { retFinir(d, x, t.id); return; }
  if (t.phase === 'erreur') { delete x.tr; trOublier(t.id); touch(); toast(`« ${d.name} » : ${t.message || 'le passage n’a pas pu être retranscrit'}`, 'err'); }
  const f = $(`.relbar[data-doc="${d.id}"] .retb.prog`), id = relCourante(d)?.tr;
  if (f && id === t.id) { f.style.setProperty('--p', progAff('tr:' + t.id, trAvance(t))); $('.progt', f).textContent = t.phase === 'attente' ? 'En attente…' : 'Retranscription…'; } else if (relCourante(d) === x) relMonter();
}
async function retFinir(d, x, id) {
  if (TR.fin.has(id)) return; TR.fin.add(id); const projet = P;
  try {
    const res = await trPont.resultat(id); if (P !== projet || !d.douteux?.includes(x)) return;
    const segs = trSegments(res).filter(s => !s.perte && String(s.text || '').trim()).map(({ speaker, ...s }) => s), plage = retPlage(d, x), cur = REL.cur === relCle(x);
    if (!segs.length) { delete x.tr; x.note = 'Aucune parole reconnue ici'; touch(); if (cur) relMonter(); toast(`« ${d.name} » : aucune parole reconnue dans ce passage`); }
    else {
      const p = paras(d)[paraIndexAt(d, x.s)], tete = d.text.slice(p.start, x.s), lab = speakerLabelOf(tete), seul = x.e === p.end && !tete.slice(lab && d.speakers?.[lab.label] ? lab.len : 0).replace(TS_RE, '').trim();
      pushUndo([d.id]); d.douteux = d.douteux.filter(y => y !== x); const r = transcriptExtract(JSON.stringify({ segments: segs }), 'json'); const heures = typeof motsPlacer === 'function'; let s = x.s, neu, tps, dts, mts = [];      // heures des mots : le soulignement pendant l'écoute (suivi.js), s'il est là
      if (seul) { s = p.start + (lab && d.speakers?.[lab.label] ? lab.len : 0); neu = r.text; tps = r.temps; dts = r.douteux || []; if (heures) mts = motsDe(r); }        // le trou occupait son paragraphe : le texte refait garde ses propres paragraphes et horodatages
      else { neu = ''; tps = []; dts = []; for (const g of segs) { if (neu) neu += ' '; tps.push([neu.length, Math.round(g.start * 100) / 100]); const o = neu.length, t = String(g.text).replace(/\s+/g, ' ').trim(); neu += t; if (heures) mts.push(...segHeures(t, segWords(g)).map(w => ({ ...w, s: w.s + o, e: w.e + o }))); } }
      const e = x.e; applyTextEdit(d, s, e, neu, false);
      d.temps = [...(d.temps || []).filter(t => t[0] < s || t[0] >= s + neu.length), ...tps.map(([o, t]) => [o + s, t])].sort((a, b) => a[0] - b[0]);
      if (heures) motsPlacer(d, s, s + neu.length, mts.map(w => ({ ...w, s: w.s + s, e: w.e + s })));
      d.douteux = [...d.douteux, ...dts.map(y => ({ ...y, s: y.s + s, e: y.e + s }))].sort((a, b) => a.s - b.s);
      if (d.transcript?.perdu) { const n = Math.max(0, d.transcript.perdu - Math.round((plage?.fin || 0) - (plage?.debut || 0))); d.transcript = { ...d.transcript }; if (n) d.transcript.perdu = n; else delete d.transcript.perdu; }
      d.edited = { n: (d.edited?.n || 0) + 1, last: Date.now() }; log(`Passage retranscrit sur cet ordinateur : « ${d.name} »${plage ? `, à ${fmtTs(plage.debut)}` : ''}`); afterTextEdit(d); if (cur) { REL.cur = null; relApres(d, s); } toastUndo(`Passage retranscrit dans « ${d.name} »`);
    }
    if (await save(true)) await trOublier(id);
  } catch (err) { console.error(err); delete x.tr; toast('Passage non retranscrit : ' + trMsg(err), 'err'); }
  finally { TR.fin.delete(id); progOubli('tr:' + id); }
}
function retOuvrir() { for (const t of TR.taches.values()) if (t.plage && t.id.startsWith(trPrefixe())) retRecu(t); for (const d of P.documents) for (const x of d.douteux || []) if (x.tr && !TR.taches.has(x.tr)) delete x.tr; }
