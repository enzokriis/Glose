/* Glose — © Enzo Jadot. Logiciel libre sous licence CeCILL v2.1 (voir LICENCE à la racine du dépôt). */
/* Glose — transcription locale : les réglages qu'un correctif d'interface peut changer sans nouveau téléchargement complet.
   L'interface ne fournit que des nombres, sous un nom de cette table et entre ces bornes. Tout le reste est ignoré et la valeur par défaut sert.
   Jamais de texte, de chemin ni d'option de programme : whisper.js écrit lui-même ses options à partir de ces nombres. */
'use strict';
/* nom: [défaut, minimum, maximum, entier]. Défaut null : l'option n'est pas donnée à Whisper, qui garde la sienne */
const TABLE = {
  // séparation des voix (voix.js)
  voixEmpreinte: [.8, .4, 2],            // s de parole seule pour une empreinte utilisable
  voixSur: [.5, .35, .8],                 // distance (1 − cosinus) moyenne au-dessous de laquelle deux empreintes sont à coup sûr de la même personne
  voixSeuil: [.45, .15, .8],             // distance entre les centres de deux groupes au-dessous de laquelle c'est la même personne, si l'un des deux pèse 1,5 % de la parole au plus
  voixSeuilGrand: [.32, .1, .7],         // la même, si les deux pèsent au moins 5 %
  voixSeconde: [.25, .05, .6],           // la même, quand il ne resterait qu'une personne et que le second groupe pèse au moins 10 %
  voixGarde: [.05, 0, .5],               // seconde écoute : avantage laissé à la première
  voixChange: [.05, 0, .5],              // seconde écoute : coût d'un changement de voix
  voixMin: [40, 15, 400],                 // durée cumulée des empreintes pour compter une personne (chaque instant est vu quatre fois : 40 = environ 10 s de parole)
  // découpe du son (son.js) et blocs ratés (texte.js, file.js) ; Whisper travaille par fenêtres de 30 s
  blocMax: [28, 12, 29],                 // s
  blocMin: [8, 3, 14],
  petitMax: [12, 6, 20],                 // les mêmes, pour les morceaux d'un bloc refait
  petitMin: [3, 2, 9],
  parole: [.3, .1, .6],                  // où placer le seuil de parole entre le bruit de fond (0) et la voix (1)
  rateVide: [2.5, 1, 10],                // s de parole sans aucun mot : bloc raté
  rateDoute: [-1.6, -4, -.5],            // confiance moyenne (logarithme) au-dessous de laquelle un bloc est refait
  rateTroue: [.45, .1, 1.5],             // mots par seconde de parole au-dessous desquels un bloc est refait
  // Whisper (whisper.js)
  faisceau: [null, 1, 6, true],
  essais: [null, 1, 6, true],
  entropie: [null, 1.5, 4],
  confiance: [null, -4, 0],
  silence: [null, .1, 1],
};
/* deux valeurs permises qui, ensemble, ne le sont pas : la paire reprend ses valeurs par défaut.
   Le minimum reste loin du maximum : un bloc avance donc toujours d'au moins 2 s, ce qui plafonne leur nombre */
const PAIRES = [['blocMin', 'blocMax', (a, b) => a * 2 <= b], ['petitMin', 'petitMax', (a, b) => a * 2 <= b], ['petitMax', 'blocMax', (a, b) => a <= b], ['voixSeuilGrand', 'voixSeuil', (a, b) => a <= b]];

/* o : ce que l'interface ou un fichier de tâche propose → tous les réglages, sûrs */
function valider(o) {
  const R = {}, defaut = n => { R[n] = TABLE[n][0]; };
  for (const n of Object.keys(TABLE)) {
    const [, min, max, entier] = TABLE[n], v = o && typeof o === 'object' && Object.hasOwn(o, n) ? o[n] : undefined;
    if (typeof v === 'number' && Number.isFinite(v) && v >= min && v <= max && (!entier || Number.isInteger(v))) R[n] = v; else defaut(n);
  }
  for (let k = 0; k < PAIRES.length; k++) for (const [a, b, ok] of PAIRES) if (!ok(R[a], R[b])) { defaut(a); defaut(b); }      // une paire remise à zéro peut en déranger une autre : on repasse
  return R;
}
/* ce qui s'écarte des valeurs par défaut */
const ecarts = R => Object.fromEntries(Object.entries(valider(R)).filter(([n, v]) => v !== TABLE[n][0]));
module.exports = { valider, ecarts, TABLE };
