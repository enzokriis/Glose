/* Glose — © Enzo Jadot. Logiciel libre sous licence CeCILL v2.1 (voir LICENCE à la racine du dépôt). */
// Produit la fiche latest.json lue par Glose pour savoir si une nouvelle version existe.
// Les nouveautés sont prises dans CHANGELOG.md (section de la version).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const v = JSON.parse(fs.readFileSync(path.join(ROOT, 'desktop/package.json'), 'utf8')).version;
const log = fs.readFileSync(path.join(ROOT, 'CHANGELOG.md'), 'utf8');
const sec = log.split(/\n## /).find(s => s.startsWith(v) || s.startsWith('[' + v));
if (!sec) throw new Error(`pas de section ${v} dans CHANGELOG.md`);
// notes de la fenêtre de mise à jour : la rubrique « ### Pour vous » si elle existe (quelques lignes pour l'utilisateur), sinon toute la section
const forYou = sec.split(/\n### /).find(s => /^Pour vous/i.test(s));
const notes = (forYou || sec).split('\n').filter(l => /^\s*[-*] /.test(l)).map(l => l.replace(/^\s*[-*] /, '').replace(/\*\*/g, '').trim());
const base = `https://github.com/enzokriis/glose/releases/download/v${v}/`;
const out = { version: v, date: new Date().toISOString().slice(0, 10), notes, url_arm64: base + `Glose-${v}-Mac-AppleSilicon.zip`, url_win: base + `Glose-${v}-Windows.zip`, page: `https://github.com/enzokriis/glose/releases/tag/v${v}` };
fs.mkdirSync(path.join(ROOT, 'release'), { recursive: true });
/* correctif : l'interface seule (un fichier) et le mode d'emploi, pour les applications dont l'enveloppe a le même niveau */
/* Glose-interface-x.y.z.html n'est plus proposée comme « version navigateur » (Enzo, 20 déc. 2026), mais reste publiée :
   c'est le fichier que les applications téléchargent pour les correctifs (ui.url). Ne pas la retirer. */
import crypto from 'node:crypto';
import { createRequire } from 'node:module';
const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'desktop/package.json'), 'utf8'));
const sha = b => crypto.createHash('sha256').update(b).digest('hex');
const html = fs.readFileSync(path.join(ROOT, 'app/dist/Glose.html')), pdf = fs.readFileSync(path.join(ROOT, 'docs/Glose-mode-emploi.pdf'));
fs.writeFileSync(path.join(ROOT, `release/Glose-interface-${v}.html`), html);
/* signature Ed25519 (4.2) : clé privée = secret GLOSE_SIGN_KEY du dépôt ; clé publique et message signé : desktop/signature.js */
const SIG = createRequire(import.meta.url)('../desktop/signature.js');
const shell = pkg.gloseShell || 1;
const pem = s => String(s || '').replace(/\\n/g, '\n').trim();   // secret collé sur une ligne avec des « \n » : accepté aussi
let key = pem(process.env.GLOSE_SIGN_KEY) || null;
/* clé faite avec ssh-keygen (macOS : sans Node ni OpenSSL récent) : format OpenSSH, converti ici en PKCS#8.
   Seule une clé Ed25519 sans phrase de passe (-N "") est acceptée : le secret GitHub la protège déjà. */
function fromOpenSSH(text) {
  const b = Buffer.from(text.replace(/-----[^-]+-----/g, '').replace(/\s+/g, ''), 'base64'); let o = 0;
  const MAGIC = 'openssh-key-v1\0'; if (b.subarray(0, MAGIC.length).toString('latin1') !== MAGIC) throw new Error('clé OpenSSH illisible'); o = MAGIC.length;
  const str = () => { const n = b.readUInt32BE(o); o += 4; const r = b.subarray(o, o + n); o += n; return r; };
  if (str().toString() !== 'none') throw new Error('clé OpenSSH protégée par une phrase de passe : la refaire avec ssh-keygen -N ""');
  str(); str(); if (b.readUInt32BE(o) !== 1) throw new Error('clé OpenSSH : une seule clé attendue'); o += 4; str();
  const priv = str(); o = 8; const P = priv; const pstr = () => { const n = P.readUInt32BE(o); o += 4; const r = P.subarray(o, o + n); o += n; return r; };
  if (P.readUInt32BE(0) !== P.readUInt32BE(4)) throw new Error('clé OpenSSH illisible');
  if (pstr().toString() !== 'ssh-ed25519') throw new Error('clé OpenSSH : Ed25519 attendue (ssh-keygen -t ed25519)');
  pstr(); const seed = pstr().subarray(0, 32);
  return crypto.createPrivateKey({ key: Buffer.concat([Buffer.from('302e020100300506032b657004220420', 'hex'), seed]), format: 'der', type: 'pkcs8' });
}
if (key && key.includes('BEGIN OPENSSH PRIVATE KEY')) key = fromOpenSSH(key);
if (SIG.KEYS.length && !key) throw new Error('signature exigée par l’application (desktop/signature.js) mais secret GLOSE_SIGN_KEY absent : les mises à jour ne seraient pas installables');
let used = null;   // la clé de signature.js à laquelle correspond le secret
if (key) {
  let priv; try { priv = typeof key === 'string' ? crypto.createPrivateKey(key) : key; } catch (e) { throw new Error('secret GLOSE_SIGN_KEY illisible (clé privée Ed25519 au format PEM attendue) : ' + e.message); }
  if (priv.asymmetricKeyType !== 'ed25519') throw new Error('secret GLOSE_SIGN_KEY : clé ' + priv.asymmetricKeyType + ', Ed25519 attendue');
  const pub = crypto.createPublicKey(priv).export({ type: 'spki', format: 'pem' }).trim();
  used = SIG.KEYS.find(k => pem(k.pem) === pub) || null;
  if (!SIG.KEYS.length) console.warn('::warning::secret GLOSE_SIGN_KEY présent mais aucune clé publique dans desktop/signature.js : signature ajoutée, non vérifiée par l’application');
  else if (!used) throw new Error('le secret GLOSE_SIGN_KEY ne correspond à aucune clé publique de desktop/signature.js : les mises à jour seraient refusées');
  key = priv;
}
const sign = msg => key ? crypto.sign(null, msg, key).toString('base64') : undefined;
out.ui = { version: v, shell, url: base + `Glose-interface-${v}.html`, size: html.length, sha256: sha(html), sig: sign(SIG.uiMessage(v, shell, html)),
  manual: { url: base + 'Glose-mode-emploi.pdf', size: pdf.length, sha256: sha(pdf), sig: sign(SIG.manualMessage(v, pdf)) } };
/* archives complètes (4.2) : décrites et signées pour le téléchargement assisté. Lues en flux (plus de 100 Mo). */
const ARCHIVES = { 'darwin-arm64': `Glose-${v}-Mac-AppleSilicon.zip`, 'darwin-x64': `Glose-${v}-Mac-Intel.zip`, 'win32-x64': `Glose-${v}-Windows.zip` };
const shaFile = f => new Promise((res, rej) => { const h = crypto.createHash('sha256'); fs.createReadStream(f).on('data', d => h.update(d)).on('end', () => res(h.digest('hex'))).on('error', rej); });
out.complete = {};
for (const [plat, name] of Object.entries(ARCHIVES)) {
  const f = path.join(ROOT, 'release', name); if (!fs.existsSync(f)) continue;
  const size = fs.statSync(f).size, h = await shaFile(f);
  out.complete[plat] = { url: base + name, size, sha256: h, shell, sig: sign(SIG.appMessage(v, shell, plat, size, h)) };
  // Mac (4.2) : l'image disque, que les enveloppes récentes préfèrent (fenêtre « glissez sur Applications ») ;
  // signée sous le nom « <plateforme>-dmg » pour qu'elle ne puisse pas passer pour le zip, ni l'inverse
  const dmg = path.join(ROOT, 'release', name.replace(/\.zip$/, '.dmg'));
  if (plat.startsWith('darwin') && fs.existsSync(dmg)) {
    const ds = fs.statSync(dmg).size, dh = await shaFile(dmg);
    out.complete[plat].dmg = { url: base + path.basename(dmg), size: ds, sha256: dh, sig: sign(SIG.appMessage(v, shell, plat + '-dmg', ds, dh)) };
  }
}
// le téléchargement par le navigateur (versions sans téléchargement assisté) prend aussi l'image disque quand elle existe
if (out.complete['darwin-arm64']?.dmg) out.url_arm64 = out.complete['darwin-arm64'].dmg.url;
if (!Object.keys(out.complete).length) console.warn('::warning::aucune archive complète dans release/ : pas de téléchargement assisté pour cette version');
/* clé de secours en service : la clé courante est réputée compromise, sa révocation (signée par la clé de secours) part
   avec chaque fiche ; chaque application l'enregistre une fois pour toutes */
if (used && used.role === 'secours') {
  // geste irréversible chez chaque utilisateur : il faut le demander explicitement (entrée « revoquer » du flux = oui)
  if (String(process.env.GLOSE_REVOQUER || '').trim().toLowerCase() !== 'oui') throw new Error(`le secret GLOSE_SIGN_KEY contient la clé de secours (${used.id}) : publier ainsi révoque définitivement la clé courante chez chaque utilisateur. Si c'est voulu (clé courante compromise), relancez la publication avec « revoquer » = oui ; sinon remettez la clé courante dans GLOSE_SIGN_KEY.`);
  out.revocations = SIG.KEYS.filter(k => k.role === 'courante').map(k => ({ cle: k.id, sig: sign(SIG.revocationMessage(k.id)) }));
  console.warn(`::warning::publication signée par la clé de secours (${used.id}) : la clé ${out.revocations.map(r => r.cle).join(', ')} est révoquée chez chaque utilisateur. Préparez une nouvelle clé de secours pour la prochaine version complète.`);
}
/* champ libre filtré par l'application et transmis à l'interface (voir cleanExtra dans desktop/main.js) */
out.extra = { taille_mac: out.complete['darwin-arm64']?.size, taille_win: out.complete['win32-x64']?.size };
for (const k of Object.keys(out.extra)) if (out.extra[k] === undefined) delete out.extra[k];
/* contre-épreuve : ce que l'application vérifiera */
if (used) {
  const ver = (m, s) => crypto.verify(null, m, used.pem, Buffer.from(s, 'base64'));
  if (!ver(SIG.uiMessage(v, shell, html), out.ui.sig) || !ver(SIG.manualMessage(v, pdf), out.ui.manual.sig) || Object.entries(out.complete).some(([p, c]) => !ver(SIG.appMessage(v, shell, p, c.size, c.sha256), c.sig) || (c.dmg && !ver(SIG.appMessage(v, shell, p + '-dmg', c.dmg.size, c.dmg.sha256), c.dmg.sig))))
    throw new Error('la signature produite ne se vérifie pas avec la clé publique de l’application');
}
console.log(key ? `fiche signée (Ed25519, clé ${used ? used.id : 'non déclarée'})` + (used ? ', signatures vérifiées avec la clé de l’application' : '') : 'fiche non signée (aucune clé)');
fs.writeFileSync(path.join(ROOT, 'release/latest.json'), JSON.stringify(out, null, 2));
console.log(JSON.stringify(out, null, 2));
