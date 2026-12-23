// Compare deux moteurs whisper-cli sur le même son : même texte, mêmes heures, mêmes confiances ; donne la vitesse et la mémoire de pointe de chacun.
//   node moteur-comparer.js <ancien> <nouveau> <modele.bin> <turbo|large> <son.wav>
const { spawnSync } = require('child_process'), fs = require('fs'), os = require('os'), path = require('path');
const [, , ancien, nouveau, modele, nom, son] = process.argv, win = process.platform === 'win32', D = fs.mkdtempSync(path.join(os.tmpdir(), 'moteurs-'));
const bloc = path.join(D, 'bloc.wav'), { ouvrirWav, extraire } = require('../desktop/transcription/son.js');      // un bloc de 28 s, comme dans Glose
function passer(moteur, k) {
  const f = path.join(D, k + '.wav'); fs.copyFileSync(bloc, f);
  const args = ['-m', path.resolve(modele), '-l', 'fr', '-t', '4', '-ojf', '-dtw', nom === 'large' ? 'large.v3' : 'large.v3.turbo', '-nfa', '-np', '-mc', '0', f], t0 = Date.now(); let r, mo;
  if (win) {
    const q = s => `'${String(s).replace(/'/g, "''")}'`;
    r = spawnSync('powershell', ['-NoProfile', '-Command', `$p = Start-Process -FilePath ${q(path.resolve(moteur))} -ArgumentList @(${args.map(q).join(',')}) -PassThru -NoNewWindow -RedirectStandardOutput ${q(path.join(D, k + '.txt'))}; $h = $p.Handle; $m = 0; while (-not $p.HasExited) { $p.Refresh(); if ($p.PeakWorkingSet64 -gt $m) { $m = $p.PeakWorkingSet64 }; Start-Sleep -Milliseconds 200 }; Write-Output "POINTE=$m CODE=$($p.ExitCode)"`], { encoding: 'utf8' });
    const m = /POINTE=(\d+) CODE=(-?\d*)/.exec(r.stdout) || []; mo = +m[1] / 1e6; r.status = m[2] === '0' ? 0 : 1;
  } else {
    r = process.platform === 'darwin' ? spawnSync('/usr/bin/time', ['-l', path.resolve(moteur), ...args], { encoding: 'utf8' }) : spawnSync(path.resolve(moteur), args, { encoding: 'utf8' });
    // Mac : « peak memory footprint » compte aussi ce que prend la carte graphique
    const m = /(\d+)\s+peak memory footprint/.exec(r.stderr), n = /(\d+)\s+maximum resident set size/.exec(r.stderr); mo = m ? +m[1] / 1e6 : n ? +n[1] / 1e6 : NaN;      // Linux : pas de mesure
  }
  if (r.status !== 0) { console.log(r.stdout, r.stderr); throw new Error('moteur en échec : ' + moteur); }
  const s = (Date.now() - t0) / 1000, T = JSON.parse(fs.readFileSync(f + '.json', 'utf8')).transcription; console.log(`${k} : ${Math.round(mo)} Mo, ${s.toFixed(1)} s, ${T.length} segments, ${T.reduce((n, s) => n + s.tokens.length, 0)} jetons`);
  return { T, mo, s };
}
(async () => {
const w = await ouvrirWav(son); await extraire(w, 0, 28, bloc); await w.f.close();
// un tour pour rien (lecture du modèle sur le disque), puis chaque moteur trois fois, en alternant : la machine chauffe ou ralentit pour les deux
passer(ancien, 'amorce'); const R = { ancien: [], nouveau: [] }; for (const k of ['ancien', 'nouveau', 'nouveau', 'ancien', 'ancien', 'nouveau']) R[k].push(passer(k === 'ancien' ? ancien : nouveau, k));
const J = x => x.T.flatMap(s => s.tokens), texte = x => J(x).map(k => k.text).join(''), A = J(R.ancien[0]), med = (L, c) => L.map(x => x[c]).sort((x, y) => x - y)[1]; let ko = !A.length;
for (const b of [...R.ancien.slice(1), ...R.nouveau]) {
  const B = J(b), pareil = texte(R.ancien[0]) === texte(b), heures = A.length === B.length ? A.filter((k, i) => k.t_dtw !== B[i].t_dtw).length : null, conf = A.length === B.length ? Math.max(0, ...A.map((k, i) => Math.abs(k.p - B[i].p))) : null;
  console.log(`${R.nouveau.includes(b) ? 'nouveau' : 'ancien'} contre ancien : texte ${pareil ? 'identique' : 'DIFFÉRENT'}, heures différentes : ${heures}, plus grand écart de confiance : ${conf}`); if (R.nouveau.includes(b) && !(pareil && heures === 0 && conf < .001)) ko = true;
}
const va = med(R.ancien, 's'), vn = med(R.nouveau, 's'); console.log(`BILAN ${nom} : ${va.toFixed(1)} s → ${vn.toFixed(1)} s (${((vn / va - 1) * 100).toFixed(1)} %), ${Math.round(med(R.ancien, 'mo'))} Mo → ${Math.round(med(R.nouveau, 'mo'))} Mo`);
fs.rmSync(D, { recursive: true, force: true }); process.exitCode = ko ? 1 : 0;
})().catch(e => { console.log(e); process.exit(1); });
