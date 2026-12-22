/* Glose — © Enzo Jadot. Logiciel libre sous licence CeCILL v2.1 (voir LICENCE à la racine du dépôt). */
/* Glose — des mots de Whisper et des tours de voix aux segments d'un entretien. Calcul pur, sans accès à l'ordinateur.
   L'interface l'inclut (app/build.mjs) et refait elle-même cet assemblage : la règle se corrige donc sans nouveau téléchargement complet.
   La copie de l'enveloppe sert au texte qui arrive au fil de l'eau. */
'use strict';
const ASSEMBLAGE = (() => {
  const r2 = x => Math.round(x * 100) / 100;
  /* phrases que Whisper invente sur du silence ou de la musique : elles viennent des sous-titres dont il a appris le français */
  const FANTOME = /^\W*(sous[- ]titr(age|es|é)\b.*(radio|société|amara|soustitreur|st['’ ]?501|par la communauté).*|sous-titres réalisés.*|merci d['’]avoir regardé (cette|la) vidéo.*|abonnez-vous.*|❤️.*)$/i;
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
  const deBloc = ({ mots, perdus = [] }, V) => [...segments(mots, V), ...perdus.filter(([a, b]) => b - a >= 2).map(([a, b]) => perte(a, b))].sort((x, y) => x.start - y.start);
  /* blocs = [{ mots: [{ word, start, end, probability }], perdus: [[début, fin]] }], tours = [{ start, end, voix }], en secondes de l'entretien.
     attribuer (attribuer.js) dit à qui est chaque mot, sur tout l'entretien, d'un bloc à l'autre */
  const assembler = (blocs, tours, attribuer) => {
    const M = blocs.flatMap(b => b.mots), V = tours?.length && M.length ? attribuer(M, tours) : null; let k = 0;
    return blocs.flatMap(b => deBloc(b, V && V.slice(k, k += b.mots.length)));
  };
  return { segments, perte, assembler, FANTOME };
})();
if (typeof module !== 'undefined') module.exports = ASSEMBLAGE;
