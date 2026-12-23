/* Glose — © Enzo Jadot. Logiciel libre sous licence CeCILL v2.1 (voir LICENCE à la racine du dépôt). */
/* ===================== Glose — noyau (v2) ===================== */
'use strict';

const APP_VERSION = '4.3';
const APP_RELEASE = '4.3.1';   // numéro complet (les nouveautés d'une version corrective s'affichent aussi)
const SCHEMA = 4;
const PROJECT_FILE = 'projet-glose.json';
const BACKUP_DIR = 'sauvegardes-glose';
const MEDIA_DIR = 'medias-glose';
const SUPPORTED = ['docx', 'pdf', 'md', 'txt', 'srt', 'vtt', 'json', 'tsv'];
const AUDIO_EXT = ['mp3', 'm4a', 'wav', 'aac', 'ogg', 'oga', 'opus', 'flac', 'webm', 'mp4', 'mov', 'm4v'];
/* couleurs des codes : cinquante teintes (Glose 4.1.1), toutes de la même douceur (OKLCH, clarté 0,50 à 0,76, saturation
   retenue) et choisies pour être le plus loin possible les unes des autres et du rouge de la marque ; les douze d'origine
   en font partie. Rangées par teinte dans le nuancier. Un code de premier niveau prend une teinte libre ; un sous-code,
   une nuance de la couleur de son parent. */
const PALETTE = ['#d88383', '#924b4c', '#b06c54', '#e99b78', '#964d09', '#d68549', '#886345', '#a97416', '#cfa441', '#b48c2b', '#876b01', '#a1a36f', '#869546', '#546e0d', '#a2bd71', '#6b7c4e', '#439458', '#72b781', '#72a58e', '#2b866c', '#05a388', '#69c5ae', '#037465', '#1f9197', '#61c1d7', '#089ac3', '#5aa9ce', '#106c8f', '#3579b4', '#688ad5', '#8e9ad7', '#595faf', '#a4aaf3', '#787caa', '#9274c3', '#6c5984', '#9f87b3', '#875ca5', '#c895d4', '#ae6aa8', '#c67da7', '#964b78', '#9c697c', '#e895ae', '#c86678', '#a38e7d', '#bca695', '#657383', '#8294a7', '#9badc1'];
const PALETTE_NAMES = ['Saumon', 'Grenat', 'Terre cuite', 'Pêche', 'Cuivre', 'Abricot', 'Brun', 'Ambre', 'Ocre', 'Moutarde', 'Bronze', 'Lichen', 'Olive', 'Mousse', 'Tilleul', 'Kaki', 'Vert', 'Vert tendre', 'Sauge', 'Émeraude', 'Jade', 'Menthe', 'Sapin', 'Sarcelle', 'Lagon', 'Céruléen', 'Azur', 'Pétrole', 'Bleu', 'Bleuet', 'Pervenche', 'Indigo', 'Lavande', 'Iris', 'Améthyste', 'Raisin', 'Glycine', 'Violet', 'Lilas', 'Orchidée', 'Pivoine', 'Prune', 'Vieux rose', 'Dragée', 'Rose', 'Taupe', 'Grège', 'Ardoise', 'Gris bleu', 'Brume'];
const PALETTE_V = 5;
// ordre d'attribution aux nouveaux codes : les douze teintes d'origine, puis chaque fois la plus éloignée de toutes celles déjà prises
const PALETTE_ORDER = ['#3579b4', '#d68549', '#439458', '#964b78', '#cfa441', '#1f9197', '#c86678', '#595faf', '#869546', '#875ca5', '#886345', '#657383', '#a4aaf3', '#69c5ae', '#e895ae', '#9f87b3', '#546e0d', '#5aa9ce', '#037465', '#bca695', '#a97416', '#688ad5', '#72a58e', '#a2bd71', '#a38e7d', '#9c697c', '#6b7c4e', '#e99b78', '#c895d4', '#ae6aa8', '#106c8f', '#6c5984', '#d88383', '#9badc1', '#b06c54', '#787caa', '#a1a36f', '#089ac3', '#c67da7', '#b48c2b', '#05a388', '#924b4c', '#876b01', '#61c1d7', '#964d09', '#8e9ad7', '#9274c3', '#72b781', '#2b866c', '#8294a7'];
const ROLES = { '': '—', enqueteur: 'Enquêteur', enquete: 'Enquêté', autre: 'Autre' };

let P = null;
const FS = { dir: null, mode: null };   // 'fs' | 'idb' | 'demo'
const UI = {
  view: 'code', docId: null, docId2: null, codeId: null, caseId: null, insp: null, leftTab: 'codes',
  hlMode: 'all', collapsed: new Set(), recent: [], recentCases: [], docFilter: '', inclSub: true,
  search: { q: '', accents: true, caseS: false, word: false, regex: false, scope: {}, results: [] },
  ana: { tab: 'matrix' }, method: { tab: 'codebook' },
};
const changedDocs = new Set();
const mediaURLs = new Map();
let undoStack = [], redoStack = [];

/* ---------- utilitaires ---------- */
/* nombre + nom accordé : pl(3, 'passage(s) codé(s)') → « 3 passages codés » (0 et 1 au singulier) */
const pl = (n, s) => `${n} ${String(s).replace(/\(s\)/g, Math.abs(Number(n)) > 1 ? 's' : '')}`;
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const uuid = () => (crypto.randomUUID ? crypto.randomUUID() : 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, c => { const r = Math.random() * 16 | 0; return (c === 'x' ? r : (r & 3 | 8)).toString(16); }));
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const debounce = (fn, ms) => { let t; const f = (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; f.flush = (...a) => { clearTimeout(t); fn(...a); }; return f; };
const collator = new Intl.Collator('fr', { sensitivity: 'base', numeric: true });
const fmtDate = d => d ? new Date(d).toLocaleString('fr-FR', { dateStyle: 'short', timeStyle: 'short' }) : '';
/* date relative : « À l’instant », « Il y a 5 h », « Hier », « Il y a 3 jours », puis « 17 nov. » */
function fmtRel(t) {
  if (!t) return ''; const h = (Date.now() - t) / 36e5;
  if (h < 1 / 30) return 'À l’instant'; if (h < 1) return 'Il y a ' + Math.round(h * 60) + ' min'; if (h < 24) return 'Il y a ' + Math.round(h) + ' h';
  const j = Math.round(h / 24); if (j < 2) return 'Hier'; if (j < 7) return 'Il y a ' + j + ' jours';
  return new Date(t).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', ...(new Date(t).getFullYear() !== new Date().getFullYear() ? { year: 'numeric' } : {}) });
}
const fmtDay = d => d ? new Date(d).toLocaleDateString('fr-FR') : '';
const words = s => (s.match(/[\p{L}\p{N}’'-]+/gu) || []).length;
const norm = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
const stamp = () => { const d = new Date(), p = n => String(n).padStart(2, '0'); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}_${p(d.getHours())}h${p(d.getMinutes())}m${p(d.getSeconds())}`; };
function hexA(hex, a) { const n = parseInt((hex || '#888888').slice(1), 16); return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${a})`; }
function toast(msg, kind = '', ms = 3600, act) {
  const t = $('#toast'); t.textContent = msg; t.className = 'show ' + kind + (act ? ' act' : '');
  t.setAttribute('role', kind === 'err' ? 'alert' : 'status');
  if (act) { const b = document.createElement('button'); b.textContent = act.label; b.onclick = () => { t.className = ''; act.run(); }; t.appendChild(b); ms = Math.max(ms, 7000); }
  // une erreur reste affichée jusqu'à ce qu'on la ferme : on ne la rate pas en levant les yeux
  if (kind === 'err') { const x = document.createElement('button'); x.className = 'tclose'; x.textContent = 'Fermer'; x.onclick = () => { t.className = ''; }; t.appendChild(x); t.classList.add('act'); clearTimeout(toast._t); return; }
  clearTimeout(toast._t); toast._t = setTimeout(() => t.className = '', ms);
}
/* action faite tout de suite, annulable depuis le message (au lieu d'une demande de confirmation) */
function toastUndo(msg) { toast(msg, '', 7000, { label: `Annuler (${/Mac/i.test(navigator.platform) ? '⌘' : 'Ctrl+'}Z)`, run: () => undo() }); }
function optList(items, sel, empty) {
  return (empty != null ? `<option value="">${esc(empty)}</option>` : '') + items.map(([v, l]) => `<option value="${esc(v)}"${String(v) === String(sel ?? '') ? ' selected' : ''}>${esc(l)}</option>`).join('');
}
function codeOptions(sel, empty) { return optList(codesInTreeOrder().map(x => [x.code.id, ' '.repeat(x.depth) + x.code.name]), sel, empty); }

/* ---------- modèles de projet ---------- */
const TEMPLATES = {
  entretiens: { label: 'Entretiens', attrs: [['Type', 'choice', ['Entretien', 'Note']], ['Enquêté', 'text'], ['Fonction', 'text'], ['Institution', 'choice', []], ['Date', 'date'], ['Lieu', 'text']] },
  archives: { label: 'Archives et documents', attrs: [['Type', 'choice', ['Archive', 'Presse', 'Texte juridique', 'Rapport', 'Note']], ['Auteur', 'text'], ['Date', 'date'], ['Fonds / cote', 'text']] },
  mixte: { label: 'Mixte (entretiens + archives)', attrs: [['Type', 'choice', ['Entretien', 'Archive', 'Presse', 'Note']], ['Enquêté / auteur', 'text'], ['Fonction', 'text'], ['Institution', 'choice', []], ['Date', 'date']] },
  sociologie: { label: 'Sociologie — entretiens biographiques', attrs: [['Type', 'choice', ['Entretien', 'Observation', 'Note']], ['Enquêté', 'text'], ['Âge', 'text'], ['Profession', 'text'], ['Lieu', 'text'], ['Date', 'date']], note: 'Entretien avec {Enquêté}, {Profession}, {Lieu}, {Date:long}.' },
  histoire: { label: 'Histoire — fonds d’archives', attrs: [['Type', 'choice', ['Archive', 'Correspondance', 'Presse', 'Imprimé', 'Iconographie']], ['Auteur', 'text'], ['Date', 'date'], ['Lieu de conservation', 'text'], ['Fonds / cote', 'text']], note: '{Auteur}, {document}, {Date:long}, {Lieu de conservation}, {Fonds / cote}.' },
  scpo: { label: 'Science politique — acteurs et institutions', attrs: [['Type', 'choice', ['Entretien', 'Débat', 'Presse', 'Document officiel']], ['Enquêté / auteur', 'text'], ['Fonction', 'text'], ['Institution', 'choice', []], ['Parti / groupe', 'choice', []], ['Date', 'date']] },
  droit: { label: 'Droit — débats, décisions, doctrine', attrs: [['Type', 'choice', ['Débat parlementaire', 'Décision', 'Doctrine', 'Entretien', 'Texte']], ['Auteur / juridiction', 'text'], ['Date', 'date'], ['Référence', 'text']], note: '{Auteur / juridiction}, {document}, {Date:long}, {Référence}.' },
  vide: { label: 'Vide', attrs: [['Type', 'choice', []], ['Date', 'date']] },
};
function newProject(name, tpl = 'mixte') {
  const T = TEMPLATES[tpl] || TEMPLATES.mixte;
  const attributes = T.attrs.map(([n, type, options], i) => ({ id: i === 0 ? 'a_type' : 'a_' + uid(), name: n, type, options: options || [] }));
  return migrate({
    app: 'glose', schema: SCHEMA, id: uuid(), name: name || 'Projet', created: Date.now(), modified: Date.now(),
    settings: { margin: 'auto', ...(T.note ? { noteTpl: T.note } : {}) }, attributes, documents: [], codes: [], refs: [],
  });
}
function migrate(o) {
  o.schema = o.schema || 1;
  if (o.schema > SCHEMA) { const e = new Error(`ce projet a été enregistré par une version plus récente de Glose (format ${o.schema}). Mettez Glose à jour pour l’ouvrir : l’ouvrir avec cette version risquerait d’abîmer des données.`); e.name = 'VersionError'; throw e; }
  const repare = assainir(o);                                     // assainir.js : ne touche à rien dans un projet sain
  o.id = o.id || uuid();
  o.settings = Object.assign({ citeTpl: '{document}, § {§}', noteTpl: 'Entretien avec {Enquêté / auteur}, {Fonction}, {Date:long}.', readSize: 16.5, readWidth: 860, justify: false, speakers: true, backupMin: 15, pseudoTable: [], ai: false }, o.settings || {});
  if (!o.settings.pseudoTable) o.settings.pseudoTable = [];
  for (const k of ['attributes', 'documents', 'codes', 'refs', 'caseLinks', 'restricted', 'memos', 'journal', 'periods', 'events', 'reliability', 'snapshots', 'folders', 'xlinks', 'xends', 'noms']) o[k] = o[k] || [];
  o.cases = o.cases || { types: [], items: [] };
  o.framework = o.framework || { rows: 'docs', codeIds: [], cells: {} };
  o.cases.types ||= []; o.cases.items ||= []; o.framework.rows ||= 'docs'; o.framework.codeIds ||= []; o.framework.cells ||= {};
  if (repare) Object.defineProperty(o, '_repare', { value: true, configurable: true });
  if (repare) o.journal.push({ t: Date.now(), kind: 'auto', text: `Projet contrôlé à l’ouverture : ${repare} valeur${repare > 1 ? 's' : ''} technique${repare > 1 ? 's' : ''} irrecevable${repare > 1 ? 's' : ''} réparée${repare > 1 ? 's' : ''}. Les textes n’ont pas été touchés ; l’original est gardé dans les sauvegardes (« avant-controle »).` });
  if (!o.attributes.find(a => a.id === 'a_type')) o.attributes.unshift({ id: 'a_type', name: 'Type', type: 'choice', options: [] });
  for (const d of o.documents) {
    d.marks = d.marks || []; d.ptypes = d.ptypes || {}; d.attrs = d.attrs || {}; d.caseIds = d.caseIds || [];
    d.speakers = d.speakers || null; d.privacy = d.privacy || 'normal';
    try { if (repairMarks(d)) o.journal.push({ t: Date.now(), kind: 'auto', text: `Mise en forme réparée dans « ${d.name} » : un appel de note en exposant s’était étendu à tout un passage modifié.` }); } catch (e) { console.warn('réparation de la mise en forme', e); }
  }
  for (const c of o.codes) { c.incl = c.incl || ''; c.excl = c.excl || ''; }
  if ((o.palette || 0) < PALETTE_V) {
    // avant Glose 4 : toutes les couleurs sont converties ; depuis la 4 (douze teintes) : seuls les codes qui partageaient une
    // teinte, ou n'en avaient pas de la palette, en reçoivent une propre parmi les cinquante
    const old = (o.palette || 0) < 4;
    if (o.codes.length) {
      let n = 0; try { n = harmonizeColors(o, !old); } catch (e) { console.error('harmonisation des couleurs', e); }
      if (o.refs.length && (old || n)) {
        o.journal.push({ t: Date.now(), kind: 'auto', text: old ? 'Couleurs des codes harmonisées pour Glose 4 (sous-codes en nuances de leur parent).' : `Palette des codes élargie à 50 teintes : ${n} code${n > 1 ? 's' : ''} qui partageai${n > 1 ? 'en' : ''}t une teinte en ${n > 1 ? 'ont' : 'a'} reçu une propre (sous-codes en nuances assorties).` });
        Object.defineProperty(o, '_recolored', { value: old ? 'glose-4' : 'palette-50', configurable: true });
      }
    }
    o.palette = PALETTE_V;
  }
  if (o.schema < SCHEMA) { o.journal.push({ t: Date.now(), kind: 'auto', text: `Projet migré vers le format ${SCHEMA} de Glose (version ${APP_VERSION}).` }); }
  o.schema = SCHEMA; o.app = 'glose';
  for (const d of o.documents) if (!d.speakers) d.speakers = detectSpeakers(d, {});
  return o;
}

/* ---------- accès ---------- */
const docById = id => P.documents.find(d => d.id === id);
const codeById = id => P.codes.find(c => c.id === id);
const caseById = id => P.cases.items.find(c => c.id === id);
const caseTypeById = id => P.cases.types.find(t => t.id === id);
const memoById = id => P.memos.find(m => m.id === id);
const childrenOf = pid => P.codes.filter(c => (c.parentId || null) === (pid || null)).sort((a, b) => (a.order ?? 1e9) - (b.order ?? 1e9) || collator.compare(a.name, b.name));
function descendants(id) { const out = [id]; for (const c of childrenOf(id)) out.push(...descendants(c.id)); return out; }
function codePath(id) { const parts = []; let c = codeById(id); while (c) { parts.unshift(c.name); c = c.parentId ? codeById(c.parentId) : null; } return parts.join(' › '); }
/* libellé d'étiquette : le nom du code d'abord, ses parents ensuite en plus discret (c'est le parent qui disparaît si la place manque) */
function codeTagHtml(id) { const c = codeById(id); if (!c) return ''; const par = c.parentId ? codePath(c.parentId) : ''; return esc(c.name) + (par ? `<span class="tagpar"> · ${esc(par)}</span>` : ''); }
function codesInTreeOrder(pid = null, depth = 0, out = []) { for (const c of childrenOf(pid)) { out.push({ code: c, depth }); codesInTreeOrder(c.id, depth + 1, out); } return out; }
/* couleurs : mélange sRGB, distance de teinte (OKLab), nuances des sous-codes */
const hexRgb = h => { h = String(h || '#888888').replace('#', ''); if (h.length === 3) h = h.replace(/./g, x => x + x); return [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16) || 0); };
const rgbHex = a => '#' + a.map(v => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('');
const mixHex = (h, to, k) => { const a = hexRgb(h), b = hexRgb(to); return rgbHex(a.map((v, i) => v + (b[i] - v) * k)); };
function hexLab(h) {
  const [r, g, b] = hexRgb(h).map(v => { v /= 255; return v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; });
  const l = Math.cbrt(.4122214708 * r + .5363325363 * g + .0514459929 * b), m = Math.cbrt(.2119034982 * r + .6806995451 * g + .1073969566 * b), s = Math.cbrt(.0883024619 * r + .2817188376 * g + .6299787005 * b);
  return [.2104542553 * l + .793617785 * m - .0040720468 * s, 1.9779984951 * l - 2.428592205 * m + .4505937099 * s, .0259040371 * l + .7827717662 * m - .808675766 * s];
}
function hueDist(a, b) {
  const [, a1, b1] = hexLab(a), [, a2, b2] = hexLab(b); const c1 = Math.hypot(a1, b1), c2 = Math.hypot(a2, b2);
  if (c1 < .045 || c2 < .035) return Math.abs(c1 - c2) * 12 + (c1 > .045 && c2 < .035 ? 1.5 : 0);
  let d = Math.abs(Math.atan2(b1, a1) - Math.atan2(b2, a2)) * 180 / Math.PI; if (d > 180) d = 360 - d;
  return d / 30 + Math.abs(c1 - c2) * 8;
}
// nuance n° k d'une couleur parente : alternativement plus claire et plus foncée, de plus en plus marquée
const NUANCES = [[255, .30], [30, .20], [255, .50], [30, .34], [255, .16], [30, .10], [255, .62], [30, .44]];
function nuance(h, k) { const [to, f] = NUANCES[k % NUANCES.length]; return mixHex(h, rgbHex([to, to - 2, to - 6]), f); }
function codeColorFor(parentId, codes = P.codes) {
  if (parentId) { const p = codes.find(c => c.id === parentId); if (p) return nuance(p.color, codes.filter(c => c.parentId === parentId).length); }
  const used = codes.filter(c => !c.parentId).map(c => c.color);
  return PALETTE_ORDER.find(c => !used.includes(c)) || PALETTE_ORDER[used.length % PALETTE.length];
}
function nextColor(parentId = null) { return codeColorFor(parentId); }
/* écart de deux couleurs pour l'harmonisation : la teinte d'abord, puis la clarté (la palette a plusieurs clartés par teinte) */
function colorDist(a, b) { return hueDist(a, b) + Math.abs(hexLab(a)[0] - hexLab(b)[0]) * 4; }
/* harmonise une seule fois les couleurs d'un projet : chaque code de premier niveau prend la teinte de la palette la plus
   proche de la sienne, sans doublon (celui qui vient en premier garde la sienne) ; sous-codes en nuances du parent.
   keep (passage de 12 à 50 teintes) : un sous-code garde sa nuance si son parent n'a pas changé. Rend le nombre de codes recolorés. */
function harmonizeColors(o, keep) {
  const codes = (o.codes || []).filter(c => c && typeof c === 'object');
  const ids = new Set(codes.map(c => c.id)), before = new Map(codes.map(c => [c, c.color]));
  // un parent introuvable (ou soi-même) : le code est traité comme un code de premier niveau
  const par = c => c.parentId && c.parentId !== c.id && ids.has(c.parentId) ? c.parentId : null;
  const kids = pid => codes.filter(c => par(c) === pid).sort((a, b) => (a.order ?? 1e9) - (b.order ?? 1e9) || String(a.name).localeCompare(String(b.name), 'fr'));
  for (const c of codes) if (!/^#[0-9a-f]{3}([0-9a-f]{3})?$/i.test(String(c.color || ''))) c.color = '#888888';
  const top = kids(null), pairs = [];
  // keep : une couleur choisie à la main (ni de la palette, ni nuance automatique d'une des douze d'origine) reste telle quelle
  const auto = col => { col = String(col).toLowerCase(); return PALETTE.includes(col) || PALETTE_ORDER.slice(0, 12).some(b => NUANCES.some((_, k) => nuance(b, k).toLowerCase() === col)); };
  const free = keep ? top.filter(c => auto(c.color)) : top;
  free.forEach((c, i) => PALETTE.forEach((p, j) => pairs.push([String(c.color).toLowerCase() === p ? 0 : colorDist(c.color, p) + 1e-6, i, j])));
  pairs.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const got = new Map(), taken = new Set();
  for (const [, i, j] of pairs) { if (got.has(i) || taken.has(j)) continue; got.set(i, PALETTE[j]); taken.add(j); }
  free.forEach((c, i) => { c.color = got.get(i) || nuance(PALETTE_ORDER[i % PALETTE.length], Math.floor(i / PALETTE.length) - 1); });
  const seen = new Set();
  const down = p => {
    if (seen.has(p.id)) return; seen.add(p.id);
    const same = keep && String(before.get(p)).toLowerCase() === String(p.color).toLowerCase(), ok = same ? NUANCES.map((_, k) => nuance(p.color, k).toLowerCase()) : [];
    kids(p.id).forEach((c, k) => { if (!seen.has(c.id) && !ok.includes(String(c.color).toLowerCase())) c.color = nuance(p.color, k); down(c); });
  };
  top.forEach(down);
  return top.filter(c => String(before.get(c)).toLowerCase() !== String(c.color).toLowerCase()).length;   // codes de premier niveau recolorés
}
function docOrder(id) { return P.documents.findIndex(d => d.id === id); }

function createCode(name, parentId = null, silent) {
  name = name.trim(); if (!name) return null;
  const ex = P.codes.find(c => (c.parentId || null) === (parentId || null) && collator.compare(c.name, name) === 0);
  if (ex) return ex;
  if (!silent) pushUndo();
  const c = { id: 'c_' + uid(), name, parentId: parentId || null, color: nextColor(parentId || null), memo: '', incl: '', excl: '', created: Date.now() };
  P.codes.push(c); log(`Code créé : « ${codePath(c.id)} »`); touch(); return c;
}

/* ---------- paragraphes, locuteurs ---------- */
function defineCache(o, k, v) { Object.defineProperty(o, k, { value: v, writable: true, enumerable: false, configurable: true }); return v; }
function paras(doc) {
  if (doc._paras && doc._parasLen === doc.text.length) return doc._paras;
  const out = []; let off = 0;
  for (const p of doc.text.split('\n')) { out.push({ start: off, end: off + p.length }); off += p.length + 1; }
  defineCache(doc, '_parasLen', doc.text.length); return defineCache(doc, '_paras', out);
}
function paraIndexAt(doc, off) {
  const ps = paras(doc); let lo = 0, hi = ps.length - 1;
  while (lo < hi) { const m = (lo + hi + 1) >> 1; if (ps[m].start <= off) lo = m; else hi = m - 1; }
  return lo;
}
function pageAt(doc, off) {
  if (!doc.pageStarts) return '';
  let p = 1; for (let i = 0; i < doc.pageStarts.length; i++) if (doc.pageStarts[i] <= off) p = i + 1;
  return String(p);
}
const SPK_COLON = /^([A-ZÀ-Ý][^:\n]{0,38}?)\s?:\s/;
const SPK_DEBATE = /^((?:M\.|MM\.|Mme|Mmes|Mlle|Mgr)\s[^—\n]{1,60}?)\.?\s?—\s?/;
function speakerLabelOf(txt) {
  let m = txt.match(SPK_DEBATE); if (m) return { label: m[1].trim(), len: m[0].length, debate: true };
  m = txt.match(SPK_COLON); if (m && m[1].split(/\s+/).length <= 6 && !/[,;]/.test(m[1])) return { label: m[1].trim(), len: m[0].length };
  return null;
}
function detectSpeakers(doc, prev) {
  const counts = {}, quest = {}, deb = {};
  const ps = paras(doc);
  ps.forEach(p => {
    const t = doc.text.slice(p.start, p.end); const s = speakerLabelOf(t); if (!s || doc.spkIgnore?.includes(s.label)) return;
    counts[s.label] = (counts[s.label] || 0) + 1; if (s.debate) deb[s.label] = true;
    if (/\?\s*$/.test(t)) quest[s.label] = (quest[s.label] || 0) + 1;
  });
  const out = {};
  for (const [lab, n] of Object.entries(counts)) {
    if (n < 2 && !deb[lab] && !prev?.[lab] && !/^Voix \d+$/.test(lab)) continue;      // une voix séparée par Glose compte dès sa première phrase
    const old = prev?.[lab];
    out[lab] = old || { role: deb[lab] ? 'autre' : (quest[lab] || 0) / n > 0.5 ? 'enqueteur' : 'enquete', caseId: '', pseudonym: '' };
  }
  // personne ne pose surtout des questions (un enquêteur relance, reformule) : c'est celui qui en pose nettement plus que les autres, sinon on ne tranche pas
  const T = Object.keys(out).filter(l => !prev?.[l] && !deb[l]).map(l => [l, (quest[l] || 0) / counts[l]]).sort((a, b) => b[1] - a[1]);
  if (T.length > 1 && !Object.values(out).some(x => x.role === 'enqueteur') && quest[T[0][0]] >= 3 && T[0][1] >= .25 && T[0][1] >= 2 * T[1][1]) out[T[0][0]].role = 'enqueteur';
  const n = Object.keys(out).length; if (n === 1) { const k = Object.keys(out)[0]; if (!prev?.[k] && out[k].role === 'enqueteur') out[k].role = 'enquete'; }
  return out;
}
function speakerTurns(doc) {
  if (doc._spk && doc._spkLen === doc.text.length && doc._spkKey === JSON.stringify(doc.speakers)) return doc._spk;
  const ps = paras(doc); const arr = new Array(ps.length); let cur = null;
  const known = doc.speakers || {}; const on = P.settings.speakers !== false && !doc.noSpeakers;
  ps.forEach((p, i) => {
    if (on) {
      if (doc.ptypes?.[i]?.startsWith('h') || doc.ptypes?.[i] === 'fn') cur = null;
      else { const s = speakerLabelOf(doc.text.slice(p.start, p.end)); if (s && known[s.label]) cur = { label: s.label, len: s.len, start: p.start }; }
    }
    arr[i] = cur ? { label: cur.label, labelEnd: cur.start === p.start ? p.start + cur.len : -1 } : null;
  });
  defineCache(doc, '_spkLen', doc.text.length); defineCache(doc, '_spkKey', JSON.stringify(doc.speakers));
  return defineCache(doc, '_spk', arr);
}
function speakerAt(doc, off) { if (!doc.speakers || !Object.keys(doc.speakers).length) return null; const t = speakerTurns(doc)[paraIndexAt(doc, off)]; return t ? t.label : null; }
function roleAt(doc, off) { const l = speakerAt(doc, off); return l ? (doc.speakers[l]?.role || '') : null; }
function turnRange(doc, off) {
  const ts = speakerTurns(doc), ps = paras(doc); const i = paraIndexAt(doc, off); const lab = ts[i]?.label;
  if (!lab) return [ps[i].start, ps[i].end];
  let a = i; while (a > 0 && ts[a - 1]?.label === lab && ts[a].labelEnd < 0) a--;
  let b = i; while (b < ps.length - 1 && ts[b + 1]?.label === lab && ts[b + 1].labelEnd < 0) b++;
  return [ps[a].start, ps[b].end];
}

/* ---------- références, cas, restrictions ---------- */
function refText(r) { const d = docById(r.docId); return d ? d.text.slice(r.start, r.end) : ''; }
function refsFor(codeIds, pred) {
  const set = new Set(codeIds);
  return P.refs.filter(r => set.has(r.codeId) && !r.orphan && (!pred || pred(r)))
    .sort((a, b) => docOrder(a.docId) - docOrder(b.docId) || a.start - b.start);
}
function codeStats(id, agg) {
  const ids = new Set(agg ? descendants(id) : [id]);
  const rs = P.refs.filter(r => ids.has(r.codeId) && !r.orphan);
  return { refs: rs.length, docs: new Set(rs.map(r => r.docId)).size };
}
/* les mêmes comptes pour tout un arbre de codes : les passages ne sont parcourus qu'une fois. À refaire à chaque dessin (rien n'est gardé) */
function codeCompteur() {
  const m = new Map(), kids = new Map();
  for (const r of P.refs) { if (r.orphan) continue; let x = m.get(r.codeId); if (!x) m.set(r.codeId, x = { n: 0, docs: new Set() }); x.n++; x.docs.add(r.docId); }
  for (const c of P.codes) { const p = c.parentId || null; if (!kids.has(p)) kids.set(p, []); kids.get(p).push(c.id); }
  return (id, agg) => {
    const vu = new Set(), docs = new Set(); let refs = 0;
    const voir = i => { if (vu.has(i)) return; vu.add(i); const x = m.get(i); if (x) { refs += x.n; for (const d of x.docs) docs.add(d); } if (agg) (kids.get(i) || []).forEach(voir); };
    voir(id); return { refs, docs: docs.size };
  };
}
function casesOfRange(docId, start, end) {
  const d = docById(docId); const out = new Set(d?.caseIds || []);
  for (const l of P.caseLinks) if (l.docId === docId && !l.orphan && l.start < end && l.end > start) out.add(l.caseId);
  if (d) { const lab = speakerAt(d, start); if (lab && d.speakers[lab]?.caseId) out.add(d.speakers[lab].caseId); }
  return [...out].filter(caseById);
}
function isRestricted(docId, start, end) {
  const d = docById(docId); if (d?.privacy === 'nocite') return true;
  return P.restricted.some(x => x.docId === docId && !x.orphan && x.start < end && x.end > start);
}
function addRef(docId, codeId, start, end, opts = {}) {
  const d = docById(docId); if (!d || end <= start) return null;
  while (start < end && /\s/.test(d.text[start])) start++;
  while (end > start && /\s/.test(d.text[end - 1])) end--;
  if (end <= start) return null;
  if (!opts.noUndo) pushUndo();
  const same = P.refs.filter(r => r.docId === docId && r.codeId === codeId && !r.orphan && r.start <= end && r.end >= start);
  let comment = '';
  for (const r of same) { start = Math.min(start, r.start); end = Math.max(end, r.end); if (r.comment) comment += (comment ? '\n' : '') + r.comment; }
  P.refs = P.refs.filter(r => !same.includes(r));
  const ref = { id: 'r_' + uid(), docId, codeId, start, end, comment, created: Date.now() };
  P.refs.push(ref);
  UI.recent = [codeId, ...UI.recent.filter(x => x !== codeId)].slice(0, 6);
  touch(); return ref;
}
function addCaseLink(docId, caseId, start, end) {
  pushUndo();
  const same = P.caseLinks.filter(l => l.docId === docId && l.caseId === caseId && l.start <= end && l.end >= start);
  for (const l of same) { start = Math.min(start, l.start); end = Math.max(end, l.end); }
  P.caseLinks = P.caseLinks.filter(l => !same.includes(l));
  const l = { id: 'l_' + uid(), docId, caseId, start, end }; P.caseLinks.push(l);
  UI.recentCases = [caseId, ...UI.recentCases.filter(x => x !== caseId)].slice(0, 6);
  touch(); return l;
}
function createCase(name, typeId) {
  name = name.trim(); if (!name) return null;
  if (!typeId) { let t = P.cases.types[0]; if (!t) { t = { id: 't_' + uid(), name: 'Personne', attrs: [] }; P.cases.types.push(t); } typeId = t.id; }
  const ex = P.cases.items.find(c => c.typeId === typeId && collator.compare(c.name, name) === 0); if (ex) return ex;
  const c = { id: 'k_' + uid(), typeId, name, attrs: {}, memo: '' }; P.cases.items.push(c);
  log(`Cas créé : « ${name} » (${caseTypeById(typeId).name})`); touch(); return c;
}

/* ---------- citation, pseudonymisation ---------- */
function attrDisplay(a, v, mod) { if (a?.type === 'date' && v) { const d = new Date(v.length === 10 ? v + 'T12:00:00' : v); return mod === 'long' ? d.toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' }).replace(/^1 /, '1er ') : d.toLocaleDateString('fr-FR'); } return v || ''; }
/* attributs d'une source pseudonymisée quand la confidentialité est demandée : un nom devient le pseudonyme ; ce qui situe
   ou permet de joindre la personne (lieu, adresse, établissement, employeur, contact, date de naissance) est masqué ;
   le reste (âge, profession, genre…) sort tel quel, utile à l'analyse. null = valeur inchangée */
const ATTR_NAME_RE = /(^|[^a-z])(nom|prenom|patronyme)([^a-z]|$)|enquet|auteur/;
const ATTR_HIDE_RE = /lieu|ville|commune|village|adresse|domicile|residence|quartier|etablissement|entreprise|employeur|organisation|structure|courriel|e-?mail|telephone|(^|[^a-z])tel([^a-z]|$)|naissance|contact/;
const isNameAttr = a => { const n = norm(a.name); return ATTR_NAME_RE.test(n) && !/enqueteu/.test(n); };   // « Enquêteur » : le chercheur, pas la personne
function attrConf(a, d, pseudo) {
  if (!pseudo || d?.privacy !== 'pseudo') return null;
  const n = norm(a.name);
  return isNameAttr(a) ? (d.pseudonym || 'anonyme') : ATTR_HIDE_RE.test(n) ? '' : null;
}
/* texte libre (journal, mémo, annotation, nom de code…) quand la confidentialité est demandée : la table du projet, les noms des
   sources et des personnes pseudonymisées, ceux des sources « ne jamais citer ». Dans la vue confidentielle (confidentiel.js),
   ces textes sont déjà passés par ici : on n'y revient pas */
function confText(t) { return typeof t === 'string' && t && !VUE_CONF ? pseudoApply(t, pseudoPairs(null)) : t; }
function docDisplayName(d, pseudo) { return pseudo && d.privacy === 'pseudo' ? (d.pseudonym || 'Source ' + (P.documents.findIndex(x => x.id === d.id) + 1 || 'pseudonymisée')) : d.name; }
function citeRef(r, tpl, pseudo) {
  const d = docById(r.docId); if (!d) return '';
  tpl = tpl ?? P.settings.citeTpl;
  const out = tpl.replace(/\{([^}]+)\}/g, (m, k0) => {
    const [k, mod] = k0.split(':');
    if (k === 'document') return docDisplayName(d, pseudo);
    if (k === '§') return String(paraIndexAt(d, r.start) + 1);
    if (k === 'page') return pageAt(d, r.start);
    if (k === 'citekey') return d.citekey || '';
    if (k === 'locuteur') return speakerOut(d, speakerAt(d, r.start), pseudo);
    const head = s => norm(s).split(/[\s\/]+/)[0];
    const a = P.attributes.find(a => collator.compare(a.name, k) === 0) || P.attributes.find(a => head(a.name) === head(k));
    if (a) { const c = attrConf(a, d, pseudo); if (c != null) return c; return attrDisplay(a, d.attrs?.[a.id], mod); }
    return m;
  });
  return out.replace(/\(\s*\)|\[\s*\]/g, '').replace(/\s*,(\s*,)+/g, ',').replace(/,\s*\./g, '.').replace(/\s+([,.])/g, '$1').replace(/(\s*[,;·]\s*)+$/, '').replace(/^\s*[,;·]\s*/, '').replace(/\s{2,}/g, ' ').replace(/\b(avec|le|du)\s*([,.]|$)/g, '$2').trim();
}
/* pseudonymisation : par mot entier (« Paul » ne touche pas « Paulette »), sans tenir compte de la casse (« PAUL », « paul »),
   en une passe (un pseudonyme n'est jamais remplacé à son tour) ; le plus long gagne (« Jean-Paul » avant « Paul ») ;
   une forme écrite en capitales (« PAUL ») reçoit son pseudonyme en capitales, sauf si la table l’écrit déjà ainsi (« CHU »). Apostrophes droite et typographique équivalentes. */
const PSEUDO_W = '[\\p{L}\\p{M}\\p{N}_]';
const pseudoKey = s => String(s).normalize('NFC').toLocaleLowerCase('fr').replace(/’/g, "'");
function pseudoRegex(froms) {
  const lit = f => f.normalize('NFC').replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/['’]/g, "['’]");
  const wl = new RegExp('^' + PSEUDO_W, 'u'), wr = new RegExp(PSEUDO_W + '$', 'u');
  return new RegExp(froms.map(f => `${wl.test(f) ? `(?<!${PSEUDO_W})` : ''}${lit(f)}${wr.test(f) ? `(?!${PSEUDO_W})` : ''}`).join('|'), 'giu');
}
const PSEUDO_PRETES = new WeakMap();                                  // liste de paires → expression prête (une liste n'est pas modifiée après usage)
/* trace (facultatif) : reçoit chaque remplacement { at, len, to }, pour revenir d'une position du texte pseudonymisé au texte d'origine */
function pseudoApply(text, pairs, trace) {
  if (!text || typeof text !== 'string') return text;
  const noms = pairs.noms, D = noms ? nomsDans(text = text.normalize('NFC'), noms) : [];      // les autres écritures des mêmes personnes (identites.js)
  let c = PSEUDO_PRETES.get(pairs);
  if (!c) {
    const map = new Map();
    for (const { from, to, autre } of pairs) { const f = String(from || '').trim(); if (f && !map.has(pseudoKey(f))) map.set(pseudoKey(f), { f, to: String(to ?? ''), autre }); }
    PSEUDO_PRETES.set(pairs, c = { map, re: map.size ? pseudoRegex([...map.values()].map(x => x.f).sort((a, b) => b.length - a.length)) : null });
  }
  const { map, re } = c, E = []; text = text.normalize('NFC'); const caps = x => x.length > 1 && x === x.toLocaleUpperCase('fr') && x !== x.toLocaleLowerCase('fr');
  if (re) for (const { 0: m, index: at } of text.matchAll(re)) {
    const hit = map.get(pseudoKey(m)); if (!hit || (hit.autre && (m[0] !== m[0].toLocaleUpperCase('fr') || noms?.idx.get(nomPli(m))?.some(x => x.n === 1))) || nomOrdinaire(hit.f, m)) continue;      // autre source : « Rose » est un nom, « une robe rose » non
    E.push({ at, len: m.length, to: caps(m) && !caps(hit.f) ? hit.to.toLocaleUpperCase('fr') : hit.to });
  }
  for (const x of D) { const m = text.substr(x.at, x.len); if (caps(m) && x.to !== NOM_MASQUE && x.to !== PRENOM_MASQUE) x.to = x.to.toLocaleUpperCase('fr'); }
  // en une passe : le plus long l'emporte (« Bernard Kibouz » sur « Bernard »), à longueur égale ce que dit la table
  const L = []; for (const x of D.length ? [...E, ...D].sort((a, b) => a.at - b.at || b.len - a.len) : E) { const y = L.at(-1); if (!y || x.at >= y.at + y.len) L.push(x); else if (x.len > y.len) L[L.length - 1] = x; }
  let out = '', pos = 0; for (const x of L) { out += text.slice(pos, x.at) + x.to; pos = x.at + x.len; trace?.push(x); }
  return out + text.slice(pos);
}
/* paires d'une source : la table du projet, les pseudonymes des locuteurs ; pour une source pseudonymisée, aussi le nom de
   l'enquêté (attribut « Enquêté », « Nom »…) et le libellé du locuteur enquêté qui n'a pas de pseudonyme propre.
   Puis les personnes pseudonymisées des autres sources : un entretien peut en nommer un autre */
let VUE_CONF = null, LOT_CONF = null;                              // vue confidentielle en cours ; paires déjà calculées d'un traitement en lot
function pairesPropres(d) {
  const pairs = [];
  for (const [lab, s] of Object.entries(d?.speakers || {})) if (s.pseudonym) pairs.push({ from: lab, to: s.pseudonym, qui: 1 });
  if (d?.privacy === 'pseudo') {
    const alias = d.pseudonym || 'Enquêté anonyme';
    for (const a of P.attributes) if (isNameAttr(a) && d.attrs?.[a.id]) pairs.push({ from: String(d.attrs[a.id]), to: alias, qui: 1 });
    for (const [lab, s] of Object.entries(d.speakers || {})) if (!s.pseudonym && s.role === 'enquete') pairs.push({ from: lab, to: alias, qui: 1 });
  }
  return pairs;
}
/* un libellé qui dit un rôle et non un nom (« Enquêteur », « Voix 2 », « Q ») ne vaut que dans sa propre source */
const LAB_ROLE = /^((enquet|interview|locut|intervenant|participant|president|moderat|animat|chercheu|infirmi|direct|enseignant|professeur|instit|etudiant|medecin|docteur|patient|educat|eleve|secretaire|responsable|chef|cadre|salarie|employe|ouvrier|agricult|militant|benevole|avocat|juge|surveillant|detenu|temoin|assistant|psycholog|sociolog|journalist|commerc|artisan|retraite|habitant|usager|client|adherent|membre)[a-z]*|voix|speaker|questions?|reponses?|hommes?|femmes?|maire|elue?|depute|senateur|ministre|m\. le|mme la|pere|mere|fils|fille|frere|soeur|mari|epouse|epoux|conjointe?|grand-(pere|mere)|parents?|ami|amie|collegue|voisine?|notes?|journal|carnet|observations?|entretiens?|terrain|annexes?|archives?|reunion|focus group|groupe|resume|synthese|transcriptions?|enregistrements?|audio|document|introduction|conclusion|essai|test)(?![a-z])/;
const labNom = l => { const n = norm(l).trim(); return n.length > 2 && !(LAB_ROLE.test(n) && !/\s\p{Lu}/u.test(String(l).trim())); };      // « Directeur » est un rôle, « Directeur Quibouze » un nom
/* personnes et sources à masquer partout ; stricte : seulement celles que le chercheur a marquées (pseudonymisées, « ne jamais citer ») */
function pairesProjet(sauf, stricte) {
  const pairs = [];
  for (const d of P.documents) {
    if (d === sauf || (sauf && d.id === sauf.id)) continue;
    const cache = d.privacy === 'pseudo' || d.privacy === 'nocite'; if (stricte && !cache) continue;
    if (d.privacy === 'nocite') {
      for (const a of P.attributes) if (isNameAttr(a) && labNom(d.attrs?.[a.id] || '')) pairs.push({ from: String(d.attrs[a.id]), to: '[personne non citable]', alias: 1, qui: 1 });
      for (const [lab, s] of Object.entries(d.speakers || {})) if ((s.role === 'enquete' || s.pseudonym) && labNom(lab)) pairs.push({ from: lab, to: '[personne non citable]', alias: 1, qui: 1 });
    } else for (const p of pairesPropres(d)) if (labNom(p.from)) pairs.push(p);
    if (cache && labNom(d.name || '')) pairs.push({ from: d.name, to: d.privacy === 'nocite' ? '[source non citable]' : d.pseudonym || 'source pseudonymisée', alias: 1 });
  }
  return pairs;
}
function pseudoPairs(d) {
  if (d?._pairs) return d._pairs;
  if (LOT_CONF?.has(d)) return LOT_CONF.get(d);
  const propres = [...(P.settings.pseudoTable || []), ...pairesPropres(d)], miens = new Set(propres.map(p => p.to));
  // un pseudonyme partagé avec une autre source ne sert, au retour, qu'à la personne de celle-ci
  const L = nomPaires([...propres, ...pairesProjet(d).map(p => ({ ...p, autre: 1, ...(miens.has(p.to) ? { alias: 1 } : {}) }))], d);
  LOT_CONF?.set(d, L); return L;
}
/* traitement en lot : les paires d'une source ne sont calculées qu'une fois. fn est synchrone et ne modifie pas le projet */
function enLot(fn) { if (LOT_CONF) return fn(); LOT_CONF = new Map(); try { return fn(); } finally { LOT_CONF = null; } }
/* un nom corrigé partout (noms.js) reste pseudonymisé sous toutes ses orthographes, dans un sens comme dans l'autre.
   alias : une mauvaise écriture, qui ne sert qu'à masquer (jamais à revenir du pseudonyme au nom) */
const nomRe = formes => new RegExp(pseudoRegex([...formes].sort((a, b) => b.length - a.length)).source, 'gu');
function nomPaires(pairs, d) {
  const out = [], vu = new Set(pairs.map(p => pseudoKey(String(p.from || '').trim()))), plus = (from, to, alias, autre, qui) => { const k = pseudoKey(from); if (vu.has(k)) return; vu.add(k); out.push({ from, to, ...(alias ? { alias: 1 } : {}), ...(autre ? { autre: 1 } : {}), ...(qui ? { qui: 1 } : {}) }); };
  for (const p of pairs) {
    let faux = false; const f = String(p.from || '');
    if (f.trim()) for (const r of P.noms || []) {
      const L = [r.vers, ...r.formes], x = L.find(y => nomRe([y]).test(f)); if (!x) continue;
      for (const y of L) if (y !== x) plus(f.replace(nomRe([x]), () => y), p.to, y !== r.vers, p.autre, p.qui);
      if (x !== r.vers) faux = true;
    }
    out.push(faux ? { ...p, alias: 1 } : p);
  }
  out.noms = nomsDe(out, d); return out;
}
function pseudonymize(text, d) { return VUE_CONF && !d ? text : pseudoApply(text, pseudoPairs(d)); }
/* un passage se met en forme par morceaux (italique, gras) : une coupure tombée au milieu d'un nom à masquer est repoussée après lui */
function coupesNoms(d, s, e, coupes, pseudo) {
  const L = [...coupes].sort((x, y) => x - y); if (!pseudo || L.length < 3) return L;
  const brut = d.text.slice(s, e), noms = []; if (brut === brut.normalize('NFC')) pseudoApply(brut, pseudoPairs(d), noms);
  return [...new Set(L.map(c => { const n = noms.find(n => c > s + n.at && c < s + n.at + n.len); return n ? s + n.at + n.len : c; }))].sort((x, y) => x - y);
}
/* nom d'un locuteur tel qu'il peut sortir */
function speakerOut(d, lab, pseudo) { if (!lab || !pseudo) return lab || ''; return d.speakers?.[lab]?.pseudonym || pseudonymize(lab, d); }
function attrValue(doc, attrId) {
  const a = P.attributes.find(x => x.id === attrId); const v = doc.attrs?.[attrId] || '';
  if (a?.type === 'date' && v) return v.slice(0, 4);
  return v;
}

/* ---------- journal ---------- */
function log(text, kind = 'auto') { if (!P) return; P.journal.push({ t: Date.now(), kind, text }); }

/* ---------- annulation ---------- */
const UNDO_KEYS = ['codes', 'refs', 'caseLinks', 'restricted', 'cases', 'memos', 'folders', 'xlinks', 'xends', 'noms'];
const UNDO_DOC_KEYS = ['text', 'marks', 'ptypes', 'speakers', 'edited', 'pageStarts', 'noSpeakers', 'caseIds', 'spkIgnore', 'transcript', 'temps', 'mots', 'douteux', 'props', 'media', 'parties', 'attrs', 'memo', 'privacy', 'pseudonym', 'aiExclude'];
const UNDO_BUDGET = 25e6;   // ~25 millions de caractères au total pour l'historique d'annulation
/* un instantané = l'état des collections + le texte des sources modifiées (édition du texte) ; « liste » : aussi la liste des
   sources, pour une action qui en retire (les sources retirées restent en mémoire telles quelles) */
function undoSnap(docIds, liste) {
  const o = {}; for (const k of UNDO_KEYS) o[k] = P[k];
  const snap = { s: JSON.stringify(o), docs: null, liste: liste ? [...P.documents] : null };
  if (docIds?.length) { snap.docs = {}; for (const id of docIds) { const d = docById(id); if (d) { const x = {}; for (const k of UNDO_DOC_KEYS) x[k] = d[k]; snap.docs[id] = JSON.stringify(x); } } }
  snap.size = snap.s.length + (snap.docs ? Object.values(snap.docs).reduce((a, x) => a + x.length, 0) : 0);
  return snap;
}
function restoreSnap(snap) {
  Object.assign(P, JSON.parse(snap.s)); if (snap.liste) P.documents = [...snap.liste];
  if (snap.docs) for (const [id, js] of Object.entries(snap.docs)) { const d = docById(id); if (!d) continue; const x = JSON.parse(js); for (const k of UNDO_DOC_KEYS) { if (x[k] === undefined) delete d[k]; else d[k] = x[k]; } resetDocCaches(d); }
}
function pushUndo(docIds, liste) {
  undoStack.push(undoSnap(docIds, liste)); redoStack = [];
  let total = undoStack.reduce((a, x) => a + x.size, 0);
  while (undoStack.length > 1 && (undoStack.length > 80 || total > UNDO_BUDGET)) total -= undoStack.shift().size;
}
function undo() {
  const s = undoStack.pop(); if (!s) { toast('Rien à annuler'); return; }
  redoStack.push(undoSnap(s.docs ? Object.keys(s.docs) : null, s.liste));
  restoreSnap(s);
  if (UI.codeId && !codeById(UI.codeId)) UI.codeId = null;
  if (UI.insp?.type === 'code' && !codeById(UI.insp.id)) UI.insp = null;
  log('Annulation de la dernière action'); touch(); renderAll(); toast('Action annulée', '', 3600, { label: 'Rétablir', run: () => redo() });
}
function redo() {
  const s = redoStack.pop(); if (!s) { toast('Rien à rétablir'); return; }
  undoStack.push(undoSnap(s.docs ? Object.keys(s.docs) : null, s.liste)); restoreSnap(s); if (UI.docId && !docById(UI.docId)) UI.docId = null; if (UI.insp?.type === 'doc' && !docById(UI.insp.id)) UI.insp = null;
  if (UI.insp?.type === 'code' && !codeById(UI.insp.id)) UI.insp = null;
  touch(); renderAll(); toast('Action rétablie');
}

/* ---------- IndexedDB ---------- */
let _db = null;
function idb() {
  if (_db) return Promise.resolve(_db);
  return new Promise((res, rej) => {
    const r = indexedDB.open('glose', 2);
    r.onupgradeneeded = () => { const db = r.result; if (!db.objectStoreNames.contains('kv')) db.createObjectStore('kv'); if (!db.objectStoreNames.contains('blobs')) db.createObjectStore('blobs'); };
    r.onsuccess = () => { _db = r.result; res(_db); }; r.onerror = () => rej(r.error);
  });
}
async function idbOp(store, mode, fn) { const db = await idb(); return new Promise((res, rej) => { const t = db.transaction(store, mode); const q = fn(t.objectStore(store)); t.oncomplete = () => res(q?.result); t.onerror = () => rej(t.error); t.onabort = () => rej(t.error); }); }
const idbGet = (k, s = 'kv') => idbOp(s, 'readonly', st => st.get(k)).catch(() => null);
const idbSet = (k, v, s = 'kv') => idbOp(s, 'readwrite', st => st.put(v, k));
const idbDel = (k, s = 'kv') => idbOp(s, 'readwrite', st => st.delete(k)).catch(() => null);
const idbKeys = (s = 'kv') => idbOp(s, 'readonly', st => st.getAllKeys()).catch(() => []);

/* ---------- enregistrement fiable ---------- */
const SAVE = { saving: false, dirty: false, fileMod: 0, lastBackup: 0, lastOk: 0, release: null, failures: 0, lastMirror: 0 };
/* Rien ne s'affiche quand tout va bien : le G rouge n'apparaît que si l'enregistrement a échoué (err) ou n'est toujours pas fait
   dix secondes après une modification (tard). Un enregistrement ordinaire prend environ une seconde. */
const TARD = { t: 0, on: false, delai: 10000 };
function setStatus(txt, cls = '') {
  const s = $('#status'); if (!s) return;
  if (cls !== 'pending') { clearTimeout(TARD.t); TARD.t = 0; TARD.on = false; }
  else if (!TARD.t) TARD.t = setTimeout(() => { TARD.on = true; setStatus('Modifications pas encore enregistrées', 'pending'); }, TARD.delai);
  if (cls === 'pending' && (TARD.on || SAVE.failures)) { cls = 'pending tard'; txt = 'Modifications pas encore enregistrées'; }
  const [short, long] = String(txt).split(' — '); const [mot, ...reste] = short.split(' · '); (s.querySelector?.('.st-w') || s).innerHTML = `<span class="st-m">${esc(mot)}</span>${reste.length ? `<span class="st-t"> · ${esc(reste.join(' · '))}</span>` : ''}`; s.className = cls; s.title = long ? txt : `${txt}. Cliquer pour voir les sauvegardes`;
}
/* petit bus d'événements : 'change' (projet modifié), 'open', 'close' */
const EVT = {}; function on(ev, fn) { (EVT[ev] ||= []).push(fn); }
function emit(ev, ...a) { for (const fn of EVT[ev] || []) { try { fn(...a); } catch (e) { console.error(ev, e); } } }
function touch() {
  if (!P) return; SAVE.dirty = true; P.modified = Date.now(); emit('change');
  if (FS.mode === 'demo') { setStatus('Démonstration — rien n’est enregistré'); return; }
  if (typeof NATIVE !== 'undefined' && NATIVE) NATIVE.setDirty(true);
  setStatus('Enregistrement…', 'pending'); saveSoon();
}
const saveSoon = debounce(() => save(), 900);
/* Sérialisation : le texte des sources (l'essentiel du volume) est mis en forme une fois et réutilisé tant qu'il ne
   change pas ; seul le reste du projet est réécrit à chaque enregistrement. Même chose pour l'heure des mots (d.mots), aussi
   longue que le texte. Les octets de ces deux morceaux sont gardés, pas leur chaîne : c'est leur conversion qui figeait la fenêtre. */
const SER_REP = (k, v) => k.startsWith('_') ? undefined : v;
const TXT_JSON = new Map(), UTF8 = new TextEncoder();
function serializeBytes() {
  const { documents, ...rest } = P, L = documents || [], out = []; let txt = '';
  const pose = b => { if (txt) { out.push(UTF8.encode(txt)); txt = ''; } out.push(b); };
  const head = JSON.stringify(rest, SER_REP); txt = (head === '{}' ? '{' : head.slice(0, -1) + ',') + '"documents":[';
  L.forEach((d, i) => {
    let c = TXT_JSON.get(d.id); if (!c) TXT_JSON.set(d.id, c = {});
    if (!c.octets || c.text !== d.text) { c.text = d.text; c.octets = UTF8.encode(JSON.stringify(d.text ?? '')); }
    const { text, ...meta } = d;
    txt += (i ? ',' : '') + '{"text":'; pose(c.octets);
    if (typeof d.mots === 'string') {
      if (!c.heures || c.mots !== d.mots) { c.mots = d.mots; c.heures = UTF8.encode(JSON.stringify(d.mots)); }
      delete meta.mots; txt += ',"mots":'; pose(c.heures);
    } else { delete c.mots; delete c.heures; }
    const m = JSON.stringify(meta, SER_REP); txt += m === '{}' ? '}' : ',' + m.slice(1);
  });
  if (TXT_JSON.size > L.length * 2 + 50) { const ids = new Set(L.map(d => d.id)); for (const k of TXT_JSON.keys()) if (!ids.has(k)) TXT_JSON.delete(k); }
  txt += ']}'; pose(new Uint8Array(0));
  const all = new Uint8Array(out.reduce((n, b) => n + b.length, 0)); let o = 0; for (const b of out) { all.set(b, o); o += b.length; } return all;
}
function serialize() { return new TextDecoder().decode(serializeBytes()); }
async function writeFile(dir, name, data) {
  const fh = await dir.getFileHandle(name, { create: true });
  const w = await fh.createWritable(); await w.write(data); await w.close();   // écriture atomique (fichier temporaire puis remplacement)
  return fh;
}
/* Copie de secours (IndexedDB), gardée au cas où le disque n'a pas suivi. Elle est rangée par projet ET par dossier : dupliquer
   un dossier duplique aussi l'identifiant du projet, et la copie de secours de l'un ne doit pas être prise pour celle de l'autre.
   « ecrit: » retient ce qui est bien arrivé sur le disque. Jusqu'à la 4.2.5, la clé était « mirror:<projet> », sans dossier. */
const mirLieu = dir => typeof dir === 'string' ? dir : dir?.path || dir?.name || '';
const mirNorm = p => { let s = String(p || '').normalize('NFC').replace(/\\/g, '/').replace(/\/+$/, ''); return NATIVE && NATIVE.platform !== 'linux' ? s.toLowerCase() : s; };
const mirCle = (id, dir) => 'mirror:' + id + (dir ? ':' + mirNorm(mirLieu(dir)) : '');
const mirEcrit = cle => cle.replace(/^mirror:/, 'ecrit:');
async function mirOublier(id, dir) { for (const c of new Set([mirCle(id), mirCle(id, dir)])) { await idbDel(c); await idbDel(mirEcrit(c)); } }
/* le même projet existe-t-il encore dans un autre dossier (dossier dupliqué) ? Ce qui est rangé par projet sert alors toujours */
async function mirAilleurs(id, dir) {
  if (!NATIVE) return false; const ici = mirCle(id, dir);
  for (const k of await idbKeys()) if (typeof k === 'string' && k !== ici && k.startsWith(mirCle(id) + ':')) { const x = await idbGet(k); if (x?.dossier && await NATIVE.stat(pjoin(x.dossier, PROJECT_FILE)).catch(() => null)) return true; }
  return false;
}
/* copie de secours plus récente que le projet qu'on ouvre : { mir, cle, origine }, ou null.
   origine : 'ici' (ce dossier), 'deplace' (un dossier qui n'existe plus, dont le dernier travail n'avait pas pu être enregistré),
   'inconnue' (version 4.2.5 ou antérieure). Celle d'un autre dossier toujours en place n'est jamais proposée. */
async function mirChercher(o, dir) {
  const neuf = m => m && m.modified > (o.modified || 0) + 1000, ici = mirCle(o.id, dir), m = await idbGet(ici);
  if (neuf(m)) return { mir: m, cle: ici, origine: 'ici' };
  const vus = [];
  for (const k of await idbKeys()) {
    if (typeof k !== 'string' || k === ici || !(k === mirCle(o.id) || k.startsWith(mirCle(o.id) + ':'))) continue;
    const x = await idbGet(k); if (!x) continue;
    if (k === mirCle(o.id)) { if (neuf(x)) vus.push({ mir: x, cle: k, origine: 'inconnue' }); else await idbDel(k); continue; }
    if (NATIVE && await NATIVE.stat(pjoin(x.dossier, PROJECT_FILE)).catch(() => null)) continue;
    if ((await idbGet(mirEcrit(k)) || 0) >= x.modified) continue;   // tout était sur le disque : le dossier déplacé le contient déjà
    if (neuf(x)) vus.push({ mir: x, cle: k, origine: 'deplace' });
  }
  return vus.sort((a, b) => b.mir.modified - a.mir.modified)[0] || null;
}
async function save(force) {
  if (!P || FS.mode === 'demo') return true;
  if (SAVE.saving) {
    if (!force) { saveSoon(); return false; }
    // on ferme ou on change de projet pendant un enregistrement automatique : attendre sa fin, puis écrire ce qui a changé depuis
    const Pj = P; while (SAVE.saving) await new Promise(r => setTimeout(r, 40));
    if (P !== Pj) return true;
  }
  if (!SAVE.dirty && !force) return true;
  SAVE.saving = true; SAVE.dirty = false; const Pj = P, lieu = FS.mode === 'fs' ? FS.dir : null, mk = mirCle(Pj.id, lieu); let mir = false;
  const modif = Pj.modified, bytes = serializeBytes(), size = bytes.length; let chaine = null; const data = () => chaine ??= new TextDecoder().decode(bytes);   // la chaîne ne sert qu'au miroir et au stockage du navigateur
  try {
    // 1. miroir de secours dans le navigateur (avant toute écriture disque)
    // dans l'application, l'écriture disque est atomique et vérifiée : le miroir n'est rafraîchi que toutes les 2 minutes (et en cas d'échec)
    const native = typeof NATIVE !== 'undefined' && NATIVE && FS.mode === 'fs';
    if (!native || Date.now() - SAVE.lastMirror > 120000) { mir = true; await idbSet(mk, { modified: modif, name: Pj.name, dossier: mirLieu(lieu), data: data() }).catch(e => console.warn('miroir', e)); SAVE.lastMirror = Date.now(); }
    if (FS.mode === 'fs' && FS.dir) {
      const fh = await FS.dir.getFileHandle(PROJECT_FILE, { create: true });
      // 2. modification externe ? (synchronisation cloud, autre ordinateur…)
      const cur = fh.stat ? await fh.stat() : await fh.getFile();
      if (SAVE.fileMod && cur && cur.size && cur.lastModified > SAVE.fileMod + 1500) {
        await backup('version-externe', await (await fh.getFile()).text());
        toast('Le fichier du projet a été modifié par un autre programme. Sa version a été mise de côté dans les sauvegardes ; la vôtre est enregistrée.', 'err', 9000);
        log('Modification externe du fichier projet détectée : version mise de côté dans les sauvegardes.');
      }
      // 3. écriture atomique puis relecture de contrôle
      const w = await fh.createWritable(); await w.write(bytes); await w.close();
      const back = fh.stat ? await fh.stat() : await fh.getFile();
      if (!back || back.size !== size) throw new Error(`vérification échouée (${back.size} octets écrits au lieu de ${size})`);
      SAVE.fileMod = back.lastModified; if (mir) await idbSet(mirEcrit(mk), modif).catch(() => { });
      if (Date.now() - SAVE.lastBackup > (Pj.settings.backupMin || 15) * 60000) await backup('auto', bytes);
    } else {
      await idbSet('project', data());
      const chk = await idbGet('project'); if (!chk || chk.length !== data().length) throw new Error('vérification du stockage navigateur échouée');
      if (Date.now() - SAVE.lastBackup > (Pj.settings.backupMin || 15) * 60000) await backup('auto', data());
    }
    SAVE.lastOk = Date.now(); SAVE.failures = 0; if (NATIVE && !SAVE.dirty) NATIVE.setDirty(false);
    setStatus('Enregistré · ' + new Date().toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }), 'ok');
    return true;
  } catch (e) {
    console.error(e); SAVE.dirty = true; SAVE.failures++;
    idbSet(mk, { modified: modif, name: Pj.name, dossier: mirLieu(lieu), data: data() }).catch(() => { }); SAVE.lastMirror = Date.now();
    setStatus('Non enregistré — cliquer ici', 'err');
    toast('Enregistrement impossible : ' + e.message + '. Une copie de secours est gardée dans le navigateur ; téléchargez une sauvegarde par précaution.', 'err', 10000);
    if (SAVE.failures < 4) setTimeout(() => save(), 4000 * SAVE.failures);
    return false;
  } finally { SAVE.saving = false; if (SAVE.dirty && SAVE.failures === 0) saveSoon(); }
}
/* rotation des sauvegardes horodatées. Les sauvegardes courantes (« auto », « ouverture ») s'espacent avec le temps :
   les 12 plus récentes, une par heure sur le dernier jour, une par jour sur 30 jours, une par semaine sur 6 mois, une par mois au-delà.
   Celles prises avant une opération risquée (« avant-… », « version-externe », « manuelle »…) sont gardées à part :
   les 10 dernières de chaque sorte. Les jalons (« jalon-… ») ne sont jamais effacés, ni les fichiers au nom inconnu. */
const BK_RE = /^projet-(\d{4})-(\d\d)-(\d\d)_(\d\d)h(\d\d)m(\d\d)s-(.+)\.json$/;
const BK_ROUTINE = new Set(['auto', 'ouverture']);
function bkKeep(names, now = Date.now()) {
  const keep = new Set(), routine = [], tagged = new Map(), DAY = 864e5;
  for (const n of names) {
    const m = BK_RE.exec(n); if (!m) { keep.add(n); continue; }
    const t = new Date(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], +m[6]).getTime(), label = m[7];
    if (label.startsWith('jalon-')) keep.add(n);
    else if (BK_ROUTINE.has(label)) routine.push({ n, t });
    else { if (!tagged.has(label)) tagged.set(label, []); tagged.get(label).push({ n, t }); }
  }
  for (const l of tagged.values()) l.sort((a, b) => b.t - a.t).slice(0, 10).forEach(x => keep.add(x.n));
  routine.sort((a, b) => b.t - a.t);
  const seen = new Set(); let recent = 0;
  for (const { n, t } of routine) {
    const age = now - t, d = new Date(t);
    if (age < DAY && recent++ < 12) { keep.add(n); continue; }
    const bucket = age < DAY ? 'h' + Math.floor(t / 36e5) : age < 30 * DAY ? 'j' + d.getFullYear() + '-' + d.getMonth() + '-' + d.getDate()
      : age < 182 * DAY ? 's' + Math.floor((t - d.getTimezoneOffset() * 6e4 + 3 * DAY) / (7 * DAY))
      : 'm' + d.getFullYear() + '-' + d.getMonth();
    if (!seen.has(bucket)) { seen.add(bucket); keep.add(n); }   // la plus récente de chaque heure, jour, semaine ou mois
  }
  return keep;
}
const bkLabel = n => { const m = BK_RE.exec(n); return m ? m[7] : ''; };
async function backup(label, data) {
  if (FS.mode === 'demo') return;
  data = data || (P && serialize()); if (!data) return;
  const name = `projet-${stamp()}-${label}.json`;
  try {
    if (FS.mode === 'fs' && FS.dir) {
      const bd = await FS.dir.getDirectoryHandle(BACKUP_DIR, { create: true });
      await writeFile(bd, name, data);
      const names = []; for await (const [n, h] of bd.entries()) if (h.kind === 'file' && n.endsWith('.json')) names.push(n);
      const keep = bkKeep(names);
      for (const n of names) if (!keep.has(n)) await bd.removeEntry(n);
    } else {
      const pid = P?.id || 'x';
      await idbSet('bk:' + pid + ':' + name, data);
      const ks = (await idbKeys()).filter(k => String(k).startsWith('bk:' + pid + ':') && !/-jalon-/.test(String(k))).sort();
      while (ks.length > 15) await idbDel(ks.shift());
    }
    SAVE.lastBackup = Date.now(); return true;
  } catch (e) { console.warn('sauvegarde', e); toast('Sauvegarde horodatée impossible : ' + e.message, 'err'); }
}
async function listBackups() {
  const out = [];
  if (FS.mode === 'fs' && FS.dir) {
    try { const bd = await FS.dir.getDirectoryHandle(BACKUP_DIR); for await (const [n, h] of bd.entries()) if (h.kind === 'file' && n.endsWith('.json')) {
      // taille et date seulement : lire chaque fichier retéléchargerait toutes les sauvegardes laissées en ligne par iCloud. Le contenu n'est lu que pour restaurer
      const f = await (h.stat ? h.stat() : h.getFile()).catch(() => null); out.push({ name: n, size: f?.size || 0, date: f?.lastModified || 0, get: async () => (await h.getFile()).text() });
    } } catch { }
  } else if (P) {
    for (const k of await idbKeys()) if (String(k).startsWith('bk:' + P.id + ':')) { const n = String(k).split(':').slice(2).join(':'); out.push({ name: n, size: 0, date: 0, get: () => idbGet(k) }); }
  }
  return out.sort((a, b) => b.name.localeCompare(a.name));
}
async function acquireLock(key) {
  if (!navigator.locks) return true;
  return new Promise(res => {
    navigator.locks.request('glose:' + key, { ifAvailable: true }, lock => {
      if (!lock) { res(false); return; }
      res(true); return new Promise(r => { SAVE.release = r; });
    });
  });
}
function releaseLock() { if (SAVE.release) { SAVE.release(); SAVE.release = null; } }
function downloadBlob(blob, name) {
  if (typeof NATIVE !== 'undefined' && NATIVE) { const ext = name.split('.').pop(); return saveBlob(blob, name, ext.toUpperCase(), { 'application/octet-stream': ['.' + ext] }); }
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name;
  document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1500);
}
async function saveBlob(blob, name, desc, accept) {
  if (window.showSaveFilePicker) {
    try {
      const h = await showSaveFilePicker({ suggestedName: name, types: [{ description: desc, accept }] });
      const w = await h.createWritable(); await w.write(blob); await w.close(); toast('Fichier enregistré : ' + h.name); return;
    } catch (e) {
      if (e.name === 'AbortError') return;
      if (typeof NATIVE !== 'undefined' && NATIVE) { toast('Enregistrement du fichier impossible : ' + e.message, 'err', 8000); return; }
    }
  }
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name;
  document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1500);
}
const safeName = s => String(s).replace(/[\\/:*?"<>|]+/g, '-').slice(0, 120);

/* ---------- extraction de texte ---------- */
function cleanLines(t) { return t.replace(/\r\n?/g, '\n').split('\n').map(l => l.replace(/\s+/g, ' ').trim()).filter(Boolean).join('\n'); }
async function extractText(file) {
  const ext = file.name.split('.').pop().toLowerCase();
  if (ext === 'docx') return docxExtract(await file.arrayBuffer());
  if (ext === 'md') return mdExtract(await file.text());
  if (ext === 'txt') return txtExtract(await file.text());
  if (['srt', 'vtt', 'json', 'tsv'].includes(ext)) return transcriptExtract(await file.text(), ext);
  if (ext === 'pdf') return extractPdf(file);
  throw new Error('format non pris en charge (.' + ext + ')');
}
async function docxExtract(buf) {
  const r = await mammoth.convertToHtml({ arrayBuffer: buf });
  const root = new DOMParser().parseFromString('<div id="r">' + r.value + '</div>', 'text/html').getElementById('r');
  const paras = [], marks = [], ptypes = {}; let off = 0;
  let cur = null;
  const begin = type => { cur = { text: '', marks: [], type }; };
  const end = () => {
    if (!cur) return; const raw = cur.text; const t = raw.replace(/\s+$/, '');
    if (t.trim()) {
      const lead = t.length - t.replace(/^\s+/, '').length; const tt = t.slice(lead);
      for (const m of cur.marks) { const s = Math.max(0, m.s - lead), e = Math.min(tt.length, m.e - lead); if (e > s) marks.push({ s: off + s, e: off + e, t: m.t }); }
      if (cur.type) ptypes[paras.length] = cur.type;
      paras.push(tt); off += tt.length + 1;
    }
    cur = null;
  };
  const inline = (node, fmt) => {
    for (const n of node.childNodes) {
      if (n.nodeType === 3) {
        let s = n.textContent.replace(/[\s​]+/g, m => / /.test(m) && m.length === 1 ? ' ' : ' ');
        if (!cur.text || /\s$/.test(cur.text)) s = s.replace(/^ /, '');
        if (!s) continue; const a = cur.text.length; cur.text += s;
        for (const t of fmt) cur.marks.push({ s: a, e: cur.text.length, t });
      } else if (n.nodeType === 1) {
        const tag = n.tagName;
        if (tag === 'BR') { if (!/\s$/.test(cur.text)) cur.text += ' '; continue; }
        if (tag === 'A' && /^#(footnote|endnote)-ref/.test(n.getAttribute('href') || '')) continue;
        const f = [...fmt];
        if (tag === 'STRONG' || tag === 'B') f.push('b');
        if (tag === 'EM' || tag === 'I') f.push('i');
        if (tag === 'U') f.push('u');
        if (tag === 'SUP') f.push('sup');
        if (tag === 'S' || tag === 'DEL') f.push('s');
        inline(n, f);
      }
    }
  };
  const block = (el, ctx = {}) => {
    for (const n of el.childNodes) {
      if (n.nodeType === 3) { if (n.textContent.trim()) { if (!cur) begin(ctx.type || ''); inline({ childNodes: [n] }, []); } continue; }
      if (n.nodeType !== 1) continue;
      const tag = n.tagName;
      if (/^H[1-6]$/.test(tag)) { end(); begin('h' + Math.min(3, +tag[1])); inline(n, []); end(); }
      else if (tag === 'P') { end(); begin(ctx.type || ''); if (ctx.prefix) { cur.text += ctx.prefix; ctx.prefix = ''; } inline(n, []); end(); }
      else if (tag === 'UL' || tag === 'OL') { end(); let k = 0; for (const li of n.children) { k++; const id = li.id || ''; const fn = /^(footnote|endnote)-(\d+)/.exec(id); const c2 = fn ? { type: 'fn', prefix: `[${fn[2]}] ` } : { type: 'li', prefix: tag === 'OL' ? `${k}. ` : '• ' }; if ([...li.children].some(x => /^(P|UL|OL|TABLE|H\d)$/.test(x.tagName))) block(li, c2); else { begin(c2.type); cur.text += c2.prefix; inline(li, []); end(); } } }
      else if (tag === 'TABLE') { end(); for (const tr of n.querySelectorAll('tr')) { begin('tr'); [...tr.children].forEach((td, i) => { if (i) cur.text += ' | '; inline(td, []); }); end(); } }
      else if (tag === 'BLOCKQUOTE' || tag === 'DIV') { end(); block(n, ctx); }
      else { if (!cur) begin(ctx.type || ''); inline({ childNodes: [n] }, []); }
    }
    end();
  };
  block(root);
  return { kind: 'docx', text: paras.join('\n'), marks, ptypes, warn: r.messages?.some(m => m.type === 'error') ? 'certains éléments du fichier Word n’ont pas pu être lus' : '' };
}
function mdExtract(src) {
  src = src.replace(/\r\n?/g, '\n').replace(/^---\n[\s\S]*?\n---\n/, '');
  const paras = [], marks = [], ptypes = {}; let off = 0, inCode = false;
  for (let line of src.split('\n')) {
    if (/^```/.test(line)) { inCode = !inCode; continue; }
    line = line.trim(); if (!line) continue;
    let type = '';
    const h = line.match(/^(#{1,6})\s+(.*)$/); if (h) { type = 'h' + Math.min(3, h[1].length); line = h[2]; }
    else if (/^>\s?/.test(line)) { line = line.replace(/^>\s?/, ''); type = 'q'; }
    else if (/^[-*+]\s+/.test(line)) { line = '• ' + line.replace(/^[-*+]\s+/, ''); type = 'li'; }
    line = line.replace(/!\[\[[^\]]*\]\]/g, '').replace(/\[\[([^\]|]+)\|([^\]]+)\]\]/g, '$2').replace(/\[\[([^\]]+)\]\]/g, '$1').replace(/\[([^\]]+)\]\([^)]+\)/g, '$1');
    let out = '', m; const re = /(\*\*|__)(.+?)\1|(\*|_)(.+?)\3|`([^`]+)`|==(.+?)==/g; let last = 0;
    while ((m = re.exec(line))) {
      out += line.slice(last, m.index); const a = out.length;
      const inner = m[2] ?? m[4] ?? m[5] ?? m[6]; out += inner;
      marks.push({ s: off + a, e: off + out.length, t: m[2] ? 'b' : m[4] ? 'i' : m[5] ? 'code' : 'mark' });
      last = m.index + m[0].length;
    }
    out += line.slice(last);
    if (!out.trim()) continue;
    if (type) ptypes[paras.length] = type;
    paras.push(out); off += out.length + 1;
  }
  return { kind: 'md', text: paras.join('\n'), marks, ptypes };
}
async function extractPdf(file) {
  // isEvalSupported:false : pdf.js 3.x ne compile alors aucune police en code (parade à la faille CVE-2024-4367)
  const pdf = await pdfjsLib.getDocument({ data: new Uint8Array(await file.arrayBuffer()), isEvalSupported: false }).promise;
  const outParas = [], pageStarts = []; let off = 0;
  for (let i = 1; i <= pdf.numPages; i++) {
    const page = await pdf.getPage(i); const tc = await page.getTextContent();
    const lines = []; let cur = '', y0 = null;
    for (const it of tc.items) {
      if (cur === '' && it.transform) y0 = it.transform[5];
      cur += it.str;
      if (it.hasEOL) { lines.push({ t: cur, y: y0 }); cur = ''; }
    }
    if (cur) lines.push({ t: cur, y: y0 });
    const gaps = []; for (let k = 1; k < lines.length; k++) { const g = Math.abs(lines[k - 1].y - lines[k].y); if (lines[k].t.trim() && lines[k - 1].t.trim() && g > 0) gaps.push(g); }
    gaps.sort((a, b) => a - b); const lh = gaps.length ? gaps[Math.floor(gaps.length / 2)] : 0;
    const ps = []; let p = '';
    const flush = () => { if (p.trim()) ps.push(p.replace(/\s+/g, ' ').trim()); p = ''; };
    lines.forEach((ln, k) => {
      const line = ln.t.trim();
      if (!line) { flush(); return; }
      const bigGap = k > 0 && lh && Math.abs(lines[k - 1].y - ln.y) > lh * 1.35;
      if (!p) p = line;
      else if (bigGap) { flush(); p = line; }
      else if (/[A-Za-zÀ-ÿ]-$/.test(p) && /^[a-zà-ÿ]/.test(line)) p = p.slice(0, -1) + line;
      else if (/[.!?:»"…)]$/.test(p) && /^(M\.|MM\.|Mme |Art|[«—–•\d])/.test(line)) { flush(); p = line; }
      else p += ' ' + line;
    });
    flush();
    pageStarts.push(off);
    if (!ps.length) ps.push(`[page ${i} sans texte]`);
    for (const x of ps) { outParas.push(x); off += x.length + 1; }
  }
  const text = outParas.join('\n');
  const empty = outParas.every(x => /^\[page \d+ sans texte\]$/.test(x));
  return { kind: 'pdf', text, pageStarts, marks: [], ptypes: {}, empty, warn: empty && !NATIVE ? 'ce PDF ne contient pas de texte (scan) : une reconnaissance de caractères (OCR) préalable est nécessaire — elle est intégrée à l’application Glose' : '' };
}
/* reconnaissance de texte (application Mac) : rendu de chaque page puis OCR local */
async function ocrPdf(file, progress) {
  const pdf = await pdfjsLib.getDocument({ data: new Uint8Array(await file.arrayBuffer()), isEvalSupported: false }).promise;
  const outParas = [], pageStarts = []; let off = 0, conf = 0;
  for (let i = 1; i <= pdf.numPages; i++) {
    progress?.(`Reconnaissance de texte : page ${i} / ${pdf.numPages}…`);
    const page = await pdf.getPage(i); const vp = page.getViewport({ scale: 2.2 });
    const cv = document.createElement('canvas'); cv.width = vp.width; cv.height = vp.height;
    await page.render({ canvasContext: cv.getContext('2d'), viewport: vp }).promise;
    const r = await NATIVE.ocrImage(cv.toDataURL('image/png'), P.settings.ocrLang || 'fra'); conf += r.confidence || 0;
    const ps = r.text.replace(/\r/g, '').split(/\n\s*\n/).map(b => b.split('\n').map(l => l.trim()).filter(Boolean).reduce((acc, l) => /[A-Za-zÀ-ÿ]-$/.test(acc) && /^[a-zà-ÿ]/.test(l) ? acc.slice(0, -1) + l : (acc ? acc + ' ' + l : l), '')).filter(x => x.trim());
    pageStarts.push(off);
    if (!ps.length) ps.push(`[page ${i} illisible]`);
    for (const x of ps) { outParas.push(x); off += x.length + 1; }
  }
  return { kind: 'pdf', text: outParas.join('\n'), pageStarts, marks: [], ptypes: {}, ocr: true, confidence: Math.round(conf / Math.max(1, pdf.numPages)) };
}
function guessType(name, kind) {
  const n = name.toLowerCase(); const opts = P.attributes.find(a => a.id === 'a_type')?.options || [];
  const pick = w => opts.find(o => norm(o).startsWith(w)) || '';
  if (/entretien|interview|retranscri|transcri/.test(n)) return pick('entretien');
  if (kind === 'md') return pick('note');
  if (kind === 'pdf') return pick('archive');
  return '';
}
async function importFile(file, path, progress) {
  let r = await extractText(file);
  if (r.empty && NATIVE && await askConfirm('PDF scanné', `« ${file.name} » ne contient pas de texte (document numérisé). Lancer la reconnaissance de texte (OCR) ? Elle se fait sur ${THIS_PC === 'ce Mac' ? 'votre Mac' : 'votre ordinateur'} et peut prendre quelques secondes par page.`, { ok: 'Lancer l’OCR' })) r = await ocrPdf(file, progress);
  const name = file.name.replace(/\.(docx|pdf|md|txt|srt|vtt|json|tsv)$/i, '');
  const doc = {
    id: 'd_' + uid(), name, path: path || null, kind: r.kind, text: r.text, marks: r.marks || [], ptypes: r.ptypes || {}, memo: '',
    attrs: { a_type: guessType(file.name, r.kind) }, caseIds: [], privacy: 'normal', pseudonym: '', citekey: '', ...(P.settings.aiNewExclude ? { aiExclude: true } : {}),
    importedAt: Date.now(), sourceModified: file.lastModified || null,
  };
  if (r.pageStarts) doc.pageStarts = r.pageStarts;
  if (r.ocr) { doc.ocr = { date: Date.now(), confidence: r.confidence }; }
  if (r.transcript) { doc.transcript = { ...r.transcript, relue: false }; for (const k of ['temps', 'mots', 'douteux']) if (r[k]?.length) doc[k] = r[k]; if (!doc.attrs.a_type) doc.attrs.a_type = guessType('entretien', 'txt'); }
  if (path && FS.mode === 'fs') await findSiblingAudio(doc, path);
  doc.speakers = detectSpeakers(doc, {});
  P.documents.push(doc);
  log(`Source importée : « ${name} » (${r.kind}${Object.keys(doc.speakers).length ? ', ' + Object.keys(doc.speakers).length + ' locuteurs détectés' : ''})`);
  if (r.warn) toast(name + ' : ' + r.warn, 'err', 7000);
  return doc;
}
function reanchor(list, docId, old, text) {
  let lost = 0, kept = 0;
  for (const x of list.filter(x => x.docId === docId)) {
    const frag = x.orphan ? x.orphanText : old.slice(x.start, x.end);
    const pos = nearestIndexOf(text, frag, x.start);
    if (pos >= 0) { x.start = pos; x.end = pos + frag.length; delete x.orphan; delete x.orphanText; kept++; }
    else { x.orphan = true; x.orphanText = frag; lost++; }
  }
  return { kept, lost };
}
/* mémos de la marge : même recalage ; si leur passage a disparu, ils restent à peu près au même endroit du texte plutôt que de se perdre */
function reanchorMemos(docId, old, text, memos = P.memos) {
  for (const m of memos || []) for (const l of m.links || []) {
    if (l.t !== 'pos' || l.id !== docId) continue;
    const frag = old.slice(l.start, l.end), debut = frag.slice(0, 40), i = nearestIndexOf(text, frag, l.start), j = i < 0 ? nearestIndexOf(text, debut, l.start) : i;
    const n = i < 0 && j >= 0 ? debut.length : frag.length; l.start = j >= 0 ? j : Math.min(text.length, Math.round(l.start * text.length / Math.max(1, old.length))); l.end = Math.min(text.length, l.start + n);
  }
}
async function reimportDoc(doc, opts = {}) {
  const fh = await fileHandleAt(doc.path); if (!fh) { toast('Fichier source introuvable dans le dossier du projet', 'err'); return; }
  if (doc.edited && !opts.force && !(await askConfirm('Le texte a été modifié dans Glose', `Vous avez modifié le texte de « ${doc.name} » dans Glose (${pl(doc.edited.n, 'modification(s)')}, la dernière le ${fmtDate(doc.edited.last)}). Relire le fichier source remplacera ces modifications par le texte du fichier. Une sauvegarde est faite avant.`, { ok: 'Relire quand même', danger: true }))) return;
  const file = await fh.getFile(); const r = opts.ocr ? await ocrPdf(file, m => toast(m, '', 60000)) : await extractText(file);
  if (r.ocr) doc.ocr = { date: Date.now(), confidence: r.confidence };
  await backup('avant-relecture');
  pushUndo([doc.id]);
  const old = doc.text;
  const a = reanchor(P.refs, doc.id, old, r.text); const b = reanchor(P.caseLinks, doc.id, old, r.text); reanchor(P.restricted, doc.id, old, r.text); reanchor(P.xends || [], doc.id, old, r.text);
  reanchorMemos(doc.id, old, r.text);
  Object.assign(doc, { text: r.text, kind: r.kind, marks: r.marks || [], ptypes: r.ptypes || {}, sourceModified: file.lastModified }); delete doc.edited; resetDocCaches(doc);
  for (const k of ['temps', 'mots', 'douteux', 'props']) { if (r[k]?.length) doc[k] = r[k]; else delete doc[k]; }
  if (r.transcript) doc.transcript = { ...r.transcript, relue: false };
  if (r.pageStarts) doc.pageStarts = r.pageStarts; else delete doc.pageStarts;
  doc.speakers = detectSpeakers(doc, doc.speakers || {});
  changedDocs.delete(doc.id);
  log(`Source relue après modification : « ${doc.name} » — ${pl(a.kept + b.kept, 'rattachement(s) conservé(s)')}, ${a.lost + b.lost} à reprendre.`);
  touch(); renderAll();
  toast(`Source mise à jour : ${pl(a.kept, 'codage(s) conservé(s)')}` + (a.lost ? `, ${a.lost} à recoder (voir l’inspecteur)` : ''), a.lost ? 'err' : '');
}
function nearestIndexOf(text, frag, near) {
  if (!frag) return -1; let best = -1, bd = Infinity, i = text.indexOf(frag);
  while (i >= 0) { const d = Math.abs(i - near); if (d < bd) { bd = d; best = i; } i = text.indexOf(frag, i + 1); }
  return best;
}
async function fileHandleAt(path) {
  if (!FS.dir || !path) return null;
  try {
    const parts = path.split('/'); let d = FS.dir;
    for (const p of parts.slice(0, -1)) d = await d.getDirectoryHandle(p);
    return await d.getFileHandle(parts[parts.length - 1]);
  } catch { return null; }
}
async function scanFolder(dir = FS.dir, prefix = '', out = []) {
  // un .json n'est proposé que s'il accompagne un enregistrement ou une transcription de même nom : c'est alors une sortie de Whisper
  const L = [], noms = new Set(); for await (const x of dir.entries()) { L.push(x); const m = /^(.+)\.([^.]+)$/.exec(x[0]); if (m && (AUDIO_EXT.includes(m[2].toLowerCase()) || /^(srt|vtt)$/i.test(m[2]))) noms.add(norm(m[1])); }
  for (const [name, h] of L) {
    if (name.startsWith('.') || name.startsWith('~$') || name === BACKUP_DIR || name === MEDIA_DIR || name === 'node_modules') continue;
    if (h.kind === 'directory') { if (prefix.split('/').length < 6) await scanFolder(h, prefix + name + '/', out); }
    else { const ext = name.split('.').pop().toLowerCase(); if (SUPPORTED.includes(ext) && ext !== 'tsv' && (ext !== 'json' || noms.has(norm(name.slice(0, -5)))) && name !== PROJECT_FILE) out.push({ path: prefix + name, handle: h }); }
  }
  return out.sort((a, b) => collator.compare(a.path, b.path));
}
async function checkSourceChanges() {
  changedDocs.clear(); if (FS.mode !== 'fs') return;
  for (const d of P.documents) {
    if (!d.path || multi(d)) continue;   // source réunie : son texte vient de plusieurs fichiers
    const fh = await fileHandleAt(d.path); if (!fh) continue;
    try { const f = await fh.getFile(); if (d.sourceModified && f.lastModified > d.sourceModified + 1000) changedDocs.add(d.id); } catch { }
  }
}

/* ---------- médias ---------- */
async function attachMedia(doc, file) {
  if (FS.mode === 'fs' && FS.dir?.native && NATIVE.pathForFile(file)) {
    const name = safeName(doc.id + '-' + file.name);
    await NATIVE.mkdir(pjoin(FS.dir.path, MEDIA_DIR));
    await NATIVE.copyFile(NATIVE.pathForFile(file), pjoin(pjoin(FS.dir.path, MEDIA_DIR), name));
    doc.media = { path: MEDIA_DIR + '/' + name, name: file.name, type: file.type };
  } else if (FS.mode === 'fs') {
    const md = await FS.dir.getDirectoryHandle(MEDIA_DIR, { create: true });
    const name = safeName(doc.id + '-' + file.name);
    const fh = await md.getFileHandle(name, { create: true }); const w = await fh.createWritable(); await w.write(file); await w.close();
    doc.media = { path: MEDIA_DIR + '/' + name, name: file.name, type: file.type };
  } else {
    await idbSet('media:' + doc.id, file, 'blobs');
    doc.media = { idb: true, cle: doc.id, name: file.name, type: file.type };
  }
  mediaURLs.delete(doc.id); log(`Média associé à « ${doc.name} » : ${file.name}`); touch();
}
async function mediaURL(doc) {
  if (!doc.media) return null;
  if (mediaURLs.has(doc.id)) return mediaURLs.get(doc.id);
  if (doc.media.path && FS.dir?.native) { const u = 'file://' + encodeURI(pjoin(FS.dir.path, doc.media.path)).replace(/#/g, '%23').replace(/\?/g, '%3F'); mediaURLs.set(doc.id, u); return u; }
  let blob = null;
  try {
    if (doc.media.path) { const fh = await fileHandleAt(doc.media.path); blob = fh ? await fh.getFile() : null; }
    else if (doc.media.idb) blob = await idbGet('media:' + (doc.media.cle || doc.id), 'blobs');
  } catch { }
  if (!blob) return null;
  const u = URL.createObjectURL(blob); mediaURLs.set(doc.id, u); return u;
}
const TS_RE = /[\[(]?\b((?:\d{1,2}:)?\d{1,2}:\d{2})\b[\])]?/g;
/* une sélection qui commence ou finit au milieu d'un horodatage entre crochets (« [00:01:05] ») n'en garde aucun morceau, et un horodatage placé tout au bord est laissé de côté :
   un clic sur la moitié gauche du « ] » plaçait le début de la sélection avant lui */
function trimTimestamps(t, s, e) {
  const from = Math.max(0, s - 16), re = new RegExp(TS_RE.source, 'g'), seg = t.slice(from, Math.min(t.length, e + 16));
  for (const m of seg.matchAll(re)) {
    if (!/^[\[(].*[\])]$/.test(m[0])) continue;
    const a = from + m.index, b = a + m[0].length;
    if (a <= s && s < b && b < e) s = b;   // commence dans l'horodatage, ou juste avant lui
    if (a < e && e <= b && a > s) e = a;
  }
  while (s < e && /\s/.test(t[s])) s++; while (e > s && /\s/.test(t[e - 1])) e--;
  return [s, e];
}
function tsToSec(s) { return s.split(':').map(Number).reduce((a, b) => a * 60 + b, 0); }

/* ---------- transcriptions (Whisper : .txt, .srt, .vtt, .json, .tsv) ---------- */
const fmtTs = s => { s = Math.max(0, Math.floor(s)); const h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), x = s % 60, p = n => String(n).padStart(2, '0'); return `${p(h)}:${p(m)}:${p(x)}`; };
const tsSec = t => { const m = String(t).trim().replace(',', '.').split(':').map(Number); return m.length === 3 ? m[0] * 3600 + m[1] * 60 + m[2] : m.length === 2 ? m[0] * 60 + m[1] : +m[0]; };
function speakerName(raw) { const m = /^SPEAKER[_ ]?(\d+)$/i.exec(raw.trim()); return m ? 'Locuteur ' + (+m[1] + 1) : raw.trim(); }
function splitSpeaker(t) {
  let m = t.match(/^\s*\[(SPEAKER[_ ]?\d+|[^\]]{1,30})\]\s*:?\s*/i); if (m) return [speakerName(m[1]), t.slice(m[0].length)];
  m = t.match(/^\s*(SPEAKER[_ ]?\d+)\s*:\s*/i); if (m) return [speakerName(m[1]), t.slice(m[0].length)];
  m = t.match(/^\s*<v\s+([^>]+)>/i); if (m) return [speakerName(m[1]), t.slice(m[0].length).replace(/<\/v>/gi, '')];
  return [null, t];
}
function parseCues(src) {
  const segs = [];
  for (const block of src.replace(/\r/g, '').split(/\n\s*\n/)) {
    const lines = block.split('\n').filter(l => l.trim() && !/^WEBVTT|^NOTE\b|^STYLE\b/.test(l));
    const ti = lines.findIndex(l => l.includes('-->')); if (ti < 0) continue;
    const [a, b] = lines[ti].split('-->').map(x => x.trim().split(/\s+/)[0]);
    const raw = lines.slice(ti + 1).join(' ').replace(/<[^>v][^>]*>/g, '').trim(); if (!raw) continue;
    const [spk, text] = splitSpeaker(raw);
    segs.push({ start: tsSec(a), end: tsSec(b), text: text.replace(/<\/?v[^>]*>/g, '').trim(), speaker: spk });
  }
  return segs;
}
/* mots d'un segment et confiance de Whisper : « words » (Whisper avec word_timestamps, WhisperX, faster-whisper) ou « tokens » (whisper.cpp -ojf),
   où un mot peut être coupé en plusieurs morceaux (la confiance retenue est la plus basse). a, b : début et fin en secondes, s'ils sont donnés */
function segWords(s) {
  if (Array.isArray(s.words)) return s.words.map(w => ({ t: String(w.word ?? w.text ?? '').trim(), p: w.probability ?? w.score ?? w.p ?? null, a: w.start ?? null, b: w.end ?? null })).filter(w => w.t);
  if (!Array.isArray(s.tokens) || typeof s.tokens[0]?.text !== 'string') return null;
  const out = [];
  for (const k of s.tokens) {
    if (/^\[_|^<\|/.test(k.text)) continue;
    const l = out[out.length - 1], a = k.offsets ? k.offsets.from / 1000 : null, b = k.offsets ? k.offsets.to / 1000 : null;
    if (!l || /^\s/.test(k.text)) out.push({ t: k.text.trim(), p: k.p ?? null, a, b }); else { l.t += k.text; l.a ??= a; l.b = b ?? l.b; if (k.p != null) l.p = l.p == null ? k.p : Math.min(l.p, k.p); }
  }
  return out.filter(w => w.t);
}
const DOUTE_P = .35;   // en dessous, Whisper hésitait : le mot est à réécouter
/* passages douteux d'un segment : mots peu sûrs, étendus aux mots entiers ; les voisins sont réunis */
function segDoutes(text, words) {
  const out = []; let pos = 0;
  for (const w of words || []) {
    const at = text.indexOf(w.t, pos); if (at < 0) continue; pos = at + w.t.length;
    if (w.p == null || w.p >= DOUTE_P || !/[\p{L}\p{N}]/u.test(w.t)) continue;
    let a = at, b = pos; while (a > 0 && !/\s/.test(text[a - 1])) a--; while (b < text.length && !/\s/.test(text[b])) b++;
    while (a < b && !/[\p{L}\p{N}]/u.test(text[a])) a++; while (b > a && !/[\p{L}\p{N}]/u.test(text[b - 1])) b--;
    const l = out[out.length - 1];
    if (l && a - l[1] <= 1) l[1] = Math.max(l[1], b); else out.push([a, b]);
  }
  return out;
}
/* Whisper décroche parfois : il répète la même phrase en boucle, ou écrit n'importe quoi, pendant que les gens parlent encore.
   La boucle est repliée : la première occurrence reste, le temps perdu devient un repère à réécouter, et rien ne laisse croire que le passage est complet.
   Un tour écrit sans aucune certitude (seuil de Whisper lui-même : -1) est gardé, et marqué en entier. */
const BOUCLE_N = 4, PERTE_S = 5, CONF_MIN = -1;
const dureeMots = s => { s = Math.round(s); const m = Math.floor(s / 60); return m ? `${m} min${s % 60 ? ' ' + String(s % 60).padStart(2, '0') : ''}` : `${s} s`; };
function segPertes(segs) {
  const out = [], cle = s => norm(s.text).replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
  for (let i = 0; i < segs.length;) {
    const c = cle(segs[i]); let j = i + 1; while (c && j < segs.length && cle(segs[j]) === c && segs[j].speaker === segs[i].speaker) j++;
    if (j - i < BOUCLE_N) { out.push(segs[i++]); continue; }
    const a = segs[i].end, b = segs[j - 1].end; out.push(segs[i]);
    if (a != null && b - a >= PERTE_S) out.push({ start: a, end: b, speaker: null, perte: b - a, text: `[passage non transcrit par Whisper : ${dureeMots(b - a)}]` });
    i = j;
  }
  return out;
}
/* secondes d'enregistrement sans transcription fiable */
const segPerdu = segs => Math.round(segPertes(segs).reduce((n, s) => n + (s.perte || (s.conf < CONF_MIN && s.end > s.start ? s.end - s.start : 0)), 0));
/* segments → paragraphes. o.ancres reçoit { temps: [[position, secondes]…], douteux: [{ s, e }…], heures: [{ s, e, t0, t1 }…] } dans le texte rendu */
function groupSegments(segs, o = {}) {
  const pause = o.pause ?? 2.0, minLen = 140, maxLen = 700, sansPoint = 1000; const paras = []; let cur = null;   // sansPoint : Whisper perd parfois la ponctuation, un paragraphe ne doit pas durer vingt minutes
  segs = segPertes(segs);
  const flush = () => { if (cur && cur.text.trim()) paras.push(cur); cur = null; };
  for (const s of segs) {
    const t = String(s.text || '').replace(/\s+/g, ' ').trim(); if (!t) continue;
    const gap = cur && s.start != null && cur.end != null ? s.start - cur.end : 0;
    const finie = cur && /[.!?…]["»)]?$/.test(cur.text);         // une pause au milieu d'une phrase (on cherche ses mots) ne coupe pas le paragraphe
    const brk = !cur || (s.speaker && s.speaker !== cur.speaker) || (gap > pause && cur.text.length > minLen && (finie || cur.text.length > maxLen)) || (cur.text.length > maxLen && finie) || (cur.text.length > sansPoint && (!s.speaker || gap > .5 || cur.text.length > 3 * sansPoint)) || s.perte || cur.perte || s.coupe;
    if (brk) { flush(); cur = { speaker: s.speaker || cur?.speaker || null, start: s.start, end: s.end, text: '', seg: [], perte: !!s.perte }; }
    else cur.end = s.end;
    if (cur.text && !/^[,.;:!?)]/.test(t)) cur.text += ' ';
    cur.seg.push([cur.text.length, s, t]); cur.text += t;
  }
  flush();
  const timed = segs.some(s => s.start != null); let off = 0;
  return paras.map(p => {
    const tete = (p.speaker ? p.speaker.replace(/\s+/g, ' ') + ' : ' : '') + (timed && p.start != null ? `[${fmtTs(p.start)}] ` : '');
    if (o.ancres) for (const [at, s, t] of p.seg) {
      const q = off + tete.length + at;
      if (s.start != null) o.ancres.temps.push([q, Math.round(s.start * 100) / 100]);
      if (o.ancres.heures && !s.perte) for (const w of segHeures(t, s.words)) o.ancres.heures.push({ ...w, s: q + w.s, e: q + w.e });
      if (s.perte || s.conf < CONF_MIN) {
        const note = s.perte ? s.note || 'Whisper a répété la même phrase en boucle' : 'Whisper n’était sûr de rien ici', l = o.ancres.douteux[o.ancres.douteux.length - 1];
        if (l && l.note === note && q - l.e <= 1) l.e = q + t.length; else o.ancres.douteux.push({ s: q, e: q + t.length, note });      // phrases voisines : un seul passage à réécouter
      }
      else for (const [a, b] of segDoutes(t, s.words)) o.ancres.douteux.push({ s: q + a, e: q + b });
    }
    off += tete.length + p.text.length + 1; return tete + p.text;
  }).join('\n');
}
function transcriptExtract(src, ext) {
  let segs = [];
  if (ext === 'srt' || ext === 'vtt') segs = parseCues(src);
  else if (ext === 'json') {
    let o; try { o = JSON.parse(src); } catch { throw new Error('fichier JSON illisible'); }
    const arr = Array.isArray(o) ? o : o.segments || o.transcription || o.results;
    if (!Array.isArray(arr) || !arr.length || typeof (arr[0].text ?? arr[0].transcript) !== 'string') throw new Error('ce fichier JSON n’est pas une transcription Whisper reconnue');
    segs = arr.map(s => { const [spk, t] = s.perte ? [null, String(s.text)] : splitSpeaker(String(s.text ?? s.transcript));   // « [passage non transcrit…] » n'est pas un nom de locuteur
      return { start: s.start ?? (s.offsets ? s.offsets.from / 1000 : null), end: s.end ?? (s.offsets ? s.offsets.to / 1000 : null), text: t.trim(), speaker: s.speaker ? speakerName(String(s.speaker)) : spk, words: segWords(s), conf: s.avg_logprob, ...(s.perte ? { perte: s.perte, note: 'Ce passage n’a pas été transcrit' } : {}), ...(s.coupe ? { coupe: true } : {}) }; });
  } else if (ext === 'tsv') {
    const rows = src.replace(/\r/g, '').split('\n').filter(Boolean); const head = rows[0].split('\t').map(h => h.trim().toLowerCase());
    const iS = head.indexOf('start'), iE = head.indexOf('end'), iT = head.indexOf('text'); if (iT < 0) throw new Error('fichier TSV non reconnu (colonne « text » absente)');
    segs = rows.slice(1).map(r => { const c = r.split('\t'); const ms = v => v == null ? null : (+v > 1000 ? +v / 1000 : +v); const [spk, t] = splitSpeaker(c[iT] || ''); return { start: ms(c[iS]), end: ms(c[iE]), text: t.trim(), speaker: spk }; });
  }
  if (!segs.length) throw new Error('aucun segment de transcription trouvé');
  const heures = [], ancres = { temps: [], douteux: [] };
  const text = cleanLines(groupSegments(segs, { ancres: { ...ancres, heures } })), mots = motsEcrire(text, heures), perdu = segPerdu(segs);
  return { kind: 'txt', text, marks: [], ptypes: {}, ...ancres, ...(mots ? { mots } : {}), ...(perdu ? { warn: `Whisper n’a pas transcrit ${dureeMots(perdu)} de cet enregistrement, le texte est incomplet. Les passages sont signalés « à réécouter ».` } : {}), transcript: { ...(perdu ? { perdu } : {}), format: ext, segments: segs.length, timed: segs.some(s => s.start != null), fin: Math.max(0, ...segs.slice(-20).map(s => s.end || 0)) } };
}
function txtExtract(src) {
  const raw = src.replace(/\r\n?/g, '\n');
  // sortie Whisper avec horodatages en tête de ligne : [00:01.000 --> 00:04.000] texte
  const tl = raw.split('\n').filter(l => l.trim());
  const tsLine = /^\s*\[?\s*((?:\d+:)?\d{1,2}:\d{2}(?:[.,]\d+)?)\s*-->\s*((?:\d+:)?\d{1,2}:\d{2}(?:[.,]\d+)?)\s*\]?\s*(.*)$/;
  if (tl.length > 3 && tl.filter(l => tsLine.test(l)).length / tl.length > 0.6) {
    const segs = tl.map(l => tsLine.exec(l)).filter(Boolean).map(m => { const [spk, t] = splitSpeaker(m[3]); return { start: tsSec(m[1]), end: tsSec(m[2]), text: t.trim(), speaker: spk }; });
    const ancres = { temps: [], douteux: [] };
    return { kind: 'txt', text: cleanLines(groupSegments(segs, { ancres })), marks: [], ptypes: {}, ...ancres, transcript: { format: 'txt', segments: segs.length, timed: true } };
  }
  // transcription « brute » : beaucoup de lignes courtes sans ligne vide → regroupement en paragraphes
  const lens = tl.map(l => l.trim().length).sort((a, b) => a - b); const med = lens[Math.floor(lens.length / 2)] || 0;
  const blank = (raw.match(/\n\s*\n/g) || []).length;
  if (tl.length > 15 && med < 110 && blank < tl.length / 8) {
    const segs = tl.map(l => { const [spk, t] = splitSpeaker(l); return { start: null, end: null, text: t.trim(), speaker: spk }; });
    return { kind: 'txt', text: cleanLines(groupSegments(segs, { pause: 0 })), marks: [], ptypes: {}, transcript: { format: 'txt', segments: segs.length, timed: false } };
  }
  // texte ordinaire : un paragraphe par bloc séparé d'une ligne vide, ou par ligne
  const blocks = blank ? raw.split(/\n\s*\n/).map(b => b.replace(/\s*\n\s*/g, ' ')) : raw.split('\n');
  return { kind: 'txt', text: cleanLines(blocks.join('\n')), marks: [], ptypes: {} };
}
async function findSiblingAudio(doc, path) {
  try {
    const base = path.replace(/\.[^.\/]+$/, ''); const dirPath = path.includes('/') ? path.slice(0, path.lastIndexOf('/')) : '';
    let d = FS.dir; for (const p of dirPath.split('/').filter(Boolean)) d = await d.getDirectoryHandle(p);
    const stem = norm(base.split('/').pop());
    for await (const [n, h] of d.entries()) {
      if (h.kind !== 'file') continue; const ext = n.split('.').pop().toLowerCase();
      if (AUDIO_EXT.includes(ext) && norm(n.replace(/\.[^.]+$/, '')) === stem) {
        doc.media = { path: (dirPath ? dirPath + '/' : '') + n, name: n, type: (['mp4', 'mov', 'm4v', 'webm'].includes(ext) ? 'video/' : 'audio/') + (ext === 'm4a' ? 'mp4' : ext === 'mp3' ? 'mpeg' : ext) };
        log(`Enregistrement associé automatiquement à « ${doc.name} » : ${n}`); return;
      }
    }
  } catch (e) { console.warn('audio', e); }
}

/* ---------- l'heure de chaque mot ----------
   d.mots : pour chaque mot dont Whisper a donné l'heure, sa place dans le texte et ses instants. Une chaîne compacte (écarts
   en base 36, une centaine de Ko par heure de son : le projet est réécrit à chaque enregistrement), précédée de l'empreinte
   du texte. Si le texte a changé sans que les heures suivent (version plus ancienne de Glose), l'empreinte ne correspond
   plus et les heures sont ignorées : mieux vaut ne rien montrer que montrer le mauvais mot.
   On ne lit jamais d.mots directement : motsDe(d) → [{ s, e, t0, t1 }], motsPoser(d, W), motA(d, t). */
const MOTS = new WeakMap(); let motsLot = null;
function motsEmpreinte(t) { let h = 2166136261; for (let i = 0; i < t.length; i++) h = Math.imul(h ^ t.charCodeAt(i), 16777619); return t.length.toString(36) + '.' + (h >>> 0).toString(36); }
/* mots dans l'ordre du texte, dont les heures avancent toujours : celui qui remonte le temps (heure aberrante, paroles mêlées) perd la sienne */
function motsOrdonner(W) {
  W = W.filter(w => w.e > w.s && isFinite(w.t0) && w.t0 >= 0).sort((a, b) => a.s - b.s); let fin = 0; W = W.filter(w => w.s >= fin && (fin = w.e));
  const tete = [], avant = new Array(W.length);                    // plus longue suite croissante
  W.forEach((w, i) => { let a = 0, b = tete.length; while (a < b) { const m = a + b >> 1; if (W[tete[m]].t0 <= w.t0) a = m + 1; else b = m; } avant[i] = a ? tete[a - 1] : -1; tete[a] = i; });
  const out = []; for (let i = tete.length ? tete[tete.length - 1] : -1; i >= 0; i = avant[i]) out.push(W[i]); return out.reverse();
}
function motsEcrire(text, W) {
  W = motsOrdonner(W); if (!W.length) return '';
  let p = 0, t = 0; const n = x => x.toString(36);
  return motsEmpreinte(text) + '|' + W.map(w => { const a = Math.round(w.t0 * 100), d = Math.max(1, Math.round(((w.t1 ?? w.t0) - w.t0) * 100)), x = [n(w.s - p), n(w.e - w.s), n(a - t), n(d)].join(); p = w.e; t = a; return x; }).join(';');
}
function motsDe(d) {
  if (motsLot?.d === d) return motsLot.W; if (!d?.mots) return [];
  const c = MOTS.get(d); if (c && c.text === d.text && c.mots === d.mots) return c.W;
  const W = [], [cle, suite] = String(d.mots).split('|');
  if (suite && cle === motsEmpreinte(d.text)) { let p = 0, t = 0; for (const x of suite.split(';')) { const [a, l, h, n] = x.split(',').map(y => parseInt(y, 36)); const s = p + a, e = s + l; t += h; W.push({ s, e, t0: t / 100, t1: (t + n) / 100 }); p = e; } }
  MOTS.set(d, { text: d.text, mots: d.mots, W }); return W;
}
function motsPoser(d, W) { const m = motsEcrire(d.text, W); if (m) d.mots = m; else delete d.mots; }
/* les heures du passage [s, e[ remplacées par celles de W (positions dans d.text) : passage retranscrit */
function motsPlacer(d, s, e, W) {
  W = motsOrdonner(W.filter(w => w.s >= s && w.e <= e)); const t0 = W[0]?.t0 ?? Infinity, t1 = W[W.length - 1]?.t0 ?? -1;            // en cas de désaccord, la nouvelle transcription l'emporte
  motsPoser(d, [...motsDe(d).filter(w => w.e <= s ? w.t0 <= t0 : w.s >= e && w.t0 >= t1), ...W]);
}
/* plusieurs modifications à la suite : les heures ne sont réécrites qu'une fois, à la fin */
function motsEnLot(d, faire) {
  if (motsLot || !d.mots) return faire();
  motsLot = { d, W: motsDe(d).map(w => ({ ...w })) };
  try { return faire(); } finally { const { W } = motsLot; motsLot = null; motsPoser(d, W); }
}
/* rang du dernier mot commencé à l'instant t (-1 : aucun) */
function motRang(W, t) { let a = 0, b = W.length; while (a < b) { const m = a + b >> 1; if (W[m].t0 <= t) a = m + 1; else b = m; } return a - 1; }
/* mot entendu à l'instant t, ou null (silence, passage sans heures) */
function motA(d, t) { const W = motsDe(d), w = W[motRang(W, t)]; return w && t <= w.t1 ? w : null; }
/* place et heures des mots d'un segment dans son texte */
function segHeures(text, words) {
  const out = []; let pos = 0;
  for (const w of words || []) { const at = text.indexOf(w.t, pos); if (at < 0 || at - pos > 40) continue; pos = at + w.t.length; if (w.a != null) out.push({ s: at, e: pos, t0: +w.a, t1: Math.max(+w.a, +(w.b ?? w.a)) }); }
  return out;
}
/* le passage [s, e[ devient ins. Les mots inchangés gardent leur heure ; un mot corrigé prend celle du mot qu'il remplace ;
   deux mots pour un se partagent son temps ; un mot ajouté n'en a pas (il n'a pas été entendu à cet endroit). Modifie W. */
function motsModifier(W, old, s, e, ins) {
  const plein = c => c != null && /\S/.test(c), delta = ins.length - (e - s);
  let i = 0, n = W.length; while (i < n) { const m = i + n >> 1; if (W[m].e < s) i = m + 1; else n = m; }
  while (i < W.length && W[i].e === s && !plein(ins[0])) i++;
  let j = i; while (j < W.length && (W[j].s < e || (W[j].s === e && plein(ins[ins.length - 1])))) j++;
  const A = W.slice(i, j).map(w => ({ ...w, k: motCle(old.slice(w.s, w.e)) }));
  for (let k = j; k < W.length; k++) { W[k].s += delta; W[k].e += delta; }
  if (!A.length) return W;
  const neu = old.slice(0, s) + ins + old.slice(e), r0 = Math.min(s, A[0].s), r1 = Math.max(e, A[A.length - 1].e) + delta;
  // mots du passage, sans les étiquettes de locuteur ni les horodatages
  const B = []; let p = neu.lastIndexOf('\n', r0 - 1) + 1;
  while (p < r1) {
    let q = neu.indexOf('\n', p); if (q < 0) q = neu.length;
    const L = neu.slice(p, q), lab = speakerLabelOf(L)?.len || 0;
    for (const m of L.slice(0, r1 - p).replace(/[\[(](?:\d{1,2}:)?\d{1,2}:\d{2}[\])]/g, x => ' '.repeat(x.length)).matchAll(/\S+/g)) { const k = motCle(m[0]); if (k && m.index >= lab && p + m.index >= r0) B.push({ s: p + m.index, e: p + m.index + m[0].length, k }); }
    p = q + 1;
  }
  const out = [], partage = (x, y) => {
    if (!x.length || !y.length) return;
    if (x.length === y.length) { y.forEach((w, k) => out.push({ s: w.s, e: w.e, t0: x[k].t0, t1: x[k].t1 })); return; }
    let t = x[0].t0; const pas = Math.max(.01 * y.length, x[x.length - 1].t1 - t) / y.reduce((z, w) => z + w.k.length, 0);
    for (const w of y) { const f = t + pas * w.k.length; out.push({ s: w.s, e: w.e, t0: t, t1: f }); t = f; }
  };
  const C = A.filter(w => w.k); let a = 0, b = 0;
  for (const [x, y] of [...motsCommuns(C, B), [C.length, B.length]]) { partage(C.slice(a, x), B.slice(b, y)); if (x < C.length) out.push({ s: B[y].s, e: B[y].e, t0: C[x].t0, t1: C[x].t1 }); a = x + 1; b = y + 1; }
  W.splice(i, j - i, ...out); return W;
}
const motCle = t => norm(t).replace(/[^\p{L}\p{N}]+/gu, '');
/* paires [rang dans A, rang dans B] des mots communs, dans l'ordre */
function motsCommuns(A, B) {
  const out = [], fin = []; let a = 0, x = A.length, y = B.length;
  while (a < x && a < y && A[a].k === B[a].k) { out.push([a, a]); a++; }
  while (x > a && y > a && A[x - 1].k === B[y - 1].k) fin.unshift([--x, --y]);
  const n = x - a, m = y - a;
  if (n && m && n * m <= 4e6) {
    const T = new Uint16Array((n + 1) * (m + 1)), l = m + 1;
    for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) T[i * l + j] = A[a + i].k === B[a + j].k ? T[(i + 1) * l + j + 1] + 1 : Math.max(T[(i + 1) * l + j], T[i * l + j + 1]);
    for (let i = 0, j = 0; i < n && j < m;) { if (A[a + i].k === B[a + j].k) out.push([a + i++, a + j++]); else if (T[(i + 1) * l + j] >= T[i * l + j + 1]) i++; else j++; }
  }
  return [...out, ...fin];
}

/* ---------- édition du texte dans Glose : recalage de tout ce qui est ancré ---------- */
function resetDocCaches(d) { for (const k of ['_parasLen', '_spkLen']) if (k in d) d[k] = -1; for (const k of Object.getOwnPropertyNames(d)) if (/^_f\d\d$/.test(k)) delete d[k]; }
function applyTextEdit(doc, s, e, ins, label) {
  const delta = ins.length - (e - s);
  const map = (p, side) => p < s ? p : p > e ? p + delta : (p === s && p === e) ? (side === 'start' ? p + delta : p) : p === s ? s : p === e ? s + ins.length : (side === 'start' ? s : s + ins.length);
  const old = doc.text.slice(s, e);
  for (const list of [P.refs, P.caseLinks, P.restricted, P.xends || []]) {
    for (const x of list) {
      if (x.docId !== doc.id || x.orphan) continue;
      const a = map(x.start, 'start'), b = map(x.end, 'end');
      if (b <= a || (e > s && x.start >= s && x.end <= e)) { x.orphan = true; x.orphanText = doc.text.slice(x.start, x.end); } else { x.start = a; x.end = b; }
    }
  }
  for (const m of P.memos || []) for (const l of m.links || []) if (l.t === 'pos' && l.id === doc.id) { const a = map(l.start, 'start'); l.end = Math.max(a, map(l.end, 'end')); l.start = a; }      // mémos de la marge
  doc.marks = (doc.marks || []).map(m => ({ ...m, ...markMap(m, s, e, ins.length, map) })).filter(m => m.e > m.s);
  if (doc.pageStarts) doc.pageStarts = doc.pageStarts.map(p => map(p, 'start'));
  if (doc.parties) doc.parties = doc.parties.map(p => ({ ...p, pos: p.pos <= s ? p.pos : map(p.pos, 'start') }));
  // transcription : repères de temps, passages à réécouter et propositions en attente. Ce qui touche au passage modifié tombe : la main du chercheur l'emporte.
  if (doc.temps) doc.temps = doc.temps.filter(x => x[0] <= s || x[0] >= e).map(x => [map(x[0], 'start'), x[1]]);
  for (const k of ['douteux', 'props']) if (doc[k]) doc[k] = doc[k].filter(x => x.k === 't' ? x.s <= s || x.s >= e : x.e <= s || x.s >= e).map(x => ({ ...x, s: x.s >= e ? x.s + delta : x.s, e: x.s >= e ? x.e + delta : x.e }));
  const heures = doc.mots || motsLot?.d === doc ? motsModifier(motsLot?.d === doc ? motsLot.W : motsDe(doc).map(w => ({ ...w })), doc.text, s, e, ins) : null;
  // types de paragraphes : recalés sur l'index du paragraphe
  const oldParas = paras(doc).map(p => p.start);
  doc.text = doc.text.slice(0, s) + ins + doc.text.slice(e);
  resetDocCaches(doc); if (heures && motsLot?.d !== doc) motsPoser(doc, heures);
  if (doc.ptypes && Object.keys(doc.ptypes).length) { const np = {}; for (const [i, t] of Object.entries(doc.ptypes)) { const pos = map(oldParas[+i] ?? 0, 'start'); np[paraIndexAt(doc, pos)] = t; } doc.ptypes = np; }
  if (label !== false) doc.edited = { n: (doc.edited?.n || 0) + 1, last: Date.now() };
  if (label !== false) log(`Texte modifié dans Glose — « ${doc.name} » : « ${old.slice(0, 80).replace(/\n/g, ' ¶ ')}${old.length > 80 ? '…' : ''} » → « ${ins.slice(0, 80).replace(/\n/g, ' ¶ ')}${ins.length > 80 ? '…' : ''} »${label ? ' (' + label + ')' : ''}`);
  return delta;
}
/* une mise en forme (italique, exposant…) ne s'étend au texte saisi que si elle couvrait tout le passage remplacé, comme
   dans un traitement de texte ; celle qui n'en touchait qu'une partie s'arrête au bord, celle qui était dedans disparaît.
   Avant, une mise en forme comprise dans le passage remplacé s'étendait à tout le texte saisi (un appel de note en
   exposant devenait une phrase entière en petits caractères). */
function markMap(m, s, e, n, map) {
  if (e === s) return { s: map(m.s, 'start'), e: map(m.e, 'end') };
  const d = n - (e - s);
  if (m.e <= s) return { s: m.s, e: m.e };
  if (m.s >= e) return { s: m.s + d, e: m.e + d };
  if (m.s <= s && m.e >= e && (m.s < s || m.e > e || n <= (e - s) + 12)) return { s: m.s, e: m.e + d };   // couvrait tout : le texte saisi en hérite
  if (m.s >= s && m.e <= e) return { s: 0, e: 0 };                                             // comprise dans le passage remplacé : disparaît
  if (m.s < s) return { s: m.s, e: s };                                                         // débordait à gauche : s'arrête avant
  return { s: s + n, e: m.e + d };                                                              // débordait à droite : reprend après
}
/* réparation : un exposant de plusieurs mots ne vient que de ce défaut ; il est retiré, avec les mises en forme qui
   avaient exactement la même étendue (nées du même appel de note) */
function repairMarks(d) {
  const bad = (d.marks || []).filter(m => m.t === 'sup' && m.e - m.s > 15 && /\s\S+\s/.test((d.text || '').slice(m.s, m.e)));
  if (!bad.length) return 0;
  const k = new Set(bad.map(m => m.s + ':' + m.e)); const n = d.marks.length;
  d.marks = d.marks.filter(m => !k.has(m.s + ':' + m.e)); return n - d.marks.length;
}
/* modification minimale : on ne remplace que la partie réellement changée */
function replaceRangeMinimal(doc, s, e, neu) {
  const old = doc.text.slice(s, e); let a = 0; while (a < old.length && a < neu.length && old[a] === neu[a]) a++;
  let b = 0; while (b < old.length - a && b < neu.length - a && old[old.length - 1 - b] === neu[neu.length - 1 - b]) b++;
  if (a === old.length && a === neu.length) return 0;
  return applyTextEdit(doc, s + a, e - b, neu.slice(a, neu.length - b));
}
