import fs from 'fs';
import { buildSync } from 'esbuild';
const safe = s => s.replace(/<\/script/gi, '<\\/script').replace(/<!--/g, '<\\!--');
const lib = p => fs.readFileSync(p, 'utf8');
const docx = buildSync({ entryPoints: ['node_modules/docx/build/index.mjs'], bundle: true, minify: true, format: 'iife', globalName: 'docx', write: false, platform: 'browser', external: ['buffer'], define: { 'process.env.NODE_ENV': '"production"' } }).outputFiles[0].text;
const app = ['core', 'native', 'ui', 'viewer', 'panels', 'scope', 'search', 'analyses', 'cases', 'method', 'export', 'interop', 'demo', 'v31', 'ai', 'v32', 'v33', 'v34', 'v35', 'v36', 'v37', 'v38', 'main'].map(f => lib(`src/${f}.js`)).join('\n');
// garde-fou : une erreur de syntaxe dans un module bloque la construction (au lieu d'une page blanche)
try { new Function(app); } catch (e) { console.error('Erreur de syntaxe dans le code de Glose : ' + e.message); process.exit(1); }
const worker = lib('node_modules/pdfjs-dist/build/pdf.worker.min.js');
const scripts = [
  lib('node_modules/mammoth/mammoth.browser.min.js'),
  lib('node_modules/pdfjs-dist/build/pdf.min.js'),
  docx,
  lib('node_modules/xlsx/dist/xlsx.mini.min.js'),
  lib('node_modules/jszip/dist/jszip.min.js'),
  'window.__PDFW=' + JSON.stringify(worker) + ';',
  app,
].map(s => `<script>${safe(s)}</script>`).join('\n');
const html = lib('src/shell.html').replace('<!--LIBS-->', () => scripts);
fs.mkdirSync('dist', { recursive: true });
fs.writeFileSync('dist/Glose.html', html);
console.log('ok', (html.length / 1e6).toFixed(2), 'Mo');
