/* Glose — © Enzo Jadot. Logiciel libre sous licence CeCILL v2.1 (voir LICENCE à la racine du dépôt). */
/* ---------- relecture d'une transcription : corrections et tours de parole proposés par Claude, passages à réécouter ----------
   Une proposition vit dans la source (d.props), à sa place dans le texte ; core.js la recale à chaque modification :
   - { id, k: 'c', s, e, neu, raison }  remplacer d.text[s, e[ par neu (vide : supprimer) ;
     f: 1 quand les mots ne changent pas (hésitation, répétition, ponctuation) : « retouche », acceptée en bloc, sautée dans la relecture pas à pas ;
   - { id, k: 't', s, e: s + 1, lab, role }  une autre personne parle à partir de s.
   d.douteux = [{ s, e }] : mots que Whisper a entendus sans certitude, ou que Claude demande de réécouter.
   d.temps = [[position, secondes]] : début de chaque segment de Whisper.
   Le texte proposé est affiché par le CSS (attr()) : il n'est ni sélectionnable ni codable, et les positions restent celles du texte. */
const REL = { cur: null, mode: 'props', ferme: new Set(), busy: false };
const relVisibles = d => d.props || [];
const relDoutes = d => d.tr || d.transcript?.relue ? [] : d.douteux || [];
const relDocs = () => P ? P.documents.filter(d => d.props?.length) : [];
const relNouvelle = d => d.transcript?.relue === false;      // les transcriptions importées avant cette version n'ont pas d'état
const relEtat = d => ({ relue: d.transcript.relue !== false, ...(d.props?.length ? { propositions: d.props.length } : {}), ...(d.transcript.nettoyee ? { nettoyee: true } : {}) });
const relTri = L => [...L].sort((a, b) => a.s - b.s || (a.k === 't' ? -1 : 1));
const relNbL = L => {
  const t = L.filter(x => x.k === 't').length, f = L.filter(x => x.f).length, c = L.length - t - f;
  const m = [c ? pl(c, 'correction(s)') : '', f ? pl(f, 'retouche(s)') : '', t ? `${t} ${t > 1 ? 'tours' : 'tour'} de parole` : ''].filter(Boolean); return m.length > 1 ? m.slice(0, -1).join(', ') + ' et ' + m[m.length - 1] : m[0] || '';
};
const relNb = d => relNbL(relVisibles(d));
/* les mots d'un passage, sans hésitations ni mots répétés aussitôt : deux textes qui donnent la même suite disent la même chose */
function relMots(t) {
  const w = (norm(t).replace(/[’']/g, "' ").match(/[\p{L}\p{N}]+'?/gu) || []).filter(x => !/^(e+u+h*|h+e+u+h*|h+u+m+|h*m{2,}h*|e+h+)$/.test(x)), out = [];
  for (const x of w) { out.push(x); for (let n = 1; n <= 4 && 2 * n <= out.length; n++) if (out.slice(-n).join() === out.slice(-2 * n, -n).join()) { out.length -= n; break; } }
  return out.join(' ');
}
function relForme(d, s, e, neu) { const p = paras(d)[paraIndexAt(d, s)], a = d.text.slice(p.start, s), z = d.text.slice(e, p.end); return relMots(a + d.text.slice(s, e) + z) === relMots(a + neu + z); }

/* ---------- réception : des positions vues par Claude (texte masqué et pseudonymisé) au texte de Glose ---------- */
/* vue transmise d'un passage, avec de quoi revenir au texte : raw(a, b) → [début, fin] dans d.text, ou null si un passage confidentiel est touché */
function relVue(d, s, e) {
  const rx = P.restricted.filter(x => x.docId === d.id && !x.orphan && x.start < e && x.end > s).sort((a, b) => a.start - b.start);
  let out = '', pos = s; const seg = [];
  for (const x of rx) { if (x.start > pos) { seg.push([out.length, pos, x.start - pos]); out += d.text.slice(pos, x.start); } if (x.end > pos) { out += AI_REDACT; pos = x.end; } }
  if (pos < e) { seg.push([out.length, pos, e - pos]); out += d.text.slice(pos, e); }
  const tr = []; let text = out;
  if (!(P.settings.aiPseudo === false && d.privacy !== 'pseudo')) text = pseudoApply(out, aiPairs(d), tr);
  const recule = (p, fin) => {                                  // position du texte pseudonymisé → texte masqué ; un pseudonyme se prend en entier
    let dl = 0; for (const t of tr) { const a = t.at + dl, b = a + t.to.length; if (p <= a) break; if (p < b) return fin ? t.at + t.len : t.at; dl += t.to.length - t.len; }
    return p - dl;
  };
  return { text, noms: (a, b) => tr.filter(t => t.at < b && t.at + t.len > a).map(t => [pseudoKey(t.to), out.normalize('NFC').substr(t.at, t.len)]), recule, sur: out.normalize('NFC') === out, raw(a, b) {
    const x = recule(a, false), y = recule(b, true), g = seg.find(k => x >= k[0] && y <= k[0] + k[2]);
    return g ? [g[1] + x - g[0], g[1] + y - g[0]] : null;
  } };
}
/* le paragraphe lu par Claude : celui qui a encore exactement ce texte, le plus proche du numéro donné */
function relParagraphe(d, i, texte, vues) {
  const ps = paras(d);
  for (let k = 0; k < ps.length; k++) for (const j of k ? [i - 1 - k, i - 1 + k] : [i - 1]) {
    if (!ps[j]) continue; vues[j] ??= relVue(d, ps[j].start, ps[j].end); if (vues[j].text === texte) return j;
  }
  return -1;
}
/* seuls les mots qui changent : « le cinzeur a » → « le censeur a » devient « cinzeur » → « censeur ». Une insertion garde un mot voisin. */
function relReduire(avant, apres) {
  let a = 0; while (a < avant.length && a < apres.length && avant[a] === apres[a]) a++;
  let b = 0; while (b < avant.length - a && b < apres.length - a && avant[avant.length - 1 - b] === apres[apres.length - 1 - b]) b++;
  const mot = c => c != null && !/\s/.test(c), A = avant.length, B = apres.length;
  while (a > 0 && mot(avant[a - 1]) && ((a < A && mot(avant[a])) || (a < B && mot(apres[a])))) a--;
  while (b > 0 && mot(avant[A - b]) && ((A - b > 0 && mot(avant[A - b - 1])) || (B - b > 0 && mot(apres[B - b - 1])))) b--;
  if (a >= A - b) {
    if (avant.slice(0, a).trim()) { while (a > 0 && !mot(avant[a - 1])) a--; while (a > 0 && mot(avant[a - 1])) a--; }
    else { while (b > 0 && !mot(avant[A - b])) b--; while (b > 0 && mot(avant[A - b])) b--; }
  }
  return { a, b: avant.length - b, neu: apres.slice(a, apres.length - b) };
}
/* pseudonymes écrits par Claude → noms d'origine ; null si un pseudonyme désigne plusieurs personnes.
   lus : les écritures que ces pseudonymes remplaçaient dans le passage (« Kibouz » et non « Bernard Kibouz ») : elles reviennent telles quelles, dans l'ordre */
function relDepseudo(d, t, lus = []) {
  const file = new Map(); for (const [k, v] of lus) { if (!file.has(k)) file.set(k, []); file.get(k).push(v); }
  if (file.size) {
    const pris = [], re = pseudoRegex([...file.keys()].sort((a, b) => b.length - a.length));
    t = t.normalize('NFC').replace(re, m => { const L = file.get(pseudoKey(m)); return L?.length ? `\uE000${pris.push(L.length > 1 ? L.shift() : L[0]) - 1}\uE001` : m; });
    const r = relDepseudo(d, t); return r == null ? null : r.replace(/\uE000(\d+)\uE001/g, (_, k) => pris[k]);
  }
  if (t.includes(NOM_MASQUE) || t.includes(PRENOM_MASQUE)) return null;
  const par = new Map(); for (const p of aiPairs(d)) if (p.to && !p.alias) { const k = pseudoKey(p.to); if (!par.has(k)) par.set(k, { from: p.to, to: new Set() }); par.get(k).to.add(p.from); }
  for (const p of par.values()) if (p.to.size > 1 && pseudoApply(t, [{ from: p.from, to: '\u0000' }]).includes('\u0000')) return null;
  return pseudoApply(t, [...par.values()].map(p => ({ from: p.from, to: [...p.to][0] })));
}
function relPoser(d, type, it) {
  const vues = {}, neuf = [], doutes = []; let perdu = 0;
  const locs = new Map((it.locuteurs || []).map(l => { const k = Object.entries(d.speakers || {}).find(([lab, s]) => lab === l.nom || s.pseudonym === l.nom); return [l.nom, { lab: k ? k[0] : relNom(relDepseudo(d, l.nom) || l.nom), role: k?.[1].role || (l.role && Object.hasOwn(ROLES, l.role) ? l.role : 'autre') }]; }));
  for (const q of it.paragraphes || []) {
    const L = q.corrections || q.tours || [], j = relParagraphe(d, q.paragraphe, q.texte, vues);
    if (j < 0 || !vues[j].sur) { perdu += L.length; continue; }
    const p = paras(d)[j], t = d.text.slice(p.start, p.end), spk = speakerLabelOf(t);
    for (const x of L) {
      if (type === 'locuteurs') {
        const l = locs.get(x.nom), r = vues[j].raw(x.at, x.at + 1); if (!l || !r) { perdu++; continue; }
        let s = r[0]; if (/^\s*$/.test(t.slice(0, s - p.start).replace(TS_RE, ''))) s = p.start;
        if (s === p.start && spk?.label === l.lab) continue;                       // déjà attribué
        neuf.push({ k: 't', s, e: s + 1, lab: l.lab, role: l.role }); continue;
      }
      const avant = q.texte.slice(x.at, x.at + x.len), c = x.a_verifier ? { a: 0, b: avant.length } : relReduire(avant, x.apres);
      const r = vues[j].raw(x.at + c.a, x.at + c.b), neu = x.a_verifier ? '' : relDepseudo(d, c.neu, vues[j].noms(vues[j].recule(x.at + c.a, false), vues[j].recule(x.at + c.b, true)));
      if (!r || neu == null || r[0] >= r[1]) { perdu++; continue; }
      if (x.a_verifier) doutes.push({ s: r[0], e: r[1], ...(x.raison ? { note: x.raison } : {}) });
      else if (d.text.slice(...r) !== neu) neuf.push({ k: 'c', s: r[0], e: r[1], neu, ...(relForme(d, r[0], r[1], neu) ? { f: 1 } : {}), ...(x.raison ? { raison: x.raison } : {}) });
    }
  }
  // la proposition la plus récente remplace celles qu'elle recouvre ; une correction ne chevauche jamais un début de tour
  const croise = (a, b) => a.k === 't' && b.k === 't' ? a.s === b.s : a.k === 't' ? b.s < a.s && b.e > a.s : b.k === 't' ? a.s < b.s && a.e > b.s : a.s < b.e && b.s < a.e;
  const garde = []; for (const x of neuf) { if (garde.some(y => croise(x, y))) { perdu++; continue; } garde.push({ id: 'pr_' + uid(), ...x }); }
  d.props = relTri([...(d.props || []).filter(x => !garde.some(y => croise(x, y))), ...garde]);
  if (doutes.length) d.douteux = [...(d.douteux || []).filter(x => !doutes.some(y => x.s < y.e && y.s < x.e)), ...doutes].sort((a, b) => a.s - b.s);
  return { n: garde.length, doutes: doutes.length, perdu };
}
/* libellé reconnaissable en tête de paragraphe (« Nom : ») */
function relNom(n) { n = String(n).replace(/[:,;\n]/g, ' ').replace(/\s+/g, ' ').trim().split(' ').slice(0, 6).join(' ').slice(0, 38).trim(); return n ? n[0].toLocaleUpperCase('fr') + n.slice(1) : 'Locuteur'; }
async function relRecevoir(L) {
  if (REL.busy) return; REL.busy = true;
  try {
    const dir = await aiBridge(), touches = new Map(), projet = P;
    for (const x of L) {
      const d = x.it && docById(x.it.source); if (!d || !aiDocAllowed(d)) continue;
      const r = relPoser(d, x.type, x.it), t = touches.get(d) || { n: 0, perdu: 0 }; t.n += r.n + r.doutes; t.perdu += r.perdu; touches.set(d, t);
      if (d.transcript && (r.n || r.doutes)) d.transcript = { ...d.transcript, nettoyee: Date.now() };
    }
    for (const [d, t] of touches) { REL.ferme.delete(d.id); log(`Claude propose pour « ${d.name} » : ${relNb(d) || 'aucun changement'}${t.perdu ? ` (${t.perdu} non placée(s) : le texte a changé depuis sa lecture)` : ''}`, 'claude'); }
    if (touches.size) { touch(); if (FS.mode === 'fs') await save(true); }
    if (P !== projet) return;                                     // projet fermé entre-temps : les fichiers seront relus à la prochaine ouverture
    for (const x of L) await NATIVE.remove(pjoin(dir, 'suggestions', x.file)).catch(() => { });
    const vu = [...touches.keys()].filter(d => d.props?.length);
    if (UI.view === 'code' && [UI.docId, UI.docId2].some(id => touches.has(docById(id)))) rerenderViewerKeep();
    const loin = vu.filter(d => ![UI.docId, UI.docId2].includes(d.id) || UI.view !== 'code'); aiRender();
    if (loin.length) toast(loin.length === 1 ? `Claude propose ${relNb(loin[0])} dans « ${loin[0].name} »` : `Claude a relu ${loin.length} entretiens`, '', 8000, { label: 'Voir', run: () => relOuvrir(loin[0]) });
  } finally { REL.busy = false; }
}

/* ---------- accepter, refuser ---------- */
const relSec = (d, off) => {                                      // instant d'une position : l'heure du mot si on l'a, sinon interpolé dans son segment
  const W = motsDe(d), k = W.findIndex(w => w.e >= off), w = W[k]; if (w && w.s - off < 40) return off <= w.s ? w.t0 : w.t0 + (w.t1 - w.t0) * (off - w.s) / (w.e - w.s);
  const T = d.temps; if (!T?.length || off < T[0][0]) return null;
  let i = 0; while (i + 1 < T.length && T[i + 1][0] <= off) i++;
  const [a, t] = T[i], n = T[i + 1]; return n && n[1] > t ? t + (n[1] - t) * (off - a) / Math.max(1, n[0] - a) : t;
};
function relAppliquer(d, x) {
  if (x.k === 't') {
    const p = paras(d)[paraIndexAt(d, x.s)];
    d.speakers = { ...(d.speakers || {}), [x.lab]: d.speakers?.[x.lab] || { role: x.role, caseId: '', pseudonym: '' } }; d.noSpeakers = false;
    if (d.spkIgnore) d.spkIgnore = d.spkIgnore.filter(l => l !== x.lab);
    if (x.s === p.start) { const l = speakerLabelOf(d.text.slice(p.start, p.end)); applyTextEdit(d, x.s, x.s + (l && d.speakers[l.label] ? l.len : 0), x.lab + ' : ', false); return; }
    let s = x.s; while (s > p.start && /\s/.test(d.text[s - 1])) s--;
    const sec = d.transcript?.timed ? relSec(d, x.s) : null;
    applyTextEdit(d, s, x.s, '\n' + x.lab + ' : ' + (sec != null ? `[${fmtTs(sec)}] ` : ''), false); return;
  }
  const p = paras(d)[paraIndexAt(d, x.s)]; let { s, e } = x;
  if (!x.neu) {
    const reste = (d.text.slice(p.start, s) + d.text.slice(e, p.end)), l = speakerLabelOf(reste);
    if (!reste.slice(l?.len || 0).replace(TS_RE, '').trim()) {       // il ne resterait que l'horodatage : le paragraphe part, avec le tour de parole proposé pour lui
      s = p.start; e = p.end; d.props = (d.props || []).filter(y => y.s < s || y.s >= e); if (e < d.text.length) e++; else if (s) s--;
      applyTextEdit(d, s, e, '', false); return p.start;
    }
    if (/\s/.test(d.text[e] || '\n') && s > p.start && /\s/.test(d.text[s - 1])) s--;
  }
  // un codage posé exactement sur les mots corrigés les suit, au lieu de devenir orphelin
  const pile = x.neu ? [P.refs, P.caseLinks, P.restricted, P.xends || []].flatMap(L => L.filter(r => r.docId === d.id && !r.orphan && r.start >= s && r.end <= e)) : [];
  applyTextEdit(d, s, e, x.neu, false);
  for (const r of pile) { r.start = s; r.end = s + x.neu.length; delete r.orphan; delete r.orphanText; }
}
/* accepter une ou plusieurs propositions : de la fin vers le début, pour que les positions restantes ne bougent pas */
function relAccepter(d, L) {
  L = L.filter(x => d.props?.includes(x)); if (!L.length) return;
  pushUndo([d.id]); if (L.length > 1) backup('avant-nettoyage');
  const ids = new Set(L.map(x => x.id)); d.props = d.props.filter(x => !ids.has(x.id));
  const mots = L.length === 1 && L[0].k === 'c' ? d.text.slice(L[0].s, L[0].e) : ''; let parti = Infinity;
  motsEnLot(d, () => { for (const x of [...L].sort((a, b) => b.s - a.s || (a.k === 'c' ? -1 : 1))) { if (x.s >= parti) continue; parti = relAppliquer(d, x) ?? Infinity; } });
  d.edited = { n: (d.edited?.n || 0) + 1, last: Date.now() };
  const c = L.filter(x => x.k === 'c' && !x.f).length, f = L.filter(x => x.f).length, t = L.length - c - f;
  if (d.transcript) { const N = d.transcript.claude || { c: 0, t: 0, non: 0 }; d.transcript = { ...d.transcript, claude: { ...N, c: N.c + c, f: (N.f || 0) + f, t: N.t + t } }; }
  log(L.length === 1 ? (t ? `Tour de parole proposé par Claude accepté dans « ${d.name} » : ${L[0].lab}` : `Correction proposée par Claude acceptée dans « ${d.name} » : « ${mots} » → « ${L[0].neu} »`)
    : `Propositions de Claude acceptées dans « ${d.name} » : ${relNbL(L)}`, 'claude');
  afterTextEdit(d); aiRender();
}
function relRefuser(d, L) {
  L = L.filter(x => d.props?.includes(x)); if (!L.length) return; pushUndo([d.id]);
  const ids = new Set(L.map(x => x.id)); d.props = d.props.filter(x => !ids.has(x.id));
  if (d.transcript) { const N = d.transcript.claude || { c: 0, t: 0, non: 0 }; d.transcript = { ...d.transcript, claude: { ...N, non: N.non + L.length } }; }
  log(`${L.length > 1 ? L.length + ' propositions de Claude refusées' : 'Proposition de Claude refusée'} dans « ${d.name} »`, 'claude'); touch();
  if (UI.view === 'code') rerenderViewerKeep(); aiRender();
}
function relMarquer(d) {
  const n = d.props?.length || 0;
  const faire = () => {
    pushUndo([d.id]); d.props = []; d.transcript = { ...d.transcript, relue: Date.now() }; REL.cur = null;
    log(`Transcription relue : « ${d.name} »`); touch(); if (UI.view === 'code') rerenderViewerKeep(); renderInspector(); aiRender(); toastUndo(`« ${d.name} » est marquée comme relue`);
  };
  if (n) askConfirm('Marquer comme relue ?', `${relNb(d)} n’${n > 1 ? 'ont' : 'a'} pas reçu de réponse et ser${n > 1 ? 'ont' : 'a'} écarté${n > 1 ? 's' : ''}.`, { ok: 'Marquer comme relue' }).then(ok => ok && faire()); else faire();
}

/* ---------- affichage ---------- */
/* appelé pour chaque morceau d'un paragraphe (viewer.js) : classes et attributs */
/* un tour qui commence sur des mots corrigés a son propre repère : dans le même élément, le nom serait barré avec eux */
const relTourSur = (pP, a) => pP.find(x => x.k === 't' && x.s === a && pP.some(y => y.k === 'c' && y.s === a));
const relTourCls = (t, p) => ['pr-t', t.role === 'enqueteur' ? 'pr-q' : 'pr-r', ...(t.s > p.start ? ['pr-mid'] : []), ...(t.id === REL.cur ? ['pr-ton'] : [])];
function relTourSeul(pP, a, p) { const t = relTourSur(pP, a); return t ? `<span class="${relTourCls(t, p).join(' ')}" data-pr="${t.id}" data-lab="${esc(t.lab)}"></span>` : ''; }
function relSpan(pP, dP, a, e, p, spkEnd, cls) {
  let at = '';
  const c = pP.find(x => x.k === 'c' && x.s <= a && x.e >= e), t = relTourSur(pP, a) ? null : pP.find(x => x.k === 't' && x.s === a);
  if (pP.some(x => x.k === 't' && x.s === p.start) && a < spkEnd) cls.push('pr-old');
  if (c) { cls.push('pr-c'); if (c.f) cls.push('pr-f'); if (c.id === REL.cur) cls.push('pr-on'); at += ` data-pr="${c.id}"`; if (c.e === e && c.neu) { cls.push('pr-fin'); at += ` data-neu="${esc(c.neu)}"`; } }
  if (t) { cls.push(...relTourCls(t, p)); if (!c) at += ` data-pr="${t.id}"`; at += ` data-lab="${esc(t.lab)}"`; }
  const w = dP.find(x => x.s <= a && x.e >= e); if (w && !c) { cls.push('pr-w'); if (w.s === REL.cur) cls.push('pr-on'); at += ` data-dt="${w.s}"`; }
  return at;
}
function relStatutHtml(d) {
  if (d.tr) return trStatutHtml(d);
  const n = d.props?.length, w = relDoutes(d).length; if (!n && !relNouvelle(d)) return '';
  return `<button class="relst" data-rel="statut" title="Relecture de la transcription"><i></i>${relNouvelle(d) ? 'Non relue' : 'Propositions de Claude'}<span>${n ? ` · ${relNb(d)}` : w ? ` · ${w} ${w > 1 ? 'passages' : 'passage'} à réécouter` : ''}</span></button>`;
}
const relListe = d => REL.mode === 'doutes' && !d.props?.length ? relDoutes(d) : relTri(relVisibles(d).some(x => !x.f) ? relVisibles(d).filter(x => !x.f) : relVisibles(d));
const relCourante = d => relListe(d).find(x => relCle(x) === REL.cur) || (REL.mode === 'doutes' ? null : d.props?.find(x => x.id === REL.cur));      // une retouche choisie à la souris n'est pas dans la liste
const relCle = x => x.id ?? x.s;
/* un trou de la transcription : il n'y a pas de texte à vérifier, mais un passage à écrire (ou à retranscrire) */
const relTrou = (d, x) => /^\[passage non transcrit/.test(d.text.slice(x.s, x.e));
function relBarHtml(d) {
  const pro = proBarHtml(d); if (pro) return pro;
  const L = relListe(d); if (!L.length || REL.ferme.has(d.id) || (REL.mode !== 'doutes' && !d.props?.length)) return '';
  const k = L.findIndex(x => relCle(x) === REL.cur), x = relCourante(d), doute = !d.props?.length, son = d.media && d.temps?.length;
  const nav = `<span class="relnav"><button class="icon" data-rel="prec" title="Précédent" aria-label="Précédent">${ICO.gauche}</button><span class="reln">${k < 0 ? (x ? 'Retouche' : L.length) : `${k + 1} sur ${L.length}`}</span><button class="icon" data-rel="suiv" title="Suivant" aria-label="Suivant">${ICO.droite}</button></span>`;
  const ecoute = x && son ? `<button class="icon" data-rel="ecoute" title="Réécouter ce passage" aria-label="Réécouter ce passage">${ICO.ecoute}</button>` : '';
  if (doute) return `<div class="relbar" data-doc="${d.id}" role="region" aria-label="Passages à réécouter"><b>À réécouter</b>${nav}${ecoute}
    ${x && relTrou(d, x) ? '<input class="relin trou" value="" placeholder="Ou l’écrire…" aria-label="Texte du passage manquant" spellcheck="true" lang="fr"><button class="btn" data-rel="juste" hidden>Valider</button><span class="relw"></span>' : x ? `<input class="relin" value="${esc(d.text.slice(x.s, x.e))}" aria-label="Texte du passage" spellcheck="true" lang="fr"><button class="btn" data-rel="juste">C’est juste</button><span class="relw">${esc(x.note || '')}</span>` : '<span class="relw">Whisper hésitait sur ces mots.</span>'}
    <button class="btn primary" data-rel="relue">Marquer comme relue</button><button class="icon" data-rel="fermer" title="Fermer" aria-label="Fermer">${ICO.close}</button></div>`;
  return `<div class="relbar" data-doc="${d.id}" role="region" aria-label="Propositions de Claude"><b>Claude</b>${nav}${ecoute}
    ${x ? `<button class="btn" data-rel="non">Refuser</button><button class="btn" data-rel="oui" title="Accepter (Entrée)">Accepter</button>` : ''}<span class="relw">${x ? esc(x.k === 't' ? `${x.lab} prend la parole` : x.raison || (x.f ? 'Mêmes mots, plus lisible' : x.neu ? '' : 'Passage supprimé')) : esc(relNb(d))}</span>
    <button class="btn ghost" data-rel="nontout">Tout refuser</button><button class="btn primary" data-rel="ouitout">Tout accepter</button></div>`;
}
/* la barre se pose au-dessus du lecteur ; redessinée seule quand on passe d'une proposition à l'autre */
function relMonter() {
  for (const pane of $$('.pane-doc')) {
    const d = docById(+pane.dataset.slot === 2 ? UI.docId2 : UI.docId); if (!d) continue;
    $('.relbar', pane)?.remove(); const h = relBarHtml(d); if (!h) continue;
    const m = $('.mbar', pane); if (m) m.insertAdjacentHTML('beforebegin', h); else pane.insertAdjacentHTML('beforeend', h);
  }
}
{ const rv = renderViewer; renderViewer = function () { const r = rv.apply(this, arguments); relMonter(); return r; }; }
function relAller(d, x, focus) {
  const old = REL.cur; REL.cur = x ? relCle(x) : null; if (!x) { relMonter(); return; }
  const art = $(`article.docview[data-doc="${d.id}"]`); if (!art) return;
  $$('.pr-on, .pr-ton', art).forEach(e => e.classList.remove('pr-on', 'pr-ton'));
  const L = x.k === 't' ? $$(`[data-s="${x.s}"].pr-t, [data-pr="${x.id}"].pr-t`, art) : $$(x.id ? `[data-pr="${x.id}"].pr-c` : `[data-dt="${x.s}"]`, art);
  L.forEach(e => e.classList.add(x.k === 't' ? 'pr-ton' : 'pr-on'));
  const sc = art.closest('.docscroll'), r = L[0]?.getBoundingClientRect(), b = sc?.getBoundingClientRect();
  if (r && (r.top < b.top + 60 || r.bottom > b.bottom - 90)) L[0].scrollIntoView({ block: 'center', behavior: motionOK() && old != null ? 'smooth' : 'auto' });
  relMonter(); if (focus) $('.relin')?.focus({ preventScroll: true });
}
function relPas(d, n) {
  const L = relListe(d); if (!L.length) { relAller(d, null); return; }
  let k = L.findIndex(x => relCle(x) === REL.cur);
  if (k < 0) { const ici = relCourante(d); if (ici) { k = n < 0 ? L.findLastIndex(x => x.s < ici.s) : L.findIndex(x => x.s > ici.s); relAller(d, L[k < 0 ? (n < 0 ? L.length - 1 : 0) : k]); return; } const sc = $('#docscroll'), anc = sc && viewAnchor(sc), s = anc ? paras(d)[anc.i]?.start || 0 : 0; k = L.findIndex(x => x.s >= s); if (k < 0) k = 0; } else k = (k + n + L.length) % L.length;
  relAller(d, L[k], REL.mode === 'doutes' && !d.props?.length);
}
/* après une réponse : la proposition suivante dans le texte, à partir de la même position */
function relApres(d, pos) {
  const L = relListe(d), x = L.find(y => y.s >= pos) || L[0]; REL.cur = null;
  if (x) { relAller(d, x, REL.mode === 'doutes' && !d.props?.length); return; }
  if (!d.props?.length && REL.mode !== 'doutes') relFini(d); else relMonter();
}
function relFini(d) {
  const w = relDoutes(d).length; relMonter(); if (!relNouvelle(d)) return;
  toast(w ? `Il reste ${w} ${w > 1 ? 'passages' : 'passage'} à réécouter` : 'Toutes les propositions ont reçu une réponse', '', 8000, w ? { label: 'Réécouter', run: () => relVerifier(d) } : { label: 'Marquer comme relue', run: () => relMarquer(d) });
}
function relVerifier(d) { REL.mode = 'doutes'; REL.ferme.delete(d.id); REL.cur = null; relPas(d, 0); }
function relOuvrir(d) { REL.mode = 'props'; REL.ferme.delete(d.id); REL.cur = null; if (UI.view !== 'code' || UI.docId !== d.id) openDoc(d.id); setTimeout(() => { const x = relListe(d)[0]; if (x) relAller(d, x); }, 60); }
function relJuste(d, x, v) {
  v = v.replace(/\s+/g, ' ').trim(); const pos = x.s; if (!v && relTrou(d, x)) return;
  if (v !== d.text.slice(x.s, x.e)) {
    if (!v) { toast('Pour supprimer ce passage, modifiez le paragraphe (clic droit)'); return; }
    pushUndo([d.id]); d.douteux = d.douteux.filter(y => y !== x); const avant = d.text.slice(x.s, x.e); replaceRangeMinimal(d, x.s, x.e, v); afterTextEdit(d); nomAilleurs(avant, v);
  } else { d.douteux = d.douteux.filter(y => y !== x); touch(); rerenderRange(d.id, x.s, x.e); }
  relApres(d, pos); relStatuts();
}
function relStatuts() { for (const pane of $$('.pane-doc')) { const d = docById(+pane.dataset.slot === 2 ? UI.docId2 : UI.docId), b = $('.relst', pane); if (d && b) { const h = relStatutHtml(d); if (h) b.outerHTML = h; else b.remove(); } } }
let relStop = null;
async function relEcouter(d, x) {
  const t = relSec(d, x.s), fin = relSec(d, x.e) ?? t, m = await mediaEl(d); if (t == null || !m) { toast('Le fichier média est introuvable'); return; }
  if (relStop) m.removeEventListener('timeupdate', relStop);
  relStop = () => { if (m.currentTime > fin + 1.5 || m.currentTime < t - 3) { m.removeEventListener('timeupdate', relStop); if (m.currentTime > fin + 1.5) m.pause(); relStop = null; } };
  m.currentTime = Math.max(0, t - 1.2); m.addEventListener('timeupdate', relStop); m.play().catch(() => { });
}
/* comment demander le nettoyage : Glose ne peut pas lancer Claude lui-même */
function relAide() {
  const L = P.documents.filter(d => relNouvelle(d) && !d.transcript.nettoyee), dem = 'Nettoie les nouveaux entretiens dans Glose';
  openModal('Nettoyer les transcriptions avec Claude', `
    <p>${L.length ? `${pl(L.length, 'transcription(s)')} à nettoyer : ${L.slice(0, 5).map(d => `<b>${esc(d.name)}</b>`).join(', ')}${L.length > 5 ? '…' : ''}.` : 'Aucune transcription nouvelle. Importez une transcription Whisper (.json de préférence, sinon .srt, .vtt ou .txt) : elle apparaîtra ici.'}</p>
    <p>Dans Claude Desktop, écrivez :</p>
    <div class="relask"><span>${dem}</span><button class="btn" id="relCop">Copier</button></div>
    <p class="muted small">Claude lit la version filtrée et pseudonymisée de vos entretiens, qui est envoyée aux serveurs d’Anthropic. Il propose des corrections et les tours de parole ; ils s’affichent dans le texte et rien ne change sans votre accord.</p>
    ${aiOn() ? '' : '<div class="btnrow"><button class="btn primary" id="relOn">Activer Claude pour ce projet…</button></div>'}`, m => {
    $('#relCop', m).onclick = async e => { const b = e.currentTarget; await NATIVE.clipWrite({ text: dem }); b.textContent = 'Copié'; };
    if ($('#relOn', m)) $('#relOn', m).onclick = () => { closeModal(); aiSetEnabled(true); };
  });
}
function relMenu(d, b) {
  const r = b.getBoundingClientRect(), n = d.props?.length, w = relDoutes(d).length;
  ctxMenu(r.left, r.bottom + 4, [
    n ? { label: `Relire les propositions (${n})`, icon: '✎', run: () => relOuvrir(d) } : NATIVE && relNouvelle(d) ? { label: 'Nettoyer avec Claude…', icon: '✳', run: relAide } : null,
    w && !n ? { label: `Réécouter les passages douteux (${w})`, icon: '♪', run: () => relVerifier(d) } : null,
    proPossible(d) ? { label: 'Mettre au propre', icon: '¶', run: () => proLancer(d) } : null,
    d.transcript ? { label: 'Attribuer les tours de parole…', icon: '✎', run: () => assignSpeakers(d) } : null,
    relNouvelle(d) ? '-' : null,
    relNouvelle(d) ? { label: 'Marquer comme relue', icon: '✓', run: () => relMarquer(d) } : null,
  ]);
}
document.addEventListener('click', e => {
  const b = e.target.closest('[data-rel]');
  if (!b) {                                                       // un clic sur une proposition la choisit
    const s = e.target.closest('.ptext [data-pr], .ptext [data-dt]'); if (!s || !P || !getSelection().isCollapsed) return;
    const d = docById(s.closest('article').dataset.doc), x = s.dataset.pr ? d.props?.find(y => y.id === s.dataset.pr) : d.douteux?.find(y => y.s === +s.dataset.dt);
    if (x) { REL.mode = s.dataset.pr ? 'props' : 'doutes'; if (s.dataset.pr || !d.props?.length) { REL.ferme.delete(d.id); relAller(d, x); } } return;
  }
  const pane = b.closest('.pane-doc'), d = docById(+pane.dataset.slot === 2 ? UI.docId2 : UI.docId), a = b.dataset.rel; if (!d) return;
  if (e.detail) b.blur();                                         // à la souris : Entrée doit accepter, pas rejouer le bouton
  const x = relCourante(d);
  if (a === 'statut') relMenu(d, b);
  else if (a === 'prec') relPas(d, -1); else if (a === 'suiv') relPas(d, 1);
  else if (a === 'ecoute' && x) relEcouter(d, x);
  else if (a === 'oui' && x) { relAccepter(d, [x]); relApres(d, x.s); }
  else if (a === 'non' && x) { relRefuser(d, [x]); relApres(d, x.s); }
  else if (a === 'ouitout') { const n = relNb(d); REL.cur = null; relAccepter(d, [...d.props]); const w = relDoutes(d).length; toastUndo(`Acceptés : ${n}${w ? ` · ${w} ${w > 1 ? 'passages' : 'passage'} à réécouter` : ''}`); if (w && relNouvelle(d)) relVerifier(d); }
  else if (a === 'nontout') { const n = relNb(d); REL.cur = null; relRefuser(d, [...d.props]); toastUndo(`Refusés : ${n}`); }
  else if (a === 'juste' && x) relJuste(d, x, $('.relin', pane).value);
  else if (a === 'relue') relMarquer(d);
  else if (a === 'fermer') { REL.ferme.add(d.id); REL.mode = 'props'; relAller(d, null); $$('.pr-on').forEach(y => y.classList.remove('pr-on')); }
});
document.addEventListener('input', e => { if (e.target.matches?.('.relin.trou')) $('[data-rel="juste"]', e.target.closest('.relbar')).hidden = !e.target.value.trim(); });
document.addEventListener('keydown', e => {
  if (e.key !== 'Enter' || !P || e.metaKey || e.ctrlKey || e.altKey || $('#modal').style.display === 'flex' || $('#dlg').style.display === 'flex' || $('#pop').style.display === 'block' || $('.ctxmenu')) return;
  const champ = e.target.closest('.relin'), bar = champ?.closest('.relbar') || $('.relbar'); if (!bar || REL.cur == null) return;
  if (!champ && e.target !== document.body && !e.target.closest('.docscroll')) return;
  const b = $(champ ? '[data-rel="juste"]' : '[data-rel="oui"]', bar); if (b) { e.preventDefault(); e.stopPropagation(); b.click(); }
}, true);
/* projet modifié par une version de Glose qui ne recale pas ces positions : elles ne sont plus sûres, on les retire */
on('open', () => { REL.cur = null; REL.mode = 'props'; REL.ferme.clear(); for (const d of P.documents) if (d.props?.length) d.props = d.props.filter(x => x.e <= d.text.length); });
