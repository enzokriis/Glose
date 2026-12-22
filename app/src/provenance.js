/* Glose — © Enzo Jadot. Logiciel libre sous licence CeCILL v2.1 (voir LICENCE à la racine du dépôt). */
/* ---------- d'où vient le texte cité ----------
   1. Une citation tirée d'une transcription automatique pas encore relue le dit à côté de sa référence, dans tout ce qui sort de Glose
      (Word, Markdown, Obsidian, rapport, tableaux) et dans la fenêtre « Citer ». La mention disparaît quand l'entretien est marqué comme relu.
      Elle ne touche jamais au texte de la citation, ni à ce que copie « Citer ».
      Les transcriptions importées avant le suivi de la relecture n'ont pas d'état : Glose n'affirme rien à leur sujet.
   2. Un paragraphe de méthode sur la transcription, composé d'après ce que Glose a enregistré, à adapter dans la thèse.
      Ce que Glose ne peut pas savoir est entre crochets, jamais supposé. */
const NON_RELUE = 'transcription non relue';
const nonRelue = d => !!d && (!!d.tr || relNouvelle(d));          // d.tr : transcription encore en cours, citable elle aussi
/* à placer après une référence : « · transcription non relue », ou rien */
const mentionRelue = r => nonRelue(docById(r.docId)) ? ` · ${NON_RELUE}` : '';
/* colonne d'un tableau : vide pour un texte qui n'est pas une transcription, ou dont l'état n'est pas connu */
const etatRelue = d => nonRelue(d) ? 'non relue' : d?.transcript?.relue ? 'relue' : '';
/* une phrase en tête d'un export ; même compte que « N passages » : un passage rangé sous un code et son parent n'y compte qu'une fois */
function bilanRelue(rs) {
  const L = [...new Set(rs)], n = L.filter(mentionRelue).length; if (!n) return '';
  return `${pl(n, 'citation(s)')} sur ${L.length} ${n > 1 ? 'viennent' : 'vient'} d’une transcription automatique pas encore relue : c’est indiqué à côté de ${n > 1 ? 'leur' : 'sa'} référence.`;
}

/* ---------- paragraphe de méthode ---------- */
const TM_MODELE = { large: 'large-v3', turbo: 'large-v3-turbo' };
const tmListe = L => L.length > 1 ? L.slice(0, -1).join(', ') + ' et ' + L[L.length - 1] : L[0] || '';
/* { texte, cours } ; texte vide quand le projet n'a pas de transcription automatique. Aucun nom de source ni de personne. */
function methodeTranscription() {
  const L = P.documents.filter(d => d.transcript && !d.tr), cours = P.documents.filter(d => d.tr).length, N = L.length; if (!N) return { texte: '', cours };
  const ent = n => pl(n, 'entretien(s)'), dans = n => n === N ? (N > 1 ? 'dans tous ces entretiens' : 'dans cet entretien') : `dans ${ent(n)}`, S = [];
  // 1. avec quoi, et où
  const ici = L.filter(d => d.transcript.glose), M = Object.entries(TM_MODELE).map(([k, nom]) => [nom, ici.filter(d => d.transcript.glose === k).length]).filter(x => x[1]);
  const modele = M.length > 1 ? `modèles ${tmListe(M.map(([nom, n]) => `${nom} pour ${ent(n)}`))}` : M.length ? `modèle ${M[0][0]}` : 'modèle [à préciser]';
  const ailleurs = N - ici.length;
  if (ici.length) S.push(`${ent(ici.length)} ${ici.length > 1 ? 'ont été transcrits' : 'a été transcrit'} automatiquement avec Whisper (${modele}), exécuté sur l’ordinateur de travail par le logiciel Glose, sans envoi des enregistrements à un service en ligne.`);
  if (ailleurs) S.push(`${ent(ailleurs)} ${ailleurs > 1 ? 'ont été transcrits' : 'a été transcrit'} avec [outil, modèle et lieu de traitement à préciser], puis ${ailleurs > 1 ? 'importés' : 'importé'} dans Glose.`);
  // 2. ce que la machine a changé ou ajouté
  const voix = L.filter(d => d.transcript.voix && Object.keys(d.speakers || {}).length > 1).length;
  if (voix) S.push(`Les changements de locuteur ont été repérés automatiquement ${dans(voix)}.`);
  const net = L.filter(d => d.transcript.propre?.n), h = net.reduce((s, d) => s + (d.transcript.propre.h || 0), 0), r = net.reduce((s, d) => s + (d.transcript.propre.r || 0), 0);
  if (net.length) S.push(`Des hésitations et des reprises ont été retirées automatiquement ${dans(net.length)} (${tmListe([h ? h.toLocaleString('fr-FR') + (h > 1 ? ' hésitations' : ' hésitation') : '', r ? r.toLocaleString('fr-FR') + (r > 1 ? ' reprises' : ' reprise') : ''].filter(Boolean))}) : le texte y est allégé, et non strictement littéral.`);
  const ponct = L.filter(d => d.transcript.propre?.ponct).length; if (ponct) S.push(`La ponctuation a été rétablie automatiquement ${dans(ponct)}.`);
  const trous = L.filter(d => d.text.includes('[passage non transcrit')).length; if (trous) S.push(`Des passages n’ont pas pu être transcrits ${dans(trous)} ; ils sont signalés dans le texte.`);
  // 3. Claude : un service en ligne a reçu le texte, un comité d'éthique le demandera
  const cl = L.filter(d => d.transcript.claude || d.transcript.nettoyee), oui = cl.reduce((s, d) => { const c = d.transcript.claude || {}; return s + (c.c || 0) + (c.f || 0) + (c.t || 0); }, 0), non = cl.reduce((s, d) => s + (d.transcript.claude?.non || 0), 0);
  if (cl.length) S.push(`Des corrections ont été proposées ${dans(cl.length)} par Claude, un modèle de langage en ligne (Anthropic), qui en a donc reçu le texte [pseudonymisé ou non : à préciser]${oui || non ? ` ; ${oui.toLocaleString('fr-FR')} ${oui > 1 ? 'ont été acceptées' : 'a été acceptée'} et ${non.toLocaleString('fr-FR')} ${non > 1 ? 'refusées' : 'refusée'}` : ''}.`);
  // 4. la relecture : ce qui est marqué comme relu, ce qui ne l'est pas, ce que Glose ignore
  const lus = L.filter(d => d.transcript.relue).length, pas = L.filter(relNouvelle).length, sais = N - lus - pas, R = [];
  if (lus) R.push(`${lus === N ? (N > 1 ? 'Tous les entretiens transcrits ont ensuite été relus' : 'L’entretien a ensuite été relu') : `${ent(lus)} ${lus > 1 ? 'ont ensuite été relus' : 'a ensuite été relu'}`} [en réécoutant l’enregistrement : à préciser]`);
  if (pas) R.push(pas === N ? (N > 1 ? 'Ces transcriptions n’ont pas encore été relues' : 'Cette transcription n’a pas encore été relue') : `${ent(pas)} ${pas > 1 ? 'n’ont pas encore été relus' : 'n’a pas encore été relu'}`);
  if (sais) R.push(`[relecture de ${ent(sais)} : à préciser]`);
  S.push(R.join(' ; ') + '.');
  return { texte: S.join(' '), cours };
}
/* le paragraphe dans un document Word, comme les autres annexes ; les crochets à compléter y sont surlignés */
async function exportMethodeDocx() {
  const { texte } = methodeTranscription(); if (!texte) return toast('Aucune transcription automatique dans ce projet');
  const { Paragraph, TextRun, HeadingLevel, Packer } = docx, nom = `Transcription des entretiens — ${safeName(P.name)}.docx`;
  const ch = [new Paragraph({ heading: HeadingLevel.HEADING_1, children: [new TextRun('Transcription des entretiens')] }),
  new Paragraph({ children: texte.split(/(\[[^\]]*\])/).filter(Boolean).map(t => new TextRun({ text: t, ...(t[0] === '[' ? { highlight: 'yellow' } : {}) })) })];
  await saveBlob(await Packer.toBlob(docxDoc(ch)), nom, 'Document Word', DOCX_MIME);
}
/* sur la page « Annexes de méthode » : une ligne de plus, la même que les autres, seulement si le projet a des transcriptions automatiques */
{
  const re = renderExport;
  renderExport = function () {
    re.apply(this, arguments);
    const L = XP.cur === 'method' && $('.exports2.xone .xrows'); if (!L) return;
    const { texte, cours } = methodeTranscription(); if (!texte) return;
    const r = document.createElement('div'); r.className = 'xrow';
    r.innerHTML = `<div><b>Transcription des entretiens · Word</b><span>Un paragraphe à adapter pour le chapitre de méthode : modèle, nettoyage, relecture.${cours ? ` ${cours > 1 ? `Les ${cours} transcriptions en cours ne sont pas comptées` : 'La transcription en cours n’est pas comptée'}.` : ''}</span></div><button class="btn" id="xmeth">Exporter</button>`;
    L.appendChild(r); $('#xmeth', r).onclick = () => exportMethodeDocx().catch(e => toast('Erreur : ' + e.message, 'err'));
  };
}
