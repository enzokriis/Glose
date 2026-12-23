// Essai du vrai moteur de séparation des voix, hors de Glose. Deux usages :
//   node voix-vraies.js fabriquer <dossier>   (Mac) : un entretien inventé, dit par deux voix de synthèse, et qui parle quand
//   node voix-vraies.js essayer <dossier> <modèles> <ortDir> : le sépare, compare, donne la vitesse et la mémoire
const fs = require('fs'), path = require('path'), { execFileSync } = require('child_process');
const [, , quoi, DOS, MODELES, ORT] = process.argv, HZ = 16000;
const DIT = [[0, 'Bonjour, merci de me recevoir. Est-ce que vous pouvez me raconter comment vous êtes arrivée dans ce métier ?'], [1, 'Oui, bien sûr. J’ai commencé en deux mille neuf, un peu par hasard. Une amie m’avait parlé d’un remplacement, je pensais rester trois mois, et je n’en suis jamais repartie.'],
  [0, 'Et au début, qu’est-ce qui vous a le plus surprise ?'], [1, 'Le rythme, je crois. On m’avait décrit un travail calme, et la première semaine j’ai couru du matin au soir. Mais l’équipe était très soudée, alors on apprenait vite.'],
  [0, 'D’accord.'], [1, 'Après, il y a eu la réorganisation, et là, les choses ont changé. On nous a demandé de remplir des tableaux pour tout, et on voyait moins les gens.'],
  [0, 'Vous en parliez entre collègues ?'], [1, 'Tout le temps. À la pause, sur le parking, partout sauf en réunion.'], [0, 'Pourquoi pas en réunion ?'], [1, 'Parce que ça ne servait à rien. On nous écoutait poliment, on prenait des notes, et le mois suivant rien n’avait bougé.']];
const wav = x => { const h = Buffer.alloc(44); h.write('RIFF', 0); h.writeUInt32LE(36 + x.length, 4); h.write('WAVEfmt ', 8); h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(1, 22); h.writeUInt32LE(HZ, 24); h.writeUInt32LE(2 * HZ, 28); h.writeUInt16LE(2, 32); h.writeUInt16LE(16, 34); h.write('data', 36); h.writeUInt32LE(x.length, 40); return Buffer.concat([h, x]); };
const donnees = b => { let p = 12; while (b.toString('latin1', p, p + 4) !== 'data') p += 8 + b.readUInt32LE(p + 4); return b.subarray(p + 8, p + 8 + b.readUInt32LE(p + 4)); };
if (quoi === 'fabriquer') {
  fs.mkdirSync(DOS, { recursive: true }); const L = execFileSync('say', ['-v', '?'], { encoding: 'utf8' }).split('\n').map(l => /^(.+?)\s+(fr_\w\w)\s/.exec(l)).filter(Boolean).map(m => m[1]); console.log('voix françaises :', L.join(', '));
  const prend = r => L.find(v => r.test(v)), V = [prend(/^Thomas/) || L[0], prend(/^(Am[ée]lie|Audrey|Aur[ée]lie|Marie|Flo|Sandy|Shelley)/) || L.find(v => v !== L[0])]; console.log('retenues :', V.join(' et '));
  let S = [], vrai = [], t = 0; for (let k = 0; k < 5; k++) for (const [q, x] of DIT) { const f = path.join(DOS, 'p.wav'); execFileSync('say', ['-v', V[q], '-o', f, '--data-format=LEI16@16000', x]); const d = donnees(fs.readFileSync(f)), s = d.length / 2 / HZ; vrai.push({ start: t, end: t + s, voix: q }); S.push(d, Buffer.alloc(2 * Math.round(.35 * HZ))); t += s + .35; }
  fs.rmSync(path.join(DOS, 'p.wav')); fs.writeFileSync(path.join(DOS, 'dialogue.wav'), wav(Buffer.concat(S))); fs.writeFileSync(path.join(DOS, 'dialogue.json'), JSON.stringify(vrai)); console.log(`${t.toFixed(0)} s, ${vrai.length} tours`);
} else (async () => {
  let ko = 0; const T = (c, m) => { if (!c) ko++; console.log((c ? '✓ ' : '✗ ') + m); }, V = require('../desktop/transcription/voix.js'), vrai = JSON.parse(fs.readFileSync(path.join(DOS, 'dialogue.json'), 'utf8')), o = { son: path.join(DOS, 'dialogue.wav'), modeles: MODELES, ortDir: ORT };
  const cpu = require('os').cpus(); console.log(`${cpu[0].model}, ${cpu.length} cœurs`); let a;
  for (const fils of [1, 2, 4].filter(n => n <= cpu.length)) { a = await V.analyser({ ...o, fils }); console.log(`${fils} fil(s) : ${a.duree.toFixed(0)} s de son en ${(a.ms / 1000).toFixed(1)} s, ${(1000 * a.duree / a.ms).toFixed(1)} fois le temps réel ; mémoire ${Math.round(process.memoryUsage().rss / 1e6)} Mo`); }
  for (const n of [null, 2]) {
    const R = V.assembler(a, n), K = new Set(R.map(r => r.voix)).size; let bon = 0, tot = 0; for (const v of vrai) { tot += v.end - v.start; for (const r of R) if (r.voix === v.voix) bon += Math.max(0, Math.min(r.end, v.end) - Math.max(r.start, v.start)); }
    T(K === 2, `${n ? 'nombre donné' : 'nombre deviné'} : ${K} voix, ${R.length} tours pour ${vrai.length}`); T(bon / tot > .85, `parole rendue à la bonne personne : ${(100 * bon / tot).toFixed(1)} %`);      // le reste : surtout les silences dans les phrases
  }
  process.exit(ko ? 1 : 0);
})().catch(e => { console.error('ÉCHEC', e); process.exit(1); });
