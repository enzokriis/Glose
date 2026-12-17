/* Glose — © Enzo Jadot. Logiciel libre sous licence CeCILL v2.1 (voir LICENCE à la racine du dépôt). */
// Assemble l'application de bureau : interface, mode d'emploi, données OCR, extension Claude.
// Prérequis : `npm ci` dans app/ et desktop/, puis `npm run build` dans app/.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const D = p => path.join(ROOT, 'desktop', p);
fs.mkdirSync(D('app'), { recursive: true }); fs.mkdirSync(D('tessdata'), { recursive: true }); fs.mkdirSync(D('extension'), { recursive: true });
fs.copyFileSync(path.join(ROOT, 'app/dist/Glose.html'), D('app/index.html'));
fs.copyFileSync(path.join(ROOT, 'docs/Glose-mode-emploi.pdf'), D('app/mode-emploi.pdf'));
fs.copyFileSync(path.join(ROOT, 'LICENCE'), D('LICENCE'));
// licences des polices (OFL) et des icônes (ISC) intégrées à l'interface
fs.mkdirSync(D('app/licences'), { recursive: true });
for (const f of fs.readdirSync(path.join(ROOT, 'app/fonts')).filter(f => f.endsWith('.txt'))) fs.copyFileSync(path.join(ROOT, 'app/fonts', f), D('app/licences/' + f));
// modèles « LSTM » seuls (best_int) : Glose lance l'OCR en mode LSTM, la partie « ancien moteur » des fichiers complets ne servait pas
// (même texte reconnu, 3,6 Mo au lieu de 17 Mo)
for (const l of ['fra', 'eng']) fs.copyFileSync(D(`node_modules/@tesseract.js-data/${l}/4.0.0_best_int/${l}.traineddata.gz`), D(`tessdata/${l}.traineddata.gz`));
const mcpb = D('extension/glose-claude.mcpb'); fs.rmSync(mcpb, { force: true });
// archive .mcpb (zip) fabriquée en JavaScript, pour fonctionner aussi sous Windows
const JSZip = createRequire(path.join(ROOT, 'app/package.json'))('jszip');
const zip = new JSZip(), EXT = path.join(ROOT, 'claude-extension');
const add = rel => { const full = path.join(EXT, rel); if (fs.statSync(full).isDirectory()) fs.readdirSync(full).forEach(f => add(rel + '/' + f)); else zip.file(rel, fs.readFileSync(full)); };
['manifest.json', 'server', 'icon.png', 'icons', 'README.md'].forEach(add);
fs.writeFileSync(mcpb, await zip.generateAsync({ type: 'nodebuffer', compression: 'DEFLATE', compressionOptions: { level: 9 } }));
// la version de l'interface doit correspondre à celle de l'application
const v = JSON.parse(fs.readFileSync(D('package.json'), 'utf8')).version;
const core = fs.readFileSync(path.join(ROOT, 'app/src/core.js'), 'utf8');
const av = /APP_VERSION = '([^']+)'/.exec(core)[1];
if (!v.startsWith(av + '.')) throw new Error(`versions différentes : application ${v}, interface ${av}`);
const ext = JSON.parse(fs.readFileSync(path.join(ROOT, 'claude-extension/manifest.json'), 'utf8')).version;
if (ext !== v) console.warn(`attention : extension Claude en version ${ext}, application en ${v}`);
console.log('application de bureau prête :', v);
