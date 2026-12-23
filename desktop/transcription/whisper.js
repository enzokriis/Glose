/* Glose — © Enzo Jadot. Logiciel libre sous licence CeCILL v2.1 (voir LICENCE à la racine du dépôt). */
/* Glose — transcription locale : whisper.cpp dans un processus à part, plusieurs blocs par lancement (le modèle n'est lu qu'une fois).
   S'il échoue ou si on l'arrête, les blocs déjà écrits sont gardés. */
'use strict';
const { spawn } = require('child_process');
const fsp = require('fs').promises, path = require('path');
const { erreur } = require('./modeles.js');
const lireJson = async p => { try { return JSON.parse(await fsp.readFile(p, 'utf8')); } catch { return null; } };

/* noms : fichiers WAV de rep, dans l'ordre ; surBloc(nom, json) à chaque résultat. Rend { faits, code, gpu } */
function lancer({ moteur, modele, dtw, rep, noms, langue, fils, vocabulaire, sansGpu, reglages = {}, signal, surBloc }) {
  return new Promise((res, rej) => {
    const opt = Object.entries({ faisceau: '-bs', essais: '-bo', entropie: '-et', confiance: '-lpt', silence: '-nth' }).flatMap(([n, o]) => Number.isFinite(reglages[n]) ? [o, String(reglages[n])] : []);
    const args = ['-m', modele, '-l', langue || 'fr', '-t', String(fils), '-ojf', '-dtw', dtw, '-nfa', '-np',
      ...(vocabulaire ? ['-mc', '224', '--carry-initial-prompt', '--prompt', vocabulaire] : ['-mc', '0']), ...(sansGpu ? ['-ng'] : []), ...opt, ...noms];
    let p; try { p = spawn(moteur, args, { cwd: rep, stdio: ['ignore', 'ignore', 'pipe'], windowsHide: true }); } catch (e) { return rej(erreur('moteur-arrete', 'Le moteur de transcription n’a pas pu démarrer.')); }
    let k = 0, occupe = null, err = '', inerte = 0, tic = Date.now(), fini = false;
    p.stderr.on('data', d => { err = (err + d).slice(-4000); });
    // un résultat est complet quand le moteur est passé au bloc suivant, ou dès qu'il se lit en entier
    const ramasser = () => occupe ||= (async () => {
      while (k < noms.length) { const f = path.join(rep, noms[k] + '.json'), j = await lireJson(f); if (!j) break; await surBloc(noms[k], j); k++; inerte = 0; await fsp.rm(f, { force: true }); }
    })().finally(() => { occupe = null; });
    // bloqué quinze minutes : on l'arrête. Le temps où l'ordinateur dormait ne compte pas
    const t = setInterval(() => { ramasser().catch(fermer); const m = Date.now(); inerte += Math.min(2000, m - tic); tic = m; if (inerte > 15 * 60000) p.kill('SIGKILL'); }, 400);
    const arret = () => p.kill('SIGKILL'); signal.addEventListener('abort', arret, { once: true }); if (signal.aborted) arret();
    function fermer(e) { if (fini) return; fini = true; clearInterval(t); signal.removeEventListener('abort', arret); p.kill('SIGKILL'); rej(e); }
    p.on('error', () => fermer(erreur('moteur-arrete', 'Le moteur de transcription n’a pas pu démarrer.')));
    p.on('close', async code => {
      if (fini) return; clearInterval(t); signal.removeEventListener('abort', arret);
      try { await occupe; await ramasser(); } catch (e) { return fermer(e); }
      fini = true; res({ faits: k, code, erreur: err });
    });
  });
}
module.exports = { lancer };
