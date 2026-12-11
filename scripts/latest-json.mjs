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
import crypto from 'node:crypto';
const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'desktop/package.json'), 'utf8'));
const sha = b => crypto.createHash('sha256').update(b).digest('hex');
const html = fs.readFileSync(path.join(ROOT, 'app/dist/Glose.html')), pdf = fs.readFileSync(path.join(ROOT, 'docs/Glose-mode-emploi.pdf'));
fs.writeFileSync(path.join(ROOT, `release/Glose-interface-${v}.html`), html);
// pas de signature tant que l'enveloppe n'en vérifie aucune (SIGN_KEY = null dans desktop/main.js) : la signature arrive avec
// l'enveloppe 4.2 (PR #6), qui lit aussi la clé au format OpenSSH. Le secret GLOSE_SIGN_KEY, déjà en place, est ignoré ici.
out.ui = { version: v, shell: pkg.gloseShell || 1, url: base + `Glose-interface-${v}.html`, size: html.length, sha256: sha(html),
  manual: { url: base + 'Glose-mode-emploi.pdf', size: pdf.length, sha256: sha(pdf) } };
fs.writeFileSync(path.join(ROOT, 'release/latest.json'), JSON.stringify(out, null, 2));
console.log(JSON.stringify(out, null, 2));
