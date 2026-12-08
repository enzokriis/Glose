/* Glose — © Enzo Jadot. Logiciel libre sous licence CeCILL v2.1 (voir LICENCE à la racine du dépôt). */
/* ===================== Projet d'exemple (données entièrement fictives) ===================== */

function buildDemo() {
  const p = newProject('Exemple — la discipline dans une assemblée (fictif)', 'mixte');
  const P0 = P; P = p;
  const A = id => p.attributes.find(a => a.name.startsWith(id)).id;
  p.attributes.find(a => a.name === 'Institution').options = ['Assemblée', 'Conseil'];
  const mk = (name, kind, paras, attrs, extra = {}) => {
    const d = { id: 'd_' + uid(), name, path: null, kind, text: paras.join('\n'), marks: [], ptypes: {}, memo: '', attrs: { a_type: attrs.type, [A('Enquêté')]: attrs.who || '', [A('Fonction')]: attrs.fct || '', [A('Institution')]: attrs.inst || '', [A('Date')]: attrs.date || '' }, caseIds: [], privacy: 'normal', pseudonym: '', citekey: '', importedAt: Date.now(), sourceModified: null, ...extra };
    d.speakers = detectSpeakers(d, {}); p.documents.push(d); return d;
  };
  const d1 = mk('Entretien — secrétaire générale (fictif)', 'docx', [
    'Entretien avec Mme Claire Ardent, secrétaire générale de l’Assemblée de Valmonde (personnage fictif)',
    'Enquêteur : [00:00:12] Merci de me recevoir. Comment le service prépare-t-il une sanction disciplinaire ?',
    'Claire Ardent : [00:00:20] Le rappel à l’ordre relève du président de séance, il est décidé dans l’instant. Nous intervenons en amont : nous rappelons les articles du règlement applicables et nous tenons à jour une note sur les précédents.',
    'Enquêteur : [00:01:05] Avez-vous observé une évolution ces dernières années ?',
    'Claire Ardent : [00:01:11] Oui, nettement. Les sanctions avec inscription au procès-verbal se sont multipliées depuis le renouvellement de l’assemblée. On a vu des sanctions pour des tenues, pour des pancartes brandies dans l’hémicycle. C’est une forme de durcissement, même si le régime disciplinaire lui-même n’a guère changé.',
    'Claire Ardent : Ce qui a changé, c’est la publicité : chaque incident circule aussitôt sur les réseaux sociaux, et la présidence se sent tenue de répondre.',
    'Enquêteur : [00:02:40] Et la déontologie ? Le déontologue joue-t-il un rôle ?',
    'Claire Ardent : [00:02:47] La déontologie est un autre monde. Elle concerne les manquements hors de l’hémicycle, les conflits d’intérêts. Le régime disciplinaire classique n’était pas fait pour cela, d’où la saisine du déontologue puis du bureau.',
    'Claire Ardent : [00:03:30] Entre nous, certains présidents de groupe réclament des sanctions contre leurs adversaires uniquement pour des raisons de communication.',
    'Enquêteur : [00:03:58] Les sanctions sont-elles efficaces ?',
    'Claire Ardent : [00:04:05] Financièrement, elles pèsent peu. Symboliquement, beaucoup : être censuré, c’est être désigné devant ses pairs. Certains en font d’ailleurs une médaille auprès de leurs électeurs.',
  ], { type: 'Entretien', who: 'Claire Ardent', fct: 'Secrétaire générale', inst: 'Assemblée', date: '2026-03-14' });
  d1.ptypes = { 0: 'h2' }; d1.marks = [{ s: d1.text.indexOf('médaille'), e: d1.text.indexOf('médaille') + 8, t: 'i' }];
  d1.memo = 'Entretien semi-directif d’une heure, au bureau de l’enquêtée. Ton très libre en fin d’entretien. (Source fictive.)';
  const d2 = mk('Entretien — député B (fictif)', 'docx', [
    'Entretien avec un député de l’opposition (fictif, anonymisé à sa demande)',
    'Enquêteur : Vous avez été sanctionné l’an dernier. Comment l’avez-vous vécu ?',
    'Bernard Lisle : Comme une injustice, évidemment, mais aussi comme une tribune. La sanction m’a donné une visibilité que mes interventions n’avaient jamais eue.',
    'Enquêteur : Le règlement vous paraît-il appliqué de manière équitable ?',
    'Bernard Lisle : Non. La majorité tolère chez les siens ce qu’elle sanctionne chez nous. Le rappel à l’ordre est devenu une arme politique.',
    'Bernard Lisle : Il faudrait une instance indépendante, comme pour la déontologie, plutôt que de laisser la présidence trancher seule.',
  ], { type: 'Entretien', who: 'Bernard Lisle', fct: 'Député', inst: 'Assemblée', date: '2026-04-02' }, { privacy: 'pseudo', pseudonym: 'Député B' });
  d2.ptypes = { 0: 'h2' };
  const d3 = mk('Compte rendu — séance du 12 mars 1923 (fictif)', 'pdf', [
    'M. le président. — Monsieur Varenne, je vous rappelle à l’ordre avec inscription au procès-verbal. (Applaudissements à droite.)',
    'M. Varenne. — Vous pouvez me censurer : le pays jugera une Chambre qui prétend défendre la République tout en bâillonnant ses opposants.',
    'M. le président. — Je consulte la Chambre sur la censure avec exclusion temporaire. (La censure avec exclusion temporaire est prononcée.)',
    'M. Varenne. — Je m’incline devant le nombre, pas devant le droit.',
  ], { type: 'Archive', date: '1923-03-12', inst: 'Assemblée' }, { pageStarts: [0] });
  const d4 = mk('Note — hypothèses de recherche', 'md', [
    'Hypothèses',
    'La sanction disciplinaire réactive une orthodoxie : elle dit ce qu’est un comportement parlementaire acceptable.',
    'Le régime dort et se réveille lors des crises politiques ; la publicité contemporaine accélère ce réveil.',
  ], { type: 'Note', date: '2026-02-01' });
  d4.ptypes = { 0: 'h1' }; d4.marks = [{ s: d4.text.indexOf('orthodoxie'), e: d4.text.indexOf('orthodoxie') + 10, t: 'b' }];
  // codes
  const C = (n, par, def, incl = '', excl = '') => { const c = createCode(n, par, true); c.memo = def; c.incl = incl; c.excl = excl; return c; };
  const reg = C('Régime disciplinaire', null, 'Règles, procédures et pratiques de sanction des membres de l’assemblée.');
  const rap = C('Rappel à l’ordre', reg.id, 'Sanction la plus légère, prononcée par le président de séance.', 'Mention explicite du rappel à l’ordre, simple ou avec inscription.', 'Les censures (voir Censure).');
  const cen = C('Censure', reg.id, 'Sanction votée par l’assemblée, avec ou sans exclusion temporaire.');
  const dur = C('Durcissement', null, 'Perception d’une sévérité accrue ou d’une multiplication des sanctions.', 'Comparaisons temporelles explicites (plus qu’avant, multiplication…).', 'Simple description d’une sanction sans comparaison.');
  const pub = C('Publicité et médias', null, 'Rôle de la visibilité publique (réseaux sociaux, presse) dans les incidents et leur sanction.');
  const deo = C('Déontologie', null, 'Manquements hors séance relevant du déontologue ou du bureau, distincts du régime disciplinaire.');
  const pol = C('Usage politique de la sanction', null, 'La sanction comme ressource ou arme dans la compétition politique.');
  const stg = C('Stigmate et tribune', pol.id, 'Effets symboliques de la sanction : désignation devant les pairs, ou au contraire valorisation.');
  const R = (d, snip, c, comment = '') => { const s = d.text.indexOf(snip); if (s < 0) throw new Error('démo : ' + snip); const r = addRef(d.id, c.id, s, s + snip.length, { noUndo: true }); if (comment) r.comment = comment; return r; };
  R(d1, 'Le rappel à l’ordre relève du président de séance, il est décidé dans l’instant.', rap);
  R(d1, 'Les sanctions avec inscription au procès-verbal se sont multipliées depuis le renouvellement de l’assemblée.', dur, 'Datation précise de la rupture à vérifier dans la base.');
  R(d1, 'C’est une forme de durcissement, même si le régime disciplinaire lui-même n’a guère changé.', dur);
  R(d1, 'C’est une forme de durcissement, même si le régime disciplinaire lui-même n’a guère changé.', reg);
  R(d1, 'Ce qui a changé, c’est la publicité : chaque incident circule aussitôt sur les réseaux sociaux, et la présidence se sent tenue de répondre.', pub);
  R(d1, 'Ce qui a changé, c’est la publicité : chaque incident circule aussitôt sur les réseaux sociaux', dur);
  R(d1, 'La déontologie est un autre monde. Elle concerne les manquements hors de l’hémicycle, les conflits d’intérêts.', deo);
  R(d1, 'Le régime disciplinaire classique n’était pas fait pour cela, d’où la saisine du déontologue puis du bureau.', deo);
  R(d1, 'Le régime disciplinaire classique n’était pas fait pour cela', reg);
  R(d1, 'certains présidents de groupe réclament des sanctions contre leurs adversaires uniquement pour des raisons de communication.', pol);
  R(d1, 'Symboliquement, beaucoup : être censuré, c’est être désigné devant ses pairs.', stg);
  R(d1, 'Certains en font d’ailleurs une médaille auprès de leurs électeurs.', stg);
  R(d2, 'La sanction m’a donné une visibilité que mes interventions n’avaient jamais eue.', stg);
  R(d2, 'La sanction m’a donné une visibilité que mes interventions n’avaient jamais eue.', pub);
  R(d2, 'La majorité tolère chez les siens ce qu’elle sanctionne chez nous. Le rappel à l’ordre est devenu une arme politique.', pol);
  R(d2, 'Le rappel à l’ordre est devenu une arme politique.', rap);
  R(d2, 'Il faudrait une instance indépendante, comme pour la déontologie, plutôt que de laisser la présidence trancher seule.', deo);
  R(d3, 'Monsieur Varenne, je vous rappelle à l’ordre avec inscription au procès-verbal.', rap);
  R(d3, 'Je consulte la Chambre sur la censure avec exclusion temporaire.', cen);
  R(d3, 'Vous pouvez me censurer : le pays jugera une Chambre qui prétend défendre la République tout en bâillonnant ses opposants.', stg);
  R(d3, 'Je m’incline devant le nombre, pas devant le droit.', pol);
  dur.exampleRefId = p.refs.find(r => r.codeId === dur.id).id;
  // passage non citable
  const off = d1.text.indexOf('Entre nous, certains'); p.restricted.push({ id: 'x_' + uid(), docId: d1.id, start: off, end: d1.text.indexOf('communication.', off) + 14, note: 'Propos tenu « entre nous » : ne pas citer.' });
  // cas
  const tP = { id: 't_' + uid(), name: 'Personne', attrs: [{ id: 'a_' + uid(), name: 'Rôle', type: 'choice', options: ['Fonctionnaire', 'Élu'] }, { id: 'a_' + uid(), name: 'Groupe', type: 'choice', options: ['Majorité', 'Opposition', '—'] }] };
  const tS = { id: 't_' + uid(), name: 'Sanction', attrs: [{ id: 'a_' + uid(), name: 'Date', type: 'date', options: [] }, { id: 'a_' + uid(), name: 'Type', type: 'choice', options: ['Rappel à l’ordre', 'Rappel avec inscription', 'Censure', 'Censure avec exclusion'] }, { id: 'a_' + uid(), name: 'Groupe', type: 'choice', options: ['Majorité', 'Opposition'] }] };
  p.cases.types.push(tP, tS);
  const K = (t, name, vals) => { const k = { id: 'k_' + uid(), typeId: t.id, name, attrs: {}, memo: '' }; t.attrs.forEach((a, i) => { if (vals[i] != null) k.attrs[a.id] = vals[i]; }); p.cases.items.push(k); return k; };
  const kA = K(tP, 'Claire Ardent', ['Fonctionnaire', '—']); const kB = K(tP, 'Bernard Lisle', ['Élu', 'Opposition']); const kV = K(tP, 'Varenne', ['Élu', 'Opposition']);
  const s1 = K(tS, 'Varenne — 12/03/1923', ['1923-03-12', 'Censure avec exclusion', 'Opposition']);
  K(tS, 'Varenne — 02/02/1923', ['1923-02-02', 'Rappel avec inscription', 'Opposition']);
  const s3 = K(tS, 'Lisle — 18/11/2025', ['2025-11-18', 'Rappel avec inscription', 'Opposition']);
  K(tS, 'Durand — 06/01/2026', ['2026-01-06', 'Rappel à l’ordre', 'Majorité']);
  d1.speakers['Claire Ardent'].caseId = kA.id; d2.speakers['Bernard Lisle'].caseId = kB.id;
  d3.caseIds.push(s1.id);
  for (const lab of Object.keys(d3.speakers)) if (/Varenne/.test(lab)) { d3.speakers[lab].caseId = kV.id; d3.speakers[lab].role = 'autre'; } else d3.speakers[lab].role = 'autre';
  const lk = d2.text.indexOf('Vous avez été sanctionné'); p.caseLinks.push({ id: 'l_' + uid(), docId: d2.id, caseId: s3.id, start: lk, end: d2.text.indexOf('donné une visibilité', lk) + 80 });
  p.periods.push({ id: 'p_' + uid(), name: 'Années 1920', start: '1919-11-16', end: '1932-05-31', color: '#8c6a4f' }, { id: 'p_' + uid(), name: 'Législature actuelle', start: '2022-06-01', end: '2027-06-30', color: '#2f6690' });
  p.events.push({ id: 'e_' + uid(), date: '1923-03-12', label: 'Incident Varenne' }, { id: 'e_' + uid(), date: '2025-11-18', label: 'Incident des pancartes' });
  p.memos.push({ id: 'm_' + uid(), title: 'Durcissement : effet de publicité ?', text: 'Les deux entretiens convergent : la multiplication des sanctions serait moins liée à une évolution des règles qu’à la publicité des incidents.\n\nÀ confronter à la série statistique (onglet Analyses › Frise).', links: [{ t: 'code', id: dur.id }, { t: 'code', id: pub.id }, { t: 'doc', id: d1.id }], created: Date.now(), modified: Date.now() });
  p.settings.citeTpl = '{Enquêté / auteur}, entretien du {Date}, § {§}';
  p.framework = { rows: 'docs', codeIds: [reg.id, dur.id, pol.id, deo.id], cells: { [d1.id + '|' + dur.id]: 'Durcissement perçu, attribué à la publicité des incidents plutôt qu’aux règles.', [d2.id + '|' + pol.id]: 'Sanction vécue comme arme de la majorité ; plaide pour une instance indépendante.' } };
  p.journal = [{ t: Date.now() - 86400000 * 20, kind: 'auto', text: 'Projet créé (modèle « Mixte »)' }, { t: Date.now() - 86400000 * 12, kind: 'note', text: 'Décision : distinguer « Déontologie » du « Régime disciplinaire » — les enquêtés insistent sur la séparation des deux mondes.' }, { t: Date.now() - 86400000 * 3, kind: 'auto', text: 'Code créé : « Stigmate et tribune » (sous « Usage politique de la sanction »)' }];
  P = P0; return p;
}
