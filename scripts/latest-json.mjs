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
const notes = sec.split('\n').filter(l => /^\s*[-*] /.test(l)).map(l => l.replace(/^\s*[-*] /, '').replace(/\*\*/g, '').trim());
const base = `https://github.com/enzokriis/glose/releases/download/v${v}/`;
const out = { version: v, date: new Date().toISOString().slice(0, 10), notes, url_arm64: base + `Glose-${v}-Mac-AppleSilicon.zip`, url_win: base + `Glose-${v}-Windows.zip`, page: `https://github.com/enzokriis/glose/releases/tag/v${v}` };
fs.mkdirSync(path.join(ROOT, 'release'), { recursive: true });
fs.writeFileSync(path.join(ROOT, 'release/latest.json'), JSON.stringify(out, null, 2));
console.log(JSON.stringify(out, null, 2));
