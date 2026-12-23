/* Glose — © Enzo Jadot. Logiciel libre sous licence CeCILL v2.1 (voir LICENCE à la racine du dépôt). */
/* Glose — temps restant d'une transcription. La vitesse est celle que l'on constate montre en main, du son posé au son posé suivant :
   lecture du modèle à chaque lot et blocs refaits compris. L'annonce descend comme une horloge ; elle ne remonte que si le ralentissement dure. */
'use strict';
module.exports = () => {
  let son = 0, temps = 0, der = null, annonce = null;
  return {
    depart(t) { der = t; },                                     // t en secondes
    pose(duree, manque, t) {
      const dt = der == null ? null : t - der; der = t;
      if (dt == null || dt > 1200) return annonce == null ? null : Math.round(annonce);      // l'ordinateur a dormi : ce temps-là ne dit rien
      son = son * .97 + duree; temps = temps * .97 + dt;
      if (annonce != null) annonce = Math.max(0, annonce - dt);
      if (son < 60) return null;
      const vrai = manque * temps / son;
      annonce = annonce == null ? vrai : annonce + (vrai - annonce) * (vrai > annonce ? .12 : .3);
      if (!manque) annonce = 0;
      return Math.round(annonce);
    }
  };
};
