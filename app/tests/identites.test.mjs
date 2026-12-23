// Une personne de la table, sous toutes ses écritures ; aucun mot ordinaire remplacé (app/src/identites.js). Tous les noms sont inventés.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const SRC = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'src'), g = globalThis, el = () => ({ style: {}, setAttribute() { }, appendChild() { }, classList: { add() { }, remove() { }, toggle() { } }, remove() { } });
g.window = g; g.localStorage = { getItem: () => null, setItem() { }, removeItem() { } };
g.document = { addEventListener() { }, getElementById: el, querySelector: el, querySelectorAll: () => [], createElement: () => ({ style: {} }), body: { classList: { toggle() { } } } };
(0, eval)(['core', 'identites', 'assainir', 'search'].map(n => fs.readFileSync(path.join(SRC, n + '.js'), 'utf8')).join('\n') + '\n;globalThis.G = { newProject, pseudonymize, pseudoApply, pseudoPairs, nomLire, FS, setP: v => { P = v; } };');
const G = g.G, T = [['Bernard Kibouz', 'Agent A'], ['Odile Varentin', 'Collègue B']]; G.FS.mode = 'demo';
// table, [texte, attendu]…, reste du corpus
const v = (table, cas, corpus = '') => {
  for (const [t, attendu] of cas) test(t.slice(0, 90).replace(/\n/g, ' ¶ '), () => {
    const P = G.newProject('T', 'mixte'), d = { id: 'd1', name: 'Doc', text: corpus + '\n' + t, marks: [], ptypes: {}, attrs: {}, speakers: {} }; P.documents.push(d); P.settings.pseudoTable = table.map(([from, to]) => ({ from, to })); G.setP(P);
    assert.equal(G.pseudonymize(t, d), attendu);
    const tr = []; G.pseudoApply(t, G.pseudoPairs(d), tr); let r = '', p = 0; for (const x of tr) { r += t.slice(p, x.at) + x.to; p = x.at + x.len; } assert.equal(r + t.slice(p), attendu, 'positions des remplacements');
  });
};
v(T,[
['Merci Monsieur Kibouz. Madame Varentin est là.','Merci Monsieur Agent A. Madame Collègue B est là.'],
['Merci M. KIBOUZ, monsieur kibouz, Kibouz Bernard, KIBOUZ Bernard, B. Kibouz','Merci M. AGENT A, monsieur Agent A, Agent A, Agent A, Agent A'],
['Bernard est venu avec Odile. bernard non.','Agent A est venu avec Collègue B. bernard non.'],
['[Kibouz] a dit [Bernard Kibouz]','[Agent A] a dit [Agent A]'],
['Jean-Bernard et Marie-Odile, rue Bernard, Saint-Bernard','Jean-Bernard et Marie-Odile, rue Bernard, Saint-Bernard'],
['Monsieur Bernard et Madame Odile','Monsieur Bernard et Madame Collègue B'],
['kibouz_2024.m4a, Bernard_Kibouz.m4a, entretien-kibouz.mp3, bernardkibouz.wav','Agent A_2024.m4a, Agent A.m4a, entretien-Agent A.mp3, Agent A.wav'],
['à Kibouz, et Kibouz-là. L’équipe Kibouz','à Agent A, et Agent A-là. L’équipe Agent A'],
['Bernard K. est parti','Agent A est parti'],
['on a vu Kibouz. Bernard a dit','on a vu Agent A. Agent A a dit'],
]);
v([['Paul Petit','A'], ['Hélène Vérin','B'], ['Rose Le Goff','C'], ['Charles de Kerval','D'], ['Anne Dupont-Marchand','E'], ['Louis de la Tour','F'], ['Sophie Paris','G']], [
['Petit, il allait à la ferme. Un petit garçon. Petit à petit.','Petit, il allait à la ferme. Un petit garçon. Petit à petit.'],
['J’ai vu Petit hier, et Monsieur Petit aussi. Le Petit Prince.','J’ai vu A hier, et Monsieur A aussi. Le Petit Prince.'],
['Madame Verin, Mme VERIN, Helene, HELENE VERIN','Madame B, Mme B, B, B'],
['une robe rose. Rose, viens. Alors Rose est partie. Madame Le Goff, Mme LE GOFF, Legoff','une robe rose. Rose, viens. Alors C est partie. Madame C, Mme C, C'],
['Monsieur de Kerval, chez Kerval, la maison de Kerval','Monsieur D, chez D, la maison de D'],
['Madame Dupont, Madame Dupont-Marchand, Mme Marchand, un marchand. Marchand de tapis.','Madame E, Madame E, Mme E, un marchand. Marchand de tapis.'],
['Monsieur de la Tour, la Tour Eiffel, près de la Tour','Monsieur F, la Tour Eiffel, près de la Tour'],
['à Paris, Madame Paris','à Paris, Madame G'],
['LE PETIT DEJEUNER EST SERVI','LE PETIT DEJEUNER EST SERVI'],
]);
v([['Bernard Kibouz','A'], ['Odile Kibouz','B'], ['Odile Martin','C']], [['Monsieur Kibouz, Odile, Bernard, Martin est là, Odile Kibouz, Mme Martin','Monsieur [nom masqué], [prénom masqué], A, [nom masqué] est là, B, Mme C']]);
v([['Bernard Kibouz','A']], [['Bernard est là','Bernard est là'], ['Kibouz est là','A est là']],'hier Bernard Dumolard est venu');
v([['Crédit Agricole','la banque'], ['Val de Marne','D1'], ['Lycée Victor Hugo','Lycée A'], ['La Courneuve','Ville A'], ['Clermont Ferrand','Ville B'], ['Air France','la compagnie'], ['Jean Jaurès','l’école B'], ['Zineb Kouache','Z']], [
['un prêt agricole en France, à Marne, Victor, Hugo, Air, Jean','un prêt agricole en France, à Marne, Victor, Hugo, Air, Jean'], ['Madame Kouache, puis Kouache et Zineb','Madame Z, puis Z et Z']]);
v([['Paul','Marc'], ['CHU','l’hôpital']], [['Jean-Paul, PAUL','Jean-Marc, MARC']]);
v(T,[
['le cabinet Kibouz, la mairie de Kibouz, rue Kibouz, l’affaire Varentin','le cabinet Agent A, la mairie de Kibouz, rue Kibouz, l’affaire Collègue B'],
['Odile, tu viens ? — Oui, dit Varentin.\nKibouz : bonjour','Collègue B, tu viens ? — Oui, dit Collègue B.\nAgent A : bonjour'],
['il me dit, M Kibouz, Mme Kibouz-Lemaire, ex-Kibouz, d’Odile, qu’Odile','il me dit, M Agent A, Mme Agent A-Lemaire, ex-Agent A, d’Collègue B, qu’Collègue B'],
['Bernard\nKibouz','Agent A\nAgent A']]);
v([['Bernard Kibouz','A'], ['Odile Varentin','B']], [['Bernard Fontaine, Bernard Petit','Bernard Fontaine, Bernard Petit'], ['Bernard Le Goff et Bernard de Villiers','Bernard Le Goff et Bernard de Villiers'], ['Sylvie Kibouz est là','Sylvie [nom masqué] est là'], ['Odile Kibouz','Odile [nom masqué]'], ['Bernard Oui, et Bernard Il a dit','A Oui, et A Il a dit'], ['Jean‑Bernard','Jean‑Bernard']]);
v([['Jean-Pierre Morvan','A'], ['Marie-Claire Zoumi','B']], [['Jean m’a dit, Marie est venue, Jean-Pierre aussi, Jean Pierre','Jean m’a dit, Marie est venue, A aussi, A']]);
v([['Paul Le Maire','A'], ['Luc Petit','B'], ['Marc Franc','C']], [['Bonjour monsieur le maire, monsieur le Maire, un monsieur petit, un professeur franc','Bonjour monsieur le maire, monsieur le Maire, un monsieur petit, un professeur franc'], ['Monsieur Le Maire, Monsieur Petit','Monsieur A, Monsieur B']]);
v([['Kofi Mensah','A'], ['Hans Gruber','B'], ['Xyzou Pham','C'], ['Zoé','Z'], ['bernard KIBOUZ','K']], [['Mensah m’a dit non. Kofi est là. Gruber, Hans, Pham. Zoe, ZOE. Kibouz','A m’a dit non. A est là. B, B, C. Z, Z. K']]);
v([['Awa Ndiaye','A'], ['Luc Dubois','B'], ['Anne Legrand','C'], ['Karim Benali','D'], ['Rui da Silva','E'], ['Eva Dos Santos','F'], ['Paul Lafontaine','G'], ['Rozenn Le Goff','H']], [['Monsieur N’Diaye, M. Du Bois, Mme Le Grand, Madame Ben Ali, Mme Dasilva, Dos Santos est là','Monsieur A, M. B, Mme C, Madame D, Mme E, F est là'], ['le grand jour, du bois, Du bois. La Fontaine écrit','le grand jour, du bois, Du bois. La Fontaine écrit'], ['Madame Le\nGoff arrive','Madame H arrive']]);
v([['Đặng Văn Minh','A'], ['Łukasz Wójcik','B'], ['Emmaüs','X'], ['Saint-Étienne','Y'], ['Pôle Emploi','W']], [['Lukasz Wojcik, Monsieur Wojcik','B, Monsieur B'], ['Emmaus, Pole Emploi, Saint Etienne, emploi','X, W, Y, emploi']]);
v([['Yves Morin','A']], [['Edgar Morin écrit','Edgar [nom masqué] écrit']]);
v([['Claire Fontaine', 'A'], ['Yassine El Amrani', 'B'], ['Kibouz B.', 'C'], ['Paul Martin', 'D']], [['à la claire fontaine. Claire Fontaine, Amrani, Kibouz', 'à la claire fontaine. A, B, C'], ['Martin Luther King', 'Martin Luther King']]);
v([['Petit', 'X']], [['un petit chien et Petit', 'un petit chien et X']]);
