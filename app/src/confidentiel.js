/* Glose — © Enzo Jadot. Logiciel libre sous licence CeCILL v2.1 (voir LICENCE à la racine du dépôt). */
/* ---------- « respecter la confidentialité » : un seul passage pour toutes les sorties ----------
   Au lieu de demander à chaque format de penser à masquer chaque champ, on lui donne à lire une copie du projet déjà masquée :
   noms de codes, définitions, annotations, cas, mémos, journal, synthèses, dossiers, notes de liens, nom du projet et du fichier.
   Seul le texte des sources reste brut dans cette copie (les positions des passages en dépendent) : il sort par
   pseudonymize(texte, source), comme avant. Un export nouveau, enveloppé par enConf, est donc masqué sans autre précaution.
   Les identifiants ne changent pas : les sélections (codes, portée) restent valables. */
function vueConf() {
  return enLot(() => {
    const R = P, m = confText, dans = (t, d) => typeof t === 'string' && t ? pseudoApply(t, pseudoPairs(d)) : t;
    const libres = (x, L, f = m) => { const y = { ...x }; for (const k of L) if (y[k]) y[k] = f(y[k]); return y; };
    const valeurs = (v, f = m) => Object.fromEntries(Object.entries(v || {}).map(([k, x]) => [k, f(x)]));
    const parId = new Map(R.documents.map(d => [d.id, d])), nocite = id => parId.get(id)?.privacy === 'nocite';
    const documents = R.documents.map(d => {
      const y = { ...d, name: docDisplayName(d, true) };
      if (d.privacy === 'nocite') Object.assign(y, { name: '[source non citable]', attrs: {}, memo: '', citekey: '', caseIds: [], fiche: undefined });
      else {
        if (d.privacy === 'pseudo') { y.citekey = ''; y.attrs = Object.fromEntries(R.attributes.map(a => [a.id, attrConf(a, d, true) ?? dans(d.attrs?.[a.id], d)]).filter(([, v]) => v)); }
        else { y.name = m(d.name); y.attrs = valeurs(d.attrs, t => dans(t, d)); }
        y.memo = dans(d.memo, d);
      }
      defineCache(y, '_pairs', pseudoPairs(d)); return y;
    });
    // modèle de citation : un champ {…} ne change que s'il porte le nom d'une rubrique elle-même masquée
    const rub = new Map(R.attributes.map(a => [a.name, m(a.name)])), modele = t => typeof t === 'string' ? t.replace(/\{([^{}]*)\}|[^{}]+/g, (x, champ) => champ === undefined ? m(x) : `{${rub.get(champ) ?? champ}}`) : t;
    return {
      ...R, name: m(R.name), documents, settings: { ...R.settings, citeTpl: modele(R.settings.citeTpl), noteTpl: modele(R.settings.noteTpl) },
      attributes: R.attributes.map(a => libres(a, ['name'])), codes: R.codes.map(c => libres(c, ['name', 'memo', 'incl', 'excl'])),
      refs: R.refs.map(r => r.comment || r.orphanText ? libres(r, ['comment', 'orphanText'], t => dans(t, parId.get(r.docId))) : r),
      restricted: R.restricted.map(r => libres(r, ['note'])), xlinks: R.xlinks.map(l => libres(l, ['note'])),
      cases: { types: R.cases.types.map(t => ({ ...libres(t, ['name']), attrs: (t.attrs || []).map(a => libres(a, ['name'])) })), items: R.cases.items.map(k => ({ ...libres(k, ['name', 'memo']), attrs: valeurs(k.attrs) })) },
      memos: R.memos.map(x => libres(x, ['title', 'text'])), journal: journalConf(R, documents),
      folders: R.folders.map(f => libres(f, ['name'])), periods: R.periods.map(p => libres(p, ['name'])), events: R.events.map(e => libres(e, ['label'])),
      snapshots: R.snapshots.map(s => ({ ...libres(s, ['label']), codes: (s.codes || []).map(c => libres(c, ['name', 'path', 'memo', 'incl', 'excl'])) })),
      framework: { ...R.framework, cells: Object.fromEntries(Object.entries(R.framework.cells).filter(([k]) => !nocite(k.split('|')[0])).map(([k, t]) => [k, m(t)])) },
    };
  });
}
/* le journal garde la mémoire de ce qui n'existe plus : ancien nom d'une source, source ou cas retiré, fichier son, dossier de l'ordinateur. La table ne
   connaît pas ces noms : ils sont lus dans les formules écrites par Glose. Une source renommée prend son nom d'aujourd'hui, masqué s'il doit l'être. Les notes
   du chercheur ne passent que par la table */
function journalConf(R, vues) {
  const noms = new Map(R.documents.map((d, i) => [d.name, vues[i].name])), reels = new Set(R.cases.items.map(k => k.name)), cas = new Map(), RET = '[source retirée]', CAS = '[cas retiré]', FIC = '[fichier]';
  const auto = j => j.kind !== 'note' && typeof j.text === 'string', suit = (a, b) => { if (!noms.has(a)) noms.set(a, noms.get(b) ?? RET); };
  const recent = [...R.journal].reverse(), renomme = /^(Source renommée|Sources réunies|Cas fusionnés) :/;
  for (const j of [...recent.filter(j => auto(j) && renomme.test(j.text)), ...recent]) {
    if (!auto(j)) continue; const lire = re => j.text.match(re); let m;
    if ((m = lire(/^Source renommée : « (.*) » → « (.*) »$/s))) { suit(m[2], m[2]); suit(m[1], m[2]); }
    else if ((m = lire(/^Sources réunies : « (.*) » mise à la suite de « (.*) » \(/s))) suit(m[1], m[2]);
    else if ((m = lire(/^Cas fusionnés : « (.*) » → « (.*) »$/s))) { if (!reels.has(m[1])) cas.set(m[1], reels.has(m[2]) ? confText(m[2]) : CAS); }
    else if ((m = lire(/^Cas (?:supprimé|créé) : « (.*?) »/s) || lire(/ rattachée au cas « (.*) »$/s))) { if (!reels.has(m[1]) && !cas.has(m[1])) cas.set(m[1], CAS); }
    else if ((m = lire(/^(?:Source importée|Source retirée du projet|Transcription abandonnée|Transcription arrêtée|Source relue après modification|Transcription (?:terminée|arrêtée avant la fin|lancée) sur cet ordinateur|Transcription relue|Passage retranscrit sur cet ordinateur) : « (.*?) »(?: \(| —|,|$)/s)
      || lire(/^(?:Mise au propre de|Ponctuation rétablie dans|Confidentialité de|Tours de parole attribués dans|Locuteur retiré de|Média associé à|Enregistrement associé automatiquement à|Passage marqué non citable dans|Texte modifié dans Glose —|Claude propose pour) « (.*?) »/s))) suit(m[1], m[1]);
  }
  const trie = M => [...M].filter(([n]) => n).sort((a, b) => b[0].length - a[0].length), S = trie(noms), K = trie(cas);
  return R.journal.map(j => {
    if (!auto(j)) return { ...j, text: confText(j.text) };
    const pris = [], mis = v => `\uE000${pris.push(v) - 1}\uE001`, apres = (re, v) => { t = t.replace(re, (_, a, b) => a + mis(v) + (typeof b === 'string' ? b : '')); }; let t = j.text.replace(/[\uE000\uE001]/g, '');
    // un code, un mémo, une recherche peuvent porter le même mot qu'une source retirée : ce n'est pas elle
    if (/^Texte modifié/.test(t)) {
      for (const [n, v] of S) if (t.startsWith(`Texte modifié dans Glose — « ${n} » : `)) { t = t.replace(`« ${n} »`, () => `« ${mis(v)} »`); break; }
      t = t.replace(/[^\s«]+… »/g, '… »');                                   // un extrait coupé à 80 caractères peut finir au milieu d'un nom
    } else if (!/^(Codes?|Fusion|Livre|Mémo|Recherche|Requête|Dossier|Définition|Jalon|Test|Exemple|Type|Import|Restauration|Projet|Export|\d)/.test(t)) {
      if (/\bcas\b/i.test(t)) for (const [n, v] of K) if (t.includes(n)) t = t.split(`« ${n} »`).join(`« ${mis(v)} »`);
      if (!/^Cas/.test(t)) for (const [n, v] of S) if (t.includes(n)) t = (/^Codage/.test(t) ? t : t.split(`« ${n} »`).join(`« ${mis(v)} »`)).split(`${n} § `).join(`${mis(v)} § `).split(`— ${n}, § `).join(`— ${mis(v)}, § `);
    }
    apres(/^((?:Média associé|Enregistrement associé automatiquement) à « .*? » : ).+$/s, FIC);
    apres(/^(Transcription lancée sur cet ordinateur : « .*? » \().*(\))$/s, FIC);
    apres(/^(Copie de sauvegarde hors du projet : ).*( \(\d+ fichiers)/s, '[dossier]');
    apres(/^(Export Obsidian : .* dans « ).*( »)$/s, '[dossier]');
    apres(/^((?:Import de cas depuis|Import REFI-QDA|Resynchronisation des cas « .*? » depuis) « ).*?( » :)/s, FIC);
    apres(/^((?:Restauration de|Projet restauré depuis) la sauvegarde « ).*( »)$/s, FIC);
    apres(/^(Locuteur retiré de « .*? » : ).+$/s, '[locuteur]');
    apres(/^(Tours de parole attribués dans « .*? » : [^(]*(?:\(s\))?[^(]*\().*(\))$/s, '[locuteurs]');
    apres(/^(Tour de parole proposé par Claude accepté dans « .*? » : ).+$/s, '[locuteur]');
    apres(/^(Import REFI-QDA — éléments ignorés : ).+$/s, '[liste]');
    t = t.replace(/^(Recherche « )(.*?)( » :)/s, (_, a, q, b) => a + mis(confText(q)) + b);
    { const m = t.match(/^Cas : « (.*?) » = « /); if (m && isNameAttr({ name: m[1] })) apres(/^(Cas : « .*? » = « ).*( » pour )/s, '[nom]'); }
    return { ...j, text: confText(t).replace(/\uE000(\d+)\uE001/g, (_, k) => pris[k]) };
  });
}
/* enveloppe un export : tant qu'il lit le projet, il lit la copie masquée. La copie n'est en place que jusqu'à sa première
   attente (await) : rien d'autre ne peut s'exécuter entre-temps, ni surtout enregistrer cette copie à la place du projet.
   Un export calcule donc tout ce qui vient du projet, nom du fichier compris, avant d'attendre quoi que ce soit.
   quand : fonction qui dit si la confidentialité est demandée ; à défaut, la case « respecter la confidentialité » des exports */
function enConf(fn, quand = () => EX.conf) {
  return function (...a) {
    if (!P || VUE_CONF || !quand(...a)) return fn.apply(this, a);
    const vrai = P, vue = vueConf(), brut = confBrut(vrai);
    P = vue; VUE_CONF = { sortie: brut, docs: new Map(vrai.documents.map(d => [d.id, d])), cas: new Map(vrai.cases.items.map(k => [k.id, k])) };
    try { return fn.apply(this, a); } finally { P = vrai; VUE_CONF = null; }
  };
}
/* un libellé repris de l'écran (figure, tableau) et non du projet */
function confBrut(p) { const L = (() => { const q = P; P = p; try { return pseudoPairs(null); } finally { P = q; } })(); return t => pseudoApply(String(t ?? ''), L); }
/* la portée se choisit sur les vraies valeurs (« Lieu = Paris »), même quand la copie masquée ne les porte plus */
const docVrai = d => VUE_CONF?.docs.get(d?.id) || d, casVrai = k => VUE_CONF?.cas.get(k?.id) || k;
const sortieConf = t => VUE_CONF ? VUE_CONF.sortie(t) : t;
/* tableurs : une cellule qui commence comme une formule est écrite comme du texte (apostrophe en tête) ; un nombre négatif reste un nombre,
   et un tiret de dialogue reste un tiret */
const celluleCsv = s => { s = String(s ?? ''); if (/^[=+@\t\r]|^-(?=[^\s\d]|\d[^\s]*[^\d\s.,])/.test(s)) s = "'" + s; return `"${s.replace(/"/g, '""')}"`; };
