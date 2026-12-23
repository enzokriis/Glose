import fs from 'fs';
import { createHash } from 'crypto';
import { buildSync } from 'esbuild';
const safe = s => s.replace(/<\/script/gi, '<\\/script').replace(/<!--/g, '<\\!--');
const lib = p => fs.readFileSync(p, 'utf8');
const docx = buildSync({ entryPoints: ['node_modules/docx/build/index.mjs'], bundle: true, minify: true, format: 'iife', globalName: 'docx', write: false, platform: 'browser', external: ['buffer'], define: { 'process.env.NODE_ENV': '"production"' } }).outputFiles[0].text;
const app = ['core', 'identites', 'assainir', 'confidentiel', 'native', 'ui', 'viewer', 'panels', 'scope', 'search', 'analyses', 'cases', 'method', 'export', 'interop', 'demo',
  // modules issus des couches 3.1 à 3.6 (anciens v31.js…v38.js), dans l'ordre d'origine : chacun complète ou
  // enveloppe des fonctions définies plus haut, l'ordre de chargement compte
  'menus', 'editing', 'speakers', 'cite', 'projects', 'reading', 'ai', 'prefs', 'tour', 'updates',
  'sources', 'bars', 'folders', 'links', 'ico', 'legend', 'parties', 'pret', 'transcrire', 'media', 'suivi', 'relecture', 'provenance', 'propre', 'retranscrire', 'noms', 'voix', 'lecture', 'memos', 'recode', 'icons', 'assist', 'copie', 'depot', 'settings', 'finition', 'attentions', 'main'].map(f => (f === 'transcrire' ? lib('../desktop/transcription/attribuer.js') + '\n' + lib('../desktop/transcription/assemblage.js') + '\n' + lib('../desktop/transcription/conseil.js') + '\n' : '') + lib(`src/${f}.js`)).join('\n');      // transcrire.js et voix.js : mêmes règles que l'enveloppe, et ce sont celles d'ici qui font le texte final
// garde-fou : une erreur de syntaxe dans un module bloque la construction (au lieu d'une page blanche)
try { new Function(app); } catch (e) { console.error('Erreur de syntaxe dans le code de Glose : ' + e.message); process.exit(1); }
const worker = lib('node_modules/pdfjs-dist/build/pdf.worker.min.js');
// bibliothèques d'import et d'export : rangées dans la page sans être exécutées, puis lancées à leur premier usage
// (lire un Word ou un PDF, exporter vers Excel ou Word) : le démarrage n'a plus à les analyser
const LAZY = [['mammoth', lib('node_modules/mammoth/mammoth.browser.min.js')], ['pdfjsLib', lib('node_modules/pdfjs-dist/build/pdf.min.js')], ['docx', docx], ['XLSX', lib('node_modules/xlsx/dist/xlsx.mini.min.js')]];
const loader = `(function () {
  for (const g of ${JSON.stringify(LAZY.map(l => l[0]))}) Object.defineProperty(window, g, { configurable: true,
    set(v) { delete window[g]; window[g] = v; },
    get() {
      delete window[g]; const el = document.getElementById('lib-' + g); const s = document.createElement('script'); s.textContent = el.textContent; document.head.appendChild(s); el.remove();
      if (g === 'pdfjsLib' && window.pdfjsLib) { window.pdfjsLib.GlobalWorkerOptions.workerSrc = URL.createObjectURL(new Blob([window.__PDFW], { type: 'text/javascript' })); window.__PDFW = null; }
      return window[g];
    } });
})();`;
// extension pour Claude Desktop, embarquée : un correctif d'interface peut en livrer une nouvelle (icône réduite, dates fixes pour une construction reproductible)
const { default: JSZip } = await import('jszip');
const ext = new JSZip(), EXT = '../claude-extension/', when = { date: new Date('2026-01-01T00:00:00Z') };
const { icons, ...manif } = JSON.parse(lib(EXT + 'manifest.json'));
ext.file('manifest.json', JSON.stringify(manif, null, 2), when).file('icon.png', fs.readFileSync(EXT + 'icons/glose-256.png'), when).file('README.md', lib(EXT + 'README.md'), when).file('server/index.js', lib(EXT + 'server/index.js'), { ...when, createFolders: false })
for (const f of fs.readdirSync(EXT + 'server')) if (f !== 'index.js') ext.file('server/' + f, lib(EXT + 'server/' + f), { ...when, createFolders: false });
const extB64 = await ext.generateAsync({ type: 'base64', compression: 'DEFLATE', compressionOptions: { level: 9 } });
const scripts = LAZY.map(([g, t]) => `<script type="text/x-glose-lib" id="lib-${g}">${safe(t)}</script>`).concat([
  lib('node_modules/jszip/dist/jszip.min.js'),
  'window.__PDFW=' + JSON.stringify(worker) + ';',
  loader,
  // le logo dans les commandes de son du système (media.js)
  `window.__POCHETTE="data:image/png;base64,${fs.readFileSync('../design/icone/glose-pochette.png').toString('base64')}";`,
  `window.__GLOSE_EXT=${JSON.stringify({ v: manif.version, b64: extB64 })};`,
  app,
].map(s => `<script>${safe(s)}</script>`)).join('\n');
// couche de style de Glose 4 (src/theme.css), ajoutée après les styles historiques ; ses polices (OFL, dossier fonts/) sont embarquées
const theme = lib('src/theme.css').replace(/url\(font:([\w.-]+)\)/g, (m, f) => `url(data:font/woff2;base64,${fs.readFileSync('fonts/' + f).toString('base64')})`);
// tableaux d'analyse (src/tables.css), en dernier : ils s'appuient sur les jetons de theme.css
const tables = lib('src/tables.css');
// panneaux en relief (décembre 2026) : la fenêtre, la barre, les colonnes et les ombres ; après le reste, dont ils remplacent l'allure
const relief = lib('src/relief.css');
// fenêtre d'annonce d'une mise à jour, avec l'œuvre des grandes versions (img/, voir design/annonce)
const annonce = lib('src/annonce.css').replace(/url\(img:([\w.-]+)\)/g, (m, f) => `url(data:image/webp;base64,${fs.readFileSync('img/' + f).toString('base64')})`);
// icône d'onglet (version web) : le G de l'icône, plat et calé au pixel, fabriqué par design/icone/fabriquer.py
const ico = n => `<link rel="icon" type="image/png" sizes="${n}x${n}" href="data:image/png;base64,${fs.readFileSync(`../claude-extension/icons/glose-${n}.png`).toString('base64')}">`;
const page = lib('src/shell.html').replace('</style>', () => theme + '\n' + tables + '\n' + relief + '\n' + annonce + '\n</style>').replace('</title>', () => '</title>\n' + ico(16) + '\n' + ico(32)).replace('<!--LIBS-->', () => scripts);
// seuls les scripts de cette page ont le droit de s'exécuter : la page porte l'empreinte de chacun (fins de ligne ramenées à \n, comme le
// fait le navigateur) ; un script venu d'ailleurs, d'un projet par exemple, est refusé
const empreintes = [...new Set([...page.matchAll(/<script(?: [^>]*)?>([\s\S]*?)<\/script>/g)].map(m => `'sha256-${createHash('sha256').update(m[1].replace(/\r\n?/g, '\n')).digest('base64')}'`))];
if (!page.includes('__EMPREINTES__')) { console.error('src/shell.html : la place des empreintes des scripts (__EMPREINTES__) a disparu'); process.exit(1); }
const html = page.replace('__EMPREINTES__', () => empreintes.join(' '));
fs.mkdirSync('dist', { recursive: true });
fs.writeFileSync('dist/Glose.html', html);
console.log('ok', (html.length / 1e6).toFixed(2), 'Mo');
