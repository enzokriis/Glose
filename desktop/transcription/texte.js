/* Glose — © Enzo Jadot. Logiciel libre sous licence CeCILL v2.1 (voir LICENCE à la racine du dépôt). */
/* Glose — transcription locale : du résultat de whisper.cpp (-ojf) aux segments au format Whisper que Glose sait importer. */
'use strict';
const r2 = x => Math.round(x * 100) / 100;
const mot = s => s.toLowerCase().normalize('NFC').replace(/[^\p{L}\p{N}]+/gu, '');

/* phrases que Whisper invente sur du silence ou de la musique : elles viennent des sous-titres dont il a appris le français */
const FANTOME = /^\W*(sous[- ]titr(age|es|é)\b.*(radio|société|amara|soustitreur|st['’ ]?501|par la communauté).*|sous-titres réalisés.*|merci d['’]avoir regardé (cette|la) vidéo.*|abonnez-vous.*|❤️.*)$/i;

/* jetons → mots : { word, start, end, probability }. debut : seconde du bloc dans l'enregistrement.
   L'heure vient de l'alignement du son et du texte (t_dtw), en centièmes ; à défaut, de l'estimation de whisper.cpp. */
function motsDuBloc(json, debut, fin) {
  const out = [];
  for (const s of json.transcription || []) {
    for (const k of s.tokens || []) {
      if (!k.text || /^\[_|^<\|/.test(k.text)) continue;
      const t = debut + (k.t_dtw >= 0 ? k.t_dtw / 100 : (k.offsets?.from || 0) / 1000), l = out[out.length - 1];
      if (l && !/^\s/.test(k.text) && !l.clos) { l.word += k.text; l.probability = /[\p{L}\p{N}]/u.test(k.text) ? Math.min(l.probability, k.p ?? 1) : l.probability; }
      else out.push({ word: k.text, start: t, end: t, probability: k.p ?? 1 });
    }
    if (out.length) out[out.length - 1].clos = true;            // une phrase ne se colle jamais à la suivante
  }
  // en français, « ? », « ! », « : », « ; » et « » » suivent une espace : ils appartiennent au mot d'avant
  const L = []; for (const m of out) { delete m.clos; if (L.length && !/[\p{L}\p{N}«]/u.test(m.word)) L[L.length - 1].word += m.word.replace(/^\s+/, ' '); else if (m.word.trim()) L.push(m); }
  let prec = debut;
  for (const [i, m] of L.entries()) {
    m.start = Math.min(fin, Math.max(prec, m.start)); prec = m.start;
    const suite = L[i + 1] ? Math.max(m.start, L[i + 1].start) : fin;
    m.end = Math.min(fin, suite, m.start + Math.min(1.2, Math.max(.25, .09 * m.word.trim().length + .15)));   // un mot ne s'étire pas sur le silence qui le suit
  }
  // U+FFFD : caractère coupé entre deux jetons, réparé par le texte du segment
  if (L.some(m => m.word.includes('\uFFFD'))) { const T = (json.transcription || []).map(s => s.text).join(' ').trim().split(/\s+/), W = L.flatMap(m => m.word.trim().split(/\s+/).map((x, i) => [m, i])); if (T.length === W.length) { for (const m of L) if (m.word.includes('\uFFFD')) m.word = ' ' + W.flatMap(([x], i) => x === m ? [T[i]] : []).join(' '); } }
  return L;
}

/* un bloc raté : { cause } ou null. parle : secondes de parole mesurées dans le bloc */
function defaut(M, parle) {
  const c = M.map(m => mot(m.word)).filter(Boolean);
  if (!c.length) return parle >= 2.5 ? { cause: 'vide' } : null;
  // la même suite de 1 à 12 mots, répétée d'affilée
  for (let n = 1; n <= 12; n++) for (let i = 0; i + n * 2 <= c.length; i++) {
    let k = 1; while (i + n * (k + 1) <= c.length && c.slice(i, i + n).every((x, j) => x === c[i + n * k + j])) k++;
    if (k >= (n === 1 ? 8 : n === 2 ? 5 : n < 5 ? 4 : 3)) return { cause: 'boucle' };
  }
  const p = M.reduce((s, m) => s + Math.log(Math.max(1e-4, m.probability)), 0) / M.length;
  if (p < -1.6) return { cause: 'incertain' };
  if (parle >= 6 && c.length / parle < .45) return { cause: 'troue' };
  return null;
}

/* mots d'un bloc → segments, coupés aux fins de phrase, aux pauses et aux changements de voix */
function segments(M, voix) {
  const out = []; let cur = null;
  const clore = () => {
    if (!cur) return; const text = cur.words.map(w => w.word).join('').trim();
    if (text && !FANTOME.test(text)) out.push({ start: r2(cur.words[0].start), end: r2(cur.words[cur.words.length - 1].end), text, ...(cur.v != null ? { speaker: 'Voix ' + (cur.v + 1) } : {}),
      avg_logprob: r2(cur.words.reduce((s, m) => s + Math.log(Math.max(1e-4, m.probability)), 0) / cur.words.length),
      words: cur.words.map(m => ({ word: m.word, start: r2(m.start), end: r2(m.end), probability: r2(m.probability) })) });
    cur = null;
  };
  for (const [i, m] of M.entries()) {
    const v = voix ? voix[i] : null, d = cur && cur.words[cur.words.length - 1];
    if (cur && (v !== cur.v || /[.?!…]["»)]?\s*$/.test(d.word) || m.start - d.end > 1.5)) clore();
    (cur ||= { v, words: [] }).words.push(m);
  }
  clore(); return out;
}
const perte = (a, b) => { const s = Math.round(b - a), m = Math.floor(s / 60); return { start: r2(a), end: r2(b), text: `[passage non transcrit par Whisper : ${m ? `${m} min${s % 60 ? ' ' + String(s % 60).padStart(2, '0') : ''}` : `${s} s`}]`, perte: r2(b - a) }; };
module.exports = { motsDuBloc, defaut, segments, perte, FANTOME };
