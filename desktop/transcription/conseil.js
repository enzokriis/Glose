/* Glose — © Enzo Jadot. Logiciel libre sous licence CeCILL v2.1 (voir LICENCE à la racine du dépôt). */
/* Glose — transcription locale : quel modèle conseiller sur cet ordinateur. Un conseil, jamais une contrainte : le choix reste à l'utilisateur.
   Calcul pur : l'interface l'inclut (app/build.mjs) et l'applique à ce que l'enveloppe dit de l'ordinateur ; seuils et phrases se corrigent donc dans l'application.
   Mesuré le 22 décembre 2026 sur un MacBook Air M2 de 8 Go, applications ouvertes : le modèle précis prend 1,9 Go et va deux fois plus vite que
   l'enregistrement. Un M1 de 8 Go n'a pas été mesuré et son calcul est plus lent : il garde le modèle rapide jusqu'à une mesure. */
'use strict';
const CONSEIL = (() => {
  const SEUILS = { memoire: 7, memoireM1: 15, placeLarge: 1.5, placeTurbo: 1 };       // Go. « 16 Go » s'annonce parfois 15,8
  /* m : { plateforme, puce, memoire, place } en Go (place null si inconnue) → { modele, raison, puce, memoire, place } */
  function conseiller(m) {
    const go = Math.round(m.memoire), ici = m.plateforme === 'darwin' ? 'Ce Mac' : 'Cet ordinateur', dire = (modele, raison) => ({ modele, raison, puce: m.puce || '', memoire: go, place: m.place == null ? null : Math.floor(m.place * 10) / 10 });
    if (m.place != null && m.place < SEUILS.placeTurbo) return dire('turbo', `Il reste peu de place sur le disque : le modèle rapide est le plus petit, mais il faut libérer environ 1 Go.`);
    if (m.plateforme !== 'darwin') return dire('turbo', 'Sans puce Apple, le modèle rapide est le plus adapté à un long entretien.');
    if (m.memoire < (/\bM1\b/.test(m.puce || '') ? SEUILS.memoireM1 : SEUILS.memoire)) return dire('turbo', `${ici} a ${go} Go de mémoire : le modèle rapide en laisse à vos autres applications.`);
    if (m.place != null && m.place < SEUILS.placeLarge) return dire('turbo', 'Il reste peu de place sur le disque : le modèle rapide est deux fois plus petit.');
    return dire('large', `${ici} a ${go} Go de mémoire : il peut faire tourner le modèle le plus précis.`);
  }
  return { conseiller, SEUILS };
})();
if (typeof module !== 'undefined') module.exports = CONSEIL;
