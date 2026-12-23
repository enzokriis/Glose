/* Glose — © Enzo Jadot. Logiciel libre sous licence CeCILL v2.1 (voir LICENCE à la racine du dépôt). */
// Prépare les fichiers publics de la transcription locale et leur fiche.
// node scripts/transcription-fiche.mjs <entrée> <sortie> [étiquette]
// Entrée : large/ turbo/ voix/ (communs) et moteur/<ordinateur>/, voix/<ordinateur>/ (darwin-arm64, win32-x64, linux-x64).
// Sortie : un fichier par élément, à plat, et manifeste.json. Affiche l'empreinte à inscrire dans desktop/transcription/modeles.js.
import fs from 'node:fs'; import path from 'node:path'; import crypto from 'node:crypto'; import { pipeline } from 'node:stream/promises';
const [, , IN, OUT, TAG = 'transcription-1'] = process.argv; if (!IN || !OUT) { console.error('usage : transcription-fiche.mjs <entrée> <sortie> [étiquette]'); process.exit(1); }
const PLATS = ['darwin-arm64', 'win32-x64', 'linux-x64']; fs.mkdirSync(OUT, { recursive: true });
const sha = async p => { const h = crypto.createHash('sha256'); await pipeline(fs.createReadStream(p), h); return h.digest('hex'); };
const groupes = {};
for (const g of ['moteur', 'large', 'turbo', 'voix', 'ponctuation']) {
  const d = path.join(IN, g); if (!fs.existsSync(d)) continue; groupes[g] = {};
  const ajouter = async (cle, dossier, plat) => { for (const n of fs.readdirSync(dossier).sort()) {
    const p = path.join(dossier, n); if (!fs.statSync(p).isFile()) continue;
    const a = [g, plat, n].filter(Boolean).join('-'), dest = path.join(OUT, a); fs.rmSync(dest, { force: true }); try { fs.linkSync(p, dest); } catch { fs.copyFileSync(p, dest); }
    (groupes[g][cle] ||= []).push({ nom: `${g}/${n}`, url: `https://github.com/enzokriis/Glose/releases/download/${TAG}/${a}`, taille: fs.statSync(p).size, sha256: await sha(p), ...(/^whisper-cli/.test(n) ? { exec: true } : {}) });
  } };
  await ajouter('commun', d); for (const pl of PLATS) if (fs.existsSync(path.join(d, pl))) await ajouter(pl, path.join(d, pl), pl);
}
const t = JSON.stringify({ id: TAG, groupes }, null, 1); fs.writeFileSync(path.join(OUT, 'manifeste.json'), t);
console.log(crypto.createHash('sha256').update(t).digest('hex'));
