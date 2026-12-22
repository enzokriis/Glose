/* Glose — © Enzo Jadot. Logiciel libre sous licence CeCILL v2.1 (voir LICENCE à la racine du dépôt). */
/* Glose — transcription locale : quel modèle conseiller sur cet ordinateur. Un conseil, jamais une contrainte : le choix reste à l'utilisateur.
   Seuils provisoires, à revoir après les mesures de janvier 2027 sur un MacBook Air M2 de 8 Go. */
'use strict';
const SEUILS = { memoire: 15, placeLarge: 1.5, placeTurbo: 1 };       // Go. « 16 Go » s'annonce parfois 15,8
/* m : { plateforme, puce, memoire, place } en Go (place null si inconnue) → { modele, raison, puce, memoire, place } */
function conseiller(m) {
  const go = Math.round(m.memoire), ici = m.plateforme === 'darwin' ? 'Ce Mac' : 'Cet ordinateur', dire = (modele, raison) => ({ modele, raison, puce: m.puce || '', memoire: go, place: m.place == null ? null : Math.floor(m.place * 10) / 10 });
  if (m.place != null && m.place < SEUILS.placeTurbo) return dire('turbo', `Il reste peu de place sur le disque : le modèle rapide est le plus petit, mais il faut libérer environ 1 Go.`);
  if (m.plateforme !== 'darwin') return dire('turbo', 'Sans puce Apple, le modèle rapide est le plus adapté à un long entretien.');
  if (m.memoire < SEUILS.memoire) return dire('turbo', `${ici} a ${go} Go de mémoire : le modèle rapide en laisse à vos autres applications.`);
  if (m.place != null && m.place < SEUILS.placeLarge) return dire('turbo', 'Il reste peu de place sur le disque : le modèle rapide est deux fois plus petit.');
  return dire('large', `${ici} a ${go} Go de mémoire : il peut faire tourner le modèle le plus précis.`);
}
module.exports = { conseiller, SEUILS };
