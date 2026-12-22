/* Glose — © Enzo Jadot. Logiciel libre sous licence CeCILL v2.1 (voir LICENCE à la racine du dépôt). */
/* Glose — transcription locale (Whisper). Rien ne sort de l'ordinateur : seuls les modèles, publics, sont téléchargés. */
'use strict';
const { app } = require('electron');
const MODELES = require('./modeles.js'), FILE = require('./file.js');
function register(ipcMain, safe, { envoyer, lisible }) {
  MODELES.suivre(e => envoyer('tr-etat', e)); FILE.configurer({ dire: t => envoyer('tr-tache', t), autoriser: lisible });
  const h = (nom, f) => ipcMain.handle('tr:' + nom, safe(f));
  h('etat', async () => MODELES.lire());
  h('installer', async m => MODELES.installer(m)); h('annulerInstallation', async () => MODELES.annuler());
  h('supprimer', async m => { if (FILE.occupe()) throw new Error('Une transcription est en cours.'); return MODELES.supprimer(m); });
  h('ajouter', async o => FILE.ajouter(o));
  h('file', async () => { const T = await FILE.charger(); FILE.tourner(); return [...T.values()].sort((a, b) => a.rang - b.rang).map(FILE.vue); });
  h('pause', async id => FILE.suspendre(id)); h('reprendre', async id => FILE.poursuivre(id));
  h('annuler', async id => FILE.oublier(id)); h('oublier', async id => FILE.oublier(id)); h('resultat', async id => FILE.resultat(id));
  app.on('will-quit', FILE.quitter);
  return { quitter: FILE.quitter, enCours: FILE.enCours };                          // appelé quand la fenêtre de Glose est fermée pour de bon, et non à la demande de quitter : l'utilisateur peut y renoncer
}
module.exports = { register };
