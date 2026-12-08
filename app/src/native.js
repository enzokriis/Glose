/* Glose — © Enzo Jadot. Logiciel libre sous licence CeCILL v2.1 (voir LICENCE à la racine du dépôt). */
/* ===================== Pont natif (application Mac) =====================
   Dans l'application, window.gloseNative (exposé par preload.js) donne un accès
   direct aux fichiers. On l'enveloppe ici dans des objets compatibles avec l'API
   « File System Access » utilisée par le reste de Glose. */
'use strict';
const NATIVE = window.gloseNative || null;
const IS_MAC = NATIVE ? NATIVE.platform === 'darwin' : /Mac/.test(navigator.platform);
const MOD = IS_MAC || localStorage.getItem('glose:macKeys') ? '⌘' : 'Ctrl';
const FINDER = NATIVE?.platform === 'win32' ? 'l’Explorateur' : 'le Finder';
const THIS_PC = NATIVE?.platform === 'darwin' ? 'ce Mac' : 'cet ordinateur';
/* sous Windows, les raccourcis affichés « ⌘ » deviennent « Ctrl » partout (titres, textes) */
const modText = s => MOD === '⌘' ? s : String(s).replace(/⌘\s?/g, 'Ctrl+');
const pjoin = (a, ...r) => r.reduce((x, b) => (x.endsWith('/') ? x : x + '/') + b, a);
const pbase = p => p.replace(/\/+$/, '').split('/').pop();
function domErr(name, msg) { const e = new Error(msg || name); e.name = name; return e; }
if (NATIVE) {
  class NFile {
    constructor(path, name) { this.kind = 'file'; this.path = path; this.name = name || pbase(path); }
    async getFile() { const r = await NATIVE.readFile(this.path); if (!r) throw domErr('NotFoundError'); return new File([r.data], this.name, { lastModified: r.mtime }); }
    async stat() { const s = await NATIVE.stat(this.path); return s ? { size: s.size, lastModified: s.mtime } : null; }
    async createWritable() {
      const parts = []; const path = this.path;
      return {
        write: async d => { if (d instanceof Blob) parts.push(new Uint8Array(await d.arrayBuffer())); else if (typeof d === 'string') parts.push(new TextEncoder().encode(d)); else parts.push(d instanceof Uint8Array ? d : new Uint8Array(d.buffer ? d.buffer : d)); },
        close: async () => { if (parts.length === 1) { await NATIVE.writeAtomic(path, parts[0]); return; } const n = parts.reduce((s, p) => s + p.length, 0); const all = new Uint8Array(n); let o = 0; for (const p of parts) { all.set(p, o); o += p.length; } await NATIVE.writeAtomic(path, all); },
      };
    }
    async queryPermission() { return 'granted'; } async requestPermission() { return 'granted'; }
  }
  class NDir {
    constructor(path) { this.kind = 'directory'; this.path = path.replace(/\/+$/, ''); this.name = pbase(path); this.native = true; }
    async getFileHandle(name, o = {}) {
      const p = pjoin(this.path, name); const s = await NATIVE.stat(p);
      if (!s) { if (!o.create) throw domErr('NotFoundError', name); await NATIVE.writeAtomic(p, new Uint8Array(0)); }
      else if (s.isDir) throw domErr('TypeMismatchError', name);
      return new NFile(p, name);
    }
    async getDirectoryHandle(name, o = {}) {
      const p = pjoin(this.path, name); const s = await NATIVE.stat(p);
      if (!s) { if (!o.create) throw domErr('NotFoundError', name); await NATIVE.mkdir(p); }
      else if (!s.isDir) throw domErr('TypeMismatchError', name);
      return new NDir(p);
    }
    async *entries() { for (const e of await NATIVE.list(this.path)) yield [e.name, e.dir ? new NDir(pjoin(this.path, e.name)) : new NFile(pjoin(this.path, e.name), e.name)]; }
    async removeEntry(name) { await NATIVE.remove(pjoin(this.path, name)); }
    async queryPermission() { return 'granted'; } async requestPermission() { return 'granted'; }
  }
  window.NDir = NDir; window.NFile = NFile;
  window.showDirectoryPicker = async (o = {}) => {
    const p = await NATIVE.pickDir({ title: o.id === 'glose-vault' ? 'Choisir le coffre Obsidian' : 'Choisir le dossier du projet', buttonLabel: 'Choisir' });
    if (!p) throw domErr('AbortError'); return new NDir(p);
  };
  window.showSaveFilePicker = async (o = {}) => {
    const filters = (o.types || []).map(t => ({ name: t.description, extensions: Object.values(t.accept || {}).flat().map(x => x.replace(/^\./, '')) }));
    const p = await NATIVE.pickSave(o.suggestedName || 'export', filters);
    if (!p) throw domErr('AbortError'); return new NFile(p);
  };
}
/* projets récents (application) */
function recentList() { try { return JSON.parse(localStorage.getItem('glose:recent') || '[]'); } catch { return []; } }
function rememberRecent(dir) {
  if (!dir?.native) return;
  const l = recentList().filter(r => r.path !== dir.path); l.unshift({ path: dir.path, name: dir.name, t: Date.now() });
  localStorage.setItem('glose:recent', JSON.stringify(l.slice(0, 12))); NATIVE.addRecent?.(dir.path);
}
/* vignette d'un projet récent : les couleurs de ses codes les plus employés */
function noteRecentColors() {
  try { noteRecentColors0(); } catch (e) { console.error('vignette du projet récent', e); }
}
function noteRecentColors0() {
  if (!P || !FS.dir?.native) return;
  const n = new Map(); for (const r of P.refs) { let c = codeById(r.codeId), k = 0; while (c?.parentId && k++ < 50) { const p = codeById(c.parentId); if (!p || p === c) break; c = p; } if (c) n.set(c.id, (n.get(c.id) || 0) + 1); }
  const cols = [...n.entries()].sort((a, b) => b[1] - a[1]).slice(0, 3).map(([id]) => codeById(id).color);
  const l = recentList(); const r = l.find(x => x.path === FS.dir.path); if (!r) return;
  r.cols = cols; localStorage.setItem('glose:recent', JSON.stringify(l));
}
/* verrou de projet entre ordinateurs (dossiers synchronisés) */
const LOCK_FILE = '.glose-verrou.json';
const LOCK = { id: uuid(), timer: null };
async function checkFolderLock(dir) {
  if (!NATIVE || !dir?.native) return true;
  try {
    const s = await NATIVE.readFile(pjoin(dir.path, LOCK_FILE)); if (!s) return true;
    const o = JSON.parse(new TextDecoder().decode(s.data));
    const me = await NATIVE.info();
    if (o.host === me.host) return true; // même ordinateur : une seule instance possible, le verrou est périmé (session interrompue)
    if (o.id !== LOCK.id && Date.now() - o.t < 3 * 60000) {
      return askConfirm('Projet déjà ouvert ailleurs', `Ce projet semble ouvert sur « ${o.host || 'un autre ordinateur'} » (activité il y a ${Math.max(1, Math.round((Date.now() - o.t) / 60000))} min). Travailler à deux endroits en même temps ferait perdre des modifications.`, { ok: 'Ouvrir quand même', danger: true });
    }
  } catch { }
  return true;
}
async function holdFolderLock(dir) {
  if (!NATIVE || !dir?.native) return;
  const info = await NATIVE.info();
  const beat = () => NATIVE.writeAtomic(pjoin(dir.path, LOCK_FILE), new TextEncoder().encode(JSON.stringify({ id: LOCK.id, host: info.host, t: Date.now() }))).catch(() => { });
  clearInterval(LOCK.timer); beat(); LOCK.timer = setInterval(beat, 60000); LOCK.path = pjoin(dir.path, LOCK_FILE);
}
async function releaseFolderLock() { clearInterval(LOCK.timer); if (NATIVE && LOCK.path) { await NATIVE.remove(LOCK.path).catch(() => { }); LOCK.path = null; } }
