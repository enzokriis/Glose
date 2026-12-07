/* Glose — assistance locale : téléchargement vérifié du modèle et du moteur, puis calcul dans un processus à part.
   Tout se passe sur l'ordinateur : seuls des fichiers publics sont téléchargés (depuis les versions GitHub de Glose),
   aucun texte n'est envoyé. Le moteur tourne dans un processus séparé : s'il échoue, Glose continue sans lui. */
'use strict';
const { app, net, utilityProcess, powerMonitor } = require('electron');
const fs = require('fs'); const fsp = fs.promises;
const path = require('path'); const os = require('os'); const zlib = require('zlib'); const crypto = require('crypto');
const { pipeline } = require('stream/promises'); const { Readable } = require('stream');

const TAG = 'ia-4';
const MANIFEST = `https://github.com/enzokriis/Glose/releases/download/${TAG}/manifeste.json`;
const base = () => path.join(app.getPath('userData'), 'ia');
const dir = () => path.join(base(), TAG);
const plat = () => `${process.platform}-${app.runningUnderARM64Translation ? 'arm64' : process.arch}`;
// le modèle de rédaction (environ 3 Go en mémoire) n'est installé que sur les ordinateurs qui ont de quoi le faire tourner
// sans ralentir le reste : en dessous, les noms de nouveaux codes viennent des mots du passage
const REDAC_RAM = 12 * 1024 ** 3;
const bigRam = () => process.env.GLOSE_IA_REDACTION === '1' || os.totalmem() >= REDAC_RAM;   // variable : essais
// … sauf si le chercheur choisit de l'essayer quand même (choix gardé hors du dossier des modèles, qu'une suppression efface)
const forcePath = () => path.join(app.getPath('userData'), 'ia-redaction.json');
let forced = null;
const isForced = () => { if (forced === null) { try { forced = JSON.parse(fs.readFileSync(forcePath(), 'utf8')).forcer === true; } catch { forced = false; } } return forced; };
const canWrite = () => bigRam() || isForced();
const memInfo = () => ({ memoire: bigRam(), forcee: isForced(), ramGo: Math.round(os.totalmem() / 1024 ** 3) });
let send = () => { };
let state = { phase: 'inconnu' };
let installing = null, engine = null, engineReady = null, seq = 0, crashes = 0;
const pending = new Map();
// rédaction (petit modèle génératif) : processus à part, lancé à la demande, arrêté après quelques minutes sans usage
let writer = null, writerReady = null, writerIdle = null, writerCrashes = 0;
const wpending = new Map();

function setState(s) { state = { ...state, ...s }; send(state); }
async function readJson(p) { try { return JSON.parse(await fsp.readFile(p, 'utf8')); } catch { return null; } }
async function sha256(p) { const h = crypto.createHash('sha256'); await pipeline(fs.createReadStream(p), h); return h.digest('hex'); }

/* ---------- état ---------- */
async function status() {
  if (state.phase === 'telechargement' || state.phase === 'erreur') return state;
  const done = await readJson(path.join(dir(), 'installe.json'));
  if (done && done.plat === plat()) setState({ phase: 'pret', taille: done.taille, redaction: !!done.redaction && canWrite(), ...memInfo() });
  else setState({ phase: 'absent', ...memInfo() });
  return state;
}

/* ---------- téléchargement ---------- */
async function getManifest() {
  const src = process.env.GLOSE_IA_SOURCE;
  if (src) return JSON.parse(await fsp.readFile(path.join(src, 'manifeste.json'), 'utf8'));
  const r = await net.fetch(MANIFEST, { cache: 'no-store', headers: { 'User-Agent': 'Glose/' + app.getVersion() } });
  if (!r.ok) throw new Error('fiche du modèle indisponible (' + r.status + ')');
  return r.json();
}
async function openPart(url) {
  const src = process.env.GLOSE_IA_SOURCE;
  if (src) return fs.createReadStream(path.join(src, path.basename(new URL(url).pathname)));
  if (!/^https:\/\/github\.com\/enzokriis\/Glose\/releases\/download\//i.test(url)) throw new Error('adresse non autorisée');
  const r = await net.fetch(url, { headers: { 'User-Agent': 'Glose/' + app.getVersion() } });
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
      const files = [...(m.commun || []), ...((m.moteur || {})[plat()] || [])].filter(f => canWrite() || !String(f.nom).startsWith('redaction/'));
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
      await fsp.writeFile(path.join(dir(), 'installe.json'), JSON.stringify({ id: m.id, plat: plat(), taille, dim: m.dim, prefixe: m.prefixe, regroupement: m.regroupement || 'mean', jetons: m.jetons || 256, redaction: canWrite() ? m.redaction || null : null, date: new Date().toISOString() }));
      // anciennes versions du modèle
      for (const e of await fsp.readdir(base()).catch(() => [])) if (e !== TAG) await fsp.rm(path.join(base(), e), { recursive: true, force: true }).catch(() => { });
      setState({ phase: 'pret', recu: total, taille, redaction: !!m.redaction && canWrite(), ...memInfo(), message: '' });
    } catch (e) { setState({ phase: 'erreur', message: String(e.message || e) }); }
    finally { installing = null; }
    return state;
  })();
  return installing;
}
/* le modèle de rédaction à part : ajouté ou retiré sans toucher au reste (l'assistance continue pendant le téléchargement) */
let redInstalling = null;
async function setWriting(on) {
  forced = !!on; await fsp.writeFile(forcePath(), JSON.stringify({ forcer: forced }));
  if (!on) {
    stopWriter();
    if (!bigRam()) {
      await fsp.rm(path.join(dir(), 'redaction'), { recursive: true, force: true });
      const p = path.join(dir(), 'installe.json'); const j = await readJson(p); if (j) { j.redaction = null; await fsp.writeFile(p, JSON.stringify(j)); }
    }
    setState({ redaction: bigRam() && state.redaction, redPhase: '', ...memInfo() }); return state;
  }
  setState(memInfo());
  if (state.phase !== 'pret') return install();
  if (redInstalling) return redInstalling;
  redInstalling = (async () => {
    try {
      const m = await getManifest(); const files = (m.commun || []).filter(f => String(f.nom).startsWith('redaction/'));
      if (!files.length || !m.redaction) throw new Error('modèle de rédaction introuvable');
      const total = files.reduce((a, f) => a + f.taille_gz, 0); let recu = 0;
      const need = files.reduce((a, f) => a + f.taille, 0) * 1.1; const fsx = await fsp.statfs(dir()).catch(() => null);
      if (fsx && fsx.bavail * fsx.bsize < need) throw new Error(`espace disque insuffisant : il faut environ ${Math.ceil(need / 1e9)} Go de libre`);
      setState({ redPhase: 'telechargement', redRecu: 0, redTotal: total, redMessage: '' });
      for (const f of files) {
        if (!isForced()) throw new Error('annulé');
        const dest = path.join(dir(), f.nom); await fsp.mkdir(path.dirname(dest), { recursive: true });
        const st = await fsp.stat(dest).catch(() => null);
        if (st && st.size === f.taille && await sha256(dest) === f.sha256) { recu += f.taille_gz; setState({ redRecu: recu }); continue; }
        let last = 0; await fetchTo(f, dest, n => { recu += n; if (Date.now() - last > 250) { last = Date.now(); setState({ redRecu: recu }); } });
      }
      const p = path.join(dir(), 'installe.json'); const j = await readJson(p); if (j) { j.redaction = m.redaction; j.taille = (j.taille || 0) + files.reduce((a, f) => a + f.taille, 0); await fsp.writeFile(p, JSON.stringify(j)); }
      writerCrashes = 0; setState({ redaction: true, redPhase: '', ...memInfo() });
    } catch (e) { setState({ redPhase: isForced() ? 'erreur' : '', redMessage: String(e.message || e) }); }
    finally { redInstalling = null; }
    return state;
  })();
  return redInstalling;
}

async function remove() {
  stop(); stopWriter();
  await fsp.rm(base(), { recursive: true, force: true });
  setState({ phase: 'absent', message: '' });
}

/* ---------- moteur (processus utilitaire) ---------- */
function threads() {
  const n = os.cpus().length || 2;
  const onBattery = (() => { try { return powerMonitor.isOnBatteryPower(); } catch { return false; } })();
  return Math.max(1, Math.min(onBattery ? 2 : 4, Math.floor(n / 2)));
}
function start() {
  if (engineReady) return engineReady;
  engineReady = new Promise((resolve, reject) => {
    const p = utilityProcess.fork(path.join(__dirname, 'moteur.js'), [], { serviceName: 'Glose — assistance locale', stdio: 'ignore' });
    let ok = false;
    p.on('message', m => {
      if (m.t === 'ready') { ok = true; crashes = 0; resolve(p); return; }
      const w = pending.get(m.id);
      if (m.t === 'error' && !w && !ok) { reject(new Error(m.msg)); return; }
      if (!w) return; pending.delete(m.id);
      m.t === 'error' ? w.reject(new Error(m.msg)) : w.resolve({ q: m.q, s: m.s, dim: m.dim });
    });
    p.on('exit', code => {
      engine = null; engineReady = null;
      for (const w of pending.values()) w.reject(new Error('moteur arrêté')); pending.clear();
      if (!ok) reject(new Error('le moteur n’a pas démarré (' + code + ')'));
      else if (code !== 0) crashes++;
    });
    engine = p;
    const inst = (() => { try { return JSON.parse(fs.readFileSync(path.join(dir(), 'installe.json'), 'utf8')); } catch { return {}; } })();
    p.postMessage({ t: 'init', dir: dir(), threads: threads(), prefix: inst.prefixe ?? '', dim: inst.dim || 1024, pooling: inst.regroupement || 'mean', maxTokens: inst.jetons || 256 });
  });
  engineReady.catch(() => { crashes++; engineReady = null; });
  return engineReady;
}
function stop() { if (engine) { try { engine.kill(); } catch { } } engine = null; engineReady = null; }
async function embed(texts) {
  if (crashes >= 3) throw new Error('moteur indisponible');
  const p = await start(); const id = ++seq;
  return new Promise((resolve, reject) => { pending.set(id, { resolve, reject }); p.postMessage({ t: 'embed', id, texts: texts.map(t => String(t).slice(0, 4000)) }); });
}

/* ---------- rédaction (noms de codes) ---------- */
function stopWriter() { clearTimeout(writerIdle); if (writer) { try { writer.kill(); } catch { } } writer = null; writerReady = null; }
function startWriter() {
  if (writerReady) return writerReady;
  const inst = (() => { try { return JSON.parse(fs.readFileSync(path.join(dir(), 'installe.json'), 'utf8')); } catch { return {}; } })();
  if (!inst.redaction || !canWrite()) return Promise.reject(new Error('rédaction indisponible'));
  writerReady = new Promise((resolve, reject) => {
    const p = utilityProcess.fork(path.join(__dirname, 'moteur.js'), [], { serviceName: 'Glose — rédaction', stdio: 'ignore' });
    let ok = false;
    p.on('message', m => {
      if (m.t === 'genReady') { ok = true; writerCrashes = 0; resolve(p); return; }
      const w = wpending.get(m.id);
      if (m.t === 'error' && !w && !ok) { reject(new Error(m.msg)); return; }
      if (!w) return; wpending.delete(m.id);
      m.t === 'error' ? w.reject(new Error(m.msg)) : w.resolve(m.t === 'warmed' ? true : { text: m.text, probs: m.probs });
    });
    p.on('exit', code => {
      writer = null; writerReady = null;
      for (const w of wpending.values()) w.reject(new Error('rédaction arrêtée')); wpending.clear();
      if (!ok) reject(new Error('la rédaction n’a pas démarré (' + code + ')')); else if (code !== 0) writerCrashes++;
    });
    writer = p;
    p.postMessage({ t: 'initGen', dir: path.join(dir(), inst.redaction.dossier || 'redaction'), ortDir: dir(), threads: threads() });
  });
  writerReady.catch(() => { writerCrashes++; writerReady = null; });
  return writerReady;
}
async function write(prompt, opts = {}) {
  if (writerCrashes >= 3) throw new Error('rédaction indisponible');
  clearTimeout(writerIdle);
  const p = await startWriter(); const id = ++seq;
  try {
    return await new Promise((resolve, reject) => { wpending.set(id, { resolve, reject }); p.postMessage({ t: 'gen', id, prompt: String(prompt).slice(0, 12000), max: Math.min(48, opts.max || 24), probe: Array.isArray(opts.probe) ? opts.probe.slice(0, 12).map(String) : null, stops: Array.isArray(opts.stops) ? opts.stops.slice(0, 4).map(String) : undefined, prefix: opts.prefix ? String(opts.prefix).slice(0, 16000) : '' }); });
  } finally { clearTimeout(writerIdle); writerIdle = setTimeout(stopWriter, 4 * 60 * 1000); }
}

async function warm(prefix) {
  if (writerCrashes >= 3) return false;
  clearTimeout(writerIdle);
  try {
    const p = await startWriter(); const id = ++seq;
    return await new Promise((resolve, reject) => { wpending.set(id, { resolve, reject }); p.postMessage({ t: 'warm', id, prefix: String(prefix || '').slice(0, 16000) }); });
  } finally { clearTimeout(writerIdle); writerIdle = setTimeout(stopWriter, 4 * 60 * 1000); }
}

function register(ipcMain, safe, sender) {
  send = s => sender('ia-etat', s);
  ipcMain.handle('ia:etat', safe(async () => status()));
  ipcMain.handle('ia:installer', safe(async () => install()));
  ipcMain.handle('ia:supprimer', safe(async () => remove()));
  ipcMain.handle('ia:embed', safe(async texts => embed(Array.isArray(texts) ? texts.slice(0, 256) : [])));
  ipcMain.handle('ia:rediger', safe(async (prompt, opts) => write(prompt, opts || {})));
  ipcMain.handle('ia:prechauffer', safe(async prefix => warm(prefix)));
  ipcMain.handle('ia:redaction', safe(async on => setWriting(!!on)));
  ipcMain.handle('ia:arreter', safe(async () => { stop(); stopWriter(); }));
  app.on('before-quit', () => { stop(); stopWriter(); });
}
module.exports = { register, dir, TAG };
