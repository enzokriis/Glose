// Fabrique l'archive Windows (64 bits) dans release/. Fonctionne sous Windows, macOS ou Linux :
// l'icône et les informations de Glose.exe sont posées par resedit (JavaScript pur).
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { pathToFileURL, fileURLToPath } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const V = JSON.parse(fs.readFileSync(path.join(ROOT, 'desktop/package.json'), 'utf8')).version;
const BUILD = path.join(ROOT, 'build'), REL = path.join(ROOT, 'release');
fs.rmSync(path.join(BUILD, 'Glose-win32-x64'), { recursive: true, force: true }); fs.mkdirSync(REL, { recursive: true });
const { packager } = await import(pathToFileURL(path.join(ROOT, 'desktop/node_modules/@electron/packager/dist/index.js')).href);
const [out] = await packager({
  dir: path.join(ROOT, 'desktop'), name: 'Glose', executableName: 'Glose', platform: 'win32', arch: 'x64', out: BUILD, overwrite: true, asar: false, quiet: true,
  icon: path.join(ROOT, 'desktop/icons/Glose.ico'), appVersion: V, buildVersion: V, appCopyright: 'Enzo Jadot',
  win32metadata: { CompanyName: 'Enzo Jadot', FileDescription: 'Glose — analyse qualitative', ProductName: 'Glose', InternalName: 'Glose', OriginalFilename: 'Glose.exe' },
  ignore: [/^\/node_modules\/electron($|\/)/, /^\/node_modules\/@electron/, /^\/node_modules\/\.bin/, /^\/node_modules\/@tesseract\.js-data/, /^\/build($|\/)/, /\.map$/],
  ...(process.env.ELECTRON_ZIP_DIR ? { electronZipDir: process.env.ELECTRON_ZIP_DIR } : {}),
});
// seules les langues de l'interface utiles (français, anglais par défaut) : l'archive passe sous 160 Mo
for (const f of fs.readdirSync(path.join(out, 'locales'))) if (!/^(fr|en-US)\.pak$/.test(f)) fs.rmSync(path.join(out, 'locales', f));
// l'archive contient un dossier « Glose » (Glose.exe dedans) et le mode d'emploi d'installation
const STAGE = path.join(BUILD, 'stage-win'); fs.rmSync(STAGE, { recursive: true, force: true }); fs.mkdirSync(STAGE, { recursive: true });
fs.renameSync(out, path.join(STAGE, 'Glose'));
fs.copyFileSync(path.join(ROOT, 'scripts/LISEZ-MOI-Windows.txt'), path.join(STAGE, 'LISEZ-MOI.txt'));
const ZIP = path.join(REL, `Glose-${V}-Windows.zip`); fs.rmSync(ZIP, { force: true });
if (process.platform === 'win32') execFileSync('powershell', ['-NoProfile', '-Command', `Compress-Archive -Path '${STAGE}\\*' -DestinationPath '${ZIP}' -CompressionLevel Optimal`], { stdio: 'inherit' });
else execFileSync('zip', ['-qry', '-9', ZIP, 'Glose', 'LISEZ-MOI.txt'], { cwd: STAGE, stdio: 'inherit' });
if (!fs.existsSync(path.join(STAGE, 'Glose', 'Glose.exe'))) throw new Error('Glose.exe absent');
console.log(ZIP, (fs.statSync(ZIP).size / 1e6).toFixed(1) + ' Mo');
