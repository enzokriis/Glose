/* Glose — © Enzo Jadot. Logiciel libre sous licence CeCILL v2.1 (voir LICENCE à la racine du dépôt). */
/* Glose — transcription locale : téléchargement, vérification et suppression des modèles.
   Seuls des fichiers publics de Glose (versions GitHub) sont téléchargés ; aucun son n'est envoyé. La fiche est attendue avec
   une empreinte inscrite ici, dans l'enveloppe, et chaque fichier avec celle que donne la fiche. Un téléchargement interrompu reprend où il en était. */
'use strict';
const { app } = require('electron');
const RESEAU = require('../reseau.js');
const fs = require('fs'), fsp = fs.promises, path = require('path'), crypto = require('crypto'), zlib = require('zlib');
const { pipeline } = require('stream/promises');
const os = require('os'), { conseiller } = require('./conseil.js');

const TAG = 'transcription-1';
const FICHE = { url: `https://github.com/enzokriis/Glose/releases/download/${TAG}/manifeste.json`, sha256: '13cc84c18e34a51145b2b9188c89c135411ad296e2a6474b9200d6577ceb3fa2' };   // rempli par scripts/transcription-fiche.mjs
const VOIX = true;                                        // la séparation des voix arrive avec le modèle ; false la retire de cette version (l'écran ne la propose plus)
const SOURCE = () => app.isPackaged ? null : process.env.GLOSE_TR_SOURCE || null;                                    // essais : dossier local à la place de GitHub
const base = () => path.join(app.getPath('userData'), 'transcription');
const dir = () => path.join(base(), TAG);
const plat = () => `${process.platform}-${app.runningUnderARM64Translation ? 'arm64' : process.arch}`;
const NOM_OK = n => typeof n === 'string' && n.length < 200 && /^[A-Za-z0-9_@+-][A-Za-z0-9_.@+-]*(\/[A-Za-z0-9_@+-][A-Za-z0-9_.@+-]*)*$/.test(n);
const erreur = (code, message) => Object.assign(new Error(message), { code });
const lireJson = async p => { try { return JSON.parse(await fsp.readFile(p, 'utf8')); } catch { return null; } };
const empreinte = async p => { const h = crypto.createHash('sha256'); await pipeline(fs.createReadStream(p), h); return h.digest('hex'); };
const reseau = e => e.code && typeof e.code === 'string' && /^[a-z-]+$/.test(e.code) ? e : e.code === 'ENOSPC' ? erreur('disque-plein', 'Il n’y a plus assez de place sur le disque.') : erreur('reseau', 'Le téléchargement s’est interrompu. Vérifiez la connexion, puis reprenez : ce qui est déjà reçu est gardé.');

/* ---------- état ---------- */
let dire = () => { }, etat = { phase: 'absent', modele: null, modeles: {}, voix: false, voixPrevue: VOIX, machine: null, conseil: null, recu: 0, total: 0, message: '', code: null }, enCours = null, fiche = null;
function poser(x) { etat = { ...etat, ...x }; dire(etat); return etat; }
const installe = async () => (await lireJson(path.join(dir(), 'installe.json'))) || { groupes: {} };
/* groupes d'une fiche : « moteur » (par ordinateur), « large », « turbo », « voix » (avec sa partie par ordinateur) */
const fichiersDe = (m, g) => { const x = m.groupes?.[g]; return x ? [...(x.commun || []), ...(x[plat()] || [])] : []; };
async function lireFiche() {
  if (fiche) return fiche;
  let t;
  if (SOURCE()) t = await fsp.readFile(path.join(SOURCE(), 'manifeste.json'));
  else {
    if (!FICHE.sha256) throw erreur('reseau', 'Les modèles de transcription ne sont pas encore publiés.');
    try { t = (await RESEAU.download(FICHE.url, { max: 1 << 20 })).data; } catch (e) { throw reseau(e); }
    if (crypto.createHash('sha256').update(t).digest('hex') !== FICHE.sha256) throw erreur('fichier-altere', 'La fiche des modèles n’est pas celle attendue par Glose.');
  }
  const m = JSON.parse(t); const F = ['moteur', 'large', 'turbo', 'voix'].flatMap(g => fichiersDe(m, g));
  if (!F.every(f => NOM_OK(f.nom) && /^[0-9a-f]{64}$/.test(f.sha256 || '') && Number.isInteger(f.taille) && Number.isInteger(f.recu ?? f.taille))) throw erreur('fichier-altere', 'La fiche des modèles est illisible.');
  return fiche = m;
}
const TAILLES = { large: 1080e6, turbo: 574e6 };   // avant d'avoir lu la fiche
/* place libre là où iront les modèles : le dossier n'existe pas encore à la première ouverture */
const libre = async () => { const d = await fsp.statfs(app.getPath('userData')).catch(() => null); return d ? d.bavail * d.bsize : null; };
async function ordinateur(dejaPris) {
  const p = await libre(); return { plateforme: process.platform, puce: (os.cpus()[0]?.model || '').trim(), memoire: os.totalmem() / 2 ** 30, place: p == null ? null : (p + dejaPris) / 1e9 };      // un modèle déjà installé ne compte pas contre lui
}
async function lire() {
  if (enCours) return etat;
  const i = await installe(), ok = i.plat === plat() ? i.groupes : {};
  const modeles = {}; for (const m of ['large', 'turbo']) modeles[m] = { octets: ok[m]?.octets || TAILLES[m], installe: !!(ok[m] && ok.moteur) };
  const machine = await ordinateur(Object.values(ok).reduce((n, g) => n + (g.octets || 0), 0)), avis = conseiller(machine);      // l'interface refait ce conseil d'après « machine »
  const pris = ['darwin-arm64', 'win32-x64', 'linux-x64'].includes(plat());
  const modele = modeles[i.modele]?.installe ? i.modele : ['large', 'turbo'].find(m => modeles[m].installe) || null;
  if (etat.phase === 'erreur' && !modele) return poser({ machine, conseil: avis, modeles, voix: VOIX && !!ok.voix });
  return poser({ phase: !pris ? 'indisponible' : modele ? 'pret' : 'absent', modele, machine, conseil: avis, modeles, voix: VOIX && !!ok.voix, message: pris ? '' : 'La transcription locale demande un Mac Apple Silicon ou un PC Windows 64 bits.', code: null });
}

/* ---------- téléchargement ---------- */
/* un fichier, repris au même octet s'il a été interrompu ; f.gz : reçu compressé */
async function recevoir(f, dest, avance, signal, source = SOURCE()) {
  const part = dest + '.part', taille = f.recu ?? f.taille; let deja = (await fsp.stat(part).catch(() => null))?.size || 0;
  if (deja > taille) { await fsp.rm(part, { force: true }); deja = 0; }
  if (deja < taille) {
    if (source) {
      const s = fs.createReadStream(path.join(source, path.basename(new URL(f.url).pathname)), { start: deja }), lent = +process.env.GLOSE_TR_LENT || 0;
      avance(deja); await pipeline(s, async function* (src) { for await (const c of src) { avance(c.length); if (lent) await new Promise(r => setTimeout(r, lent)); yield c; } }, fs.createWriteStream(part, { flags: 'a' }), { signal });
    } else {
      if (!/^https:\/\/github\.com\/enzokriis\/Glose\/releases\/download\/[a-z0-9-]+\/[A-Za-z0-9_.-]+$/i.test(f.url)) throw erreur('fichier-altere', 'adresse non autorisée');
      const ctl = new AbortController(), arret = () => ctl.abort(); signal.addEventListener('abort', arret, { once: true }); let t; const garde = () => { clearTimeout(t); t = setTimeout(arret, 60000); };
      try {
        garde(); const r = await RESEAU.fetch(f.url, { signal: ctl.signal, ...(deja ? { headers: { Range: `bytes=${deja}-` } } : {}) });
        if (r.status !== 206 && !(r.ok && r.body)) throw new Error('refusé (' + r.status + ')');
        if (r.status !== 206) deja = 0;                                                        // le serveur renvoie tout : on repart de zéro
        avance(deja); const o = await fsp.open(part, deja ? 'a' : 'w'); let n = deja;
        try { const rd = r.body.getReader(); for (;;) { const { done, value } = await rd.read(); if (done) break; garde(); n += value.length; if (n > taille) throw erreur('fichier-altere', 'Le fichier reçu est plus gros qu’annoncé.'); await o.write(value); avance(value.length); } await o.sync(); } finally { await o.close(); }
        if (n < taille) throw new Error('incomplet');
      } finally { clearTimeout(t); signal.removeEventListener('abort', arret); }
    }
  } else avance(deja);
  if (f.gz) { await pipeline(fs.createReadStream(part), zlib.createGunzip(), fs.createWriteStream(dest + '.tmp')).catch(() => { throw erreur('fichier-altere', `Le fichier ${path.basename(f.nom)} est abîmé. Relancez l’installation.`); }); await fsp.rm(part, { force: true }); }
  else await fsp.rename(part, dest + '.tmp');
  if (await empreinte(dest + '.tmp') !== f.sha256) { await fsp.rm(dest + '.tmp', { force: true }); throw erreur('fichier-altere', `Le fichier ${path.basename(f.nom)} est abîmé. Relancez l’installation.`); }
  if (f.exec && process.platform !== 'win32') await fsp.chmod(dest + '.tmp', 0o755);
  await fsp.rename(dest + '.tmp', dest);
}
/* installe un modèle (« large » ou « turbo »), le moteur et les voix ; « voix » seul pour séparer les voix sans Whisper */
function installer(modele) {
  if (enCours) return enCours.p;
  if (!['large', 'turbo', 'voix'].includes(modele)) modele = etat.conseil?.modele || 'turbo';
  const ctl = new AbortController(); enCours = { ctl };
  return enCours.p = (async () => {
    const avant = etat;
    try {
      poser({ phase: 'telechargement', recu: 0, total: 0, message: '', code: null });
      const m = await lireFiche(), G = (modele === 'voix' ? ['voix'] : ['moteur', modele, ...(VOIX ? ['voix'] : [])]).filter(g => fichiersDe(m, g).length);
      if (modele !== 'voix' && !fichiersDe(m, 'moteur').length) { enCours = null; return poser({ phase: 'indisponible', message: 'La transcription locale demande un Mac Apple Silicon ou un PC Windows 64 bits.' }); }
      await fsp.mkdir(dir(), { recursive: true });
      const F = G.flatMap(g => fichiersDe(m, g)), manque = [], total = F.reduce((s, f) => s + (f.recu ?? f.taille), 0); let recu = 0, der = 0;
      const avance = n => { recu += n; if (Date.now() - der > 200) { der = Date.now(); poser({ recu, total }); } };
      poser({ total });
      for (const f of F) { const st = await fsp.stat(path.join(dir(), f.nom)).catch(() => null); if (st?.size === f.taille && await empreinte(path.join(dir(), f.nom)) === f.sha256) avance(f.recu ?? f.taille); else manque.push(f); }
      const besoin = manque.reduce((s, f) => s + f.taille, 0) * 1.05 + 3e8, place = await libre(), go = n => (Math.ceil(n / 1e8) / 10).toFixed(1).replace('.', ',') + ' Go';
      if (manque.length && place != null && place < besoin) throw erreur('disque-plein', `Le disque est presque plein : il manque ${go(besoin - place)} pour ce modèle. Libérez de la place, puis réessayez.`);
      for (const f of manque) { const dest = path.join(dir(), f.nom); await fsp.mkdir(path.dirname(dest), { recursive: true }); await recevoir(f, dest, avance, ctl.signal); if (ctl.signal.aborted) throw new Error('arrêt'); }
      const i = await installe(); if (i.plat !== plat()) i.groupes = {}; i.plat = plat(); if (modele !== 'voix') i.modele = modele;
      for (const g of G) i.groupes[g] = { octets: fichiersDe(m, g).reduce((s, f) => s + f.taille, 0), fichiers: fichiersDe(m, g).map(f => f.nom) };
      await fsp.writeFile(path.join(dir(), 'installe.json'), JSON.stringify(i));
      for (const e of await fsp.readdir(base()).catch(() => [])) if (/^transcription-\d+$/.test(e) && e !== TAG) await fsp.rm(path.join(base(), e), { recursive: true, force: true }).catch(() => { });
      enCours = null; etat = { ...etat, phase: 'absent' }; return await lire();
    } catch (e) {
      enCours = null; const pret = !!avant.modele;
      if (ctl.signal.aborted) { etat = { ...etat, phase: 'absent', message: '', code: null }; return await lire(); }
      const x = reseau(e); return poser({ phase: 'erreur', modele: pret ? avant.modele : null, message: x.message, code: x.code });
    }
  })();
}
const annuler = async () => { const e = enCours; if (e) { e.ctl.abort(); await e.p.catch(() => { }); } return etat; };
async function supprimer(modele) {
  await annuler(); const i = await installe();
  const G = modele && modele !== 'tout' ? [modele] : Object.keys(i.groupes);
  if (G.some(g => ['large', 'turbo'].includes(g)) && !['large', 'turbo'].some(g => i.groupes[g] && !G.includes(g)) && i.groupes.moteur) G.push('moteur');      // plus de modèle : le moteur ne sert plus
  for (const g of new Set(G)) { for (const f of i.groupes[g]?.fichiers || []) if (NOM_OK(f)) await fsp.rm(path.join(dir(), f), { force: true }); delete i.groupes[g]; }
  if (Object.keys(i.groupes).length) await fsp.writeFile(path.join(dir(), 'installe.json'), JSON.stringify(i)); else await fsp.rm(dir(), { recursive: true, force: true });
  etat = { ...etat, phase: 'absent', recu: 0, total: 0 }; return lire();
}
module.exports = { TAG, base, dir, plat, lireJson, empreinte, libre, reseau, NOM_OK, recevoir, lire, installer, annuler, supprimer, erreur, suivre: f => { dire = f; }, enTelechargement: () => !!enCours };
