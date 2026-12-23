/* Glose — © Enzo Jadot. Logiciel libre sous licence CeCILL v2.1 (voir LICENCE à la racine du dépôt). */
/* ---------- contrôle d'un projet à son ouverture ----------
   Un projet peut venir de quelqu'un d'autre. Tout ce qui n'est pas du texte libre (identifiants, couleurs, dates, nombres,
   mots-clés, chemins) a une forme connue : ce qui ne l'a pas est réparé ici, une fois, avant tout affichage.
   Règles : ne refuser d'ouvrir que si une liste principale est illisible (l'ouvrir vide, puis enregistrer, perdrait tout) ; ne jamais toucher à un texte écrit par le chercheur ; un projet sain ressort
   identique, octet pour octet. Rend le nombre de réparations. */
const ASS_INTERDIT = /[<>"'`&\\\u0000-\u001f\u007f]/;                          // rien de cela dans un identifiant, une date ou un mot-clé
const ASS_ID = v => typeof v === 'number' || (typeof v === 'string' && v.length <= 200 && !ASS_INTERDIT.test(v) && !/[\s|/]/.test(v) && !/^(__proto__|constructor|prototype)$/.test(v));
const ASS_NET = v => v == null || typeof v === 'number' || typeof v === 'boolean' || (typeof v === 'string' && v.length <= 1000 && !ASS_INTERDIT.test(v));
const ASS_HEX = /^#[0-9a-f]{3}([0-9a-f]{3})?$/i;
/* un chemin rangé dans un projet est relatif à son dossier et n'en sort pas */
function cheminSain(p) { return typeof p === 'string' && !!p && !/^([\\/]|[a-z]:[\\/])/i.test(p) && !/^[a-z][a-z0-9+.-]+:\/\//i.test(p) && !p.split(/[\\/]/).includes('..') && !p.includes('\u0000'); }
function assainir(o) {
  let n = 0; const objet = x => !!x && typeof x === 'object' && !Array.isArray(x);
  /* 1. la forme : des listes d'objets là où Glose attend des listes d'objets */
  const liste = (x, k) => { if (x[k] == null) return []; if (!Array.isArray(x[k])) { if (x === o) throw new Error('le fichier du projet est abîmé (« ' + k + ' » n’est pas une liste)'); x[k] = []; n++; return x[k]; } if (!x[k].every(objet)) { x[k] = x[k].filter(objet); n++; } return x[k]; };
  const boite = (x, k) => { if (x[k] == null) return null; if (!objet(x[k])) { delete x[k]; n++; return null; } return x[k]; };
  const net = (x, L) => { for (const k of L) if (k in x && !ASS_NET(x[k])) { delete x[k]; n++; } };
  const nombre = (x, L, min = -Infinity, max = Infinity) => { for (const k of L) if (x[k] != null && typeof x[k] !== 'boolean' && !(Number.isFinite(+x[k]) && typeof x[k] !== 'object' && String(x[k]).trim() !== '' && +x[k] >= min && +x[k] <= max)) { delete x[k]; n++; } };
  const bornes = x => { for (const k of ['s', 'e', 'start', 'end']) { const v = x[k]; nombre(x, [k]); if (v != null && x[k] === undefined) x[k] = 0; } };
  const teinte = (x, defaut = '#888888') => { if (x.color != null && !(typeof x.color === 'string' && ASS_HEX.test(x.color))) { const c = /^rgba?\(\s*(\d{1,3})\s*,\s*(\d{1,3})\s*,\s*(\d{1,3})\b[\s\d.,%]*\)$/.exec(x.color); x.color = c ? '#' + c.slice(1).map(v => Math.min(255, +v).toString(16).padStart(2, '0')).join('') : defaut; n++; } };
  const dates = (x, L) => { for (const k of L) if (x[k] != null && !ASS_NET(x[k])) { x[k] = typeof x[k] === 'string' ? x[k].slice(0, 200).replace(/'/g, '’').replace(/[<>"`&\\\u0000-\u001f\u007f]/g, ' ') : ''; n++; } };      // date écrite en toutes lettres : gardée
  const chemin = x => { if (x.path != null && !cheminSain(x.path)) { x.path = null; n++; } };
  const texte = (x, L) => { for (const k of L) if (x[k] != null && typeof x[k] !== 'string') { x[k] = typeof x[k] === 'object' ? '' : String(x[k]); n++; } };
  /* 2. les identifiants : un identifiant irrecevable en reçoit un neuf, le même partout où il est cité */
  const neufs = new Map(), id = v => { if (ASS_ID(v)) return v; const c = typeof v + ' ' + (typeof v === 'object' ? JSON.stringify(v) : v); if (!neufs.has(c)) neufs.set(c, 'z_' + uid()); n++; return neufs.get(c); };
  const ids = (x, L) => { for (const k of L) if (x[k] != null && x[k] !== '') { const v = id(x[k]); if (v !== x[k]) x[k] = v; } };
  const lids = (x, k) => { if (x[k] == null) return; if (!Array.isArray(x[k])) { x[k] = []; n++; return; } if (!x[k].every(ASS_ID)) x[k] = x[k].map(id); };
  const cles = (x, f = id) => { for (const k of Object.keys(x)) { const v = f(k); if (v !== k) { x[v] = x[k]; delete x[k]; } } };
  const propre = (x, k = 'id') => { if (x[k] == null || x[k] === '') return; ids(x, [k]); };
  const attrs = L => { for (const a of L) { propre(a); net(a, ['type']); texte(a, ['name']); if (a.options != null && !Array.isArray(a.options)) { a.options = []; n++; } } };
  const valeurs = x => { const v = boite(x, 'attrs'); if (v) { cles(v); for (const k of Object.keys(v)) if (v[k] && typeof v[k] === 'object') { delete v[k]; n++; } } };
  const media = x => { const m = boite(x, 'media'); if (m) { chemin(m); net(m, ['type']); texte(m, ['name']); } };
  const plages = (x, k, plus = []) => { for (const m of liste(x, k)) { bornes(m); net(m, ['t', 'k', 'f', 'role', ...plus]); ids(m, ['id']); } };

  propre(o); texte(o, ['name']); net(o, ['created', 'modified', 'palette', 'app']);
  const S = boite(o, 'settings');
  if (S) {
    nombre(S, ['readSize'], 6, 72); nombre(S, ['readWidth'], 200, 6000); nombre(S, ['backupMin'], 0, 100000); net(S, ['margin']); texte(S, ['citeTpl', 'noteTpl']);
    if (S.ocrLang != null && !['fra', 'eng', 'fra+eng'].includes(S.ocrLang)) { delete S.ocrLang; n++; }
    for (const r of liste(S, 'pseudoTable')) texte(r, ['from', 'to']);
  }
  attrs(liste(o, 'attributes'));
  for (const c of liste(o, 'codes')) { propre(c); ids(c, ['parentId', 'exampleRefId']); teinte(c); net(c, ['created', 'order']); texte(c, ['name', 'memo', 'incl', 'excl']); }
  for (const k of ['refs', 'caseLinks', 'restricted', 'xends']) for (const r of liste(o, k)) { propre(r); ids(r, ['docId', 'codeId', 'caseId', 'linkId']); bornes(r); net(r, ['created', 'by', 'side', 'orphan']); }
  for (const l of liste(o, 'xlinks')) { propre(l); ids(l, ['a', 'b']); net(l, ['type', 'created', 'by']); }
  for (const m of liste(o, 'memos')) { propre(m); net(m, ['created', 'modified']); texte(m, ['title', 'text']); if (m.links != null) for (const l of liste(m, 'links')) { ids(l, ['id']); net(l, ['t']); bornes(l); } }
  for (const f of liste(o, 'folders')) { propre(f); ids(f, ['parentId']); net(f, ['order']); teinte(f); lids(f, 'docIds'); }
  for (const j of liste(o, 'journal')) { net(j, ['t', 'kind']); texte(j, ['text']); }
  for (const p of liste(o, 'periods')) { propre(p); dates(p, ['start', 'end']); teinte(p); }
  for (const e of liste(o, 'events')) { propre(e); dates(e, ['date']); teinte(e); }
  for (const s of liste(o, 'snapshots')) { propre(s); net(s, ['t']); for (const c of liste(s, 'codes')) { propre(c); ids(c, ['parentId']); nombre(c, ['depth', 'refs']); teinte(c); } }
  for (const v of liste(o, 'reliability')) {
    propre(v); lids(v, 'codeIds'); net(v, ['date', 'sub', 'done']); nombre(v, ['pos']);
    for (const u of liste(v, 'units')) { ids(u, ['id', 'docId']); bornes(u); nombre(u, ['p']); }
    const A = boite(v, 'answers'); if (A) { cles(A, k => k.split('|').map(id).join('|')); for (const k of Object.keys(A)) if (Array.isArray(A[k])) lids(A, k); else if (!objet(A[k]) && !ASS_NET(A[k])) { delete A[k]; n++; } }
  }
  for (const r of liste(o, 'noms')) if (r.vus != null) lids(r, 'vus');
  const C = boite(o, 'cases'); if (C) { for (const t of liste(C, 'types')) { propre(t); attrs(liste(t, 'attrs')); teinte(t); } for (const k of liste(C, 'items')) { propre(k); ids(k, ['typeId']); texte(k, ['name', 'memo']); valeurs(k); } }
  const F = boite(o, 'framework'); if (F) { ids(F, ['rows']); lids(F, 'codeIds'); const c = boite(F, 'cells'); if (c) cles(c, k => k.split('|').map(id).join('|')); }

  for (const d of liste(o, 'documents')) {
    propre(d); ids(d, ['folderId']); net(d, ['kind', 'privacy', 'status', 'statusAt', 'importedAt', 'sourceModified', 'lang']);
    texte(d, ['name', 'text', 'memo', 'pseudonym', 'citekey']); if (d.text == null) d.text = '';
    lids(d, 'caseIds'); valeurs(d); chemin(d); media(d);
    if (Array.isArray(d.parties)) for (const p of liste(d, 'parties')) { chemin(p); media(p); nombre(p, ['debut', 'duree', 'pos']); }
    const pt = boite(d, 'ptypes'); if (pt) for (const k of Object.keys(pt)) if (!/^\d+$/.test(k) || !ASS_NET(pt[k])) { delete pt[k]; n++; }
    plages(d, 'marks'); if (d.douteux != null) plages(d, 'douteux'); if (d.props != null) plages(d, 'props');
    const sp = boite(d, 'speakers'); if (sp) for (const [lab, s] of Object.entries(sp)) { if (!objet(s)) { delete sp[lab]; n++; continue; } net(s, ['role']); ids(s, ['caseId']); texte(s, ['pseudonym']); }
    if (d.pageStarts != null && !(Array.isArray(d.pageStarts) && d.pageStarts.every(x => typeof x === 'number'))) { delete d.pageStarts; n++; }
    if (d.temps != null && !(Array.isArray(d.temps) && d.temps.every(x => Array.isArray(x) && x.every(y => typeof y === 'number')))) { delete d.temps; n++; }
    const en = boite(d, 'tr'); if (en) { ids(en, ['id']); net(en, ['modele', 'langue', 'voix', 'envoye', 'garde']); texte(en, ['vocabulaire']); }
    const ed = boite(d, 'edited'); if (ed) { nombre(ed, ['n']); net(ed, ['last']); }
    const oc = boite(d, 'ocr'); if (oc) { net(oc, ['date', 'lang']); nombre(oc, ['confidence']); }
    const tr = boite(d, 'transcript'); if (tr) { net(tr, Object.keys(tr).filter(k => !objet(tr[k]) && !Array.isArray(tr[k]))); if (tr.claude != null && objet(tr.claude)) nombre(tr.claude, ['c', 't', 'f', 'non']); }
  }
  return n;
}
