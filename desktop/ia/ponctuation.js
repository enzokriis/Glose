/* Glose — © Enzo Jadot. Logiciel libre sous licence CeCILL v2.1 (voir LICENCE à la racine du dépôt). */
/* Glose — ponctuation d'une transcription importée : Whisper la perd parfois au milieu d'un entretien.
   Un petit modèle (punctuate-all, licence MIT, 280 Mo) place les points, virgules et points d'interrogation, sur l'ordinateur.
   Il ne sait qu'ajouter des signes : aucun mot ne peut être changé. Téléchargé à la première demande, puis utilisé hors ligne. */
'use strict';
const { app, utilityProcess } = require('electron'); const fs = require('fs'), fsp = fs.promises, path = require('path'), os = require('os'), crypto = require('crypto');
const RESEAU = require('../reseau.js'), M = require('../transcription/modeles.js');
const TAG = 'ponctuation-1', FICHE = { url: `https://github.com/enzokriis/Glose/releases/download/${TAG}/manifeste.json`, sha256: 'b4af4efd0a271815b6b10361b019e0ec90adb795cd49868d06de73586440b2e0' };   // rempli par scripts/transcription-fiche.mjs
const SOURCE = () => app.isPackaged ? null : process.env.GLOSE_PONCT_SOURCE || null;                                    // essais : dossier local à la place de GitHub
const base = () => path.join(app.getPath('userData'), 'ponctuation'), dir = () => path.join(base(), TAG);
let dire = () => { }, etat = { phase: 'inconnu', octets: 300e6 }, enCours = null, moteur = null, seq = 0; const attente = new Map();
const poser = x => { etat = { ...etat, ...x }; dire('ponct-etat', etat); return etat; };

async function lire() {
  if (enCours) return etat;
  const i = await M.lireJson(path.join(dir(), 'installe.json')), publie = !!(SOURCE() || FICHE.sha256);
  return poser({ phase: i?.plat === M.plat() ? 'pret' : !publie || !['darwin-arm64', 'win32-x64', 'linux-x64'].includes(M.plat()) ? 'indisponible' : 'absent', message: '' });
}
async function fiche() {
  if (SOURCE()) return JSON.parse(await fsp.readFile(path.join(SOURCE(), 'manifeste.json'), 'utf8'));
  const t = (await RESEAU.download(FICHE.url, { max: 1 << 20 })).data;
  if (crypto.createHash('sha256').update(t).digest('hex') !== FICHE.sha256) throw M.erreur('fichier-altere', 'La fiche du modèle n’est pas celle attendue par Glose.');
  return JSON.parse(t);
}
function installer() {
  if (enCours) return enCours.p;
  const ctl = new AbortController(); enCours = { ctl };
  return enCours.p = (async () => {
    try {
      poser({ phase: 'telechargement', recu: 0, total: 0, message: '' });
      const g = (await fiche()).groupes?.ponctuation || {}, F = [...(g.commun || []), ...(g[M.plat()] || [])];
      if (!g[M.plat()]?.length || !F.every(f => M.NOM_OK(f.nom) && /^[0-9a-f]{64}$/.test(f.sha256 || '') && Number.isInteger(f.taille) && Number.isInteger(f.recu ?? f.taille))) throw M.erreur('fichier-altere', 'La fiche du modèle est illisible.');
      const total = F.reduce((n, f) => n + (f.recu ?? f.taille), 0), place = await M.libre(); let recu = 0, der = 0;
      if (place != null && place < total * 1.1 + 2e8) throw M.erreur('disque-plein', 'Le disque est presque plein : libérez environ 600 Mo, puis réessayez.');
      const avance = n => { recu += n; if (Date.now() - der > 200) { der = Date.now(); poser({ recu, total }); } }; poser({ total });
      await fsp.mkdir(dir(), { recursive: true });
      for (const f of F) {
        const dest = path.join(dir(), path.basename(f.nom)), st = await fsp.stat(dest).catch(() => null);
        if (st?.size === f.taille && await M.empreinte(dest) === f.sha256) { avance(f.recu ?? f.taille); continue; }
        await M.recevoir(f, dest, avance, ctl.signal, SOURCE()); if (ctl.signal.aborted) throw new Error('arrêt');
      }
      await fsp.writeFile(path.join(dir(), 'installe.json'), JSON.stringify({ plat: M.plat(), octets: total }));
      for (const e of await fsp.readdir(base()).catch(() => [])) if (e !== TAG) await fsp.rm(path.join(base(), e), { recursive: true, force: true }).catch(() => { });
      enCours = null; return await lire();
    } catch (e) {
      enCours = null; if (ctl.signal.aborted) return lire();
      const x = M.reseau(e); return poser({ phase: 'erreur', message: x.message, code: x.code });
    }
  })();
}
const annuler = async () => { const e = enCours; if (e) { e.ctl.abort(); await e.p; } return etat; };
async function supprimer() { await annuler(); arreter(); await fsp.rm(base(), { recursive: true, force: true }); return lire(); }

/* calcul dans un processus à part, fermé dès que le texte est ponctué : la mémoire est rendue */
function arreter() { try { moteur?.kill(); } catch { } moteur = null; }
function demarrer() {
  if (moteur) return moteur;
  const p = moteur = utilityProcess.fork(path.join(__dirname, 'moteur.js'), [], { serviceName: 'Glose — ponctuation', stdio: 'ignore' });
  p.on('message', m => { const a = attente.get(m.id); if (!a) return; attente.delete(m.id); m.t === 'error' ? a.non(new Error(m.msg)) : a.oui(m.signes); if (!attente.size) arreter(); });
  p.on('exit', () => { if (moteur === p) moteur = null; for (const [id, a] of attente) if (a.p === p) { attente.delete(id); a.non(new Error('la ponctuation s’est interrompue')); } });
  return p;
}
async function ponctuer(mots) {
  if (!Array.isArray(mots) || !mots.length || mots.length > 2e5) return [];
  if ((await lire()).phase !== 'pret') throw new Error('Le modèle de ponctuation n’est pas installé.');
  const p = demarrer(), id = ++seq, threads = Math.max(1, Math.min(4, Math.floor((os.cpus().length || 2) / 2)));
  return new Promise((oui, non) => { attente.set(id, { oui, non, p }); p.postMessage({ t: 'ponctuer', id, dir: dir(), threads, mots: mots.map(String) }); });
}
function register(ipcMain, safe, envoyer) {
  dire = envoyer;
  for (const [n, f] of Object.entries({ etat: lire, installer, annuler, supprimer, ponctuer })) ipcMain.handle('ponct:' + n, safe(async x => f(x)));
  app.on('before-quit', arreter);
}
module.exports = { register };
