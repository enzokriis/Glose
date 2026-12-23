/* Glose — © Enzo Jadot. Logiciel libre sous licence CeCILL v2.1 (voir LICENCE à la racine du dépôt). */
/* Glose — à qui est chaque mot. Sert au moteur de transcription et à l'interface (app/build.mjs l'inclut) : une seule règle pour les deux.
   mots = [{ word, start, end }] et tours = [{ start, end, voix }], en secondes et dans l'ordre → [voix de chaque mot] (null s'il n'y a aucun tour).
   L'heure des mots est vraie à quelques dixièmes de seconde près. Trancher mot par mot laisse donc la fin d'une question dans la bouche de
   celui qui répond. On cherche plutôt la suite de voix la moins coûteuse sur tout l'entretien : un mot coûte le temps pendant lequel
   quelqu'un d'autre parle, un changement de voix coûte peu à la fin d'une phrase ou après un silence, et davantage au milieu d'une phrase. */
'use strict';
function attribuer(mots, tours) {
  const n = mots.length, V = [...new Set(tours.map(t => t.voix))], K = V.length;
  if (!K) return mots.map(() => null); if (K === 1) return mots.map(() => V[0]);
  const rang = new Map(V.map((v, k) => [v, k])), par = V.map(v => tours.filter(t => t.voix === v)), ici = V.map(() => 0);
  const signe = m => !/[\p{L}\p{N}]/u.test(m.word || ''), ouvre = m => /^[«“(\[—–-]+$/.test(String(m.word || '').trim());      // « ? » seul : il suit le mot d'avant ; « « » seul : le mot d'après
  const choix = []; let C = new Float64Array(K), p = 0;
  for (let i = 0; i < n; i++) {
    const a = mots[i].start, b = Math.max(mots[i].end, a + .08), avec = new Float64Array(K); let dit = 0;
    while (p < tours.length && tours[p].end <= a - 1) p++;
    for (let q = p; q < tours.length && tours[q].start < b; q++) { const x = Math.min(b, tours[q].end) - Math.max(a, tours[q].start); if (x > 0) { avec[rang.get(tours[q].voix)] += x; dit += x; } }
    const cout = V.map((_, k) => {
      if (signe(mots[i])) return 0;
      if (dit) return Math.min(.6, dit - avec[k]);
      const T = par[k]; while (ici[k] + 1 < T.length && T[ici[k] + 1].start <= a) ici[k]++;      // mot tombé dans un silence : la voix la plus proche
      return .15 * Math.min(1, ...[T[ici[k]], T[ici[k] + 1]].filter(Boolean).map(t => Math.max(0, t.start - b, a - t.end)));
    });
    if (!i) { C = Float64Array.from(cout); choix.push(null); continue; }
    const av = mots[i - 1], fin = String(av.word || '').trim();
    let saut = /[.?!…]["»”)]*$/.test(fin) ? .05 : /[,;:]$/.test(fin) ? .2 : .35; if (a - av.end >= .5) saut = Math.min(saut, .1);
    // Whisper oublie parfois le point entre deux blocs, pas la majuscule : la phrase commence avec « Il », pas juste après lui
    const gros = m => /^\p{Lu}/u.test(String(m.word || '').trim());
    if (saut > .1 && !/[.?!…,;:]["»”)]*$/.test(fin)) { if (gros(mots[i])) saut -= .15; else if (gros(av)) saut += .25; }
    if ((signe(mots[i]) && !ouvre(mots[i])) || (signe(av) && ouvre(av))) saut = Infinity;
    let m = 0; for (let k = 1; k < K; k++) if (C[k] < C[m]) m = k;
    const N = new Float64Array(K), d = new Uint8Array(K);
    for (let k = 0; k < K; k++) { const change = C[m] + saut < C[k]; d[k] = change ? m : k; N[k] = (change ? C[m] + saut : C[k]) + cout[k]; }
    C = N; choix.push(d);
  }
  let k = 0; for (let j = 1; j < K; j++) if (C[j] < C[k]) k = j;
  const R = new Array(n); for (let i = n - 1; i >= 0; i--) { R[i] = V[k]; if (i) k = choix[i][k]; }
  return R;
}
if (typeof module !== 'undefined') module.exports = { attribuer };
