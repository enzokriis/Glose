// Essai du vrai moteur dans Glose : installe le modèle depuis GLOSE_TR_SOURCE, transcrit GLOSE_SON/entretien.m4a et compare au texte dit (transcription-vraie.txt).
const { _electron: electron } = require('playwright'); const fs = require('fs'), os = require('os'), path = require('path');
const APP = process.env.GLOSE_APP, ELECTRON = require(require.resolve('electron', { paths: [APP] })), modele = process.argv[2] || 'turbo', SON = path.resolve(process.env.GLOSE_SON);
let ko = 0; const T = (c, m, x) => { if (!c) ko++; console.log((c ? '✓ ' : '✗ ') + m + (x !== undefined ? ' ' + JSON.stringify(x).slice(0, 1200) : '')); };
const mots = t => t.toLowerCase().replace(/\[\[.*?\]\]/g, ' ').match(/[\p{L}\d]+/gu) || [];
function ecart(a, b) { let p = b.map((_, j) => j + 1); p.unshift(0); for (let i = 1; i <= a.length; i++) { const l = [i]; for (let j = 1; j <= b.length; j++) l[j] = Math.min(p[j] + 1, l[j - 1] + 1, p[j - 1] + (a[i - 1] !== b[j - 1])); p = l; } return p[b.length]; }
(async () => {
  const UD = fs.mkdtempSync(path.join(os.tmpdir(), 'glose-tr-')), app = await electron.launch({ timeout: 90000, executablePath: ELECTRON, args: [APP, '--no-sandbox', '--lang=fr-FR', `--user-data-dir=${UD}`], env: { ...process.env, ELECTRON_DISABLE_SECURITY_WARNINGS: '1' } });
  const w = await app.firstWindow(); await w.waitForLoadState('domcontentloaded');
  await app.evaluate(({ dialog }, p) => { dialog.showOpenDialog = async () => ({ canceled: false, filePaths: [p] }); }, SON); await w.evaluate(() => gloseNative.pickDir({}));
  const e = await w.evaluate(m => gloseNative.tr.installer(m), modele); T(e.phase === 'pret' && e.modele === modele, 'modèle installé et vérifié', e);
  const t0 = Date.now(); await w.evaluate(async ([c, m]) => { await gloseNative.tr.ajouter({ id: 'v', nom: 'Entretien', parties: [{ chemin: c }], langue: 'fr', modele: m }); }, [path.join(SON, 'entretien.m4a'), modele]);
  let t, vu = ''; while (Date.now() - t0 < 45 * 60000) { t = (await w.evaluate(() => gloseNative.tr.file())).find(x => x.id === 'v'); if (t.phase !== vu) console.log(((Date.now() - t0) / 1000).toFixed(0) + ' s :', vu = t.phase); if (['fini', 'erreur'].includes(t.phase)) break; await new Promise(r => setTimeout(r, 300)); }
  const s = (Date.now() - t0) / 1000; T(t.phase === 'fini', 'transcription finie', t);
  const r = await w.evaluate(() => gloseNative.tr.resultat('v')), S = r?.segments || [], dit = mots(fs.readFileSync(path.join(__dirname, 'transcription-vraie.txt'), 'utf8')), lu = mots(S.filter(x => !x.perte).map(x => x.text).join(' ')), e2 = ecart(dit, lu) / dit.length;
  console.log(S.map(x => `[${x.start.toFixed(1)}] ${x.text}`).join('\n')); console.log(`${r?.duree} s de son en ${s.toFixed(1)} s (${(r?.duree / s).toFixed(2)} fois le temps réel)`);
  T(e2 < .1, `erreur de mots : ${(e2 * 100).toFixed(1)} %`);
  const M = S.flatMap(x => x.words || []); T(M.length > 100 && M.every((m, i) => m.end >= m.start && m.start >= 0 && m.end <= r.duree + .2 && (!i || m.start >= M[i - 1].start - .001)), 'chaque mot a son heure, dans l’ordre', M.length);
  // le grand silence avant « Nous avons aussi » : les mots ne doivent pas tomber dedans
  const n = M.findIndex((m, i) => /^nous$/i.test(m.word.trim()) && /avons/i.test(M[i + 1]?.word || '')); T(n > 0 && M[n].start - M[n - 1].end > 3, 'les mots encadrent le grand silence', n > 0 && [M[n - 1], M[n]]);
  T(M.some(m => m.probability < 1) && M.every(m => m.probability >= 0 && m.probability <= 1), 'confiance de chaque mot');
  await app.close(); process.exit(ko ? 1 : 0);
})().catch(e => { console.error('ÉCHEC', e); process.exit(1); });
