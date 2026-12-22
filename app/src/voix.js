/* Glose — © Enzo Jadot. Logiciel libre sous licence CeCILL v2.1 (voir LICENCE à la racine du dépôt). */
/* ---------- les voix d'un entretien : écouter, nommer, réunir, corriger, séparer à partir du son ----------
   La machine entend des voix, elle ne connaît personne : elle écrit « Voix 1 », « Voix 2 »… (« Locuteur 1 » dans les fichiers de Whisper).
   Tant qu'un de ces noms reste, la fiche de la source propose de l'écouter et de le remplacer ; ensuite elle redevient comme avant.
   La séparation elle-même est faite par l'enveloppe (desktop/transcription/voix.js), sur l'ordinateur ; attribuer() dit à qui est chaque mot. */
const VX_NOM = /^(?:Voix|Locuteur) \d+(?: \(partie \d+\))?$/;
const VX = { saisie: new Map(), extrait: new Map(), joue: null, taches: new Map(), etat: null };      // saisie : noms tapés et pas encore validés, « source|voix » → { nom, role }
const vxANommer = d => Object.keys(d?.speakers || {}).filter(l => VX_NOM.test(l)).sort(collator.compare);
const vxOccupe = d => !!d?.tr;                                     // transcription en cours : le texte est réécrit à mesure, rien n'est à corriger encore
const vxCle = (d, l) => d.id + '|' + l;
/* une voix entendue une seule fois compte quand même : un « Nom : » isolé peut être une simple phrase, pas « Voix 3 : » */
{ const ds = detectSpeakers; detectSpeakers = function (doc, prev) {
  const p = { ...(prev || {}) }, neuf = [];
  for (const x of paras(doc)) { const l = speakerLabelOf(doc.text.slice(x.start, x.end))?.label; if (l && VX_NOM.test(l) && !p[l] && !doc.spkIgnore?.includes(l)) { p[l] = null; neuf.push(l); } }
  const out = ds(doc, p);
  if (neuf.length) for (const x of paras(doc)) { const l = speakerLabelOf(doc.text.slice(x.start, x.end))?.label; if (neuf.includes(l) && !out[l]) out[l] = { role: 'enquete', caseId: '', pseudonym: '' }; }
  return out;
}; }

/* ---------- repères dans le texte ---------- */
/* en-tête d'un paragraphe : « Nom : [00:01:02] » ; corps : position du premier mot */
function vxTete(d, p) {
  const t = d.text.slice(p.start, p.end), l = speakerLabelOf(t), lab = l && d.speakers?.[l.label] ? l : null; let n = lab ? lab.len : 0;
  const h = /^\s*[\[(](?:\d{1,2}:)?\d{1,2}:\d{2}[\])]\s*/.exec(t.slice(n)); if (h) n += h[0].length;
  return { lab: lab?.label || null, labLen: lab ? lab.len : 0, corps: p.start + n, heure: !!h };
}
/* instant d'une position : minutage par mot s'il existe (core.js), sinon interpolé dans le segment */
function vxSec(d, off) {
  const M = typeof motsDe === 'function' ? motsDe(d) : [];
  if (M.length) { let a = 0, b = M.length - 1; while (a < b) { const m = (a + b) >> 1; if (M[m].e <= off) a = m + 1; else b = m; } return M[a].t0; }
  return relSec(d, off);
}
const vxHeure = (d, off) => { const s = d.transcript?.timed ? vxSec(d, off) : null; return s != null ? `[${fmtTs(s)}] ` : ''; };
/* mots prononcés, avec leur instant, un tableau par paragraphe */
function vxMots(d) {
  const M = typeof motsDe === 'function' ? motsDe(d) : [], fin = d.transcript?.fin || 0; let k = 0;
  const T = paras(d).map(p => {
    const out = [], c = vxTete(d, p).corps, t = d.text.slice(c, p.end); if (/^\[passage non transcrit/.test(t)) return out;
    for (const m of t.matchAll(/\S+/g)) {
      const s = c + m.index, e = s + m[0].length, w = { s, word: m[0], start: null, end: null };
      if (M.length) { while (k < M.length && M[k].e <= s) k++; if (M[k] && M[k].s < e) { w.start = M[k].t0; let j = k; while (M[j + 1] && M[j + 1].s < e) j++; w.end = M[j].t1; } }
      else { w.start = relSec(d, s); w.end = relSec(d, e); if (w.start != null && w.end <= w.start) w.end = Math.min(w.start + .3, Math.max(fin, w.start)); }
      out.push(w);
    }
    return out;
  });
  const L = T.flat();                                             // mots corrigés à la main : placés entre leurs voisins
  for (let i = 0; i < L.length; i++) if (L[i].start == null) {
    let j = i; while (j < L.length && L[j].start == null) j++; const a = L[i - 1]?.end ?? L[j]?.start ?? 0, b = L[j]?.start ?? a, pas = Math.max(0, b - a) / (j - i);
    for (let q = i; q < j; q++) { L[q].start = a + pas * (q - i); L[q].end = L[q].start + pas; } i = j;
  }
  return T;
}

/* ---------- écrire dans le texte (toujours de la fin vers le début) ---------- */
/* noms : ancien → { nom, role }. Deux voix qui reçoivent le même nom deviennent une seule personne. */
function vxRenommer(d, noms) {
  const S = d.speakers || {}, ps = paras(d);
  for (let i = ps.length - 1; i >= 0; i--) { const t = vxTete(d, ps[i]), v = t.lab && noms[t.lab]; if (v && v.nom !== t.lab) applyTextEdit(d, ps[i].start, ps[i].start + t.labLen, v.nom + ' : ', false); }
  const N = {};
  for (const [l, s] of Object.entries(S)) { const v = noms[l], n = v?.nom || l, a = N[n]; N[n] = { ...s, ...(v ? { role: v.role ?? s.role } : {}), ...(a ? { role: a.role, caseId: a.caseId || s.caseId, pseudonym: a.pseudonym || s.pseudonym } : {}) }; }
  if (d.props) d.props = d.props.map(x => x.k === 't' && noms[x.lab] ? { ...x, lab: noms[x.lab].nom } : x);
  if (d.spkIgnore) d.spkIgnore = d.spkIgnore.filter(l => !N[l]);
  d.noSpeakers = false; d.speakers = N;
}
function vxFin(d, quoi, msg) { d.edited = { n: (d.edited?.n || 0) + 1, last: Date.now() }; log(`${quoi} dans « ${d.name} »`); afterTextEdit(d); toastUndo(msg); }
function vxReunir(d, a, b) {                                       // b devient a
  pushUndo([d.id]); const x = VX.saisie.get(vxCle(d, b)); if (x && !VX.saisie.has(vxCle(d, a))) VX.saisie.set(vxCle(d, a), x); VX.saisie.delete(vxCle(d, b));
  vxRenommer(d, { [b]: { nom: a } }); vxFin(d, `Voix réunies : ${b} et ${a}`, `${b} et ${a} sont une seule personne`);
}
/* noms retenus pour les voix à nommer : ce qui a été tapé, sinon le rôle */
function vxNoms(d) {
  const L = vxANommer(d).map(l => { const x = VX.saisie.get(vxCle(d, l)) || {}; return { l, nom: x.nom?.trim() ? relNom(x.nom) : '', role: x.role ?? d.speakers[l].role ?? 'enquete' }; });
  const pris = new Set([...Object.keys(d.speakers).filter(l => !VX_NOM.test(l)), ...L.map(x => x.nom).filter(Boolean)]), base = r => r === 'autre' ? 'Autre personne' : ROLES[r] || ROLES.enquete;
  for (const x of L) if (!x.nom) {
    const b = base(x.role), seul = L.filter(y => !y.auto && !y.nom && y.role === x.role).length < 2 && !L.some(y => y.auto && y.role === x.role) && !pris.has(b);
    let n = b; if (!seul) for (let k = 1; pris.has(n = `${b} ${k}`); k++); x.nom = n; x.auto = true; pris.add(n);
  }
  return Object.fromEntries(L.map(x => [x.l, { nom: x.nom, role: x.role }]));
}
function vxValider(d) {
  const N = vxNoms(d); pushUndo([d.id]); backup('avant-noms-des-voix'); vxRenommer(d, N); delete d.rolesDevines;      // posé par transcrire.js : les rôles ne sont plus une supposition
  for (const l of Object.keys(N)) VX.saisie.delete(vxCle(d, l)); vxStop();
  vxFin(d, `Voix nommées (${Object.entries(N).map(([l, v]) => `${l} : ${v.nom}`).join(', ')})`, `Voix nommées : ${[...new Set(Object.values(N).map(v => v.nom))].join(', ')}`);
}
/* tout un tour de parole change de voix */
function vxDonner(d, i, lab) {
  const p = paras(d)[i], t = vxTete(d, p); if (!t.lab || t.lab === lab) return; pushUndo([d.id]);
  applyTextEdit(d, p.start, p.start + t.labLen, lab + ' : ', false); vxFin(d, `Tour de parole § ${i + 1} : ${t.lab} → ${lab}`, `Ce tour est maintenant celui de ${lab}`);
}
/* ce qu'on peut corriger au point cliqué : la limite entre deux tours est souvent à deux ou trois mots de sa vraie place */
function vxCouper(d, off, i) {
  const ps = paras(d), p = ps[i], T = speakerTurns(d); if (!p || !T[i] || Object.keys(d.speakers || {}).length < 2) return null;
  const h = vxTete(d, p); let w = off; while (w > h.corps && /\S/.test(d.text[w - 1])) w--; while (w < p.end && /\s/.test(d.text[w])) w++;
  if (w <= h.corps || w >= p.end) return null;                    // rien avant, ou rien après
  const moi = T[i].label, part = k => multi(d) && d.parties.some(x => x.pos === ps[k].start);
  const av = i && h.lab && T[i - 1] && T[i - 1].label !== moi && !part(i) ? T[i - 1].label : null;
  const q = ps[i + 1], hq = q && vxTete(d, q), ap = hq?.lab && hq.lab !== moi && !part(i + 1) ? hq.lab : null;
  return { w, moi, av, ap, autres: Object.keys(d.speakers).filter(l => l !== moi && l !== ap) };
}
const vxAvantMot = (d, w, min) => { let s = w; while (s > min && /\s/.test(d.text[s - 1])) s--; return s; };
function vxJusquIci(d, i, w) {                                     // le début du paragraphe rejoint le tour d'avant
  const p = paras(d)[i], h = vxTete(d, p), lab = d.text.slice(p.start, p.start + h.labLen), av = speakerTurns(d)[i - 1].label; pushUndo([d.id]);
  applyTextEdit(d, vxAvantMot(d, w, h.corps), w, '\n' + lab + vxHeure(d, w), false); applyTextEdit(d, p.start - 1, h.corps, ' ', false);
  vxFin(d, `Limite entre deux tours déplacée (§ ${i + 1})`, `${av} parle jusqu’ici`);
}
function vxAPartirDIci(d, i, w, lab) {                             // la suite du paragraphe change de voix
  const ps = paras(d), h = vxTete(d, ps[i]), q = ps[i + 1], hq = q && vxTete(d, q), moi = speakerTurns(d)[i].label, tete = '\n' + lab + ' : ' + vxHeure(d, w); pushUndo([d.id]);
  if (hq?.lab === lab && !(multi(d) && d.parties.some(x => x.pos === q.start))) applyTextEdit(d, q.start - 1, hq.corps, ' ', false);      // le tour suivant est déjà le sien : il commence plus tôt
  else if (q && !hq.lab && speakerTurns(d)[i + 1]?.label === moi) applyTextEdit(d, q.start, q.start, moi + ' : ', false);                // le paragraphe d'après continuait le tour coupé
  applyTextEdit(d, vxAvantMot(d, w, h.corps), w, tete, false); vxFin(d, `Tour de parole coupé (§ ${i + 1}) : ${lab}`, `${lab} parle à partir d’ici`);
}
/* lignes du menu contextuel du texte (menus.js) */
function vxMenu(d, off, i) {
  const c = !vxOccupe(d) && off != null && i != null ? vxCouper(d, off, i) : null; if (!c) return [];
  return [
    c.av ? { label: `${c.av} parle jusqu’ici`, icon: '⇤', run: () => vxJusquIci(d, i, c.w) } : null,
    ...[c.ap, ...c.autres].filter(Boolean).slice(0, 4).map(l => ({ label: `${l} parle à partir d’ici`, icon: '⇥', run: () => vxAPartirDIci(d, i, c.w, l) })),
  ].filter(Boolean);
}
/* clic sur un nom dans le texte : changer la voix de ce tour */
function vxMenuTour(d, i, x, y) {
  const t = vxTete(d, paras(d)[i]); if (!t.lab || vxOccupe(d)) return; const L = Object.keys(d.speakers).filter(l => l !== t.lab), s = d.media ? vxSec(d, t.corps) : null;
  const ps = paras(d); let f = i; while (f + 1 < ps.length && !vxTete(d, ps[f + 1]).lab) f++;
  ctxMenu(x, y, [{ head: t.lab },
    s != null ? { label: 'Écouter ce tour', icon: '♪', run: () => vxJouer(d, s, Math.max(s + 1, vxSec(d, ps[f].end) ?? s + 8)) } : null,
    ...L.map(l => ({ label: `C’est ${l} qui parle`, icon: '⇄', run: () => vxDonner(d, i, l) })),
    '-', { label: 'Attribuer les tours de parole…', icon: '☰', run: () => assignSpeakers(d, i) }]);
}
document.addEventListener('click', e => {
  const s = e.target.closest?.('.ptext .spk'); if (!s || !P || !getSelection().isCollapsed || s.dataset.pr || s.classList.contains('pr-t')) return;
  const d = docById(s.closest('article').dataset.doc), p = s.closest('.para'); if (d && p && Object.keys(d.speakers || {}).length > 1) vxMenuTour(d, +p.dataset.i, e.clientX, e.clientY + 6);
});

/* ---------- écouter une voix ---------- */
/* trois tours parlants, pris à des moments différents : assez longs pour reconnaître quelqu'un */
function vxExtraits(d, lab) {
  const T = speakerTurns(d), L = [];
  paras(d).forEach((p, i) => { if (T[i]?.label !== lab) return; const c = vxTete(d, p).corps, t = d.text.slice(c, p.end).trim(); if (t && !/^\[passage non/.test(t)) L.push({ s: c, e: p.end, n: Math.min(t.length, 220), t }); });
  const n = L.length, tiers = [0, 1, 2].map(k => L.slice(Math.floor(k * n / 3), Math.floor((k + 1) * n / 3)).sort((a, b) => b.n - a.n)[0]).filter(Boolean);
  return tiers.sort((a, b) => b.n - a.n);
}
function vxStop() { const j = VX.joue; if (!j) return; VX.joue = null; j.m.removeEventListener('timeupdate', j.f); j.m.removeEventListener('pause', j.p); j.m.pause(); vxBoutons(); }
async function vxJouer(d, a, b, lab) {
  vxStop(); const m = await mediaEl(d); if (!m) { toast('Le fichier média est introuvable', 'err'); return; }
  const fin = Math.min(b, a + 12), j = { m, doc: d.id, lab, f: () => { if (VX.joue === j && (m.currentTime >= fin || m.currentTime < a - 3)) vxStop(); }, p: () => { if (VX.joue === j) vxStop(); } };
  m.currentTime = Math.max(0, a - .15); VX.joue = j; m.addEventListener('timeupdate', j.f);
  try { await m.play(); m.addEventListener('pause', j.p); } catch (e) { if (VX.joue === j) vxStop(); toast('Lecture impossible : ' + e.message, 'err'); } vxBoutons();
}
function vxBoutons() { for (const b of $$('[data-vxplay]')) { const on = VX.joue?.lab === b.dataset.vxplay && VX.joue.doc === UI.insp?.id; b.innerHTML = on ? ICO.pause : ICO.play; b.setAttribute('aria-label', (on ? 'Arrêter ' : 'Écouter ') + b.dataset.vxplay); b.classList.toggle('on', on); } }

/* ---------- séparer les voix à partir du son ---------- */
function vxTr() { return NATIVE?.tr || null; }                     // absent des enveloppes 4.2 : la fiche permet de nommer, pas de séparer
const vxTacheId = d => 'voix-' + d.id.replace(/[^A-Za-z0-9_-]/g, '');
const vxSeparable = d => !!(vxTr() && VX.etat && VX.etat.phase !== 'indisponible' && d.media && FS.dir?.native && (d.temps?.length || (typeof motsDe === 'function' && motsDe(d).length)));
const vxChemins = d => (multi(d) ? d.parties : [{ media: d.media, debut: 0 }]).filter(p => p.media?.path).map(p => ({ chemin: pjoin(FS.dir.path, p.media.path), debut: p.debut }));
async function vxLancer(d, nombre) {
  const tr = vxTr(), parties = vxChemins(d), id = vxTacheId(d); if (!parties.length) { toast('L’enregistrement de cette source est introuvable', 'err'); return; }
  VX.taches.set(id, { id, phase: 'attente', fait: 0, total: 0 }); renderInspector();
  try {
    if (!VX.etat.voix) { await tr.installer('voix'); VX.etat = await tr.etat(); if (!VX.etat.voix) throw new Error(VX.etat.message || 'le modèle des voix n’a pas pu être installé'); }
    if (!VX.taches.has(id)) return;                               // annulé pendant l'installation
    await tr.oublier(id).catch(() => { }); await tr.ajouter({ id, nom: d.name, parties, langue: 'fr', voix: nombre || 'auto', reglages: TR_REGLAGES, seulement: 'voix' });
  } catch (e) { VX.taches.delete(id); renderInspector(); toast('Impossible de séparer les voix : ' + e.message, 'err'); }
}
async function vxAnnuler(d) { const id = vxTacheId(d), tr = vxTr(); VX.taches.delete(id); renderInspector(); if (VX.etat?.phase === 'telechargement') await tr.annulerInstallation().catch(() => { }); await tr.annuler(id).catch(() => { }); await tr.oublier(id).catch(() => { }); }
async function vxSuivre(t) {
  if (!P || !String(t?.id).startsWith('voix-')) return; const d = P.documents.find(x => vxTacheId(x) === t.id); if (!d) return;      // la source est dans un autre projet : la tâche attend
  const avant = VX.taches.get(t.id); if (t.phase === 'fini' && avant?.phase === 'fini') return;
  VX.taches.set(t.id, t); const ici = UI.insp?.type === 'doc' && UI.insp.id === d.id;
  if (t.phase !== 'fini' && t.phase !== 'erreur') { if (ici) vxAvance(t) || renderInspector(); return; }
  try {
    if (t.phase === 'erreur') throw new Error(t.message || 'le calcul s’est arrêté');
    const r = await vxTr().resultat(t.id); if (P?.documents.includes(d)) { vxPoser(d, r.tours || []); if (FS.mode === 'fs') await save(true); }
  } catch (e) { toast(`Voix de « ${d.name} » : ${e.message}`, 'err'); }
  VX.taches.delete(t.id); await vxTr().oublier(t.id).catch(() => { }); if (UI.insp?.type === 'doc' && UI.insp.id === d.id) renderInspector();
}
/* tours entendus → texte. Les noms déjà donnés restent à la voix qui dit la plupart de leurs mots. */
function vxPoser(d, tours) {
  const M = vxMots(d), L = M.flat(), A = attribuer(L, tours), V = [...new Set(A)].filter(v => v != null);
  if (V.length < 2) { toast(V.length ? `Une seule voix entendue dans « ${d.name} » : rien n’a été changé. S’il y a plusieurs personnes, recommencez en indiquant leur nombre.` : `Aucune voix entendue dans « ${d.name} »`); return 0; }
  const T = speakerTurns(d), n = new Map(); let k = 0;
  M.forEach((W, i) => { const l = T[i]?.label; for (const _ of W) { const v = A[k++]; if (l && !VX_NOM.test(l)) { const c = v + '|' + l; n.set(c, (n.get(c) || 0) + 1); } } });
  const nom = new Map(), pris = new Set(), dit = v => A.filter(x => x === v).length;
  for (const [c, q] of [...n].sort((a, b) => b[1] - a[1])) { const j = c.indexOf('|'), v = +c.slice(0, j), l = c.slice(j + 1); if (!nom.has(v) && !pris.has(l) && q > dit(v) / 2) { nom.set(v, l); pris.add(l); } }
  let num = 1; for (const v of V) if (!nom.has(v)) nom.set(v, `Voix ${num++}`);
  pushUndo([d.id]); backup('avant-separation-des-voix'); const ps = paras(d), avant = d.speakers || {}; let q = L.length;
  for (let i = ps.length - 1; i >= 0; i--) {
    const W = M[i], h = vxTete(d, ps[i]); q -= W.length; if (!W.length) { if (h.labLen) applyTextEdit(d, ps[i].start, ps[i].start + h.labLen, '', false); continue; }
    for (let j = W.length - 1; j > 0; j--) if (A[q + j] !== A[q + j - 1]) applyTextEdit(d, vxAvantMot(d, W[j].s, h.corps), W[j].s, `\n${nom.get(A[q + j])} : ${d.transcript?.timed ? `[${fmtTs(W[j].start)}] ` : ''}`, false);
    applyTextEdit(d, ps[i].start, ps[i].start + h.labLen, nom.get(A[q]) + ' : ', false);
  }
  const S = {}; for (const v of V) { const l = nom.get(v); if (avant[l] && !VX_NOM.test(l)) S[l] = avant[l]; }
  d.noSpeakers = false; d.speakers = detectSpeakers(d, S); for (const l of Object.keys(avant)) VX.saisie.delete(vxCle(d, l));
  if (d.transcript) d.transcript = { ...d.transcript, voix: V.length };
  vxFin(d, `Voix séparées à partir du son (${V.length})`, `${V.length} voix séparées dans « ${d.name} »`); return V.length;
}
/* mesuré sur des entretiens et des repas du corpus ESLO : juste à deux ou trois, fragile à quatre et plus */
const VX_AIDE = n => n >= 4 ? 'À quatre ou plus, surtout quand on se coupe la parole, une bonne partie des tours sera à corriger.' : n ? 'Glose cherchera exactement ce nombre de voix.' : 'Glose trouve le nombre seul. Indiquez-le si vous êtes quatre ou plus, ou si quelqu’un parle très peu.';
function vxDialogue(d) {
  const nommes = Object.keys(d.speakers || {}).filter(l => !VX_NOM.test(l)), deja = Object.keys(d.speakers || {}).length; let n = 0;
  openModal('Séparer les voix', `
    <p>Glose écoute l’enregistrement et reconnaît qui parle au timbre de la voix. Le calcul se fait sur cet ordinateur, le son n’est envoyé nulle part.</p>
    <p class="vxqn" id="vxQ">Combien de personnes parlent ?</p>
    <div class="seg3 vxn" role="radiogroup" aria-labelledby="vxQ">${[[0, 'Je ne sais pas'], [2, '2'], [3, '3'], [4, '4'], [5, '5']].map(([k, l]) => `<button role="radio" aria-checked="${!k}" class="${k ? '' : 'on'}" data-vxn="${k}">${l}</button>`).join('')}</div>
    <p class="muted small" id="vxAide" aria-live="polite">${VX_AIDE(0)}</p>${deja ? `<p class="muted small">Les tours de parole actuels seront remplacés${nommes.length ? `, les noms déjà donnés (${nommes.map(esc).join(', ')}) seront repris` : ''}. Vous pourrez annuler.</p>` : ''}
    <div class="btnrow"><button class="btn primary" id="vxGo">Séparer les voix</button><button class="btn ghost" data-mclose>Annuler</button></div>`, m => {
    $('.vxn', m).onclick = e => { const b = e.target.closest('[data-vxn]'); if (!b) return; n = +b.dataset.vxn; $$('[data-vxn]', m).forEach(x => { x.classList.toggle('on', x === b); x.setAttribute('aria-checked', x === b); }); $('#vxAide', m).textContent = VX_AIDE(n); };
    $('#vxGo', m).onclick = () => { closeModal(); vxLancer(d, n); };
  });
}

/* ---------- fiche de la source ---------- */
const vxPhase = t => VX.etat?.phase === 'telechargement' && t.phase === 'attente' ? 'Téléchargement du modèle des voix' : t.phase === 'attente' ? 'En attente' : t.phase === 'preparation' ? 'Lecture du son' : t.phase === 'pause' ? 'En pause' : 'Écoute des voix';
const vxPart = t => { const e = VX.etat, f = e?.phase === 'telechargement' && t.phase === 'attente' ? e.recu / (e.total || 1) : t.fait / (t.total || 1) || 0; return typeof progPercu === 'function' ? progPercu(f) : .4 * f + .6 * f * f; };
const vxReste = t => t.reste > 0 ? `encore ${dureeMots(t.reste)} environ` : '';
function vxAvance(t) { const b = $(`.vxprog[data-t="${t.id}"]`); if (!b) return false; $('.vxbar i', b).style.width = 100 * vxPart(t) + '%'; $('.vxl', b).textContent = vxPhase(t); $('.vxr', b).textContent = vxReste(t); return true; }
const vxProgHtml = t => `<div class="vxprog" data-t="${t.id}" role="status"><div class="vxh"><span class="vxl">${vxPhase(t)}</span><span class="vxr">${vxReste(t)}</span></div><div class="vxbar"><i style="width:${100 * vxPart(t)}%"></i></div><button class="btn sm" data-vx="annuler">Arrêter</button></div>`;
function vxLigne(d, l) {
  const X = vxExtraits(d, l), x = X[(VX.extrait.get(vxCle(d, l)) || 0) % Math.max(1, X.length)], v = VX.saisie.get(vxCle(d, l)) || {}, son = d.media && x && vxSec(d, x.s) != null;
  return `<div class="vxv" data-vxv="${esc(l)}"><div class="vxt">${son ? `<button class="icon vxp" data-vxplay="${esc(l)}" title="Écouter un extrait" aria-label="Écouter ${esc(l)}">${ICO.play}</button>` : ''}<span class="vxlab">${esc(l)}</span>
      <button class="icon vxm" data-vxmenu="${esc(l)}" title="Autres actions" aria-label="Autres actions pour ${esc(l)}" aria-haspopup="menu">⋯</button></div>
    ${x ? `<p class="vxq">« ${esc(x.t.length > 90 ? x.t.slice(0, 90).replace(/\s+\S*$/, '') + '…' : x.t)} »</p>` : ''}
    <div class="vxf"><input data-vxnom="${esc(l)}" value="${esc(v.nom || '')}" placeholder="Nom ou fonction" aria-label="Nom de ${esc(l)}" spellcheck="false"><select data-vxrole="${esc(l)}" aria-label="Rôle de ${esc(l)}">${optList(Object.entries(ROLES).filter(([k]) => k), v.role ?? d.speakers[l].role)}</select></div></div>`;
}
/* remplace le contenu de la section « Locuteurs » tant qu'il reste des voix à nommer, et y ajoute la séparation */
function vxSection(R, d) {
  if (vxOccupe(d)) return;
  const sec = $$(':scope > .isec', R).find(s => /^Locuteurs/.test($('h4', s)?.textContent || '')); if (!sec) return;
  const L = vxANommer(d), t = VX.taches.get(vxTacheId(d));
  if (L.length && !t) {
    const un = $(':scope > .isec', R); if (un && un !== sec) un.before(sec);   // nommer les voix est le premier geste après une transcription
    const reste = $$('.spk-b', sec).filter(b => !VX_NOM.test($('[data-spkrole]', b)?.dataset.spkrole || ''));
    sec.innerHTML = `<h4>Locuteurs <span class="muted">${L.length} voix à nommer</span></h4><div class="vxs">${L.map(l => vxLigne(d, l)).join('')}</div>
      <p class="muted small">Rôles proposés d’après les questions posées. ${d.media ? 'Écoutez pour vérifier. ' : ''}Sans nom, la voix prend celui de son rôle.</p>
      <div class="vxa"><button class="btn primary" data-vx="valider">Valider les voix</button></div>`;
    if (reste.length) { const g = document.createElement('div'); g.className = 'spk-list'; g.append(...reste); $('.vxs', sec).before(g); }
  }
  if (t) { $$('.spk-list,.small,.btn', sec).forEach(x => x.remove()); sec.insertAdjacentHTML('beforeend', vxProgHtml(t)); }
  else if (vxSeparable(d) && !Object.keys(d.speakers || {}).length) sec.innerHTML = `<h4>Locuteurs</h4><p class="muted small">Aucun tour de parole. Glose peut reconnaître qui parle à partir de l’enregistrement.</p><div class="vxa"><button class="btn sm" data-vx="separer">Séparer les voix…</button><button class="btn sm" data-vx="main">Attribuer à la main…</button></div>`;
  else if (vxSeparable(d)) { const b = `<button class="btn sm" data-vx="separer">Refaire à partir du son…</button>`; $('.vxa', sec) ? $('.vxa', sec).insertAdjacentHTML('beforeend', b) : sec.insertAdjacentHTML('beforeend', `<div class="vxa">${b}</div>`); }
}
{ const rd = renderDocInspector; renderDocInspector = function (R, d) { const r = rd.apply(this, arguments); if (d && UI.insp?.type === 'doc') { vxSection(R, d); vxBoutons(); } return r; }; }
function vxNoter(d, l, x) { const c = vxCle(d, l); VX.saisie.set(c, { ...(VX.saisie.get(c) || {}), ...x }); }
document.addEventListener('input', e => { const l = e.target.dataset?.vxnom; if (l) vxNoter(docById(UI.insp.id), l, { nom: e.target.value }); });
document.addEventListener('change', e => { const l = e.target.dataset?.vxrole, d = l && docById(UI.insp.id); if (d) vxNoter(d, l, { role: e.target.value }); });
document.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.dataset?.vxnom) { e.preventDefault(); const L = $$('[data-vxnom]'), n = L[L.indexOf(e.target) + 1]; n ? n.focus() : $('[data-vx="valider"]')?.focus(); } });
document.addEventListener('click', e => {
  const b = e.target.closest?.('[data-vx],[data-vxplay],[data-vxmenu]'); if (!b || !P) return; const d = docById(UI.insp?.id); if (!d) return;
  const l = b.dataset.vxplay ?? b.dataset.vxmenu, X = l ? vxExtraits(d, l) : [];
  const lire = suite => { const c = vxCle(d, l), k = ((VX.extrait.get(c) || 0) + (suite ? 1 : 0)) % X.length, x = X[k], v = $(`[data-vxv="${CSS.escape(l)}"]`); VX.extrait.set(c, k); if (suite && v) { v.outerHTML = vxLigne(d, l); } vxJouer(d, vxSec(d, x.s), vxSec(d, x.e) ?? 1e9, l); };
  if (b.dataset.vxplay != null) { if (VX.joue?.lab === l && VX.joue.doc === d.id) vxStop(); else lire(false); }
  else if (b.dataset.vxmenu != null) {
    const r = b.getBoundingClientRect();
    ctxMenu(r.right - 220, r.bottom + 4, [{ head: l },
      X.length > 1 && d.media ? { label: 'Écouter un autre extrait', icon: '♪', run: () => lire(true) } : null,
      ...Object.keys(d.speakers).filter(x => x !== l).map(x => ({ label: `Même personne que ${x}`, icon: '=', run: () => vxReunir(d, x, l) }))]);
  } else if (b.dataset.vx === 'valider') vxValider(d);
  else if (b.dataset.vx === 'separer') vxDialogue(d);
  else if (b.dataset.vx === 'main') assignSpeakers(d);
  else if (b.dataset.vx === 'annuler') vxAnnuler(d);
});
if (vxTr()) {
  vxTr().etat().then(e => { VX.etat = e; }).catch(() => { });
  vxTr().onEtat(e => { VX.etat = e; const d = P && UI.insp?.type === 'doc' && docById(UI.insp.id), t = d && VX.taches.get(vxTacheId(d)); if (t) vxAvance(t); });
  vxTr().onTache(t => { vxSuivre(t); });
}
on('open', () => { VX.saisie.clear(); VX.extrait.clear(); VX.taches.clear(); vxTr()?.file().then(L => L.forEach(vxSuivre)).catch(() => { }); });
on('close', vxStop);
