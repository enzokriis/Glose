/* Guide de nettoyage de l'extension Claude : étapes données au bon moment, contrôles faits par l'outil. Entretien inventé. */
import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
import { spawnSync } from 'node:child_process'; import { fileURLToPath } from 'node:url';
const EXT = fileURLToPath(new URL('../../claude-extension/server/index.js', import.meta.url));
const PAR = [
  'Voix 1 : [00:00:00] Vous étiez combien au fournil ?',
  "Voix 2 : [00:00:04] Euh, une dizaine. Et le dimanche aussi ? Le dimanche, non, y a personne qui voulait.",
  'Voix 1 : [00:00:12] tard. D’accord.',
  "Voix 2 : [00:00:15] Le four il était en pagne depuis mardi, on a on a racheté le tout, il m'a dit : attends.",
  "Voix 2 : [00:00:30] J'sais pas, on livrait les écoles et les pattes, non, non.",
];
const BRUT = ['Bonjour, merci de me recevoir. Je vous en prie.'];
function serveur(...appels) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'gnet-')), tr = { transcription: { relue: false }, statut: 'à traiter', attributs: {} };
  const ctx = { projet: { id: 'p', nom: 'Essai' }, nettoyage: 1, regles: [], codes: [], codages: [], noms_propres: ['Morvan'], sources: [
    { id: 's1', nom: 'Boulangerie', paragraphes: PAR, locuteurs: [{ nom: 'Voix 1', role: 'enquêteur' }, { nom: 'Voix 2', role: 'enquêté' }], ...tr }, { id: 's2', nom: 'Brut', paragraphes: BRUT, locuteurs: [], ...tr }] };
  fs.writeFileSync(dir + '/etat.json', JSON.stringify({ open: true, enabled: true, projet: { id: 'p' } })); fs.writeFileSync(dir + '/contexte.json', JSON.stringify(ctx));
  const r = spawnSync(process.execPath, [EXT], { input: appels.map(([name, args], id) => JSON.stringify({ jsonrpc: '2.0', id, method: 'tools/call', params: { name, arguments: args || {} } })).join('\n') + '\n', env: { ...process.env, GLOSE_BRIDGE: dir } });
  const sug = fs.existsSync(dir + '/suggestions') ? fs.readdirSync(dir + '/suggestions').sort().map(f => JSON.parse(fs.readFileSync(dir + '/suggestions/' + f))) : [];
  fs.rmSync(dir, { recursive: true, force: true });
  return { t: r.stdout.toString().trim().split('\n').map(l => JSON.parse(l)).sort((a, b) => a.id - b.id).map(m => m.result.content[0].text), sug };
}
const corr = (...L) => ['glose_proposer_corrections', { source: 's1', corrections: L.map(([paragraphe, avant, apres, x]) => ({ paragraphe, avant, apres, ...x })) }];
const guide = (etape, source = 's1') => ['glose_a_nettoyer', { etape, source }];

test('le guide vient par étapes, et l’étape des voix dépend de la source', () => {
  const { t: [liste, voix, sans, co, manque] } = serveur(['glose_a_nettoyer'], guide('voix'), guide('voix', 's2'), guide('corrections'), ['glose_a_nettoyer', { etape: 'voix' }]);
  assert.match(liste, /À nettoyer \(2\)/); assert.match(liste, /mots exacts/); assert.match(liste, /Morvan/); assert.doesNotMatch(liste, /Avant → après/);
  assert.match(voix, /jointures/); assert.match(voix, /Voix 1 \(enquêteur\)/); assert.match(sans, /n'en a pas/); assert.match(co, /Avant → après/); assert.match(manque, /Précisez/);
  for (const x of [liste, voix, sans, co]) assert.ok(x.length < 7000, 'une étape reste courte : ' + x.length);
});
test('la façon de parler et les repères sont protégés', () => {
  const { t: [r], sug } = serveur(corr(
    [2, 'y a personne', 'il y a personne'], [5, "J'sais pas", 'Je ne sais pas'], [4, '[00:00:15] Le four', 'Le four'], [4, 'en pagne', 'en panne', { raison: 'mal entendu' }], [4, 'four il était en pagne', 'four était en pagne'], [2, 'Euh, une', 'Une'], [5, 'les pattes', 'les pattes', { a_verifier: true, raison: 'EHPAD ?' }]));
  assert.match(r, /^3 correction\(s\) et 1 passage/); assert.match(r, /3 refusée/); assert.match(r, /il y a/); assert.match(r, /« ne » ajouté/); assert.match(r, /horodatage/);
  assert.equal(sug[0].items[0].paragraphes.flatMap(p => p.corrections).length, 4);
});
test('une raison lève le refus d’un lissage, jamais celui d’un horodatage ; deux corrections du même endroit sont refusées', () => {
  const { t: [r] } = serveur(corr([2, 'y a personne', 'il y a personne', { raison: 'on entend « il »' }], [4, '[00:00:15] Le', 'Le', { raison: 'x' }], [4, 'en pagne depuis', 'en panne depuis', { raison: 'mal entendu' }], [4, 'pagne', 'panne', { raison: 'mal entendu' }]));
  assert.match(r, /^2 correction/); assert.match(r, /horodatage/); assert.match(r, /chevauche/);
});
test('un tour qui commence aux premiers mots du paragraphe est posé en tête', () => {
  const { sug } = serveur(['glose_proposer_locuteurs', { source: 's1', locuteurs: [{ nom: 'Voix 1', role: 'enqueteur' }, { nom: 'Voix 2', role: 'enquete' }], tours: [{ paragraphe: 3, locuteur: 'Voix 2', debut: 'tard.' }, { paragraphe: 3, locuteur: 'Voix 1', debut: 'D’accord' }, { paragraphe: 4, locuteur: 'Voix 1', debut: 'attends' }] }]);
  const at = sug[0].items[0].paragraphes.map(p => p.tours.map(x => x.at)); assert.equal(at[0][0], 0); assert.equal(at[0][1], PAR[2].indexOf('D’accord')); assert.ok(at[1][0] > 50, 'deux-points dans la phrase : pas un nom de locuteur');
});
test('contrôle final : ce qui reste, ce qui change sans raison, et une correction renvoyée remplace la précédente', () => {
  const { t: [rien, , , c, , fin] } = serveur(guide('controle'), corr([4, 'en pagne', 'en ligne']), corr([4, 'en pagne', 'en panne']), guide('controle'), corr([4, 'en pagne', 'en panne', { raison: 'mal entendu' }], [4, 'on a on a', 'on a'], [2, 'Euh, une', 'Une']), guide('controle'));
  assert.match(rien, /Rien n'a été envoyé/);
  assert.match(c, /1 correction\(s\) de mots, 0 retouche/); assert.match(c, /sans raison[^\n]*\(1\)/); assert.match(c, /en panne/); assert.doesNotMatch(c, /en ligne/); assert.match(c, /Hésitations restantes \(1\)/); assert.match(c, /Bilan pour le chercheur/);
  assert.match(fin, /1 correction\(s\) de mots, 2 retouche/); assert.match(fin, /Rien à reprendre/);
});
