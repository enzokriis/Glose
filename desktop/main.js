/* Glose — © Enzo Jadot. Logiciel libre sous licence CeCILL v2.1 (voir LICENCE à la racine du dépôt). */
// Glose — processus principal (Electron)
'use strict';
const { app, BrowserWindow, ipcMain, dialog, Menu, shell, nativeTheme, clipboard, session, Notification } = require('electron');
const RESEAU = require('./reseau.js');
const COMPLETE = require('./complete.js');   // l'interface coupée du réseau ; l'enveloppe télécharge par une session à part
const fs = require('fs');
const fsp = fs.promises;
const path = require('path');
const os = require('os');
const { fileURLToPath } = require('url');

const isMac = process.platform === 'darwin';
let win = null, allowClose = false, demande = false, extinction = false, dirty = false, recent = [];
app.setName('Glose');

/* ---------- fenêtre ---------- */
const PERMIS = ['clipboard-sanitized-write', 'clipboard-read'];   // ni micro, ni caméra, ni position
const stateFile = () => path.join(app.getPath('userData'), 'fenetre.json');
function loadState() { try { return JSON.parse(fs.readFileSync(stateFile(), 'utf8')); } catch { return { width: 1440, height: 900 }; } }
function saveState() { if (!win || win.isDestroyed()) return; try { fs.writeFileSync(stateFile(), JSON.stringify({ ...win.getNormalBounds(), max: win.isMaximized() })); } catch { } }
/* matière de fenêtre (Glose 4) : translucidité du système sous macOS, Mica sous Windows 11.
   Le verre « Liquid Glass » natif de macOS 26 n'est pas employé : il impose une fenêtre transparente
   (comportements natifs dégradés) et des API privées. « Réduire la transparence » rend tout opaque. */
const isWin = process.platform === 'win32';
const hasMica = isWin && (Number(String(os.release()).split('.')[2]) || 0) >= 22621;
const glassWanted = () => (isMac || hasMica) && !nativeTheme.prefersReducedTransparency && !process.env.GLOSE_SANS_VERRE;
/* ---------- correctifs de l'interface (4.1) ----------
   Glose a deux couches : l'enveloppe (cette fenêtre, l'accès aux fichiers, Electron) et l'interface (un seul fichier,
   app/index.html). Un correctif remplace l'interface seule, sans retélécharger l'application. Il est publié avec la
   version sur GitHub (fiche latest.json : adresse, taille, empreinte SHA-256, niveau d'enveloppe requis) ; il n'est
   installé que sur le clic de l'utilisateur, n'est accepté que s'il vient du dépôt de Glose, que son empreinte
   correspond, qu'il a été construit pour cette enveloppe et (4.2) qu'il porte une signature Ed25519 de la clé de Glose
   (voir signature.js). Si l'interface corrigée ne démarre pas, Glose revient de
   lui-même à l'interface d'origine. */
const crypto = require('crypto');
const SHELL = require('./package.json').gloseShell || 1;          // niveau de l'enveloppe : change quand main.js, preload.js ou Electron changent
const UI_DIR = () => path.join(app.getPath('userData'), 'interface');
const UI_STATE = () => path.join(UI_DIR(), 'etat.json');
const SIGNATURE = require('./signature.js');
/* clés publiques Ed25519 : dès qu'il y en a une, une signature est exigée en plus de l'empreinte.
   Les tests (application non empaquetée) peuvent fournir les leurs ; l'application publiée n'accepte que celles de signature.js. */
const TEST_KEYS = !app.isPackaged && process.env.GLOSE_SIGN_KEY_TEST ? [{ id: 'glose-1', role: 'courante', pem: process.env.GLOSE_SIGN_KEY_TEST }, ...(process.env.GLOSE_SIGN_KEY_SECOURS_TEST ? [{ id: 'secours-1', role: 'secours', pem: process.env.GLOSE_SIGN_KEY_SECOURS_TEST }] : [])] : null;
const KEYS = TEST_KEYS || SIGNATURE.KEYS;
const SIGN_KEY = KEYS.length > 0;   // signature exigée
/* clés révoquées : une révocation n'est acceptée que signée par la clé de secours, et seulement pour la clé courante.
   Elle est gardée pour toujours dans le dossier de réglages (et revient de toute façon avec chaque fiche de version). */
const REVOKED_FILE = () => path.join(app.getPath('userData'), 'cles-revoquees.json');
let REVOKED = null;
// seules des clés courantes peuvent figurer dans ce fichier : la clé de secours ne peut jamais être retirée ainsi
const revoked = () => { if (!REVOKED) { const ok = new Set(KEYS.filter(k => k.role === 'courante').map(k => k.id)); try { REVOKED = new Set(JSON.parse(fs.readFileSync(REVOKED_FILE(), 'utf8')).filter(x => typeof x === 'string' && ok.has(x))); } catch { REVOKED = new Set(); } } return REVOKED; };
const liveKeys = () => KEYS.filter(k => !revoked().has(k.id));
function applyRevocations(list) {
  if (!Array.isArray(list)) return;
  for (const r of list.slice(0, 10)) {
    const target = KEYS.find(k => k.id === r?.cle && k.role === 'courante');
    if (!target || revoked().has(target.id) || typeof r.sig !== 'string') continue;
    const by = liveKeys().filter(k => k.role === 'secours');
    if (by.some(k => { try { return crypto.verify(null, SIGNATURE.revocationMessage(target.id), k.pem, Buffer.from(r.sig, 'base64')); } catch { return false; } })) {
      revoked().add(target.id); writeJsonAtomic(REVOKED_FILE(), [...revoked()]);
    }
  }
}
/* écriture atomique (fichier temporaire puis renommage) : une coupure ne laisse jamais un fichier à moitié écrit */
function writeJsonAtomic(p, o) {
  fs.mkdirSync(path.dirname(p), { recursive: true });
  const tmp = p + '.' + process.pid + '.tmp'; fs.writeFileSync(tmp, JSON.stringify(o, null, 2)); fs.renameSync(tmp, p);
}
const readUiState = () => { try { return JSON.parse(fs.readFileSync(UI_STATE(), 'utf8')); } catch { return {}; } };
const writeUiState = o => writeJsonAtomic(UI_STATE(), o);
/* un numéro de version sert de nom de dossier (et de dossier à supprimer) : chiffres et points seulement */
const VERSION_OK = v => typeof v === 'string' && /^\d{1,3}\.\d{1,3}\.\d{1,3}$/.test(v);
const vcmp = (a, b) => { const x = String(a).split('.').map(Number), y = String(b).split('.').map(Number); for (let i = 0; i < 3; i++) if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) - (y[i] || 0); return 0; };
let uiNotice = null;   // message pour l'interface au démarrage (correctif annulé)
/* l'interface à charger : le correctif installé s'il est valide, sinon celle d'origine */
function pickUi() {
  const bundled = { file: path.join(__dirname, 'app', 'index.html'), manual: path.join(__dirname, 'app', 'mode-emploi.pdf'), version: app.getVersion(), patched: false };
  const st = readUiState(); const c = st.current;
  if (!c) return bundled;
  if (!VERSION_OK(c.version)) { st.current = null; st.pending = false; writeUiState(st); return bundled; }   // état illisible : rien à supprimer
  const drop = why => { st.current = null; st.pending = false; if (why) st.bad = c.version; writeUiState(st); try { fs.rmSync(path.join(UI_DIR(), c.version), { recursive: true, force: true }); } catch { } return bundled; };
  if (st.pending) { uiNotice = { reverted: c.version, why: 'n’a pas pu démarrer' }; return drop(true); }   // le lancement précédent n'a jamais confirmé
  if (c.shell !== SHELL || vcmp(c.version, app.getVersion()) <= 0) return drop(false);                      // enveloppe changée ou plus récente : le correctif n'a plus lieu d'être
  const file = path.join(UI_DIR(), c.version, 'index.html');
  try { const data = fs.readFileSync(file); if (sha256(data) !== c.sha256 || !sigOk(SIGNATURE.uiMessage(c.version, c.shell, data), c.sig)) { uiNotice = { reverted: c.version, why: 'a été modifié sur le disque' }; return drop(true); } }
  catch { return drop(false); }
  const manual = path.join(UI_DIR(), c.version, 'mode-emploi.pdf');
  st.pending = true; writeUiState(st);
  return { file, manual: fs.existsSync(manual) ? manual : bundled.manual, version: c.version, patched: true };
}
const sha256 = b => crypto.createHash('sha256').update(b).digest('hex');
const sigOk = (msg, sig) => { if (!SIGN_KEY) return true; if (typeof sig !== 'string' || !sig) return false; const b = Buffer.from(sig, 'base64'); return liveKeys().some(k => { try { return crypto.verify(null, msg, k.pem, b); } catch { return false; } }); };
let UI = null;
const solidBg = () => nativeTheme.shouldUseDarkColors ? '#1a1917' : '#f1f0ec';
function applyGlass() {
  if (!win || win.isDestroyed()) return;
  const on = glassWanted();
  try {
    if (isMac) win.setVibrancy(on ? 'under-window' : null);
    if (hasMica) win.setBackgroundMaterial(on ? 'mica' : 'none');
    win.setBackgroundColor(on ? '#00000000' : solidBg());
  } catch { }
  win.webContents.send('glass', { on, reduce: !!nativeTheme.prefersReducedTransparency });
}
nativeTheme.on('updated', applyGlass);
function createWindow() {
  const st = loadState();
  const glass = glassWanted();
  win = new BrowserWindow({
    width: st.width || 1440, height: st.height || 900, x: st.x, y: st.y, minWidth: 1000, minHeight: 640,
    title: 'Glose', backgroundColor: glass ? '#00000000' : solidBg(), show: false,
    ...(isMac && glass ? { vibrancy: 'under-window', visualEffectState: 'followWindow' } : {}),
    ...(hasMica && glass ? { backgroundMaterial: 'mica' } : {}),
    titleBarStyle: isMac ? 'hiddenInset' : 'default', ...(isMac ? { trafficLightPosition: { x: 20, y: 21 } } : { icon: path.join(__dirname, 'icons', 'Glose.ico'), autoHideMenuBar: false }),
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, nodeIntegration: false, sandbox: true, spellcheck: true, webSecurity: true },
  });
  RESEAU.couperWebRTC(win.webContents);
  if (st.max) win.maximize();
  win.once('ready-to-show', () => win.show());
  UI = pickUi();
  win.loadFile(UI.file);
  // liens externes (zotero://, http…) : hors de l'application
  win.webContents.setWindowOpenHandler(({ url }) => { openOut(url).catch(() => { }); return { action: 'deny' }; });
  win.webContents.on('will-navigate', (e, url) => { e.preventDefault(); openOut(url).catch(() => { }); });
  win.webContents.session.setPermissionRequestHandler((_wc, perm, cb) => cb(PERMIS.includes(perm)));
  win.webContents.session.setPermissionCheckHandler((_wc, perm) => PERMIS.includes(perm));
  // fermeture : on laisse l'interface enregistrer d'abord
  win.on('close', e => {
    saveState();
    if (allowClose) return;
    if (UI?.patched && readUiState().pending) return;   // interface corrigée qui n'a pas démarré : rien à enregistrer, on ferme
    e.preventDefault(); if (demande) return;
    // une transcription en cours : on demande d'abord, sauf si l'ordinateur s'éteint. Le travail fait est sur le disque et reprendra
    const tr = !extinction && TRANSCRIPTION.enCours(); if (!tr) return fermer();
    demande = true; const min = tr.phase === 'transcription' && tr.reste >= 60 ? Math.round(tr.reste / 60) : 0;
    dialog.showMessageBox(win, { type: 'question', buttons: ['Continuer la transcription', 'Quitter quand même'], defaultId: 0, cancelId: 0, message: 'Quitter pendant la transcription ?', detail: `${min ? `Il reste environ ${min >= 60 ? `${Math.floor(min / 60)} h ${String(min % 60).padStart(2, '0')}` : `${min} min`}${tr.suivants ? ' pour cet entretien' : ''}. ` : ''}Si vous quittez, la transcription s’arrête. Elle reprendra là où elle en était à la prochaine ouverture de Glose.` })
      .then(r => { demande = false; if (r.response === 1 && win) fermer(); }, () => { demande = false; });
  });
  function fermer() {
    let answered = false;
    const t = setTimeout(async () => {
      if (answered) return; answered = true;
      const r = await dialog.showMessageBox(win, { type: 'warning', buttons: ['Attendre', 'Quitter quand même'], defaultId: 0, message: 'L’enregistrement ne répond pas.', detail: 'Une copie de secours reste disponible à la réouverture.' });
      if (r.response === 1) { allowClose = true; win.close(); }
    }, 8000);
    ipcMain.once('close-reply', async (_e, ok) => {
      if (answered) return; answered = true; clearTimeout(t);
      if (ok) { allowClose = true; win.close(); return; }
      const r = await dialog.showMessageBox(win, { type: 'warning', buttons: ['Annuler', 'Quitter sans enregistrer'], defaultId: 0, cancelId: 0, message: 'Le projet n’a pas pu être enregistré.', detail: 'Une copie de secours est gardée par Glose et vous sera proposée à la réouverture.' });
      if (r.response === 1) { allowClose = true; win.close(); }
    });
    win.webContents.send('close-request');
  }
  win.on('closed', () => { win = null; allowClose = false; TRANSCRIPTION.quitter(); });
}

/* ---------- fichiers ---------- */
// Windows : un antivirus ou OneDrive peut verrouiller un fichier un court instant → on réessaie
async function renameRetry(a, b) {
  for (let i = 0; ; i++) {
    try { return await fsp.rename(a, b); } catch (e) { if (process.platform !== 'win32' || !['EPERM', 'EACCES', 'EBUSY'].includes(e.code) || i >= 8) throw e; await new Promise(r => setTimeout(r, 60 * (i + 1))); }
  }
}
async function writeAtomic(p, data) {
  const buf = Buffer.isBuffer(data) ? data : typeof data === 'string' ? Buffer.from(data, 'utf8') : Buffer.from(data.buffer ? new Uint8Array(data.buffer, data.byteOffset, data.byteLength) : data);
  await fsp.mkdir(path.dirname(p), { recursive: true });
  const tmp = path.join(path.dirname(p), `.${path.basename(p)}.${process.pid}.${require('crypto').randomBytes(6).toString('hex')}.tmp`);
  const fh = await fsp.open(tmp, 'wx');
  try { await fh.writeFile(buf); await fh.sync(); } finally { await fh.close(); }
  const st = await fsp.stat(tmp);
  if (st.size !== buf.length) { await fsp.rm(tmp, { force: true }); throw new Error(`écriture incomplète (${st.size}/${buf.length} octets)`); }
  await renameRetry(tmp, p);
  try { const d = await fsp.open(path.dirname(p), 'r'); await d.sync().catch(() => { }); await d.close(); } catch { }
  const f = await fsp.stat(p);
  return { size: f.size, mtime: f.mtimeMs };
}
const safe = fn => async (_e, ...a) => fn(...a);
/* ---------- sécurité : l'interface n'accède qu'aux dossiers que vous avez choisis ----------
   Racines autorisées : dossier de réglages de Glose, dossiers et fichiers choisis dans les fenêtres
   « Ouvrir » / « Enregistrer » ou glissés depuis le Finder. Elles sont mémorisées d'une session à l'autre. */
const ROOTS_FILE = () => path.join(app.getPath('userData'), 'acces-autorises.json');
let ROOTS = null;
function roots() {
  if (!ROOTS) { try { ROOTS = new Set(JSON.parse(fs.readFileSync(ROOTS_FILE(), 'utf8'))); } catch { ROOTS = new Set(); } }
  return ROOTS;
}
function grant(p) {
  if (!p) return; const r = path.resolve(p); const R = roots(); if (R.has(r)) return;
  R.add(r); const list = [...R].slice(-400); ROOTS = new Set(list);
  fsp.writeFile(ROOTS_FILE(), JSON.stringify(list)).catch(() => { });
}
// sous Windows, les chemins ne tiennent pas compte de la casse
const lc = s => process.platform === 'win32' ? s.toLowerCase() : s;
function inside(p, root) { p = lc(p); root = lc(root); return p === root || p.startsWith(root.endsWith(path.sep) ? root : root + path.sep); }
/* dossier de réglages : l'interface (même un correctif) n'y touche qu'à « claude », le dossier d'échange avec Claude Desktop.
   Tout le reste appartient à l'enveloppe : clés, accès autorisés, correctifs, et surtout les moteurs téléchargés, que Glose
   exécute. Règle par liste de ce qui est permis : un nouveau dossier de l'enveloppe est protégé d'office. */
const UI_SHARED = ['claude'];
const ci = s => process.platform === 'linux' ? s : s.toLowerCase();   // macOS et Windows : casse ignorée par défaut
/* chemin réel, liens symboliques suivis ; pour un fichier à créer, celui du premier dossier qui existe */
function reel(p) {
  let d = p, reste = [];
  for (;;) { try { return path.join(fs.realpathSync(d), ...reste); } catch { const h = path.dirname(d); if (h === d) return p; reste.unshift(path.basename(d)); d = h; } }
}
const dans = (p, d) => inside(ci(p), ci(d));
/* endroits où un lien symbolique caché dans un projet ne doit pas mener : réglages du système et des applications, clés.
   Un lien vers un autre disque ou un autre dossier de travail reste permis. */
function sensible(p) {
  const h = os.homedir();
  for (const base of new Set([h, reel(h)])) if (dans(p, base)) {
    const [a, b] = path.relative(ci(base), ci(p)).split(path.sep);
    if (a && a.startsWith('.') && a !== '..') return true;
    if (isMac && a === 'library' && !['mobile documents', 'cloudstorage'].includes(b)) return true;
    if (isWin && a === 'appdata') return true;
  }
  const S = isWin ? [process.env.SystemRoot || 'C:\\Windows', process.env.ProgramFiles, process.env['ProgramFiles(x86)'], process.env.ProgramData].filter(Boolean)
    : ['/etc', '/private/etc', '/usr', '/bin', '/sbin', '/System', '/Library', '/Applications', '/proc', '/dev', '/root'].filter(d => d !== h);
  return S.some(d => dans(p, d));
}
function check(p, mode = 'rw') {
  if (typeof p !== 'string' || !p || p.includes('\0')) throw new Error('chemin invalide');
  const r = path.resolve(p), vrai = reel(r), ud = app.getPath('userData'), uds = [...new Set([ud, reel(ud)])];
  // dossier de réglages, sous son nom ou par un lien : seul « claude » est ouvert, même si un dossier parent a été choisi
  if ([r, vrai].some(x => uds.some(d => dans(x, d)))) {
    if ([r, vrai].every(x => uds.some(d => UI_SHARED.some(n => dans(x, path.join(d, n)))))) return r;
    if (mode === 'r' && UI && [r, vrai].some(x => ci(x) === ci(path.resolve(UI.manual)))) return r;                       // mode d'emploi livré avec un correctif
    throw new Error('accès refusé : fichier réservé à Glose (' + r + ')');
  }
  if (mode === 'r' && inside(vrai, reel(__dirname))) return r;
  if (![...roots()].some(x => inside(r, x))) throw new Error('accès refusé : ce dossier n’a pas été ouvert dans Glose (' + r + ')');
  if (sensible(vrai) && ![...roots()].some(x => inside(vrai, reel(x)))) throw new Error('accès refusé : ce lien mène à un dossier protégé (' + vrai + ')');
  return r;
}
/* supprimer ou mettre à la corbeille : jamais un dossier qui contient les réglages de Glose */
function checkRemove(p) {
  const r = check(p), ud = app.getPath('userData');
  if ([ud, reel(ud)].some(d => dans(d, r) || dans(d, reel(r))) || UI_SHARED.some(n => ci(r) === ci(path.join(ud, n)))) throw new Error('refus de supprimer un dossier de Glose');
  return r;
}
/* adresses file:// avec un nom d'ordinateur (file://serveur/partage/…) : sous Windows, les ouvrir envoie votre identité
   Windows (NTLM) à ce serveur. L'interface n'y a droit que dans un dossier que vous avez ouvert dans Glose (projet sur un
   NAS) ; ailleurs, et sur Mac, refusé.
   Adresses de cet ordinateur : la page de Glose et ce que l'interface a le droit de lire (check), rien d'autre. */
let OFFLINE = false;   // vrai une fois l'interface coupée du réseau
function fileOk(u) {
  let x; try { x = new URL(u); } catch { return false; }
  if (!x.hostname || x.hostname.toLowerCase() === 'localhost') {
    try { x.hostname = ''; const f = path.resolve(fileURLToPath(x)); if (UI && ci(f) === ci(path.resolve(UI.file))) return true; check(f, 'r'); return true; } catch { return false; }
  }
  if (process.platform !== 'win32') return false;
  let p; try { p = '\\\\' + x.hostname + decodeURIComponent(x.pathname).replace(/\//g, '\\'); } catch { return false; }
  p = path.win32.resolve(p);
  return [...roots()].some(r => inside(p, r));
}
const OPENABLE = /\.(docx?|pdf|md|txt|srt|vtt|json|tsv|csv|xlsx?|ods|odt|rtf|html?|mp3|m4a|wav|aac|ogg|opus|flac|webm|mp4|mov|m4v|png|jpe?g)$/i;
const URL_OK = /^(https?:|mailto:|zotero:)/i;
/* liens vers l'extérieur. Hors de Glose lui-même (page GitHub du projet, courriel de contact) et de Zotero, on demande
   d'abord : une adresse web peut transporter du texte (un correctif d'interface piégé pourrait y glisser un extrait). */
function trustedUrl(u) {
  try {
    const x = new URL(u);
    if (x.protocol === 'zotero:') return true;
    if (x.protocol === 'mailto:') return decodeURIComponent(x.pathname).toLowerCase() === 'enzokriis@gmail.com';
    return x.protocol === 'https:' && x.hostname === 'github.com' && !x.username && !x.port && /^\/enzokriis\/glose(\/|$)/i.test(x.pathname);
  } catch { return false; }
}
async function openOut(u) {
  u = String(u || '');
  if (!URL_OK.test(u) || u.length > 32000) throw new Error('lien non autorisé');
  if (!trustedUrl(u)) {
    let host = ''; try { const x = new URL(u); host = x.protocol === 'mailto:' ? decodeURIComponent(x.pathname) : x.host; } catch { }
    const shown = u.length > 160 ? u.slice(0, 157) + '…' : u;
    const opts = { type: 'question', buttons: ['Ouvrir', 'Annuler'], defaultId: 1, cancelId: 1, noLink: true,
      message: 'Ouvrir ce lien hors de Glose ?', detail: `${host ? host + '\n\n' : ''}${shown}\n\nCe lien sera ouvert dans votre navigateur ou votre messagerie. Ne l’ouvrez que si vous savez d’où il vient.` };
    const r = win && !win.isDestroyed() ? await dialog.showMessageBox(win, opts) : await dialog.showMessageBox(opts);
    if (r.response !== 0) return false;
  }
  await shell.openExternal(u); return true;
}
ipcMain.handle('glass', safe(async () => ({ on: glassWanted(), reduce: !!nativeTheme.prefersReducedTransparency })));
// fin d'un long travail alors que Glose est à l'arrière-plan : notification sans son (l'interface joue le sien), clic = revenir à Glose.
// Le Dock ou la barre des tâches fait signe aussi, au cas où le système refuserait la notification.
let avis = null;
ipcMain.handle('prevenir', safe(async o => {
  if (!win || win.isDestroyed() || win.isFocused()) return false;
  if (isMac) app.dock?.bounce('informational'); else { win.flashFrame(true); win.once('focus', () => win.flashFrame(false)); }
  if (!Notification.isSupported()) return false;
  avis = new Notification({ title: String(o?.titre || 'Glose').slice(0, 80), body: String(o?.corps || '').slice(0, 200), silent: true });      // gardée ici, sinon le clic se perd
  avis.on('click', () => { if (!win || win.isDestroyed()) return; if (win.isMinimized()) win.restore(); win.show(); win.focus(); });
  avis.show(); return true;
}));
// macOS demande l'autorisation dès qu'une notification est créée, même jamais montrée : l'interface choisit le bon moment (première transcription)
ipcMain.handle('avisAutoriser', safe(async () => { if (!isMac || !Notification.isSupported()) return false; new Notification({ title: 'Glose', silent: true }); return true; }));
ipcMain.handle('avisReglages', safe(async () => shell.openExternal(isMac ? 'x-apple.systempreferences:com.apple.Notifications-Settings.extension' : 'ms-settings:notifications')));
ipcMain.handle('info', safe(async () => ({ host: os.hostname(), offline: OFFLINE, fullDownload: true, keys: liveKeys().map(k => k.id), version: UI?.version || app.getVersion(), shellVersion: app.getVersion(), shell: SHELL, patched: !!UI?.patched, uiNotice, platform: process.platform, arch: app.runningUnderARM64Translation ? 'arm64' : process.arch, osVersion: process.getSystemVersion?.() || os.release(), home: os.homedir() })));
/* mises à jour : on lit seulement la fiche de la dernière version publiée sur GitHub (aucune donnée envoyée) */
/* canal (4.2) : « stable » (par défaut) ou « test » (préversions, pour essayer une version avant sa publication). Sur le canal
   test, Glose lit aussi la fiche stable et garde la plus récente des deux : on revient de soi-même aux versions publiées. */
const SHEETS = { stable: 'https://github.com/enzokriis/glose/releases/latest/download/latest.json', test: 'https://github.com/enzokriis/glose/releases/download/preversion/latest.json' };
const CHANNEL_FILE = () => path.join(app.getPath('userData'), 'canal.json');
const readChannel = () => { try { return JSON.parse(fs.readFileSync(CHANNEL_FILE(), 'utf8')).canal === 'test' ? 'test' : 'stable'; } catch { return 'stable'; } };
ipcMain.handle('getChannel', safe(async () => readChannel()));
ipcMain.handle('setChannel', safe(async c => { writeJsonAtomic(CHANNEL_FILE(), { canal: c === 'test' ? 'test' : 'stable' }); return readChannel(); }));
const FROM_REPO = u => typeof u === 'string' && (RESEAU.duDepot(u) || (!!process.env.GLOSE_UPDATE_URL && u.startsWith(new URL(process.env.GLOSE_UPDATE_URL).origin + '/')));
async function fetchOne(url) {
  const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), 12000);
  try {
    const r = await RESEAU.fetch(url, { signal: ctl.signal });
    if (r.status === 404) return null;   // aucune version publiée
    if (!r.ok) throw new Error('réponse ' + r.status);
    const o = await r.json();
    if (o && typeof o === 'object') applyRevocations(o.revocations);
    return o && typeof o === 'object' ? o : null;
  } catch (e) { throw new Error(e.name === 'AbortError' ? 'pas de réponse (connexion ?)' : e.message); } finally { clearTimeout(t); }
}
async function fetchSheet() {
  if (process.env.GLOSE_UPDATE_URL) return fetchOne(process.env.GLOSE_UPDATE_URL);
  if (readChannel() !== 'test') return fetchOne(SHEETS.stable);
  const [st, te] = await Promise.all([fetchOne(SHEETS.stable), fetchOne(SHEETS.test).catch(() => null)]);
  if (!te || !VERSION_OK(te.version)) return st;
  return !st || !VERSION_OK(st.version) || vcmp(te.version, st.version) > 0 ? te : st;
}
/* un correctif est possible si la fiche en décrit un, construit pour cette enveloppe, venant du dépôt, plus récent que l'interface actuelle */
const patchOf = o => { const u = o && o.ui; if (!u || !VERSION_OK(u.version) || u.shell !== SHELL || !FROM_REPO(u.url) || !/^[0-9a-f]{64}$/.test(u.sha256 || '') || !(u.size > 0 && u.size < 40e6)) return null; if (vcmp(u.version, UI?.version || app.getVersion()) <= 0) return null; if (SIGN_KEY && !u.sig) return null; if (readUiState().bad === u.version) return null; return u; };
/* version complète pour cet ordinateur (4.2) : archive décrite par la fiche, signée, venant du dépôt */
/* Windows sur ARM fait tourner la version x64 (la seule publiée) ; un Mac Apple Silicon sous Rosetta passe à la version arm64 */
const PLATFORM = () => process.platform === 'win32' ? 'win32-x64' : `${process.platform}-${app.runningUnderARM64Translation ? 'arm64' : process.arch}`;
const HEX64 = x => /^[0-9a-f]{64}$/.test(x || '');
function fullOf(o) {
  const c = o && o.complete && o.complete[PLATFORM()]; const v = o && o.version;
  if (!c || !VERSION_OK(v) || vcmp(v, app.getVersion()) <= 0 || !FROM_REPO(c.url) || !HEX64(c.sha256) || !Number.isInteger(c.size) || !(c.size > 1e6 && c.size < 1.5e9) || !Number.isInteger(c.shell)) return null;
  if (SIGN_KEY && !sigOk(SIGNATURE.appMessage(v, c.shell, PLATFORM(), c.size, c.sha256), c.sig)) return null;
  // Mac : image disque (fenêtre « glissez sur Applications »), signée à part ; à défaut, le zip
  const d = c.dmg; let dmg = null;
  if (process.platform === 'darwin' && d && FROM_REPO(d.url) && HEX64(d.sha256) && Number.isInteger(d.size) && d.size > 1e6 && d.size < 1.5e9
    && (!SIGN_KEY || sigOk(SIGNATURE.appMessage(v, c.shell, PLATFORM() + '-dmg', d.size, d.sha256), d.sig))) dmg = { url: d.url, size: d.size, sha256: d.sha256 };
  return { version: v, url: c.url, size: c.size, sha256: c.sha256, shell: c.shell, dmg };
}
/* champ libre de la fiche, transmis à l'interface après filtrage : textes courts, nombres, oui/non, listes de textes.
   Il permet à un correctif d'interface d'afficher des informations nouvelles (tailles, messages) sans nouvelle enveloppe. */
function cleanExtra(x) {
  if (!x || typeof x !== 'object' || Array.isArray(x)) return {};
  const out = {}; const val = v => typeof v === 'string' ? v.slice(0, 600) : typeof v === 'number' && Number.isFinite(v) ? v : typeof v === 'boolean' ? v : undefined;
  for (const [k, v] of Object.entries(x).slice(0, 40)) {
    if (!/^[a-z][a-z0-9_]{0,31}$/i.test(k)) continue;
    const w = Array.isArray(v) ? v.slice(0, 20).map(val).filter(y => typeof y === 'string') : val(v);
    if (w !== undefined) out[k] = w;
  }
  return out;
}
ipcMain.handle('checkUpdate', safe(async () => {
  const o = await fetchSheet(); if (!o) return null;
  const ok = u => FROM_REPO(u) ? u : null;
  const p = patchOf(o), u = o.ui;
  const failed = !p && u && VERSION_OK(u.version) && u.shell === SHELL && readUiState().bad === u.version ? u.version : null;   // ce correctif n'a pas démarré ici
  const f = p || failed ? null : fullOf(o);
  return { version: String(o.version || ''), date: o.date, notes: Array.isArray(o.notes) ? o.notes.map(String).slice(0, 30) : [], url_arm64: ok(o.url_arm64), url_x64: ok(o.url_x64), url_win: ok(o.url_win), page: ok(o.page) || 'https://github.com/enzokriis/glose/releases',
    patch: p ? { version: p.version, size: p.size + (p.manual?.size || 0) } : null,
    full: f ? { version: f.version, size: f.dmg ? f.dmg.size : f.size, assisted: true, dmg: !!f.dmg } : null,
    failed, extra: cleanExtra(o.extra), location: COMPLETE.appLocation() };
}));
/* téléchargement d'un fichier publié, plafonné et à taille attendue (fiche relue ici : l'interface ne choisit pas l'adresse) */
const download = (u, max, expect) => RESEAU.download(u, { max, expect }).then(r => r.data);
ipcMain.handle('installPatch', safe(async () => {
  const p = patchOf(await fetchSheet()); if (!p) throw new Error('aucun correctif disponible pour cette version');
  const html = await download(p.url, 40e6, p.size);
  if (html.length !== p.size || sha256(html) !== p.sha256) throw new Error('le fichier reçu ne correspond pas à l’empreinte publiée');
  if (!sigOk(SIGNATURE.uiMessage(p.version, p.shell, html), p.sig)) throw new Error('signature invalide : ce correctif n’a pas été signé par Glose');
  let pdf = null;
  if (p.manual && FROM_REPO(p.manual.url) && /^[0-9a-f]{64}$/.test(p.manual.sha256 || '')) { try { const b = await download(p.manual.url, 80e6, Number.isInteger(p.manual.size) ? p.manual.size : undefined); if (sha256(b) === p.manual.sha256 && sigOk(SIGNATURE.manualMessage(p.version, b), p.manual.sig)) pdf = b; } catch { } }
  const dir = path.join(UI_DIR(), p.version); await fsp.mkdir(dir, { recursive: true });
  await writeAtomic(path.join(dir, 'index.html'), html); if (pdf) await writeAtomic(path.join(dir, 'mode-emploi.pdf'), pdf);
  const st = readUiState(); const prev = st.current?.version;
  st.current = { version: p.version, shell: SHELL, sha256: p.sha256, sig: p.sig || null, installed: new Date().toISOString() }; st.pending = false; delete st.bad;
  writeUiState(st);
  if (VERSION_OK(prev) && prev !== p.version) fsp.rm(path.join(UI_DIR(), prev), { recursive: true, force: true }).catch(() => { });
  setTimeout(() => { if (!win || win.isDestroyed()) return; UI = pickUi(); win.loadFile(UI.file); }, 150);
  return { version: p.version };
}));
/* revenir à l'interface d'origine */
ipcMain.handle('revertPatch', safe(async () => {
  const st = readUiState(); const v = st.current?.version; st.current = null; st.pending = false; writeUiState(st);
  if (VERSION_OK(v)) fsp.rm(path.join(UI_DIR(), v), { recursive: true, force: true }).catch(() => { });
  setTimeout(() => { if (!win || win.isDestroyed()) return; UI = pickUi(); win.loadFile(UI.file); }, 150);
  return true;
}));
/* l'interface a démarré : le correctif est confirmé */
ipcMain.handle('uiReady', safe(async () => { const st = readUiState(); if (st.pending) { st.pending = false; writeUiState(st); } const n = uiNotice; uiNotice = null; return n; }));
ipcMain.handle('pickDir', safe(async (o = {}) => {
  const r = await dialog.showOpenDialog(win, { title: o.title, buttonLabel: o.buttonLabel, properties: ['openDirectory', 'createDirectory', 'promptToCreate'] });
  if (r.canceled) return null; grant(r.filePaths[0]); return r.filePaths[0];
}));
ipcMain.handle('pickSave', safe(async (name, filters) => {
  const r = await dialog.showSaveDialog(win, { defaultPath: path.join(app.getPath('documents'), name), filters: filters && filters.length ? filters : undefined });
  if (r.canceled) return null; grant(r.filePath); return r.filePath;
}));
ipcMain.handle('readFile', safe(async p => { p = check(p, 'r'); try { const [data, st] = await Promise.all([fsp.readFile(p), fsp.stat(p)]); return { data: new Uint8Array(data.buffer, data.byteOffset, data.byteLength), mtime: st.mtimeMs, size: st.size }; } catch (e) { if (e.code === 'ENOENT') return null; throw e; } }));
ipcMain.handle('stat', safe(async p => { p = check(p, 'r'); try { const s = await fsp.stat(p); return { size: s.size, mtime: s.mtimeMs, isDir: s.isDirectory() }; } catch { return null; } }));
ipcMain.handle('list', safe(async p => (await fsp.readdir(check(p, 'r'), { withFileTypes: true })).filter(d => d.isFile() || d.isDirectory()).map(d => ({ name: d.name, dir: d.isDirectory() }))));
ipcMain.handle('mkdir', safe(async p => { await fsp.mkdir(check(p), { recursive: true }); }));
ipcMain.handle('writeAtomic', safe((p, d) => writeAtomic(check(p), d)));
ipcMain.handle('remove', safe(async p => { p = checkRemove(p); if (roots().has(p)) throw new Error('refus de supprimer un dossier racine'); await fsp.rm(p, { recursive: true, force: true }); }));
ipcMain.handle('copyFile', safe(async (a, b) => { a = check(a, 'r'); b = check(b); await fsp.mkdir(path.dirname(b), { recursive: true }); const tmp = path.join(path.dirname(b), `.${path.basename(b)}.${require('crypto').randomBytes(6).toString('hex')}.tmp`);
  try { await fsp.copyFile(a, tmp, fs.constants.COPYFILE_EXCL); await renameRetry(tmp, b); } catch (e) { await fsp.rm(tmp, { force: true }).catch(() => { }); throw e; } }));
ipcMain.handle('openExternal', safe(async u => openOut(u)));
ipcMain.handle('grantDropped', safe(async p => { grant(p); }));
ipcMain.handle('openPath', safe(async p => { p = check(p, 'r'); const st = await fsp.stat(p).catch(() => null); if (!st) throw new Error('introuvable'); if (!st.isDirectory() && !OPENABLE.test(p)) throw new Error('type de fichier non ouvert par Glose'); return shell.openPath(p); }));
ipcMain.handle('showItem', safe(async p => shell.showItemInFolder(check(p, 'r'))));
ipcMain.handle('addRecent', safe(async p => { app.addRecentDocument(p); }));
ipcMain.handle('setRecentMenu', safe(async l => {
  recent = l || [];
  // passage à la 3.2 : les projets récents de la 3.1 deviennent des dossiers autorisés (une seule fois)
  if (!fs.existsSync(ROOTS_FILE())) { for (const r of recent) if (r && typeof r.path === 'string' && path.isAbsolute(r.path)) grant(r.path); if (!roots().size) grant(app.getPath('userData')); }
  buildMenu();
}));
/* entrées de menu déclarées par l'interface : un correctif d'interface peut ajouter une commande aux menus sans changer
   l'application. Seulement un nom de commande (renvoyé tel quel à l'interface) et un libellé ; pas de raccourci clavier. */
let extras = [];
const EXTRA_MENUS = ['Fichier', 'Édition', 'Affichage', 'Aide'];
ipcMain.handle('setMenuExtras', safe(async l => {
  extras = (Array.isArray(l) ? l : []).slice(0, 8).filter(e => e && /^[A-Za-z][A-Za-z0-9]{0,31}$/.test(e.id) && typeof e.label === 'string'
    && e.label.trim() && e.label.length <= 60 && !/[\u0000-\u001f\u007f]/.test(e.label) && EXTRA_MENUS.includes(e.menu || 'Fichier'))
    .map(e => ({ id: e.id, label: e.label.trim(), menu: e.menu || 'Fichier' }));
  buildMenu();
}));
ipcMain.handle('setTitle', safe(async t => { if (win) win.setTitle(t); }));
// plus rien ne joue : la fenêtre, muette un instant, rend au système ses commandes de son (barre des menus du Mac, écran verrouillé).
// Chromium les garderait sinon jusqu'à la fermeture. La lecture suivante les reprend ; rien ne change dans la page.
ipcMain.handle('sonRendre', safe(async () => { const c = win?.webContents; if (!c || c.isAudioMuted()) return; c.setAudioMuted(true); c.setAudioMuted(false); }));
ipcMain.handle('setDirty', safe(async d => { dirty = d; if (win && isMac) win.setDocumentEdited(!!d); }));
ipcMain.handle('manualPath', safe(async () => UI?.manual || path.join(__dirname, 'app', 'mode-emploi.pdf')));
/* v3.1 : corbeille, presse-papiers riche, dossier d'échange avec Claude Desktop */
ipcMain.handle('trash', safe(async p => { await shell.trashItem(checkRemove(p)); }));
ipcMain.handle('clipWrite', safe(async o => {
  const E = require('electron');
  if (E.ClipboardItem) { const it = { 'text/plain': o.text || '' }; if (o.html) it['text/html'] = o.html; await clipboard.write([new E.ClipboardItem(it)]); }
  else clipboard.write({ text: o.text || '', html: o.html || undefined });
}));
const bridgeDir = () => path.join(app.getPath('userData'), 'claude');
ipcMain.handle('bridgeDir', safe(async () => { const d = bridgeDir(); await fsp.mkdir(path.join(d, 'suggestions'), { recursive: true }); return d; }));
ipcMain.handle('extensionPath', safe(async () => path.join(__dirname, 'extension', 'glose-claude.mcpb')));
ipcMain.handle('installExtension', safe(async () => {
  // copie hors du paquet de l'application (lecture seule) puis ouverture par Claude Desktop
  const src = path.join(__dirname, 'extension', 'glose-claude.mcpb');
  const dst = path.join(app.getPath('downloads'), 'Glose pour Claude.mcpb');
  await fsp.copyFile(src, dst);
  const err = await shell.openPath(dst);
  return { path: dst, err };
}));

/* ---------- assistance locale (modèle de sens, calcul sur l'ordinateur) ---------- */
require('./ia/gestion').register(ipcMain, safe, (ch, v) => { if (win && !win.isDestroyed()) win.webContents.send(ch, v); });
/* transcription locale (4.3) : Whisper et la séparation des voix, dans des processus à part */
require('./ia/ponctuation').register(ipcMain, safe, (ch, v) => { if (win && !win.isDestroyed()) win.webContents.send(ch, v); });
const TRANSCRIPTION = require('./transcription').register(ipcMain, safe, { envoyer: (ch, v) => { if (win && !win.isDestroyed()) win.webContents.send(ch, v); }, lisible: p => check(p, 'r') });

/* ---------- version complète : téléchargement assisté (4.2) ---------- */
COMPLETE.register(ipcMain, safe, {
  vcmp,
  offer: async () => { const f = fullOf(await fetchSheet()); if (!f) throw new Error('aucune version complète vérifiable pour cet ordinateur'); return f; },
  download: RESEAU.download,
  send: (ch, v) => { if (win && !win.isDestroyed()) win.webContents.send(ch, v); },
});

/* ---------- reconnaissance de texte (OCR), entièrement locale ---------- */
let ocrWorker = null, ocrLang = null;
ipcMain.handle('ocrImage', safe(async (png, lang = 'fra') => {
  if (!['fra', 'eng', 'fra+eng'].includes(lang)) throw new Error('langue non prise en charge');      // le nom sert de nom de fichier
  const { createWorker } = require('tesseract.js');
  if (!ocrWorker || ocrLang !== lang) {
    if (ocrWorker) await ocrWorker.terminate();
    ocrWorker = await createWorker(lang, 1, { langPath: path.join(__dirname, 'tessdata'), cachePath: path.join(app.getPath('userData'), 'tessdata-lstm'), gzip: true });
    // l'ancien cache (modèles complets, 3.7 et avant) ne sert plus : environ 36 Mo libérés
    fs.promises.rm(path.join(app.getPath('userData'), 'tessdata-cache'), { recursive: true, force: true }).catch(() => { });
    ocrLang = lang;
  }
  const buf = Buffer.from(String(png).replace(/^data:image\/\w+;base64,/, ''), 'base64');
  // le moteur garde environ 90 Mo : rendu après une minute sans page à lire (jamais pendant une lecture), relancé à la suivante
  clearTimeout(ocrRepos); ocrPages++;
  try { const { data } = await ocrWorker.recognize(buf); return { text: data.text, confidence: data.confidence }; }
  finally { if (!--ocrPages) ocrRepos = setTimeout(() => { const w = ocrWorker; ocrWorker = null; w?.terminate().catch(() => { }); }, OCR_REPOS); }
}));
let ocrRepos = null, ocrPages = 0; const OCR_REPOS = (!app.isPackaged && +process.env.GLOSE_OCR_REPOS) || 60e3;   // plus court pour les essais

/* ---------- menus ---------- */
const send = (cmd, arg) => () => { if (!win) createWindow(); win.webContents.send('menu', cmd, arg); };
function buildMenu() {
  const T = [];
  if (isMac) T.push({ label: 'Glose', submenu: [
    { label: 'À propos de Glose', click: send('about') }, { label: 'Rechercher des mises à jour…', click: send('checkUpdates') }, { type: 'separator' },
    { label: 'Réglages…', accelerator: 'Cmd+,', click: send('settings') }, { type: 'separator' },
    { role: 'services', label: 'Services' }, { type: 'separator' },
    { role: 'hide', label: 'Masquer Glose' }, { role: 'hideOthers', label: 'Masquer les autres' }, { role: 'unhide', label: 'Tout afficher' }, { type: 'separator' },
    { role: 'quit', label: 'Quitter Glose' }] });
  T.push({ label: 'Fichier', submenu: [
    { label: 'Nouveau projet…', accelerator: 'CmdOrCtrl+N', click: send('newProject') },
    { label: 'Ouvrir un projet…', accelerator: 'CmdOrCtrl+O', click: send('openProject') },
    { label: 'Ouvrir récent', submenu: recent.length ? [...recent.map(r => ({ label: r.name + '  —  ' + r.path.replace(os.homedir(), '~'), click: send('openRecent', r.path) })), { type: 'separator' }, { label: 'Effacer la liste', click: send('clearRecent') }] : [{ label: 'Aucun projet récent', enabled: false }] },
    { type: 'separator' },
    { label: 'Importer des sources…', accelerator: 'CmdOrCtrl+Shift+I', click: send('import') },
    { label: 'Importer un projet REFI-QDA (.qdpx)…', click: send('importQdpx') },
    { type: 'separator' },
    { label: 'Enregistrer', accelerator: 'CmdOrCtrl+S', click: send('save') },
    { label: 'Sauvegardes…', click: send('backups') },
    ...extras.filter(e => e.menu === 'Fichier').map(e => ({ label: e.label, click: send(e.id) })),
    { label: isMac ? 'Afficher le dossier du projet dans le Finder' : 'Afficher le dossier du projet dans l’Explorateur', click: send('reveal') },
    { label: 'Supprimer le projet…', click: send('deleteProject') },
    { type: 'separator' },
    { label: 'Fermer le projet', accelerator: 'CmdOrCtrl+Shift+W', click: send('closeProject') },
    ...(isMac ? [] : [{ type: 'separator' }, { role: 'quit', label: 'Quitter' }])] });
  T.push({ label: 'Édition', submenu: [
    { label: 'Annuler', accelerator: 'CmdOrCtrl+Z', click: send('undo') },
    { label: 'Rétablir', accelerator: 'Shift+CmdOrCtrl+Z', click: send('redo') },
    { type: 'separator' },
    { role: 'cut', label: 'Couper' }, { role: 'copy', label: 'Copier' }, { role: 'paste', label: 'Coller' }, { role: 'selectAll', label: 'Tout sélectionner' },
    { type: 'separator' },
    { label: 'Coder la sélection…', accelerator: 'CmdOrCtrl+K', click: send('codeSel') },
    { label: 'Citer la sélection…', accelerator: 'Shift+CmdOrCtrl+C', click: send('cite') },
    { type: 'separator' },
    { label: 'Rechercher dans la source', accelerator: 'CmdOrCtrl+F', click: send('findDoc') },
    { label: 'Occurrence suivante', accelerator: 'CmdOrCtrl+G', click: send('findNext') },
    { label: 'Occurrence précédente', accelerator: 'Shift+CmdOrCtrl+G', click: send('findPrev') },
    { label: 'Rechercher dans tout le corpus', accelerator: 'Shift+CmdOrCtrl+F', click: send('find') },
    { label: 'Palette de commandes', accelerator: 'CmdOrCtrl+P', click: send('palette') }] });
  T.push({ label: 'Affichage', submenu: [
    ...['Codage', 'Recherche', 'Analyses', 'Cas', 'Méthode', 'Exports'].map((l, i) => ({ label: l, accelerator: 'CmdOrCtrl+' + (i + 1), click: send('view', ['code', 'search', 'ana', 'cases', 'method', 'export'][i]) })),
    { type: 'separator' },
    { label: 'Retour', accelerator: 'CmdOrCtrl+[', click: send('back') }, { label: 'Avancer', accelerator: 'CmdOrCtrl+]', click: send('fwd') },
    { type: 'separator' },
    { label: 'Afficher / masquer l’inspecteur', accelerator: 'CmdOrCtrl+I', click: send('toggleinsp') },
    { label: 'Comparer avec une autre source…', click: send('split') },
    { label: 'Texte justifié', click: send('justify') },
    { label: 'Thème', submenu: [['auto', 'Automatique'], ['light', 'Clair'], ['dark', 'Sombre']].map(([k, l]) => ({ label: l, click: send('theme', k) })) },
    { type: 'separator' },
    { role: 'resetZoom', label: 'Taille réelle' }, { role: 'zoomIn', label: 'Agrandir' }, { role: 'zoomOut', label: 'Réduire' },
    { type: 'separator' }, { role: 'togglefullscreen', label: 'Plein écran' },
    ...(app.isPackaged ? [] : [{ role: 'toggleDevTools' }])] });
  T.push({ label: 'Claude', submenu: [
    { label: 'Activer ou désactiver Claude pour ce projet…', click: send('aiToggle') },
    { label: 'Suggestions de Claude…', click: send('aiSuggestions') },
    { label: 'Ce que Claude peut voir…', click: send('aiPreview') },
    { type: 'separator' },
    { label: 'Réglages de confidentialité…', click: send('aiSettings') },
    { label: 'Installer l’extension dans Claude Desktop…', click: send('aiInstall') }] });
  T.push({ role: 'windowMenu', label: 'Fenêtre' });
  T.push({ role: 'help', label: 'Aide', submenu: [
    { label: 'Mode d’emploi (PDF)', click: () => shell.openPath(UI?.manual || path.join(__dirname, 'app', 'mode-emploi.pdf')) },
    { label: 'Aide rapide et raccourcis', accelerator: 'CmdOrCtrl+/', click: send('help') },
    { label: 'Visite guidée', click: send('tour') }, { type: 'separator' },
    { label: 'Signaler un problème ou une idée…', click: send('report') },
    { label: 'Rechercher des mises à jour…', click: send('checkUpdates') }] });
  for (const m of T) { const x = extras.filter(e => e.menu !== 'Fichier' && e.menu === m.label); if (x.length && Array.isArray(m.submenu)) m.submenu.push({ type: 'separator' }, ...x.map(e => ({ label: e.label, click: send(e.id) }))); }
  Menu.setApplicationMenu(Menu.buildFromTemplate(T));
}

/* ---------- cycle de vie ---------- */
const gotLock = app.requestSingleInstanceLock();
if (!gotLock) app.quit();
else {
  app.on('second-instance', () => { if (win) { if (win.isMinimized()) win.restore(); win.focus(); } });
  if (process.platform === 'win32') app.setAppUserModelId('fr.glose.app');
  // l'interface n'a pas accès au réseau : posé avant d'ouvrir la moindre fenêtre
  let started = false;
  app.whenReady().then(async () => { await RESEAU.couperInterface(session.defaultSession, fileOk).then(() => { OFFLINE = true; }, e => console.error('réseau :', e)); buildMenu(); started = true; createWindow(); });
  app.on('activate', () => { if (started && !win) createWindow(); });
  require('electron').powerMonitor.on('shutdown', () => { extinction = true; setTimeout(() => { extinction = false; }, 60000); });   // un arrêt annulé par une autre application
  app.on('window-all-closed', () => { app.quit(); });
  app.on('before-quit', () => { if (ocrWorker) ocrWorker.terminate().catch(() => { }); });
}
