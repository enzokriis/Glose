/* Glose — © Enzo Jadot. Logiciel libre sous licence CeCILL v2.1 (voir LICENCE à la racine du dépôt). */
/* Glose — assistance locale : téléchargement vérifié du modèle et du moteur, puis calcul dans un processus à part.
   Tout se passe sur l'ordinateur : seuls des fichiers publics sont téléchargés (depuis les versions GitHub de Glose),
   aucun texte n'est envoyé. Le moteur tourne dans un processus séparé : s'il échoue, Glose continue sans lui. */
'use strict';
const { app, utilityProcess, powerMonitor } = require('electron');
const RESEAU = require('../reseau.js');   // session à part : l'interface, elle, n'a pas accès au réseau
const fs = require('fs'); const fsp = fs.promises;
const path = require('path'); const os = require('os'); const zlib = require('zlib'); const crypto = require('crypto');
const { pipeline } = require('stream/promises'); const { Readable } = require('stream');

const TAG = 'ia-4';
const MANIFEST = `https://github.com/enzokriis/Glose/releases/download/${TAG}/manifeste.json`;
/* empreinte de la fiche publiée avec « ia-4 » : la fiche donne l'empreinte de chaque fichier, elle-même est donc vérifiée ici.
   Une nouvelle version du modèle prend une nouvelle étiquette et une nouvelle empreinte (transcription/modeles.js fait de même). */
const MANIFEST_SHA = '1074061cda500c9637087f1ba49409b5297a40983a572349ccbedfc7366c3367';
const SOURCE = () => app.isPackaged ? '' : process.env.GLOSE_IA_SOURCE;      // essais hors ligne, jamais dans l'application publiée
const base = () => path.join(app.getPath('userData'), 'ia');
const dir = () => path.join(base(), TAG);
const plat = () => `${process.platform}-${app.runningUnderARM64Translation ? 'arm64' : process.arch}`;
// le modèle de rédaction (3.8) n'est plus utilisé : ses fichiers, s'ils ont été téléchargés, sont supprimés (environ 2,9 Go)
async function cleanupWriter() {
  await fsp.rm(path.join(dir(), 'redaction'), { recursive: true, force: true }).catch(() => { });
  await fsp.rm(path.join(app.getPath('userData'), 'ia-redaction.json'), { force: true }).catch(() => { });
  const p = path.join(dir(), 'installe.json'); const j = await readJson(p);
  if (j && j.redaction) { delete j.redaction; await fsp.writeFile(p, JSON.stringify(j)).catch(() => { }); }
}
let send = () => { };
let state = { phase: 'inconnu' };
let installing = null, engine = null, engineReady = null, seq = 0, crashes = 0;
const pending = new Map();

function setState(s) { state = { ...state, ...s }; send(state); }
async function readJson(p) { try { return JSON.parse(await fsp.readFile(p, 'utf8')); } catch { return null; } }
async function sha256(p) { const h = crypto.createHash('sha256'); await pipeline(fs.createReadStream(p), h); return h.digest('hex'); }

/* ---------- état ---------- */
async function status() {
  if (state.phase === 'telechargement' || state.phase === 'erreur') return state;
  await cleanupWriter();
  const done = await readJson(path.join(dir(), 'installe.json'));
  if (done && done.plat === plat()) setState({ phase: 'pret', taille: done.taille });
  else setState({ phase: 'absent' });
  return state;
}

/* ---------- téléchargement ---------- */
async function getManifest() {
  const src = SOURCE();
  if (src) return JSON.parse(await fsp.readFile(path.join(src, 'manifeste.json'), 'utf8'));
  const r = await RESEAU.fetch(MANIFEST);
  if (!r.ok) throw new Error('fiche du modèle indisponible (' + r.status + ')');
  const b = Buffer.from(await r.arrayBuffer());
  if (crypto.createHash('sha256').update(b).digest('hex') !== MANIFEST_SHA) throw new Error('fiche du modèle altérée : rien n’a été installé');
  return JSON.parse(b.toString('utf8'));
}
async function openPart(url) {
  const src = SOURCE();
  if (src) return fs.createReadStream(path.join(src, path.basename(new URL(url).pathname)));
  if (!RESEAU.duDepot(url, 'releases/download/')) throw new Error('adresse non autorisée');
  const r = await RESEAU.fetch(url, { cache: 'default' });
  if (!r.ok || !r.body) throw new Error('téléchargement impossible (' + r.status + ')');
  return Readable.fromWeb(r.body);
}
async function fetchTo(item, dest, onBytes) {
  const tmp = dest + '.part';
  // un gros fichier arrive en morceaux (limite de GitHub) : ils sont lus l'un après l'autre, comme un seul flux
  const urls = item.parties ? item.parties.map(p => p.url) : [item.url];
  const input = urls.length === 1 ? await openPart(urls[0]) : Readable.from((async function* () { for (const u of urls) for await (const c of await openPart(u)) yield c; })());
  input.on('data', c => onBytes(c.length));
  const h = crypto.createHash('sha256'); const gun = zlib.createGunzip();
  gun.on('data', c => h.update(c));
  await pipeline(input, gun, fs.createWriteStream(tmp));
  if (h.digest('hex') !== item.sha256) { await fsp.rm(tmp, { force: true }); throw new Error('fichier altéré : ' + item.nom); }
  await fsp.rename(tmp, dest);
}
function install() {
  if (installing) return installing;
  installing = (async () => {
    try {
      const m = await getManifest();
      const files = [...(m.commun || []), ...((m.moteur || {})[plat()] || [])].filter(f => !String(f.nom).startsWith('redaction/'));
      // un nom de fichier sert de chemin sous le dossier du modèle : jamais de « .. », jamais de chemin absolu (4.2)
      const NOM_OK = n => typeof n === 'string' && n.length < 200 && /^[A-Za-z0-9_.@+-]+(\/[A-Za-z0-9_.@+-]+)*$/.test(n) && !n.split('/').some(x => x === '.' || x === '..');
      if (!files.every(f => NOM_OK(f.nom) && /^[0-9a-f]{64}$/.test(f.sha256 || '') && Number.isInteger(f.taille) && Number.isInteger(f.taille_gz))) throw new Error('fiche du modèle invalide');
      if (!(m.moteur || {})[plat()]?.length) { setState({ phase: 'indisponible', message: 'Cet ordinateur n’est pas pris en charge.' }); return state; }
      await fsp.mkdir(dir(), { recursive: true });
      const total = files.reduce((s, f) => s + f.taille_gz, 0); let recu = 0;
      // place libre : le modèle décompressé, plus une marge
      const need = files.reduce((s, f) => s + f.taille, 0) * 1.1;
      const fsx = await fsp.statfs(dir()).catch(() => null);
      if (fsx && fsx.bavail * fsx.bsize < need) { setState({ phase: 'erreur', message: `Espace disque insuffisant : il faut environ ${Math.ceil(need / 1e9)} Go de libre.` }); return state; }
      setState({ phase: 'telechargement', recu, total, message: '' });
      // fichiers identiques déjà présents dans une version précédente du modèle : déplacés plutôt que retéléchargés
      const olds = (await fsp.readdir(base()).catch(() => [])).filter(e => e !== TAG).map(e => path.join(base(), e));
      for (const f of files) {
        const dest = path.join(dir(), f.nom); await fsp.mkdir(path.dirname(dest), { recursive: true });
        const st = await fsp.stat(dest).catch(() => null);
        if (st && st.size === f.taille && await sha256(dest) === f.sha256) { recu += f.taille_gz; setState({ recu }); continue; }
        let reused = false;
        for (const o of olds) {
          const src = path.join(o, f.nom); const so = await fsp.stat(src).catch(() => null);
          if (so && so.size === f.taille && await sha256(src) === f.sha256) { await fsp.rename(src, dest).catch(() => fsp.copyFile(src, dest)); reused = true; break; }
        }
        if (reused) { recu += f.taille_gz; setState({ recu }); continue; }
        let last = 0;
        await fetchTo(f, dest, n => { recu += n; if (Date.now() - last > 250) { last = Date.now(); setState({ recu }); } });
      }
      await fsp.copyFile(path.join(__dirname, 'moteur.js'), path.join(dir(), 'moteur.js'));
      const taille = files.reduce((s, f) => s + f.taille, 0);
      await fsp.writeFile(path.join(dir(), 'installe.json'), JSON.stringify({ id: m.id, plat: plat(), taille, dim: m.dim, prefixe: m.prefixe, regroupement: m.regroupement || 'mean', jetons: m.jetons || 256, date: new Date().toISOString() }));
      // anciennes versions du modèle
      for (const e of await fsp.readdir(base()).catch(() => [])) if (e !== TAG) await fsp.rm(path.join(base(), e), { recursive: true, force: true }).catch(() => { });
      setState({ phase: 'pret', recu: total, taille, message: '' });
    } catch (e) { setState({ phase: 'erreur', message: String(e.message || e) }); }
    finally { installing = null; }
    return state;
  })();
  return installing;
}
async function remove() {
  stop();
  await fsp.rm(base(), { recursive: true, force: true });
  setState({ phase: 'absent', message: '' });
}

/* ---------- moteur (processus utilitaire) ---------- */
function threads() {
  const n = os.cpus().length || 2;
  const onBattery = (() => { try { return powerMonitor.isOnBatteryPower(); } catch { return false; } })();
  return Math.max(1, Math.min(onBattery ? 2 : 4, Math.floor(n / 2)));
}
/* le modèle occupe près d'un gigaoctet : il est rendu dès qu'il ne sert plus, et rechargé en quelques secondes à la demande suivante.
   Les arrêts attendent toujours la fin des calculs en cours. */
const REPOS = 60e3;
let repos = null;
function reposer(ms = REPOS) { clearTimeout(repos); repos = setTimeout(() => { if (!pending.size) stop(); }, ms); }
function start() {
  if (engineReady) return engineReady;
  engineReady = new Promise((resolve, reject) => {
    const p = utilityProcess.fork(path.join(__dirname, 'moteur.js'), [], { serviceName: 'Glose — assistance locale', stdio: 'ignore' });
    let ok = false;
    p.on('message', m => {
      if (m.t === 'ready') { ok = true; crashes = 0; resolve(p); return; }
      const w = pending.get(m.id);
      if (m.t === 'error' && !w && !ok) { reject(new Error(m.msg)); return; }
      if (!w) return; pending.delete(m.id); if (!pending.size) reposer();
      m.t === 'error' ? w.reject(new Error(m.msg)) : w.resolve({ q: m.q, s: m.s, dim: m.dim });
    });
    p.on('exit', code => {
      if (engine && engine !== p) return;                       // un moteur rendu au repos, déjà remplacé
      const voulu = !engine; engine = null; engineReady = null;
      for (const w of pending.values()) w.reject(new Error('moteur arrêté')); pending.clear();
      if (!ok) reject(new Error('le moteur n’a pas démarré (' + code + ')'));
      else if (code !== 0 && !voulu) crashes++;
    });
    engine = p;
    const inst = (() => { try { return JSON.parse(fs.readFileSync(path.join(dir(), 'installe.json'), 'utf8')); } catch { return {}; } })();
    p.postMessage({ t: 'init', dir: dir(), threads: threads(), prefix: inst.prefixe ?? '', dim: inst.dim || 1024, pooling: inst.regroupement || 'mean', maxTokens: inst.jetons || 256 });
  });
  engineReady.catch(() => { crashes++; engineReady = null; });
  return engineReady;
}
function stop() { clearTimeout(repos); if (engine) { try { engine.kill(); } catch { } } engine = null; engineReady = null; }
async function embed(texts) {
  if (crashes >= 3) throw new Error('moteur indisponible');
  clearTimeout(repos); const p = await start(); const id = ++seq;
  return new Promise((resolve, reject) => { pending.set(id, { resolve, reject }); p.postMessage({ t: 'embed', id, texts: texts.map(t => String(t).slice(0, 4000)) }); });
}

function register(ipcMain, safe, sender) {
  send = s => sender('ia-etat', s);
  ipcMain.handle('ia:etat', safe(async () => status()));
  ipcMain.handle('ia:installer', safe(async () => install()));
  ipcMain.handle('ia:supprimer', safe(async () => remove()));
  ipcMain.handle('ia:embed', safe(async texts => embed(Array.isArray(texts) ? texts.slice(0, 256) : [])));
  ipcMain.handle('ia:arreter', safe(async () => stop()));
  app.on('before-quit', stop);
}
module.exports = { register, dir, TAG };
