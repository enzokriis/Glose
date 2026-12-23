#!/usr/bin/env node
/* Glose — © Enzo Jadot. Logiciel libre sous licence CeCILL v2.1 (voir LICENCE à la racine du dépôt). */
// Remplace whisper-cli dans les essais : mêmes options, même format (-ojf), sans modèle. Un mot par demi-seconde de son.
// GLOSE_FAUX : liste de « numéro de bloc:effet » (boucle, vide, incertain) ; GLOSE_FAUX_PANNE : fichier effacé à la première panne ; GLOSE_FAUX_MS : durée d'un bloc.
const fs = require('fs'), path = require('path'), A = process.argv.slice(2), val = new Set(['-m', '-l', '-t', '-dtw', '-mc', '--prompt', '-bs', '-bo', '-et', '-lpt', '-nth']), F = [];
for (let i = 0; i < A.length; i++) { if (val.has(A[i])) i++; else if (!A[i].startsWith('-')) F.push(A[i]); }
const opt = k => A[A.indexOf(k) + 1]; if (!fs.existsSync(opt('-m'))) process.exit(3);
const effets = Object.fromEntries((process.env.GLOSE_FAUX || '').split(',').filter(Boolean).map(x => x.split(':'))), MOTS = 'le chien passe devant la maison quand ses voisins rentrent tard et personne ne sait vraiment pourquoi il attend ici'.split(' ');
(async () => {
  for (const f of F) {
    const n = +path.basename(f, '.wav').split('_')[0], morceau = f.includes('_'), d = (fs.statSync(f).size - 44) / 32000, ef = effets[n];
    if (process.env.GLOSE_FAUX_PANNE && fs.existsSync(process.env.GLOSE_FAUX_PANNE) && n === 1) { fs.rmSync(process.env.GLOSE_FAUX_PANNE); process.exit(134); }
    await new Promise(r => setTimeout(r, +process.env.GLOSE_FAUX_MS || 30));
    const K = Math.max(1, Math.floor(d * 2)), T = [{ text: '[_BEG_]', p: 1, t_dtw: -1, offsets: { from: 0, to: 0 } }];
    for (let k = 0; k < K; k++) {
      const t = ef === 'boucle' && (!morceau || f.includes('_0.')) ? ' Non.' : ef === 'vide' && !morceau ? '' : (k % 9 === 0 ? ' ' + 'Alors' : ' ' + MOTS[(k * 7 + n * 3 + (k / 9 | 0)) % MOTS.length]) + (k % 9 === 8 || k === K - 1 ? '.' : '');
      if (t) T.push({ text: t, p: ef === 'incertain' ? .1 : k === 4 ? .2 : .95, t_dtw: Math.round(k * 50 + 5), offsets: { from: k * 500, to: k * 500 + 400 } });
    }
    fs.writeFileSync(f + '.json', JSON.stringify({ transcription: [{ offsets: { from: 0, to: d * 1000 }, text: T.slice(1).map(x => x.text).join(''), tokens: T }] }));
  }
})();
