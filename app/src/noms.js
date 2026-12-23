/* Glose — © Enzo Jadot. Logiciel libre sous licence CeCILL v2.1 (voir LICENCE à la racine du dépôt). */
/* ---------- corriger un nom une seule fois, dans tous les entretiens ----------
   Whisper écrit un nom propre comme il l'entend : « Decorel » ici, « Dekorel » là. La fenêtre « Corriger un nom partout » montre
   chaque occurrence avant de rien changer, propose les écritures voisines sans les cocher, et s'annule en une fois.
   - Mots entiers, majuscules et accents respectés : « Rose » ne touche ni « rose » ni « Rosemonde » ; « Jean-Paul » n'est pas coché pour « Paul ».
   - Un document écrit (article, rapport) n'est pas coché : y corriger un nom changerait une citation d'origine.
   - Les codages suivent, même posés exactement sur le nom ; l'heure des mots aussi (applyTextEdit).
   P.noms = [{ vers, formes, retenir, vus, le }] : orthographes retenues. « vus » : les sources déjà passées en revue, où l'on ne propose plus rien.
   Une nouvelle transcription reçoit ces noms en vocabulaire (nomVocab) ; s'ils reviennent mal écrits, une barre propose de les corriger : rien
   ne change sans un clic. Les règles servent aussi à la pseudonymisation (nomPaires, core.js) : corriger un nom ne le fait pas réapparaître. */
const NOM = { index: null };
const nomPropre = s => String(s || '').normalize('NFC').replace(/\s+/g, ' ').trim();
const nomCaps = s => s.length > 1 && s === s.toLocaleUpperCase('fr') && s !== s.toLocaleLowerCase('fr');
const nomLettres = s => norm(s).replace(/œ/g, 'oe').replace(/æ/g, 'ae').replace(/[^a-z0-9]/g, '');
/* comment le nom sonne, à peu près : « Dekorel », « De Corel » et « Decorelle » se ressemblent */
const nomSon = s => nomLettres(s).replace(/ph/g, 'f').replace(/[ae]u|eau/g, 'o').replace(/ch/g, 'S').replace(/[cq]u(?=[ei])|ck|[cqk]/g, 'k').replace(/y/g, 'i').replace(/z/g, 's').replace(/h/g, '').replace(/(.)\1+/g, '$1').replace(/(?<=..)[esdtx]+$/, '');
function nomEcart(a, b, max) {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  let L = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) { const N = [i]; for (let j = 1; j <= b.length; j++) N[j] = Math.min(N[j - 1] + 1, L[j] + 1, L[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); L = N; }
  return L[b.length];
}
/* 0 : mêmes lettres ; plus c'est grand, moins ça se ressemble ; null : autre nom */
function nomProche(t, ref) {
  const a = nomLettres(t), b = nomLettres(ref); if (!a || !b) return null; if (a === b) return 0;
  if (Math.min(a.length, b.length) >= 4 && nomSon(t) === nomSon(ref)) return 1;
  const max = b.length >= 8 ? 2 : b.length >= 5 ? 1 : 0; if (!max || a[0] !== b[0]) return null;
  const e = nomEcart(a, b, max); return e <= max ? 1 + e : null;
}
/* tous les mots du projet qui peuvent être un nom, et les paires de mots voisins : { écriture: nombre } ; relevé une fois par ouverture de la fenêtre */
function nomIndex() {
  const N = new Map(), plus = k => N.set(k, (N.get(k) || 0) + 1);
  for (const d of P.documents) {
    if (d.tr) continue; let av = null;
    for (const m of d.text.matchAll(/[\p{L}\p{M}]+(?:-[\p{L}\p{M}]+)*/gu)) {
      const t = m[0], maj = /^\p{Lu}/u.test(t); plus(t);
      if (av && (maj || av.maj) && av.fin + 1 === m.index && /[ '’-]/.test(d.text[av.fin])) plus(av.t + d.text[av.fin] + t);
      av = { t, maj, fin: m.index + t.length };
    }
  }
  return N;
}
/* écritures voisines de l'ancienne ou de la bonne, à proposer sans les cocher */
function nomVoisines(de, vers) {
  const R = [de, vers].filter(Boolean), pris = new Set(R), out = [], entier = nomRe(R);
  for (const [t, n] of NOM.index ||= nomIndex()) {
    if (pris.has(t) || t.length > 60) continue;
    const p = Math.min(...R.map(r => nomProche(t, r) ?? 99)); if (p === 99 || (p && !/\p{Lu}/u.test(t))) continue;
    entier.lastIndex = 0; if (p && entier.test(t)) continue;          // « de Decorel » contient déjà le nom
    out.push({ t, n, p });
  }
  return out.sort((a, b) => a.p - b.p || b.n - a.n).slice(0, 8).filter((x, _, L) => !L.some(y => y !== x && x.t.length > y.t.length && nomRe([y.t]).test(x.t)));
}
/* occurrences dans une source : { d, s, e, t (écrit), neu, lie (partie d'un nom composé) } */
function nomTrouver(d, formes, vers) {
  const F = formes.map(nomPropre).filter(f => f && f !== vers), out = []; if (!F.length || d.tr) return out;
  const deja = []; if (vers) for (const m of d.text.matchAll(nomRe([vers]))) deja.push([m.index, m.index + m[0].length]);
  const lettre = c => !!c && /[\p{L}\p{N}]/u.test(c);
  for (const m of d.text.matchAll(nomRe(F))) {
    const s = m.index, e = s + m[0].length; if (deja.some(([a, b]) => s >= a && e <= b)) continue;      // « Jean Deccorel » est déjà juste si c'est la bonne écriture
    out.push({ d, s, e, t: m[0], neu: nomCaps(m[0]) && !nomCaps(F[0]) ? vers.toLocaleUpperCase('fr') : vers, lie: (d.text[s - 1] === '-' && lettre(d.text[s - 2])) || (d.text[e] === '-' && lettre(d.text[e + 1])) });
  }
  return out;
}
/* parole transcrite (la faute vient de la transcription) ou document écrit (elle est peut-être dans l'original) */
const nomOral = d => !!d.transcript || Object.keys(d.speakers || {}).length > 0 || /entretien|focus|observation|transcri|audition|interview/.test(norm(d.attrs?.a_type));
/* ce que le chercheur a écrit lui-même : fiches, cas, mémos, annotations. { ou, o, k } : le texte est o[k] */
function nomFiches(formes, vers) {
  const F = formes.map(nomPropre).filter(f => f && f !== vers), L = []; if (!F.length) return L;
  const voir = (ou, o, k) => { if (o && typeof o[k] === 'string' && o[k] && nomRemplacer(o[k], F, vers || '\u0000') !== o[k]) L.push({ ou, o, k }); }, libre = a => !a.options?.length && a.type !== 'date';
  for (const d of P.documents) { for (const a of P.attributes) if (libre(a)) voir(`${a.name} · ${d.name}`, d.attrs, a.id); voir(`Note · ${d.name}`, d, 'memo'); }
  for (const c of P.cases.items) { voir('Cas', c, 'name'); for (const a of caseTypeById(c.typeId)?.attrs || []) if (libre(a)) voir(`${a.name} · cas`, c.attrs, a.id); voir('Note de cas', c, 'memo'); }
  for (const m of P.memos) { voir('Titre de mémo', m, 'title'); voir(`Mémo « ${m.title || 'Sans titre'} »`, m, 'text'); }
  for (const r of P.refs) voir('Annotation', r, 'comment');
  return L;
}
function nomRemplacer(t, formes, vers) {
  const deja = vers ? [...t.matchAll(nomRe([vers]))].map(m => [m.index, m.index + m[0].length]) : [];
  return t.replace(nomRe(formes), (m, i) => deja.some(([a, b]) => i >= a && i + m.length <= b) ? m : nomCaps(m) && !nomCaps(formes[0]) ? vers.toLocaleUpperCase('fr') : vers);
}

/* ---------- appliquer ---------- */
function nomPoser(d, { s, e, neu }) {
  // une proposition de Claude ou un passage à réécouter plus large que le nom reste en attente, avec le nom corrigé
  const large = {}; for (const k of ['props', 'douteux']) large[k] = (d[k] || []).filter(x => x.k !== 't' && x.s <= s && x.e >= e && x.e - x.s > e - s);
  const pile = [P.refs, P.caseLinks, P.restricted, P.xends || []].flatMap(L => L.filter(r => r.docId === d.id && !r.orphan && r.start >= s && r.end <= e));
  const n = applyTextEdit(d, s, e, neu, false);
  for (const r of pile) { r.start = s; r.end = s + neu.length; delete r.orphan; delete r.orphanText; }
  for (const k of ['props', 'douteux']) if (large[k].length) d[k] = [...d[k].filter(x => !large[k].some(y => y.s === x.s && y.k === x.k)), ...large[k].map(x => ({ ...x, e: x.e + n }))].sort((a, b) => a.s - b.s || (a.k === 't' ? -1 : 1));
}
/* H : occurrences choisies (un ou plusieurs noms), G : fiches choisies, R : [{ vers, formes, retenir }] */
function nomAppliquer(H, G, R, journal) {
  const parDoc = new Map(); for (const h of H) { if (!parDoc.has(h.d)) parDoc.set(h.d, []); parDoc.get(h.d).push(h); }
  const docs = new Set([...parDoc.keys(), ...G.filter(g => P.documents.includes(g.o)).map(g => g.o), ...P.documents.filter(d => G.some(g => g.o === d.attrs))]);
  backup('avant-correction-nom'); pushUndo([...docs].map(d => d.id));
  for (const [d, L] of parDoc) {
    const prev = { ...(d.speakers || {}) };
    motsEnLot(d, () => { for (const h of L.sort((a, b) => b.s - a.s)) nomPoser(d, h); });
    const corrige = t => R.reduce((x, r) => nomRemplacer(x, r.formes, r.vers), t);
    // un locuteur qui porte ce nom garde son rôle, son cas et son pseudonyme
    for (const lab of Object.keys(d.speakers || {})) { const l = corrige(lab); if (l !== lab && !prev[l]) prev[l] = { ...prev[lab] }; }
    if (d.spkIgnore?.length) d.spkIgnore = [...new Set([...d.spkIgnore, ...d.spkIgnore.map(corrige)])];
    if (d.props?.length) d.props = d.props.map(x => ({ ...x, ...(x.neu ? { neu: corrige(x.neu) } : {}), ...(x.lab ? { lab: corrige(x.lab) } : {}) })).filter(x => x.k !== 'c' || x.neu !== d.text.slice(x.s, x.e));
    d.speakers = detectSpeakers(d, prev); d.edited = { n: (d.edited?.n || 0) + 1, last: Date.now() };
  }
  for (const g of G) for (const r of R) g.o[g.k] = nomRemplacer(g.o[g.k], r.formes, r.vers);
  for (const r of R) nomRetenir(r);
  NOM.index = null; log(journal); touch();
  if (FIND.open) findRun(false);
}
function nomRetenir({ vers, formes, retenir }) {
  // une écriture tenue pour juste jusqu'ici et corrigée à son tour : la règle d'avant suit
  let L = (P.noms || []).map(r => ({ ...r, formes: [...r.formes] })); const F = new Set(formes);
  for (const r of L) if (F.has(r.vers)) { r.formes.forEach(f => F.add(f)); r.fondue = 1; retenir ||= r.retenir; } else if (r.vers !== vers) r.formes = r.formes.filter(f => !F.has(f) && f !== vers);
  L = L.filter(r => !r.fondue && r.formes.length);
  let r = L.find(x => x.vers === vers); if (!r) L.push(r = { vers, formes: [], retenir: false }); F.delete(vers);
  r.formes = [...new Set([...r.formes, ...F])]; r.retenir ||= retenir; r.le = Date.now(); r.vus = P.documents.filter(d => !d.tr).map(d => d.id); P.noms = L.filter(x => x.formes.length);
}
const nomRetenus = () => (P.noms || []).filter(r => r.retenir);
/* noms à indiquer à Whisper : ceux que le chercheur a saisis, puis les plus récents corrigés */
function nomVocab() {
  let v = nomPropre(P.settings.trNoms);
  for (const r of nomRetenus().sort((a, b) => b.le - a.le)) if (!nomRe([r.vers]).test(v) && v.length + r.vers.length + 2 <= 400) v += (v ? ', ' : '') + r.vers;
  return v;
}

/* ---------- la fenêtre ---------- */
function nomDialogue(o = {}) {
  if (!P) return;
  const S = { de: nomPropre(o.de), vers: nomPropre(o.vers), plus: new Set(o.formes || []), off: new Set(), on: new Set(), H: [], G: [], tout: new Set() }; NOM.index = null;
  const cle = h => h.d.id + ':' + h.s, coche = h => !S.off.has(cle(h)) && (S.on.has(cle(h)) || (!h.lie && nomOral(h.d) && !o.vus?.includes(h.d.id))), coG = g => !S.off.has(g) && (!o.vus || S.on.has(g));
  openModal('Corriger un nom partout', `
    <div class="nmf"><label><span>Écrit</span><input id="nmDe" value="${esc(S.de)}" maxlength="80" spellcheck="false" autocomplete="off" placeholder="Decorel"></label>
      <span class="nmfl" aria-hidden="true">→</span><label><span>À écrire</span><input id="nmVers" value="${esc(S.vers)}" maxlength="80" spellcheck="false" autocomplete="off" placeholder="Deccorel"></label></div>
    <div id="nmV"></div><div id="nmL" class="nml" tabindex="-1"></div><div id="nmP"></div>
    <label class="chk nmr"><input type="checkbox" id="nmR" checked><span>Retenir cette orthographe pour les prochaines transcriptions</span></label>
    <div class="btnrow"><button class="btn ghost" data-mclose>Annuler</button><button class="btn primary" id="nmGo" disabled>Corriger</button></div>
    <div id="nmK"></div>`, m => {
    const de = $('#nmDe', m), vers = $('#nmVers', m), formes = () => [S.de, ...S.plus].filter(Boolean);
    const rang = h => { const p = paras(h.d)[paraIndexAt(h.d, h.s)], a = Math.max(p.start, h.s - 55), b = Math.min(p.end, h.e + 55), t = h.d.text; return `${a > p.start ? '…' : ''}${esc(t.slice(a, h.s)).replace(/\[\d[\d:]*\] ?/g, '')}<del>${esc(h.t)}</del>${S.vers ? ` <ins>${esc(h.neu)}</ins>` : ''}${esc(t.slice(h.e, b)).replace(/\[\d[\d:]*\] ?/g, '')}${b < p.end ? '…' : ''}`; };
    const compte = () => {
      const H = S.H.filter(coche), n = H.length + S.G.filter(coG).length, b = $('#nmGo', m), ok = S.vers && S.de && S.vers !== S.de;
      b.disabled = !ok || !n; b.textContent = n ? `Corriger ${pl(n, 'occurrence(s)')}` : 'Corriger';
      $$('[data-nmd]', m).forEach(c => { const L = S.H.filter(h => h.d.id === c.dataset.nmd), k = L.filter(coche).length; c.checked = k === L.length; c.indeterminate = k > 0 && k < L.length; });
    };
    const liste = () => {
      const D = new Map(); for (const h of S.H) { if (!D.has(h.d)) D.set(h.d, []); D.get(h.d).push(h); }
      const bloque = P.documents.filter(d => d.tr).length;
      $('#nmL', m).innerHTML = [...D].map(([d, L]) => { const N = S.tout.has(d.id) ? L.length : 5; return `<section><label class="nmh"><input type="checkbox" data-nmd="${d.id}"><b>${esc(d.name)}</b><span class="cnt">${L.length}</span></label>
          ${nomOral(d) ? '' : '<p class="muted small nmn">Document écrit : à corriger seulement si la faute n’est pas dans l’original.</p>'}
          ${L.slice(0, N).map(h => `<label class="nmo"><input type="checkbox" data-nmh="${S.H.indexOf(h)}"${coche(h) ? ' checked' : ''}><span class="pn">§ ${paraIndexAt(h.d, h.s) + 1}</span><span class="nmt">${rang(h)}</span></label>`).join('')}
          ${L.length > N ? `<button class="lnk txt nmn" data-nmplus="${d.id}">Afficher les ${L.length - N} autres</button>` : ''}</section>`; }).join('')
        + (S.G.length ? `<section><p class="nmh"><b>Vos fiches et vos notes</b><span class="cnt">${S.G.length}</span></p>${S.G.map((g, i) => `<label class="nmo"><input type="checkbox" data-nmg="${i}"${coG(g) ? ' checked' : ''}><span class="nmt">${esc(g.ou)}</span></label>`).join('')}</section>` : '')
        + (S.de && !S.H.length && !S.G.length ? `<p class="muted nmvide">« ${esc(S.de)} » n’apparaît dans aucune source. Majuscules et accents comptent.</p>` : '')
        + (bloque ? `<p class="muted small nmvide">${bloque > 1 ? `${bloque} entretiens en cours de transcription seront revus` : 'Un entretien en cours de transcription sera revu'} à la fin.</p>` : '');
      const ps = S.vers && (P.settings.pseudoTable || []).find(p => p.from && p.to && formes().some(f => nomRe([f]).test(p.from)));
      $('#nmP', m).innerHTML = ps ? `<p class="muted small">Ce nom est pseudonymisé (« ${esc(ps.to)} ») : les deux orthographes le resteront.</p>` : '';
      compte();
    };
    const voisines = () => {
      const V = S.de ? nomVoisines(S.de, S.vers) : []; for (const f of [...S.plus]) if (f === S.vers || f === S.de) S.plus.delete(f);
      for (const f of S.plus) if (!V.some(x => x.t === f)) V.unshift({ t: f, n: P.documents.reduce((n, d) => n + nomTrouver(d, [f], S.vers).length, 0) });
      $('#nmV', m).innerHTML = V.length ? `<div class="nmv" role="group" aria-label="Autres écritures trouvées" data-noglide><span class="muted small">Aussi écrit ?</span>${V.map(x => `<button type="button" class="tgl${S.plus.has(x.t) ? ' on' : ''}" aria-pressed="${S.plus.has(x.t)}" data-nmf="${esc(x.t)}">${esc(x.t)} <span class="muted">${x.n}</span></button>`).join('')}</div>` : '';
    };
    const chercher = () => { S.H = P.documents.flatMap(d => nomTrouver(d, formes(), S.vers)); S.G = nomFiches(formes(), S.vers); };
    const tout = () => { chercher(); voisines(); liste(); };
    const connus = () => {
      const L = nomRetenus(); $('#nmK', m).innerHTML = L.length ? `<details class="nmk"><summary>${L.length > 1 ? `${L.length} orthographes retenues` : 'Une orthographe retenue'}</summary>${L.map(r => `<div class="nmkl"><span>${r.formes.map(esc).join(', ')} → <b>${esc(r.vers)}</b></span><button class="lnk txt" data-nmx="${esc(r.vers)}" aria-label="Oublier ${esc(r.vers)}">Oublier</button></div>`).join('')}</details>` : '';
    };
    const lire = debounce(() => { if (!m.contains(de)) return; const a = nomPropre(de.value), b = nomPropre(vers.value); if (a === S.de && b === S.vers) return; if (a !== S.de) { S.off.clear(); S.on.clear(); S.plus.clear(); } S.de = a; S.vers = b; tout(); }, 180);
    de.oninput = vers.oninput = lire;
    de.onkeydown = vers.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); lire.flush(); $('#nmGo', m).click(); } };
    $('#nmV', m).onclick = e => { const b = e.target.closest('[data-nmf]'); if (!b) return; lire.flush(); const f = b.dataset.nmf; S.plus.has(f) ? S.plus.delete(f) : S.plus.add(f); b.classList.toggle('on', S.plus.has(f)); b.setAttribute('aria-pressed', S.plus.has(f)); chercher(); liste(); };
    const mettre = (k, v) => { (v ? S.on : S.off).add(k); (v ? S.off : S.on).delete(k); };
    $('#nmL', m).onchange = e => { const c = e.target, x = c.dataset; if (x.nmh) mettre(cle(S.H[+x.nmh]), c.checked); else if (x.nmg) mettre(S.G[+x.nmg], c.checked); else if (x.nmd) { const v = c.checked; S.H.filter(h => h.d.id === x.nmd).forEach(h => { mettre(cle(h), v); const o = $(`[data-nmh="${S.H.indexOf(h)}"]`, m); if (o) o.checked = v; }); } compte(); };
    $('#nmL', m).onclick = e => { const b = e.target.closest('[data-nmplus]'); if (b) { S.tout.add(b.dataset.nmplus); const y = $('#nmL', m).scrollTop; liste(); $('#nmL', m).scrollTop = y; } };
    $('#nmK', m).onclick = e => { const b = e.target.closest('[data-nmx]'); if (!b) return; P.noms = P.noms.map(r => r.vers === b.dataset.nmx ? { ...r, retenir: false } : r); touch(); connus(); relMonter(); };
    $('#nmGo', m).onclick = () => {
      lire.flush(); if ($('#nmGo', m).disabled) return;
      const F = formes(), H = S.H.filter(coche), G = S.G.filter(coG), nd = new Set(H.map(h => h.d)).size, retenir = $('#nmR', m).checked, n = H.length + G.length;
      nomAppliquer(H, G, [{ vers: S.vers, formes: F, retenir }], `Nom corrigé partout : ${F.map(f => `« ${f} »`).join(', ')} → « ${S.vers} » (${pl(H.length, 'occurrence(s)')} dans ${pl(nd, 'source(s)')}${G.length ? `, ${pl(G.length, 'fiche(s) ou note(s)')}` : ''})`);
      closeModal(); nomRendre(); toastUndo(`« ${S.vers} » : ${pl(n, 'occurrence(s) corrigée(s)')}${nd > 1 ? ` dans ${nd} sources` : ''}`);
    };
    connus(); tout(); const f = !S.de ? de : vers; f.focus(); f.select();
  }, null, true);
}
function nomRendre() { renderLeft(); if (UI.view === 'code') rerenderViewerKeep(); else renderAll(); renderInspector(); }

/* ---------- d'où l'on part : clic droit, ou une correction faite à la main ---------- */
/* le nom sélectionné, ou celui sous le pointeur */
function nomSous(d, sel, off) {
  if (sel) { const t = nomPropre(d.text.slice(sel.start, sel.end)).replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, ''); return t && t.length <= 60 && t.split(' ').length <= 5 && !/\n/.test(d.text.slice(sel.start, sel.end).trim()) ? t : ''; }
  if (off == null) return ''; const l = c => !!c && /[\p{L}\p{M}\p{N}-]/u.test(c); let a = off, b = off; while (l(d.text[a - 1])) a--; while (l(d.text[b])) b++;
  const t = d.text.slice(a, b).replace(/^-+|-+$/g, ''); return /^\p{Lu}/u.test(t) && t.length > 1 ? t : '';
}
const nomMenu = (d, sel, off) => { const t = d.tr ? '' : nomSous(d, sel, off); return t ? { label: `Corriger « ${t.length > 28 ? t.slice(0, 27) + '…' : t} » partout…`, icon: '⇢', run: () => nomDialogue({ de: t }) } : null; };
/* après une correction à la main : si seul un nom a changé et qu'il revient ailleurs, proposer de le corriger aussi. Rend vrai si le message est affiché. */
function nomAilleurs(avant, apres) {
  const { a, b, neu } = relReduire(avant, apres), net = t => nomPropre(t).replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, ''), de = net(avant.slice(a, b)), vers = net(neu);
  if (!de || !vers || de === vers || /\n/.test(avant.slice(a, b) + neu) || !/^\p{Lu}/u.test(vers) || nomLettres(de) === nomLettres(vers) && /^\p{Ll}/u.test(de) || [de, vers].some(t => t.length < 3 || t.split(' ').length > 3)) return false;
  const n = P.documents.reduce((k, d) => k + nomTrouver(d, [de], vers).length, 0); if (!n) return false;
  toast(`« ${de} » apparaît encore ${n} fois`, '', 9000, { label: 'Corriger partout…', run: () => nomDialogue({ de, vers }) }); return true;
}

/* ---------- une nouvelle transcription ramène une orthographe déjà corrigée ---------- */
const nomReste = d => d.tr ? [] : nomRetenus().filter(r => !r.vus?.includes(d.id)).map(r => ({ r, H: nomTrouver(d, r.formes, r.vers).filter(h => !h.lie) })).filter(x => x.H.length);
const nomVu = d => { P.noms = (P.noms || []).map(r => r.vus?.includes(d.id) ? r : { ...r, vus: [...(r.vus || []), d.id] }); };
function nomBarHtml(d) {
  const L = nomReste(d); if (!L.length) return '';
  const t = L.slice(0, 3).map(({ r, H }) => `${[...new Set(H.map(h => h.t))].slice(0, 3).map(x => `« ${x} »`).join(', ')} → « ${r.vers} » (${H.length})`).join(' ; ') + (L.length > 3 ? ` et ${L.length - 3} de plus` : '');
  return `<div class="relbar nmb" data-doc="${d.id}" role="region" aria-label="Noms déjà corrigés"><b>${L.length > 1 ? 'Noms déjà corrigés' : 'Nom déjà corrigé'}</b><span class="relw" title="${esc(t)}">${esc(t)}</span>
    ${L.length === 1 ? '<button class="btn" data-nm="voir">Voir…</button>' : ''}<button class="btn primary" data-nm="go">Corriger ici</button><button class="icon" data-nm="fermer" title="Laisser tel quel" aria-label="Laisser tel quel">${ICO.close}</button></div>`;
}
{ const b = relBarHtml; relBarHtml = function (d) { return b.apply(this, arguments) || nomBarHtml(d); }; }
document.addEventListener('click', e => {
  const b = e.target.closest('[data-nm]'); if (!b || !P) return; const d = docById(b.closest('.relbar').dataset.doc), L = d && nomReste(d), a = b.dataset.nm; if (!L?.length) return;
  if (a === 'voir') { const { r, H } = L[0]; nomDialogue({ de: H[0].t, vers: r.vers, formes: r.formes.filter(f => f !== H[0].t), vus: r.vus || [] }); return; }
  if (a === 'fermer') { nomVu(d); touch(); relMonter(); return; }
  // deux règles peuvent viser les mêmes mots (« Decorel » et « Paul Decorel ») : la plus longue l'emporte
  const H = []; for (const h of L.flatMap(x => x.H).sort((x, y) => (y.e - y.s) - (x.e - x.s))) if (!H.some(y => h.s < y.e && y.s < h.e)) H.push(h);
  const autres = new Map((P.noms || []).map(r => [r.vers, r.vus || []]));
  nomAppliquer(H, [], L.map(({ r }) => ({ vers: r.vers, formes: r.formes, retenir: true })), `Noms déjà corrigés, repris dans « ${d.name} » : ${L.map(({ r, H }) => `« ${H[0].t} » → « ${r.vers} »`).join(', ')}`);
  P.noms = P.noms.map(r => autres.has(r.vers) ? { ...r, vus: [...new Set([...autres.get(r.vers), d.id])] } : r); touch();      // les autres sources gardent leur propre barre
  nomRendre(); toastUndo(`${pl(H.length, 'occurrence(s) corrigée(s)')} dans « ${d.name} »`);
});
/* relire le fichier d'origine ramène les anciennes orthographes : la source est à revoir */
{ const r = reimportDoc; reimportDoc = async function (doc) { const t = doc.text, x = await r.apply(this, arguments); if (P && doc.text !== t && P.noms?.some(y => y.vus?.includes(doc.id))) { P.noms = P.noms.map(y => ({ ...y, vus: (y.vus || []).filter(i => i !== doc.id) })); touch(); if (UI.view === 'code') relMonter(); } return x; }; }
