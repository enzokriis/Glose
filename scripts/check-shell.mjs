/* Glose — © Enzo Jadot. Logiciel libre sous licence CeCILL v2.1 (voir LICENCE à la racine du dépôt). */
// Garde-fou de publication : si l'enveloppe (main.js, preload.js, signature, icônes, assistance locale, Electron et ses dépendances)
// a changé depuis la version précédente, son niveau (« gloseShell » dans desktop/package.json) doit avoir été relevé.
// Sinon, un correctif d'interface serait proposé à des applications dont l'enveloppe ne correspond pas.
import { execSync } from 'node:child_process';
import fs from 'node:fs';
const sh = c => execSync(c, { encoding: 'utf8' }).trim();
const pkg = JSON.parse(fs.readFileSync('desktop/package.json', 'utf8'));
let prev; try { prev = sh('git describe --tags --abbrev=0 --match "v*" HEAD^'); } catch { console.log('pas de version précédente : rien à comparer'); process.exit(0); }
const old = JSON.parse(sh(`git show ${prev}:desktop/package.json`));
// tout desktop/ sauf package.json (son numéro de version change à chaque publication ; ses dépendances sont comparées plus bas),
// package-lock.json compris : une montée d'Electron dans la même plage (^45.x) ne change que lui
let files = sh(`git diff --name-only ${prev} HEAD -- desktop ':(exclude)desktop/package.json' scripts/package-mac.sh scripts/icone-mac.sh scripts/package-win.mjs`).split('\n').filter(Boolean);
// le verrou des dépendances porte aussi le numéro de version de Glose : on le compare sans ce numéro
const unversioned = t => { const o = JSON.parse(t); delete o.version; if (o.packages?.['']) delete o.packages[''].version; return JSON.stringify(o); };
if (files.includes('desktop/package-lock.json')) {
  try { if (unversioned(sh(`git show ${prev}:desktop/package-lock.json`)) === unversioned(fs.readFileSync('desktop/package-lock.json', 'utf8'))) files = files.filter(f => f !== 'desktop/package-lock.json'); } catch { }
}
const deps = JSON.stringify([pkg.dependencies, pkg.devDependencies]) !== JSON.stringify([old.dependencies, old.devDependencies]);
const lvl = pkg.gloseShell || 1, oldLvl = old.gloseShell || 1;
console.log(`depuis ${prev} : enveloppe ${files.length || deps ? 'modifiée (' + [...files, ...(deps ? ['dépendances'] : [])].join(', ') + ')' : 'inchangée'} ; niveau ${oldLvl} → ${lvl}`);
if ((files.length || deps) && lvl <= oldLvl) { console.error('::error::L’enveloppe a changé : relevez « gloseShell » dans desktop/package.json (sinon le correctif d’interface serait proposé à des enveloppes incompatibles).'); process.exit(1); }
console.log(lvl > oldLvl ? 'mise à jour complète (nouvelle enveloppe)' : 'correctif possible pour les applications au niveau ' + lvl);
