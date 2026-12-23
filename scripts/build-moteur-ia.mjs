/* Glose — © Enzo Jadot. Logiciel libre sous licence CeCILL v2.1 (voir LICENCE à la racine du dépôt). */
// Assemble desktop/ia/moteur.js et desktop/transcription/ort.js : le moteur de l'assistance locale (notre code + découpeur de mots + partie JavaScript
// d'ONNX Runtime), en un seul fichier. Les bibliothèques natives d'ONNX Runtime ne sont pas incluses : Glose les
// télécharge avec le modèle (voir .github/workflows/ia-modele.yml). À relancer seulement pour changer de version.
// Usage (depuis la racine) : node scripts/build-moteur-ia.mjs
import { execSync } from 'child_process';
import fs from 'fs'; import os from 'os'; import path from 'path'; import { createRequire } from 'module';
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const ORT = '1.31.1', TOK = '0.2.0';
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'moteur-'));
const nm = path.join(tmp, 'node_modules');
for (const [pkg, dest] of [[`onnxruntime-node@${ORT}`, 'onnxruntime-node'], [`onnxruntime-common@${ORT}`, 'onnxruntime-common'], [`@huggingface/tokenizers@${TOK}`, '@huggingface/tokenizers']]) {
  const f = execSync(`npm pack ${pkg} --silent`, { cwd: tmp }).toString().trim().split('\n').pop();
  const d = path.join(nm, dest); fs.mkdirSync(d, { recursive: true });
  execSync(`tar xzf ${f} -C ${d} --strip-components=1 --exclude=package/bin`, { cwd: tmp });
}
const b = path.join(nm, 'onnxruntime-node/dist/binding.js'); let s = fs.readFileSync(b, 'utf8');
const before = s; s = s.replace(/require\(`\.\.\/bin\/napi-v6\/\$\{process\.platform\}\/\$\{process\.arch\}\/onnxruntime_binding\.node`\)/, 'require(globalThis.__GLOSE_ORT_BINDING)');
if (s === before) throw new Error('chargement du module natif introuvable dans binding.js');
fs.writeFileSync(b, s);
fs.copyFileSync(path.join(ROOT, 'desktop/ia/src/moteur.js'), path.join(tmp, 'moteur.js'));
const esbuild = createRequire(path.join(ROOT, 'app/package.json'))('esbuild');
esbuild.buildSync({ entryPoints: [path.join(tmp, 'moteur.js')], bundle: true, platform: 'node', format: 'cjs', target: 'node20', outfile: path.join(ROOT, 'desktop/ia/moteur.js'), minify: false, legalComments: 'eof', logLevel: 'warning',
  banner: { js: `/* Glose — moteur de l'assistance locale (fichier assemblé par scripts/build-moteur-ia.mjs : ne pas modifier à la main).\n   Contient ONNX Runtime ${ORT} (partie JavaScript, licence MIT, Microsoft) et @huggingface/tokenizers ${TOK} (licence Apache 2.0). */` } });
// la même partie JavaScript d'ONNX Runtime, seule, pour la séparation des voix (desktop/transcription/voix.js)
fs.writeFileSync(path.join(tmp, 'ort.js'), `'use strict';\n// dir : dossier du module natif téléchargé avec les modèles\nmodule.exports = dir => { globalThis.__GLOSE_ORT_BINDING ||= require('path').join(dir, 'onnxruntime_binding.node'); return require('onnxruntime-node'); };\n`);
esbuild.buildSync({ entryPoints: [path.join(tmp, 'ort.js')], bundle: true, platform: 'node', format: 'cjs', target: 'node20', outfile: path.join(ROOT, 'desktop/transcription/ort.js'), minify: false, legalComments: 'eof', logLevel: 'warning',
  banner: { js: `/* Glose — chargement d'ONNX Runtime ${ORT} (partie JavaScript, licence MIT, Microsoft). Fichier assemblé par scripts/build-moteur-ia.mjs : ne pas modifier à la main. */` } });
console.log('desktop/ia/moteur.js', (fs.statSync(path.join(ROOT, 'desktop/ia/moteur.js')).size / 1024).toFixed(0), 'Ko');
