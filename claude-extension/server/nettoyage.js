/* Glose — © Enzo Jadot. Logiciel libre sous licence CeCILL v2.1 (voir LICENCE à la racine du dépôt). */
/* Guide de nettoyage d'une transcription, donné à Claude étape par étape par glose_a_nettoyer, et contrôles automatiques.
   Une étape n'est envoyée qu'au moment où elle sert : relire tout le guide à chaque appel encombrerait la conversation.
   Les exemples sont inventés. Ne jamais y mettre un mot, un nom ou une situation tirés d'un vrai entretien : le dépôt est public. */
'use strict';

const PRINCIPES = `Le but : un texte lisible et citable, avec les mots exacts de la personne. Une citation publiée viendra de ce texte.
1. Les mots prononcés sont intouchables. Ne reformulez pas, ne résumez pas, ne complétez pas. La syntaxe orale et les fautes restent : « j'sais pas », « y a », « c'est pas », « les gens il disent ».
2. Trois gestes seulement : corriger ce que la machine a mal entendu, retirer ce qui encombre sans rien dire (« euh », répétitions), ponctuer.
3. Dans le doute, signalez avec a_verifier : le chercheur a l'enregistrement, pas vous. Un signalement utile vaut mieux qu'une correction devinée.
4. Le chercheur relit chaque proposition : faites-les petites, justes, et données avec une raison dès que des mots changent.`;

const LECTURE = `Étape 1. Lire (avant toute proposition)
- Lisez l'entretien en entier avec glose_lire_source. Un mot obscur au § 4 s'éclaire souvent au § 60.
- Notez pour vous : qui parle et avec quel rôle ; le métier, le lieu, l'époque ; les tics de langage de chacun (à respecter).
- Relevez les noms propres, les sigles et les termes de métier, avec toutes leurs orthographes et leurs §. Pour chacun, choisissez une seule forme : celle de la liste du projet, sinon celle que le contexte impose (lieu, institution ou personnalité connus, sigle développé ailleurs). Sinon, gardez la forme la plus fréquente et signalez une seule fois « orthographe à confirmer ».
- Un nom peut être un pseudonyme posé par Glose. Ne cherchez jamais à retrouver la vraie personne, et ne remplacez pas un nom cohérent par un autre.`;

const VOIX_SANS = `Étape 2. Attribuer les tours de parole (cette source n'en a pas)
- Whisper colle questions et réponses. Déduisez les tours du dialogue : l'enquêteur questionne, relance, acquiesce ; l'enquêté raconte, dit « je » de son métier et de sa vie.
- Un tour à CHAQUE changement de personne, du début à la fin, même pour un « d'accord » isolé qui coupe un récit : il faut alors deux tours, celui de l'enquêteur puis le retour à l'enquêté.
- Au milieu d'un paragraphe, donnez « debut » : les 4 à 8 premiers mots exacts, présents une seule fois. En tête de paragraphe, ne donnez pas « debut ».
- Plusieurs enquêtés : séparez-les par ce qu'ils disent d'eux (parcours, fonction, « comme disait mon collègue »). Si rien ne les distingue sur un passage, attribuez au plus probable et signalez-le à l'étape 3 (« qui parle ? »).
Exemple : « Vous étiez combien à l'atelier ? Une dizaine. D'accord. Et puis ça a fondu. »
→ Enquêteur (en tête) · Enquêté, debut « Une dizaine » · Enquêteur, debut « D'accord » · Enquêté, debut « Et puis ça a fondu ».`;

const VOIX_AVEC = `Étape 2. Vérifier les tours de parole (cette source en a déjà)
Ils viennent souvent d'une séparation automatique des voix, faite sur le son. Elle est fiable sur les longues prises de parole et se trompe aux jointures, quand on se coupe la parole. Ne refaites donc pas les tours : contrôlez les jointures.
Cherchez, au début et à la fin de chaque tour :
- une question de l'enquêteur, ou sa relance, restée dans la réponse ;
- un acquiescement (« d'accord », « ah oui ») avalé par le récit, ou qui a emporté les premiers mots de la suite ;
- le dernier mot d'une phrase passé chez le voisin, ou une phrase coupée en deux entre deux personnes ;
- une réponse dans la bouche de celui qui vient de poser la question.
Puis tranchez :
- Le dialogue ne laisse qu'une lecture possible : proposez le tour, avec les libellés déjà présents, sans rien changer d'autre. Pensez au retour : si vous rendez deux mots à l'enquêteur au milieu d'un récit, ajoutez le tour qui rend la suite à l'enquêté.
- Plusieurs lectures tiennent : ne changez rien ; à l'étape 3, signalez ces quelques mots avec a_verifier et la raison « qui parle ? ».
- Rien ne cloche : passez à l'étape 3 sans envoyer de tour. Une seconde personne interrogée ou un avis contraire ne sont pas des erreurs.
Un même libellé sur deux paragraphes de suite est normal. Laissez « Voix 1 », « Voix 2 » : le chercheur les nomme en les écoutant. Dites-lui dans le bilan qui semble être qui.
Exemple : « Voix 2 : On fermait à minuit. Et le dimanche aussi ? Le dimanche, non. » (Voix 1 pose les questions)
→ Voix 1, debut « Et le dimanche aussi » · Voix 2, debut « Le dimanche, non ».
Exemple : « Voix 1 : tard. D'accord. » après « Voix 2 : Ça finissait » → Voix 2 (en tête, sans « debut ») · Voix 1, debut « D'accord ».`;

const CORRECTIONS = `Étape 3. Corriger, par tranches de 20 à 30 paragraphes, du début à la fin avec le même soin
Pour chaque paragraphe, dans cet ordre.

A. Ce que la machine a mal entendu
- Test : la phrase a-t-elle un sens dans cet entretien ? Sinon, dites-la à voix haute et cherchez les mots de même son qui en ont un, dans le vocabulaire de la personne.
- Ne corrigez que si le son est proche ET le sens évident. Un seul des deux : a_verifier. De même si la correction retourne ou déplace le sens : ne corrigez pas en prévenant dans le bilan, signalez, avec votre hypothèse dans la raison.
- Vérifiez aussi homophones et accords inaudibles (« ces » / « ses », « on a » / « on n'a » : au sens), mots collés ou coupés, sigles, et les noms relevés à l'étape 1, partout où ils apparaissent.
- Une faute qui s'entend est à la personne : laissez-la. Une faute qui ne s'entend pas est à la machine : corrigez-la.
- « Sous-titres réalisés par… », « Merci d'avoir regardé cette vidéo » : inventés dans un silence, supprimez. Une suite de phrases absurdes, ou la même phrase en boucle : des paroles sont perdues, signalez-la entière avec a_verifier, sans la supprimer ni la réécrire.

B. Ce qui encombre
- Retirez « euh », « heu », « hum », les mots répétés sans intention et les débuts aussitôt repris.
- Gardez « ben », « voilà », « du coup », « enfin », « en fait », « quoi », « hein », l'insistance (« non, non, jamais »), les phrases en suspens (« … »), les rires et silences notés.
- Un début n'est repris que si la suite redit la même chose. S'il apporte un mot ou une idée de plus, gardez tout : « ils étaient dix, non, douze », « une question d'argent, une question de fierté ».

C. La lecture
- Points, virgules, points d'interrogation, majuscules, « … » pour une phrase abandonnée. Coupez les phrases sans fin là où la voix se pose ; ne déplacez pas un mot.
- Une phrase coupée par un changement de paragraphe n'a ni point ni majuscule à la coupure.

Avant → après
- « le four il était en pagne depuis mardi » → « en panne » (raison : mal entendu)
- « Euh, je, je suis arrivée en, en juin » → « Je suis arrivée en juin »
- « on a repris le, enfin, on a racheté le fournil » → « on a racheté le fournil »
- « enfin, c'était pas simple » → inchangé : « enfin » nuance
- « y a personne qui voulait la nuit » → inchangé : c'est sa façon de parler
- « j'ai travaillé avec Morvan, Morvent, au lycée » → une seule forme, « Morvan » (raison : même personne au § 12)
- « on livrait les écoles et les pattes » → a_verifier (raison : « EHPAD » ou « les pâtes » ?)
Fautes à ne pas faire
- « j'sais pas » → « je ne sais pas » ; « on » → « nous » ; « ça » → « cela » : c'est récrire.
- « il gueulait » → « il criait » ; retirer « voilà » parce qu'il revient souvent : c'est lisser.
- Remplacer un mot rare par un mot courant : c'est peut-être un terme de métier. Cherchez-le ailleurs dans le texte, sinon signalez.
- Corriger un fait (date, chiffre, nom d'institution) que la personne a dit de travers : ce sont ses mots.

Forme de l'envoi
- « avant » : la copie exacte des quelques mots, présente une seule fois dans le paragraphe. Une correction par endroit, sans chevauchement.
- Séparez une erreur d'écoute de la ponctuation voisine : le chercheur accepte la mise en forme en bloc et juge les mots un par un.
- « raison » dès que des mots changent, en moins de dix mots.
- Ne touchez ni aux horodatages, ni aux noms de locuteurs en tête, ni à « [passage non communiqué] » et « [passage non transcrit par Whisper : …] ».
- a_verifier : « apres » identique à « avant », quelques mots, et une raison qui dit quoi écouter. Réservez-le à ce qui change le sens : trop de signalements, et plus aucun n'est écouté.

Avant chaque envoi, relisez votre liste : ai-je changé un mot que la personne a pu dire ? ai-je retiré autre chose qu'une hésitation ou une reprise ? la phrase obtenue se lit-elle d'un trait ? Retirez ce dont vous n'êtes pas sûr, ou signalez-le.`;

const BILAN = `Étape 4. Contrôler, puis rendre compte
- Traitez les points ci-dessus : renvoyez une correction au même endroit pour remplacer la précédente. Un point listé n'est pas forcément une faute (« non, non » est une insistance).
- Si un quart de l'entretien a reçu beaucoup moins de corrections que les autres, relisez-le : l'attention baisse en fin de texte.
Bilan pour le chercheur, en dix lignes au plus, sans jargon ni outil cité :
1. ce qui est proposé : corrections de mots, retouches, tours de parole ;
2. les noms et sigles uniformisés, et ceux dont l'orthographe est à confirmer ;
3. les passages à réécouter en priorité, avec leur § et la question à trancher (cinq au plus, les plus lourds de sens) ;
4. ce que vous n'avez pas pu faire : paroles perdues, voix indécises.
Rappelez que rien n'est changé tant qu'il n'a pas accepté. Ne commentez pas le fond de l'entretien.`;

/* ---------- contrôles faits par l'outil : ce qu'une consigne ne suffit pas à garantir ---------- */
const nb = (re, t) => (t.match(re) || []).length;
const plat = t => String(t || '').replace(/[’‘ʼ]/g, "'").replace(/[\u00a0\u202f]/g, ' ');
const L0 = '(?<![\\p{L}\\p{N}])', L1 = "(?![\\p{L}\\p{N}'])";
const mot = (s, f = 'giu') => new RegExp(L0 + '(?:' + s + ')' + L1, f);
const NEG = new RegExp(L0 + "(?:ne(?![\\p{L}\\p{N}'])|n')", 'giu');
/* [ce qui est ajouté, ce qui est perdu] : une forme orale remplacée par sa forme écrite */
const LISSAGES = [
  ['« ne » ajouté', NEG, null],
  ['« il y a » pour « y a »', mot("il y (?:a|avait|en a)"), new RegExp("(?<!il )" + L0 + "y (?:a|avait|en a)" + L1, 'giu')],
  ['« je » pour « j\' »', mot('je'), new RegExp(L0 + "j'(?=[^aeiouyhàâéèêëîïôûœ])", 'giu')],
  ['« tu » pour « t\' »', mot('tu'), new RegExp(L0 + "t'(?=[aeiouyhéêè])", 'giu')],
  ['« cela » pour « ça »', mot('cela'), mot('ça')],
  ['« nous » pour « on »', mot('nous'), mot('on')],
];
/* une correction à refuser, avec son motif ; une raison donnée lève le refus d'un lissage (« ne » peut vraiment avoir été mal entendu) */
const REPERES = /\[\d{1,2}(?::\d{2}){1,2}\]|\[passage non [^\]]*\]/g;
function refus(avant, apres, raison) {
  const a = plat(avant), b = plat(apres);
  if ((a.match(REPERES) || []).join() !== (b.match(REPERES) || []).join()) return 'touche à un horodatage ou à un passage réservé : laissez-le hors de « avant »';
  if (raison && String(raison).trim()) return null;
  for (const [nom, plus, moins] of LISSAGES) if (nb(plus, b) > nb(plus, a) && (!moins || nb(moins, b) < nb(moins, a))) return `${nom} : la façon de parler se garde. Si c'est vraiment ce qui est dit, renvoyez avec une raison`;
  return null;
}
/* les seuls mots qui changent, comme Glose les retient (relReduire, app/src/relecture.js) : pour repérer deux corrections du même endroit */
function noyau(at, avant, apres) {
  const A = avant.length, B = apres.length, mot = c => c != null && !/\s/.test(c);
  let a = 0; while (a < A && a < B && avant[a] === apres[a]) a++;
  let b = 0; while (b < A - a && b < B - a && avant[A - 1 - b] === apres[B - 1 - b]) b++;
  while (a > 0 && mot(avant[a - 1]) && ((a < A && mot(avant[a])) || (a < B && mot(apres[a])))) a--;
  while (b > 0 && mot(avant[A - b]) && ((A - b > 0 && mot(avant[A - b - 1])) || (B - b > 0 && mot(apres[B - b - 1])))) b--;
  if (a >= A - b) {
    if (avant.slice(0, a).trim()) { while (a > 0 && !mot(avant[a - 1])) a--; while (a > 0 && mot(avant[a - 1])) a--; }
    else { while (b > 0 && !mot(avant[A - b])) b--; while (b > 0 && mot(avant[A - b])) b--; }
  }
  return [at + a, at + A - b];
}
const croise = (x, y) => x[0] < y[1] && y[0] < x[1];

/* ce qui a été envoyé, gardé en mémoire le temps que l'extension tourne : source → { par: Map(§ → { texte, L }), tours } */
const ENVOIS = new Map();
const envoi = id => { if (!ENVOIS.has(id)) ENVOIS.set(id, { par: new Map(), tours: 0 }); return ENVOIS.get(id); };
function retenir(id, i, texte, c) {
  const E = envoi(id), p = E.par.get(i), L = p && p.texte === texte ? p.L : [], n = noyau(c.at, texte.slice(c.at, c.at + c.len), c.a_verifier ? '' : c.apres);
  E.par.set(i, { texte, L: [...L.filter(x => x.a_verifier !== c.a_verifier || !(croise(x.n, n) || (x.n[0] === n[0] && x.n[1] === n[1]))), { ...c, a_verifier: c.a_verifier, n }] });
}
const retenirTours = (id, n) => { envoi(id).tours += n; };

const HESIT = /^(e+u+h*|h+e+u+h*|h+u+m+|h*m{2,}h*|e+h+)$/;
const mots = t => plat(t).toLowerCase().replace(/'/g, "' ").match(/[\p{L}\p{N}]+'?/gu) || [];
function dedouble(w) { const o = []; for (const x of w) { if (HESIT.test(x)) continue; o.push(x); for (let n = 1; n <= 4 && 2 * n <= o.length; n++) if (o.slice(-n).join() === o.slice(-2 * n, -n).join()) { o.length -= n; break; } } return o.join(' '); }
const DOUBLES = new Set(['nous', 'vous', 'non', 'oui', 'si', 'très', 'bien', 'jamais', 'là', 'plus', 'tout', 'trop', 'ha', 'ah']);
const entete = t => t.replace(/^(?:[^:\n]{1,40} : )?(?:\[[\d:]+\]\s*)?/, '');
const extrait = (t, at, n = 24) => (at > n ? '…' : '') + t.slice(Math.max(0, at - n), at + n).trim() + (at + n < t.length ? '…' : '');
const liste = (t, L, max = 12) => L.length ? `\n${t} (${L.length}) :\n${L.slice(0, max).map(x => '- ' + x).join('\n')}${L.length > max ? '\n- …' : ''}` : '';

/* relecture mécanique du texte tel qu'il serait si tout était accepté */
function controle(s) {
  const E = ENVOIS.get(s.id); if (!E) return `Rien n'a été envoyé pour « ${s.nom} » depuis l'ouverture de Claude : faites d'abord les étapes 2 et 3.`;
  const N = s.paragraphes.length, parts = Math.min(4, N), quarts = Array(parts).fill(0), hes = [], rep = [], longs = [], chg = []; let c = 0, f = 0, v = 0;
  s.paragraphes.forEach((t, k) => {
    const p = E.par.get(k + 1), L = (p && p.texte === t ? p.L : []).slice().sort((x, y) => y.at - x.at), q = Math.floor(k * parts / N); let out = t;
    for (const x of L) {
      if (x.a_verifier) { v++; continue; }
      const av = t.slice(x.at, x.at + x.len); quarts[q]++;
      if (dedouble(mots(av)) === dedouble(mots(x.apres))) f++; else { c++; if (!x.raison) chg.push(`§ ${k + 1} « ${av.slice(0, 60)} » → « ${x.apres.slice(0, 60)} »`); }
    }
    // de la fin vers le début, au noyau de chaque correction : deux « avant » peuvent partager un mot voisin
    for (const x of L.filter(x => !x.a_verifier).sort((x, y) => y.n[0] - x.n[0])) { const a = x.n[0] - x.at, z = x.at + x.len - x.n[1]; out = out.slice(0, x.n[0]) + x.apres.slice(a, x.apres.length - z) + out.slice(x.n[1]); }
    out = entete(out);
    for (const m of out.matchAll(new RegExp(L0 + '(?:e+u+h*|h+e+u+h*|h+u+m+)' + L1, 'giu'))) hes.push(`§ ${k + 1} « ${extrait(out, m.index)} »`);
    for (const m of out.matchAll(new RegExp(L0 + "([\\p{L}']+),? \\1" + L1, 'giu'))) if (!DOUBLES.has(m[1].toLowerCase())) rep.push(`§ ${k + 1} « ${extrait(out, m.index)} »`);
    for (const ph of out.split(/[.?!…]+/)) if (ph.trim().split(/\s+/).length > 90) longs.push(`§ ${k + 1} « ${ph.trim().slice(0, 50)}… » (${ph.trim().split(/\s+/).length} mots)`);
  });
  return `Contrôle de « ${s.nom} », comme si tout était accepté\nEnvoyé : ${c} correction(s) de mots, ${f} retouche(s), ${E.tours} tour(s) de parole, ${v} passage(s) à réécouter.${parts > 1 ? `\nRépartition du début à la fin : ${quarts.join(' · ')}.` : ''}`
    + liste('Des mots changent sans raison donnée ; vérifiez que ce sont bien des erreurs d\'écoute', chg, 20) + liste('Hésitations restantes', hes) + liste('Mots répétés', rep) + liste('Phrases très longues, sans ponctuation', longs)
    + (chg.length + hes.length + rep.length + longs.length ? '' : '\nRien à reprendre sur la forme.');
}

/* étape demandée, pour une source donnée */
const ETAPES = ['voix', 'corrections', 'controle'];
function etape(nom, s) {
  if (nom === 'voix') return s.locuteurs.length ? VOIX_AVEC + `\n\nLibellés présents : ${s.locuteurs.map(l => l.nom + (l.role ? ` (${l.role})` : '')).join(', ')}.` : VOIX_SANS;
  if (nom === 'corrections') return CORRECTIONS;
  if (nom === 'controle') return controle(s) + '\n\n' + BILAN;
  throw new Error(`Étape inconnue : « ${nom} ». Étapes : ${ETAPES.join(', ')}.`);
}
const SUITE = `Déroulé, pour chaque entretien : 1. lire en entier ; 2. glose_a_nettoyer avec etape « voix », puis glose_proposer_locuteurs s'il y a lieu ; 3. etape « corrections », puis glose_proposer_corrections par tranches ; 4. etape « controle », puis le bilan. Demandez chaque étape au moment de la faire, même si vous pensez la connaître : elle donne la méthode, des exemples et les pièges.`;

module.exports = { PRINCIPES, LECTURE, SUITE, ETAPES, etape, refus, noyau, croise, retenir, retenirTours, controle };
