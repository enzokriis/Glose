// Compare deux moteurs whisper-cli sur le même son : même texte, mêmes heures, mêmes confiances ; donne la mémoire de pointe de chacun.
//   node moteur-comparer.js <ancien> <nouveau> <modele.bin> <turbo|large> <son.wav>
const { spawnSync } = require('child_process'), fs = require('fs'), os = require('os'), path = require('path');
const [, , ancien, nouveau, modele, nom, son] = process.argv, win = process.platform === 'win32', D = fs.mkdtempSync(path.join(os.tmpdir(), 'moteurs-'));
function passer(moteur, k) {
  const f = path.join(D, k + '.wav'); fs.copyFileSync(son, f);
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
  const T = JSON.parse(fs.readFileSync(f + '.json', 'utf8')).transcription; console.log(`${k} : ${Math.round(mo)} Mo, ${((Date.now() - t0) / 1000).toFixed(0)} s, ${T.length} segments, ${T.reduce((n, s) => n + s.tokens.length, 0)} jetons`);
  return { T, mo };
}
const a = passer(ancien, 'ancien'), b = passer(nouveau, 'nouveau'), J = x => x.T.flatMap(s => s.tokens), texte = x => J(x).map(k => k.text).join('');
const A = J(a), B = J(b), heures = A.length === B.length ? A.filter((k, i) => k.t_dtw !== B[i].t_dtw).length : null, conf = A.length === B.length ? Math.max(0, ...A.map((k, i) => Math.abs(k.p - B[i].p))) : null;
console.log(`texte ${texte(a) === texte(b) ? 'identique' : 'DIFFÉRENT'}, heures différentes : ${heures}, plus grand écart de confiance : ${conf}, mémoire : ${Math.round(b.mo - a.mo)} Mo`);
fs.rmSync(D, { recursive: true, force: true });
process.exitCode = A.length && texte(a) === texte(b) && heures === 0 && conf < .001 ? 0 : 1;
