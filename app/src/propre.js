/* Glose — © Enzo Jadot. Logiciel libre sous licence CeCILL v2.1 (voir LICENCE à la racine du dépôt). */
/* ---------- mise au propre d'une transcription importée, sur l'ordinateur ----------
   Faite dès l'import, sans le son et sans Claude. Elle rend le texte lisible sans changer les mots, pour qu'il reste citable :
   - hésitations (« euh ») et reprises (« de de », « c'était, c'était une ») retirées ;
   - ponctuation et majuscules rétablies là où Whisper les a perdues, par un petit modèle qui ne sait qu'ajouter des signes ;
   - paragraphes coupés aux fins de phrase, et autour des questions pour que les tours de parole soient faciles à attribuer ;
   - caractères d'un autre alphabet signalés « à réécouter » (Whisper écrit alors n'importe quoi).
   Elle ne corrige pas un mot mal entendu, n'invente rien là où Whisper n'a rien écrit et ne devine pas qui parle : il y faut le son, Claude ou le chercheur.
   Le fichier d'origine n'est jamais modifié. */
const PRO = { etat: { phase: 'indisponible' }, cours: null, attend: null, ferme: new Set() };
const PRO_HESITE = /^(e+u+h+|h+e+u+h*|h+u+m+|h*m{2,}h*)$/;
/* mots-outils : répétés de suite, c'est une reprise. « très très », « non non » ou « vous vous » (« vous vous souvenez ») restent. */
const PRO_OUTILS = new Set('de du des d le la les l un une et ou que qu qui je j tu il elle on ils elles ce c cet cette ça à au aux en dans par pour sur avec sans est était a mais donc si se s son sa ses mon ma mes leur leurs y ne n c’est j’ai qu’il'.split(' ').map(x => norm(x).replace(/[’']/g, '')));
/* un mot long répété tel quel est une reprise (« physionomistes physionomistes »), sauf s'il insiste (« vraiment vraiment », « beaucoup beaucoup ») */
const PRO_INSISTE = /(ment|^(beaucoup|longtemps|toujours|souvent|surtout|tellement|quelques|plusieurs|plus|encore|jamais))$/, proLong = w => w.k.length >= 7 && !PRO_INSISTE.test(w.k) && !/[^\p{L}\p{N}’'-]$/u.test(w.t);
/* « ça, ça m'a marqué » : une insistance, pas une reprise */
const PRO_DETACHE = /^(ça|elles?|nous|vous|lui),$/i;
/* Whisper repart d'une majuscule à chaque bloc de son : « des séances, Et ensuite ». Seuls les petits mots sont rendus à la phrase, jamais un nom */
const proPetit = t => /^\p{Lu}/u.test(t) && (PRO_OUTILS.has(norm(t).replace(/[’'.,;:!?…]/g, '')) || /^(celui|celle|ceux|celles|cela|ces|ses|nous|vous)[,.]?$/i.test(t) || /^([CDJLMNST]|Qu)['’]\p{Ll}/u.test(t));
const PRO_SANS = 60;                                               // mots d'affilée sans fin de phrase : Whisper a perdu la ponctuation
/* transcrit par Glose : chaque bloc de son est court et repart de rien, la ponctuation se perd donc sur de petits passages, et entre deux blocs */
const proSans = d => d.transcript?.glose ? 32 : PRO_SANS;
const PRO_PARA = 520;                                              // au-delà, un paragraphe se coupe à la prochaine fin de phrase
const PRO_FIN = /[.!?…]["»)]*$/, PRO_ABREGE = /^(M|MM|Mme|Mmes|Mlle|Dr|Me|St|Ste|n°)\.?$/i;
/* une question posée à quelqu'un, plutôt qu'une façon de parler */
const PRO_QUESTION = /(^|[\s'’])(est-ce que|pourquoi|comment|quels?|quelles?|selon vous|pour vous|vous (pouvez|pourriez|diriez|avez|pensez|êtes|trouvez|arrivez|voyez)|(avez|pensez|êtes|pourriez|pouvez|diriez|voyez|trouvez)-vous)(?=[\s,?’'])/i;
const proNouvelle = d => !!d.transcript && !d.tr && !d.transcript.propre && !d.transcript.glose && d.transcript.relue === false;
const proPossible = d => !!d.transcript && !d.tr && !d.props?.length && (!d.transcript.propre || d.transcript.propre.brut || (!!d.transcript.propre.manque && PRO.etat.phase !== 'indisponible'));

/* mots du texte, hors nom du locuteur, horodatage et passages non transcrits : { s, e, t, p (paragraphe), nom (le paragraphe porte un nom), qui (locuteur) } */
function proMots(d) {
  const out = []; let qui = null;
  paras(d).forEach((p, i) => {
    const t = d.text.slice(p.start, p.end), l = speakerLabelOf(t), nom = l && d.speakers?.[l.label] ? l.len : 0, h = /^\s*\[\d[\d:.,]*\]\s*/.exec(t.slice(nom)), deb = nom + (h ? h[0].length : 0);
    if (nom) qui = l.label;
    if (/^\s*\[passage non transcrit/.test(t.slice(deb))) { out.push({ trou: true, p: i }); return; }
    for (const m of t.slice(deb).matchAll(/\S+/g)) out.push({ s: p.start + deb + m.index, e: p.start + deb + m.index + m[0].length, t: m[0], p: i, nom: nom > 0, qui });
  });
  return out;
}
/* un signe isolé (« ? », « : », « — ») n'est pas un mot */
const proCle = t => norm(t).replace(/[’']/g, "'").replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}']+$/gu, '');

/* ---------- hésitations et reprises : { E: remplacements [début, fin, texte], h, r } ---------- */
function proReprises(d) {
  const M = proMots(d), E = [], doute = w => (d.douteux || []).some(x => x.s < w.e && w.s < x.e); let h = 0, r = 0;
  for (let a = 0; a < M.length;) {
    let b = a; while (b < M.length && M[b].p === M[a].p) b++;
    const L = M.slice(a, b).filter(w => !w.trou), garde = []; a = b; if (!L.length) continue;
    for (const w of L) {
      w.k = proCle(w.t); if (PRO_HESITE.test(w.k) && !/[?!]/.test(w.t)) { w.x = 1; h++; continue; }
      garde.push(w); if (!w.k) continue;
      for (let n = 1; n <= 12 && 2 * n <= garde.length; n++) {
        const y = garde.slice(-n), z = garde.slice(-2 * n, -n), k = y.map(v => v.k);
        if (k.some((v, i) => v !== z[i].k) || (n === 1 ? !proLong(z[0]) && !PRO_OUTILS.has(k[0].replace(/'/g, '')) && !/^(c|j|n|qu|s|m|t|d|l)'/.test(k[0]) : new Set(k).size === 1)) continue;
        if (n === 1 && PRO_DETACHE.test(z[0].t)) continue;
        // « difficiles à à planir » : Whisper n'était pas sûr de l'un des mots ou du suivant, c'est un mot mal entendu (« à aplanir ») et pas une reprise. On le laisse à réécouter
        if (n === 1 && (doute(z[0]) || doute(y[0]) || (k[0].length < 3 && L[L.indexOf(w) + 1] && doute(L[L.indexOf(w) + 1])))) continue;
        const bord = z.findIndex(v => PRO_FIN.test(v.t));             // « … des présidents. La conférence des présidents est… » n'est pas une reprise ; une phrase entière dite deux fois, si
        if (bord >= 0 && !(bord === n - 1 && PRO_FIN.test(y[n - 1].t) && (garde.length === 2 * n || PRO_FIN.test(garde[garde.length - 2 * n - 1].t)))) continue;
        z.forEach(v => { v.x = 1; }); garde.splice(-2 * n, n); r++; break;
      }
    }
    if (!L.some(w => w.x)) continue;
    if (!garde.some(w => w.k)) { const p = paras(d)[L[0].p]; E.push(p.end < d.text.length ? [p.start, p.end + 1, ''] : [Math.max(0, p.start - 1), p.end, '']); continue; }
    for (let i = 0; i < L.length; i++) {
      if (!L[i].x) continue; let j = i; while (L[j + 1]?.x) j++;
      const suite = L[j + 1], avant = L[i - 1];
      if (suite) {
        const maj = (!avant || PRO_FIN.test(avant.t)) && /^\p{Lu}/u.test(L[i].t) && /^\p{Ll}/u.test(suite.t);
        E.push(maj ? [L[i].s, suite.s + 1, suite.t[0].toLocaleUpperCase('fr')] : [L[i].s, suite.s, '']);
      } else {                                                     // en fin de paragraphe : la ponctuation du mot retiré revient au mot d'avant
        const fin = PRO_FIN.exec(L[j].t)?.[0] || '', q = avant.t.replace(/[,;:]$/, '').length;
        E.push(fin && !PRO_FIN.test(avant.t) ? [avant.s + q, L[j].e, fin] : [avant.e, L[j].e, '']);
      }
      i = j;
    }
  }
  return { E, h, r };
}
/* passages sans ponctuation : rangs [premier, dernier] dans proMots(d) */
const proAutre = (w, v) => w.nom && v.p !== w.p && w.qui !== v.qui;      // une autre personne prend la parole
function proManques(M, sans = PRO_SANS) {
  const Z = []; let a = 0;
  const clore = b => { if (b - a >= sans) Z.push([a, b - 1]); };
  M.forEach((w, i) => { if (w.trou || (i && proAutre(w, M[i - 1]))) { clore(i); a = w.trou ? i + 1 : i; } if (!w.trou && PRO_FIN.test(w.t) && !PRO_ABREGE.test(w.t)) { clore(i + 1); a = i + 1; } });
  clore(M.length); return Z;
}
const proDuree = (d, M, Z) => Math.round(Z.reduce((n, [a, b]) => { const x = relSec(d, M[a].s), y = relSec(d, M[b].e); return n + (x != null && y > x ? y - x : 0); }, 0));

/* ---------- ponctuation et paragraphes. signes : { rang: signe } proposés par le modèle ---------- */
function proPhrases(d, M, Z, signes) {
  const E = [], dans = new Set(); for (const [a, b] of Z) for (let i = a; i <= b; i++) dans.add(i);
  const fins = [], fin = i => signes[i] === '.' || signes[i] === '?' || PRO_FIN.test(M[i].t) && !PRO_ABREGE.test(M[i].t);
  M.forEach((w, i) => {
    if (w.trou) return; const x = signes[i];
    if (x) E.push([w.e, w.e, x === '?' || x === ':' ? '\u00A0' + x : x]);
    // après un point, une majuscule, même là où Whisper avait ponctué ; des points de suspension peuvent continuer la phrase
    if ((dans.has(i) ? !i || M[i - 1].trou || fin(i - 1) : i && !M[i - 1].trou && /[.!?]["»)]*$/.test(M[i - 1].t) && !/\.\.$/.test(M[i - 1].t) && fin(i - 1) || i && /^[.?]$/.test(signes[i - 1] || '')) && /^\p{Ll}/u.test(w.t)) E.push([w.s, w.s + 1, w.t[0].toLocaleUpperCase('fr')]);
    else if (i && !M[i - 1].trou && !proAutre(w, M[i - 1]) && proPetit(w.t) && (signes[i - 1] === ',' || /[\p{Ll}\p{N},]$/u.test(M[i - 1].t) && !signes[i - 1])) E.push([w.s, w.s + 1, w.t[0].toLocaleLowerCase('fr')]);
    if (fin(i)) fins.push(i);
  });
  // une phrase est une question adressée à l'autre : le tour de parole change sans doute avant et après elle
  const question = new Set(); let a = 0;
  for (const b of fins) {
    if (M.slice(a, b + 1).some(w => w.trou)) { a = M.findLastIndex((w, i) => i <= b && w.trou) + 1; }
    const f = d.text.slice(M[a].s, M[b].e) + (signes[b] || ''); if (/\?\W*$/.test(f) && b - a >= 3 && PRO_QUESTION.test(f)) for (let i = a; i <= b; i++) question.add(i);
    a = b + 1;
  }
  const noms = Object.keys(d.speakers || {}).length > 0; let long = 0;
  for (let i = 1; i < M.length; i++) {
    const w = M[i], v = M[i - 1]; if (w.trou || v.trou) { long = 0; continue; }
    long += w.s - v.s; const coupe = v.p !== w.p; if (coupe && proAutre(w, v)) { long = 0; continue; }
    const phrase = fin(i - 1);
    // la même personne, au milieu de sa phrase : le paragraphe continue (Enzo, 22 décembre 2026)
    if (coupe && w.nom) { if (phrase) long = 0; else E.push([v.e, w.s, ' ']); continue; }
    const q = !noms && phrase && question.has(i) !== question.has(i - 1), libre = dans.has(i) || dans.has(i - 1);
    const veut = phrase && (q || (libre ? long > PRO_PARA : coupe));
    if (veut || (coupe && !libre)) long = 0;
    if (veut && !coupe) { const t = d.transcript.timed ? relSec(d, w.s) : null; E.push([v.e, w.s, '\n' + (v.nom && w.qui ? w.qui + ' : ' : '') + (t != null ? `[${fmtTs(t)}] ` : '')]); }
    else if (coupe && !veut && libre) E.push([v.e, w.s, ' ']);
  }
  return E;
}
/* applique des remplacements disjoints, de la fin vers le début ; un codage posé exactement sur ce qui disparaîtrait est épargné */
function proAppliquer(d, E) {
  const L = [P.refs, P.caseLinks, P.restricted, P.xends || []].flatMap(l => l.filter(r => r.docId === d.id && !r.orphan));
  E = E.filter(([s, e]) => e === s || !L.some(r => r.start >= s && r.end <= e)).sort((a, b) => b[0] - a[0] || b[1] - a[1]);
  motsEnLot(d, () => { for (const [s, e, neu] of E) applyTextEdit(d, s, e, neu, false); });
  return E.length;
}
function proAlphabets(d) {
  const L = []; for (const m of d.text.matchAll(/[^\s]*[\u0370-\u1FFF\u3040-\uD7AF][^\s]*/g)) { const s = m.index, e = s + m[0].length, l = L[L.length - 1]; if (l && s - l.e <= 40) l.e = e; else L.push({ s, e, note: 'Whisper a écrit des signes d’un autre alphabet' }); }
  const neufs = L.filter(x => !(d.douteux || []).some(y => x.s < y.e && y.s < x.e)); if (neufs.length) d.douteux = [...(d.douteux || []), ...neufs].sort((a, b) => a.s - b.s);
}

/* ---------- enchaînement ---------- */
/* tout ce qui se fait sans modèle ; puis la ponctuation, si le modèle est déjà là */
async function proNettoyer(d) {
  (PRO.avant ||= new Map()).set(d.id, structuredClone({ text: d.text, temps: d.temps, mots: d.mots, douteux: d.douteux, ptypes: d.ptypes, marks: d.marks }));
  proAlphabets(d);
  const { E, h, r } = proReprises(d); proAppliquer(d, E);
  let M = proMots(d), Z = proManques(M, proSans(d)); const manque = proDuree(d, M, Z), pret = Z.length && PRO.etat.phase === 'pret';
  if (!Z.length) { proAppliquer(d, proPhrases(d, M, Z, {})); }     // rien à ponctuer : seuls les paragraphes changent
  d.transcript = { ...d.transcript, propre: { le: Date.now(), n: h + r, h, r, ...(Z.length ? { manque: manque || 1 } : {}) } };
  d.speakers = detectSpeakers(d, d.speakers || {});
  if (h + r) log(`Mise au propre de « ${d.name} » dans Glose : ${proCompte(d.transcript.propre)}`);
  if (pret) await proPonctuer(d);
  return d;
}
async function proPonctuer(d) {
  const M = proMots(d), Z = proManques(M, proSans(d)), texte = d.text, projet = P, signes = {}, C = 40; if (!Z.length) return;
  for (const [a, b] of Z) {                                         // quelques mots d'avant et d'après donnent le contexte
    let x = a, y = b; while (x > 0 && a - x < C && !M[x - 1].trou) x--; while (y < M.length - 1 && y - b < C && !M[y + 1].trou) y++;
    const S = await NATIVE.ponct.ponctuer(M.slice(x, y + 1).map(w => w.t.replace(/[.,;:!?…]+$/, '') || w.t));
    for (let i = a; i <= b; i++) if (S[i - x] && !/[.,;:!?…]["»)]*$/.test(M[i].t) && !PRO_ABREGE.test(M[i].t) && proCle(M[i].t)) signes[i] = S[i - x];
  }
  if (P !== projet || d.text !== texte || !P.documents.includes(d)) throw new Error('Le texte a changé pendant le calcul : relancez la mise au propre.');
  proAppliquer(d, proPhrases(d, M, Z, signes));
  const { manque, ...propre } = d.transcript.propre || { le: Date.now(), n: 0 };
  d.transcript = { ...d.transcript, propre: { ...propre, ponct: manque || 1 } }; d.speakers = detectSpeakers(d, d.speakers || {});
  log(`Ponctuation rétablie dans « ${d.name} », sur cet ordinateur${manque > 1 ? ` : ${dureeMots(manque)}` : ''}. Les mots n’ont pas changé.`);
}
const proCompte = x => [x.h ? `${x.h} hésitation${x.h > 1 ? 's' : ''}` : '', x.r ? `${x.r} reprise${x.r > 1 ? 's' : ''}` : ''].filter(Boolean).join(' et ') + ` retirée${x.h + x.r > 1 ? 's' : ''}`;
function proBilan(L) { const x = { h: 0, r: 0 }; for (const d of L) { x.h += d.transcript.propre?.h || 0; x.r += d.transcript.propre?.r || 0; } return proCompte(x); }
/* revenir au texte du fichier */
async function proBrut(L) {
  for (const d of L) { if (!P.documents.includes(d)) continue; const e = PRO.avant?.get(d.id); if (!e) continue; pushUndo([d.id]); Object.assign(d, structuredClone(e)); if (!e.douteux) delete d.douteux; if (!e.mots) delete d.mots; resetDocCaches(d); d.transcript = { ...d.transcript, propre: { le: Date.now(), n: 0, brut: true } }; d.speakers = detectSpeakers(d, {}); }
  touch(); renderAll();
}
/* à la demande, sur une transcription déjà importée */
async function proLancer(d) {
  if (PRO.cours) { toast('Une mise au propre est déjà en cours'); return; }
  pushUndo([d.id]); backup('avant-mise-au-propre');
  if (!d.transcript.propre || d.transcript.propre.brut) { await proNettoyer(d); proFini(d); }
  if (d.transcript.propre.manque) { PRO.ferme.delete(d.id); proRetablir(d); }
}
function proFini(d) {
  touch(); if (UI.view === 'code' && [UI.docId, UI.docId2].includes(d.id)) rerenderViewerKeep(); renderInspector();
  const x = d.transcript.propre; if (x.ponct) toastUndo(`Ponctuation rétablie dans « ${d.name} ». Les mots n’ont pas changé.`); else if (!x.manque) toastUndo(x.n ? `« ${d.name} » : ${proCompte(x)}` : `« ${d.name} » : rien à retirer`);
}
/* bouton « Rétablir la ponctuation » : télécharge le modèle s'il n'est pas là, puis ponctue */
async function proRetablir(d) {
  if (PRO.cours) return;
  PRO.cours = d.id; const projet = P;
  try {
    if (PRO.etat.phase !== 'pret') { PRO.etat = { ...PRO.etat, phase: 'telechargement', recu: 0, total: 0 }; relMonter(); PRO.etat = await NATIVE.ponct.installer(); }
    if (PRO.etat.phase !== 'pret' || P !== projet) return;
    relMonter(); pushUndo([d.id]); await proPonctuer(d); proFini(d);
  } catch (e) { console.error('ponctuation', e); toast(String(e.message || e).replace(/^.*Error: /, ''), 'err'); }
  finally { PRO.cours = null; if (P) relMonter(); }
}
/* bandeau au-dessus du lecteur, là où se fait la relecture */
function proBarHtml(d) {
  const m = d.transcript?.propre?.manque, E = PRO.etat; if (!m || d.tr || d.props?.length || PRO.ferme.has(d.id) || E.phase === 'indisponible') return '';
  const moi = PRO.cours === d.id, bar = x => `<div class="relbar pro" data-doc="${d.id}" role="region" aria-label="Ponctuation">${x}</div>`;
  if (moi && E.phase === 'telechargement') return bar(`<b>Téléchargement</b><div class="stbar" role="progressbar" aria-label="Téléchargement du modèle de ponctuation" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${E.total ? Math.round(100 * E.recu / E.total) : 0}"><i style="width:${progPc('ponct', E.total ? E.recu / E.total : 0)}"></i></div><span class="relw" data-prot>${E.total ? `${trMo(E.recu)} sur ${trMo(E.total)}` : ''}</span><button class="btn" data-pro="stop">Annuler</button>`);
  if (moi) return bar('<b>Ponctuation en cours</b><span class="relw">Moins d’une minute par heure d’entretien.</span>');
  const err = E.phase === 'erreur';
  return bar(`<b>Ponctuation manquante</b><span class="relw">${err ? esc(E.message) : `${m > 5 ? `Whisper l’a perdue sur ${dureeMots(m)}. ` : ''}${E.phase === 'pret' ? 'Les mots ne changeront pas.' : '300 Mo à télécharger, une seule fois.'}`}</span>
    <button class="btn primary" data-pro="go">${err ? 'Réessayer' : 'Rétablir'}</button><button class="icon" data-pro="fermer" title="Fermer" aria-label="Fermer">${ICO.close}</button>`);
}
document.addEventListener('click', e => {
  const b = e.target.closest('[data-pro]'); if (!b || !P) return; const d = docById(b.closest('.relbar').dataset.doc), a = b.dataset.pro; if (!d) return;
  if (a === 'go') proRetablir(d); else if (a === 'stop') NATIVE.ponct.annuler(); else { PRO.ferme.add(d.id); relMonter(); }
});
if (NATIVE?.ponct) {
  NATIVE.ponct.onEtat(s => {
    const av = PRO.etat.phase; PRO.etat = s; if (!P) return;
    const b = $('.relbar.pro .stbar'); if (s.phase === 'telechargement' && av === s.phase && b) { const f = s.total ? s.recu / s.total : 0; progBar($('i', b), f, 'ponct'); b.setAttribute('aria-valuenow', Math.round(100 * f)); $('.relbar.pro [data-prot]').textContent = `${trMo(s.recu)} sur ${trMo(s.total)}`; } else if (av !== s.phase) relMonter();
  });
  NATIVE.ponct.etat().then(s => { PRO.etat = s; }).catch(() => { });
}
on('open', () => { PRO.ferme.clear(); PRO.avant = null; });
