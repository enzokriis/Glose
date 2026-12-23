/* Glose — © Enzo Jadot. Logiciel libre sous licence CeCILL v2.1 (voir LICENCE à la racine du dépôt). */
/* ---------- transcrire sur cet ordinateur : dépôt des enregistrements, avancement, texte lisible au fur et à mesure ----------
   Le moteur (Whisper) vit dans la coquille : window.gloseNative.tr. Ce module n'en est que l'écran.
   La source existe dès le lancement ; d.tr = { id, modele, langue, voix, vocabulaire, envoye } tant que la transcription n'est pas finie :
   - le texte s'allonge par la fin (trSync) : on peut lire, écouter et coder ce qui est affiché ; les codages ne bougent pas ;
   - le texte ne se modifie pas pendant ce temps (trBloque), sinon la suite ne saurait plus où se poser ;
   - Claude et l'assistance locale attendent la fin.
   Le moteur garde sa file après une fermeture : à l'ouverture du projet, on se raccroche à la tâche par son identifiant.
   TR.taches : dernier état connu de chaque tâche. TR.etat : le modèle (absent, en téléchargement, prêt…). */
let trPont = NATIVE?.tr || null;                     // « let » : les tests posent un moteur simulé à la place
const TR = { etat: { phase: 'inconnu' }, taches: new Map(), lu: false, sync: new Map(), auto: new Map(), fin: new Set(), orphelines: new Set() };
/* rôles posés d'après les questions entendues : dits comme tels dans le panneau, jusqu'à ce que le chercheur les confirme ou en change un */
function trRolesVus(d) { delete d.rolesDevines; TR.auto.delete(d.id); }
document.addEventListener('click', e => { if (!e.target.closest('[data-spkok]')) return; const d = docById(UI.insp?.id); if (!d) return; trRolesVus(d); touch(); renderInspector(); });
const TR_ACTIF = new Set(['attente', 'preparation', 'voix', 'transcription']);
const TR_LANGUES = [['en', 'Anglais'], ['ar', 'Arabe'], ['de', 'Allemand'], ['es', 'Espagnol'], ['it', 'Italien'], ['nl', 'Néerlandais'], ['pl', 'Polonais'], ['pt', 'Portugais'], ['ro', 'Roumain'], ['ru', 'Russe'], ['tr', 'Turc'], ['uk', 'Ukrainien'], ['zh', 'Chinois']];
const trDispo = () => !!trPont && FS.mode === 'fs' && !['inconnu', 'indisponible'].includes(TR.etat.phase);
const trDocs = () => P ? P.documents.filter(d => d.tr) : [];
const trInstalle = m => !!TR.etat.modeles?.[m]?.installe;
/* Réglages du moteur que cette version de l'interface change, par exemple { voixSeuil: .42 } : des nombres, sous les noms et entre les bornes de
   desktop/transcription/reglages.js. Vide = les valeurs de l'enveloppe. Ils sont figés au lancement et gardés avec la transcription. */
const TR_REGLAGES = {};
/* conseil du moteur d'après l'ordinateur : { modele, raison } ; raison = phrase prête à lire. Un conseil, jamais une contrainte */
const trConseil = () => { const c = TR.etat.machine ? CONSEIL.conseiller(TR.etat.machine) : TR.etat.conseil; return c && TR.etat.modeles?.[c.modele] ? c : null; };
const trMo = o => o >= 1e9 ? (o / 1e9).toFixed(1).replace('.', ',') + '\u00a0Go' : Math.round((o || 0) / 1e6) + '\u00a0Mo';
const trPrefixe = () => 'g' + String(P.id).replace(/[^A-Za-z0-9_-]/g, '') + '-';
const trChemin = m => pjoin(FS.dir.path, m.path);
const trMsg = e => String(e?.message || e).replace(/^Error invoking remote method '[^']*': (Error: )?/, '');

/* ---------- état d'une source ---------- */
function trPhase(d) {
  if (!trPont) return 'sans';
  if (!d.tr.envoye) { const p = TR.etat.phase; return trInstalle(d.tr.modele) ? 'attente' : p === 'telechargement' ? 'modele' : p === 'erreur' ? 'modele-erreur' : 'modele-absent'; }
  const t = TR.taches.get(d.tr.id); return t ? t.phase : TR.lu ? 'perdue' : 'attente';
}
const trTache = d => TR.taches.get(d.tr?.id);
const trAvance = t => t?.phase === 'voix' || t?.phase === 'transcription' || t?.phase === 'pause' || t?.phase === 'erreur' ? (t.total > 0 ? Math.min(1, (t.fait || 0) / t.total) : 0) : 0;
const trT = s => s < 90 ? dureeMots(s) : fmtDur(s);
const trFait = t => `${trT(t.fait)} transcrite${t.fait < 2 || (t.fait >= 60 && t.fait < 90) ? '' : 's'}`;
function trReste(s) { return s == null || !isFinite(s) ? '' : s < 60 ? 'moins d’une minute' : 'environ ' + fmtDur(s); }
/* ligne de la liste des sources : une quantité (temps restant), pas un pourcentage à côté de la barre */
function trCourt(d) {
  const p = trPhase(d), t = trTache(d);
  if (p === 'transcription') return t.reste == null ? 'en cours' : t.reste < 60 ? 'bientôt fini' : `reste ${fmtDur(t.reste)}`;
  if (p === 'voix' && t.reste != null) return t.reste < 60 ? 'voix, bientôt' : `voix, ${fmtDur(t.reste)}`;
  return { attente: 'en attente', preparation: 'en cours', voix: 'en cours', pause: 'en pause', fini: 'bientôt fini', modele: 'en attente', erreur: 'arrêtée', perdue: 'arrêtée', sans: 'arrêtée', 'modele-erreur': 'arrêtée', 'modele-absent': 'en attente' }[p] || '';
}
function trCntHtml(d) { return `<span class="cnt trc" title="${esc(trTexte(d))}">${esc(trCourt(d))}</span><i class="trb${trAvance(trTache(d)) ? '' : ' vide'}" aria-hidden="true"><b style="width:${trLarg(d)}"></b></i>`; }
/* deux passages sur l'enregistrement, les voix puis le texte : chacun a sa barre, fidèle à l'avancement réel dès cinq minutes de son */
/* la barre couvre tout le travail (les voix, environ un cinquième du temps, puis le texte) : elle ne repart jamais de zéro.
   Le moteur n'annonce l'avancement qu'à chaque bloc transcrit, toutes les dix ou vingt secondes : la barre rejoint la dernière mesure
   à vitesse régulière, pendant le temps que met d'ordinaire la suivante. Elle ne dépasse jamais ce qui est fait, et s'arrête si le moteur s'arrête. */
const TR_PAS = new Map(); let trMinuteur = 0, trVu = 0, trMontre = () => performance.now();
const trLarg = d => { const x = trPas(d).x; return x ? (100 * progAff('tr:' + d.tr.id, x, trTache(d)?.total >= 300)).toFixed(3) + '%' : '0%'; };
function trTout(d, e) {
  const t = trTache(d), a = trAvance(t), v = d.tr.voix ? .2 : 0, p = t?.phase; if (p === 'fini') return 1;
  if (p === 'voix' || p === 'transcription') e.etape = p;
  const etape = e.etape || (d.text || !v ? 'transcription' : 'voix');
  return etape === 'voix' ? v * a : t?.total > 0 ? v + (1 - v) * a : 0;
}
function trPas(d) {
  const n = trMontre(); let e = TR_PAS.get(d.tr.id);
  if (!e) { TR_PAS.set(d.tr.id, e = { x: 0, but: 0, v: 0, t: n, T: 0 }); e.x = e.but = trTout(d, e); return e; }
  const f = trTout(d, e); if (f <= e.but + 1e-6) return e;
  const g = Math.min(40000, Math.max(300, n - e.t)); e.T = e.T ? .5 * e.T + .5 * g : Math.min(g, 1500);
  e.but = f; e.t = n; e.v = (f - e.x) / (e.T * 1.25);
  if (!trMinuteur) { trVu = n; trMinuteur = setTimeout(trTic, 16); }
  return e;
}
/* un demi-pixel à la fois : presque rien à redessiner sur un long entretien, image par image sur un court */
function trTic() {
  const n = trMontre(), dt = n - trVu; trVu = n; trMinuteur = 0; let v = 0;
  for (const d of trDocs()) {
    const e = TR_PAS.get(d.tr.id); if (!e || e.x >= e.but) continue;
    e.x = Math.min(e.but, e.x + e.v * dt); if (e.x < e.but) v = Math.max(v, e.v);
    const l = trLarg(d); for (const b of $$(`.ditem[data-doc="${d.id}"] .trb b,.trpied[data-doc="${d.id}"] .trbar[data-vif] i`)) b.style.width = l;
  }
  if (v) trMinuteur = setTimeout(trTic, document.hidden ? 2000 : Math.min(1000, Math.max(16, .5 / (800 * v))));
}
/* « tete » : le titre et le temps restant sont déjà écrits au-dessus, la phrase ne les répète pas */
function trTexte(d, tete) {
  const p = trPhase(d), t = trTache(d);
  switch (p) {
    case 'modele': return `${tete ? '' : 'Téléchargement du modèle de transcription : '}${trMo(TR.etat.recu)} sur ${trMo(TR.etat.total)}. La transcription commencera ensuite, sans autre réglage.`;
    case 'modele-erreur': return `Le modèle de transcription n’a pas pu être téléchargé. ${TR.etat.message || ''}`.trim();
    case 'modele-absent': return 'Le modèle de transcription n’est pas encore sur ' + THIS_PC + '.';
    case 'attente': { const n = [...TR.taches.values()].filter(x => TR_ACTIF.has(x.phase) && x.id !== d.tr.id && x.phase !== 'attente').length; return n ? (tete ? 'Une' : 'En attente : une') + ' autre transcription se termine d’abord.' : tete ? 'La transcription va commencer.' : 'En attente.'; }
    case 'preparation': return tete ? 'Le texte s’affichera ici au fur et à mesure.' : 'Préparation du son.';
    case 'voix': { const r = trReste(t.reste); return `${tete ? '' : `Repérage des voix${r ? ` : encore ${r}` : ''}. `}${tete && r ? '' : 'Le texte arrive ensuite. '}${tete ? 'Vous pourrez le lire et le coder au fur et à mesure.' : ''}${trBatterie(d, t)}`; }
    case 'transcription': { const r = trReste(t.reste); return `${trFait(t)} sur ${trT(t.total)}${r && !tete ? ` · ${r} restante${t.reste < 60 || Math.round(t.reste / 60) <= 1 ? '' : 's'}` : ''}.${trBatterie(d, t)}`; }
    case 'pause': return tete ? (t.fait ? `${trFait(t)} sur ${trT(t.total)}.` : 'La transcription reprend où elle s’est arrêtée.') : `En pause${t.fait ? ` : ${trFait(t)} sur ${trT(t.total)}` : ''}.`;
    case 'erreur': return t.message || 'La transcription s’est arrêtée.';
    case 'fini': return tete ? 'Le texte s’affiche dans un instant.' : 'Dernière mise en place.';
    case 'perdue': return `La transcription a été interrompue et son avancement n’est pas sur ${THIS_PC}.${d.text ? ' Le texte déjà obtenu est conservé.' : ''}`;
    case 'sans': return 'La transcription se poursuit avec la version de Glose qui l’a commencée.';
  }
  return '';
}
/* un long entretien consomme beaucoup : sur batterie, on conseille de brancher l'ordinateur */
let trSurBatterie = false;
navigator.getBattery?.().then(b => { const f = () => { trSurBatterie = !b.charging; if (P) trMajTout(); }; b.onchargingchange = f; f(); }).catch(() => { });
const trBatterie = (d, t) => trSurBatterie && (t.total || 0) >= 1200 && (t.phase === 'voix' || (t.reste ?? 1e9) >= 600) ? ` ${THIS_PC === 'ce Mac' ? 'Votre Mac' : 'Votre ordinateur'} est sur batterie : branchez-le et laissez-le ouvert pour un entretien de cette longueur.` : '';
/* ---------- préparer la transcription en un seul oui ----------
   glose:trVeut = le modèle accepté, tant que tout n'est pas là (Whisper, les voix, puis la ponctuation). Un téléchargement coupé reprend seul,
   à la prochaine ouverture ou au retour du réseau ; ce qui est déjà sur le disque n'est pas redemandé. */
let trPonctCours = false;
async function trPreparer(relance) {
  const m = localStorage.getItem('glose:trVeut'), E = TR.etat; if (!m || !trPont || trPonctCours || ['inconnu', 'indisponible', 'telechargement'].includes(E.phase)) return;
  if (!trInstalle(m)) { if (relance) trModele(m); return; }
  if (NATIVE.ponct) PRO.etat = await NATIVE.ponct.etat().catch(() => PRO.etat);
  if (trPonctCours) return;                                         // deux états reçus coup sur coup : un seul téléchargement
  if (trPonct()) {
    trPonctCours = true; trAccueil(); try { PRO.etat = await NATIVE.ponct.installer(); } catch { } finally { trPonctCours = false; }
    if (PRO.etat.phase !== 'pret') { trAccueil(); return; }                          // coupure : la ponctuation sera redemandée à la prochaine ouverture
  }
  if (localStorage.getItem('glose:trVeut') === m) { localStorage.removeItem('glose:trVeut'); if (!P && $('#trAcc .tracc')) toast('La transcription est prête : déposez un enregistrement dans un projet', '', 6000); }
  trAccueil();
}
async function trArret() { localStorage.removeItem('glose:trVeut'); await trPont.annulerInstallation(); }
/* accueil : une proposition, une seule. « Plus tard » ne revient pas ici : Glose la refait au premier enregistrement déposé */
function trAccueil() {
  const z = $('#trAcc'); if (!z || P) return; const E = TR.etat, veut = localStorage.getItem('glose:trVeut'), rien = !Object.values(E.modeles || {}).some(m => m.installe), dl = E.phase === 'telechargement';
  if (!trPont || ['inconnu', 'indisponible'].includes(E.phase) || !(veut && !trInstalle(veut) || dl || trPonctCours || rien && !localStorage.getItem('glose:trPlusTard'))) { z.innerHTML = ''; return; }
  if (dl && $('.trbar i', z)) { $('.trbar i', z).style.width = progPc('trmodele', E.total ? E.recu / E.total : 0); $('.trbar', z).setAttribute('aria-valuenow', E.total ? Math.round(100 * E.recu / E.total) : 0); $('p', z).textContent = trAccueilDit(E); return; }
  const m = trConseil()?.modele || 'large';
  z.innerHTML = dl ? `<div class="tracc" role="group" aria-label="Transcription"><div class="trbar" role="progressbar" aria-label="Téléchargement du modèle" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0"><i style="width:${progPc('trmodele', E.total ? E.recu / E.total : 0)}"></i></div><p>${esc(trAccueilDit(E))}</p><button class="btn" data-tracc="stop">Arrêter</button></div>`
    : trPonctCours ? `<div class="tracc"><p>La ponctuation se termine de télécharger.</p></div>`
    : `<div class="tracc" role="group" aria-label="Transcription"><p><b>Transcrire vos enregistrements sur ${THIS_PC}</b>${E.phase === 'erreur' ? esc(E.message || 'Le téléchargement s’est interrompu.') : `Rien n’est envoyé. Il faut télécharger ${trMo((E.modeles?.[m]?.octets || 0) + trPonct())} une seule fois, pendant que vous travaillez.`}</p>
      <div class="srow"><button class="btn" data-tracc="oui">${E.phase === 'erreur' ? 'Reprendre' : 'Télécharger'}</button><button class="btn ghost" data-tracc="non">Plus tard</button></div></div>`;
}
const trAccueilDit = E => `Transcription : ${trMo(E.recu)} sur ${trMo(E.total)}. Vous pouvez travailler, le téléchargement continue.`;
document.addEventListener('click', e => {
  const b = e.target.closest('[data-tracc]'); if (!b) return;
  if (b.dataset.tracc === 'oui') { b.disabled = true; trModele(localStorage.getItem('glose:trVeut') || trConseil()?.modele || 'large'); }
  else if (b.dataset.tracc === 'stop') trArret();
  else { localStorage.setItem('glose:trPlusTard', '1'); localStorage.removeItem('glose:trVeut'); trAccueil(); }
});
/* bas du texte : avancement et commandes */
const TR_FATAL = new Set(['son-illisible', 'son-vide', 'son-introuvable']);
function trBoutons(d) {
  const p = trPhase(d), b = (a, l, c = '') => `<button class="btn${c}" data-tr="${a}">${l}</button>`, stop = b('arreter', 'Arrêter…');
  if (p === 'modele') return b('modele-stop', 'Arrêter le téléchargement');
  if (p === 'modele-erreur') return b('modele', 'Reprendre le téléchargement', ' primary') + stop;
  if (p === 'modele-absent') return b('modele', 'Télécharger le modèle', ' primary') + stop;
  if (p === 'pause') return b('reprendre', 'Reprendre', ' primary') + stop;
  if (p === 'erreur') { const c = trTache(d).code; return c === 'modele-absent' ? b('modele', 'Télécharger le modèle', ' primary') + stop : c === 'son-illisible' || c === 'son-vide' ? b('arreter', d.text ? 'Arrêter…' : 'Retirer…') : b('reprendre', 'Réessayer', ' primary') + stop; }
  if (p === 'perdue') return b('refaire', 'Transcrire de nouveau', ' primary') + stop;
  if (p === 'sans') return stop;
  if (p === 'fini') return '';
  return b('pause', 'Mettre en pause') + stop;
}
const trBarre = p => ['modele', 'voix', 'transcription', 'pause', 'erreur', 'fini'].includes(p);
const trBarreLarg = (d, p) => p === 'modele' ? progPc('trmodele', TR.etat.total ? TR.etat.recu / TR.etat.total : 0) : trLarg(d);
const trBarreVraie = (d, p) => Math.round(100 * (p === 'modele' ? (TR.etat.total ? TR.etat.recu / TR.etat.total : 0) : trTout(d, trPas(d))));
/* tant qu'aucun mot n'est arrivé, la page vide dit où l'on en est : l'étape, ce qui reste, puis la suite */
const TR_ETAPES = [['preparation', 'Son'], ['voix', 'Voix'], ['transcription', 'Texte']];
/* pendant les voix, le temps restant ne vaut que pour cette étape : on dit ce qu'il annonce, l'arrivée du texte */
const trTitre = (p, t) => p === 'voix' && trReste(t?.reste) ? 'Le texte arrive dans' : ({ modele: 'Téléchargement du modèle', attente: 'En attente', preparation: 'Préparation du son', voix: 'Repérage des voix', transcription: 'Transcription', fini: 'Dernière mise en place', pause: 'En pause', 'modele-absent': 'Modèle à télécharger' }[p] || 'Transcription arrêtée');
function trTeteHtml(d, p) {
  const k = TR_ETAPES.findIndex(e => e[0] === p), t = trTache(d), L = d.tr.voix ? TR_ETAPES : TR_ETAPES.filter(e => e[0] !== 'voix');
  return `<div class="trtete"><h2>${trTitre(p, t)}</h2><span class="trreste">${esc(trResteTete(p, t))}</span></div>${k < 0 ? '' : `<ol class="tretapes">${L.map(e => { const j = TR_ETAPES.indexOf(e); return `<li${j < k ? ' class="fait"' : j === k ? ' aria-current="step"' : ''}>${e[1]}</li>`; }).join('')}</ol>`}`;
}
/* la suite, avant qu'elle soit écrite : les prochains tours de parole réellement trouvés, à leur heure et à leur longueur (environ 80 signes
   par ligne, 15 signes par seconde), en gris. Le texte vient les remplacer. Sans séparation des voix, rien n'est montré : on n'invente pas. */
const TR_TOURS = new Map();
function trToursPose(d, L) {
  const R = [];
  for (const x of L) { const p = R.at(-1), v = x.speaker ?? `Voix ${x.voix + 1}`; if (p && p.v === v) p.b = x.end; else R.push({ v, a: x.start, b: x.end }); }
  TR_TOURS.set(d.tr.id, R);
}
function trSuiteDe(d) {
  const T = d.tr && TR_TOURS.get(d.tr.id); if (!T || !['transcription', 'pause'].includes(trPhase(d))) return [];
  const f = d.text ? (d.temps?.at(-1)?.[1] ?? trTache(d)?.fait ?? 0) + .5 : -1;      // d'après le texte posé, pas l'avancement : le gris attend d'être remplacé
  return T.filter(x => x.a >= f && x.b - x.a >= .8).slice(0, 9);
}
function trSuiteHtml(d) {
  const n = d.text ? paras(d).length : 0, z = x => String(Math.floor(x)).padStart(2, '0');
  return `<div class="trsuite" data-doc="${esc(d.id)}" style="--rs:${P.settings.readSize}px;--rw:${P.settings.readWidth}px" aria-hidden="true">${trSuiteDe(d).map((x, k) => {
    const s = 15 * (x.b - x.a) + 26, l = Math.max(1, Math.min(5, Math.ceil((s - 15) / 80))), fin = s > 415 ? 62 : l > 1 && s > 80 * l ? 94 : Math.max(8, Math.round((s - 80 * (l - 1)) / .8));
    const L = Array.from({ length: l }, (_, i) => l === 1 ? Math.min(64, fin) : i === l - 1 ? fin : i ? 94 - (i * 7 + k * 3) % 11 : 64);
    return `<div data-a="${x.a}"><span>${n + k + 1}</span><p><b>${esc(x.v)} :</b><em>[${z(x.a / 3600)}:${z(x.a / 60 % 60)}:${z(x.a % 60)}]</em>${L.map((w, i) => l > 1 && !i ? '<i></i><u></u>' : `<i style="width:${w}%"></i>`).join('')}</p></div>`;
  }).join('')}</div>`;
}
const trSuiteMaj = d => $$(`.trsuite[data-doc="${d.id}"]`).forEach(z => { const h = trSuiteHtml(d); if (z.outerHTML !== h) z.outerHTML = h; });
/* les passages d'un état à l'autre : on relève les places, on redessine, puis chaque chose glisse de son ancienne place à la nouvelle.
   Le compte à rebours s'efface et sa ligne rouge monte sous le titre ; le gris qui reste descend ; ce qui est nouveau s'encre sur place.
   Une fois chaque passage fini, plus rien ne tourne : le processeur est à la transcription. */
const trPlace = (e, r = e?.getBoundingClientRect()) => r && { x: r.left, y: r.top, l: r.width, h: r.height };
const trVolets = d => $$('.pane-doc').filter(v => $(`article.docview[data-doc="${d.id}"]`, v));
function trReleve(d) {
  if (!motionOK() || document.hidden) return null;
  return new Map(trVolets(d).map(v => { const z = $('.trpied', v), t = $('.trtete', v);
    return [v.dataset.slot, { vide: !!z?.classList.contains('vide'), pied: trPlace(z), barre: trPlace($('.trbar', z || v)), tete: t && t.cloneNode(true), ou: trPlace(t), ligne: $('.trbar', z || v)?.cloneNode(true), n: $$('.docview .para', v).length, tours: new Map($$('.trsuite>div', v).map(x => [x.dataset.a, trPlace(x).y])) }]; }));
}
function trFantome(e, ou, k, o) {      // ce qui disparaît s'efface à sa place, hors de la page
  if (!e || !ou?.l) return; e.setAttribute('aria-hidden', 'true'); e.classList.add('trfant'); e.style.cssText = `left:${ou.x}px;top:${ou.y}px;width:${ou.l}px;height:${ou.h}px`;
  document.body.append(e); const a = e.animate(k, { easing: PLI_EASE, fill: 'forwards', ...o }); a.onfinish = a.oncancel = () => e.remove();
}
function trGlisse(d, avant) {
  if (!avant || !motionOK()) return; const va = (e, k, ms = PLI_MS, delay = 0) => e?.animate(k, { duration: ms, delay, easing: PLI_EASE, fill: 'backwards' });
  for (const v of trVolets(d)) {
    const A = avant.get(v.dataset.slot); if (!A) continue; const z = $('.trpied', v), b = z && $('.trbar', z), T = $$('.trsuite>div', v), N = z ? $$('.docview .para', v).slice(A.n) : [];
    N.forEach(x => x.classList.add('peek')); if (N.length) setTimeout(() => N.forEach(x => x.classList.remove('peek')), 1200);      // hauteur vraie tout de suite (content-visibility)
    T.forEach(x => x.getAnimations().forEach(a => a.cancel())); const y = T.map(x => trPlace(x).y); let neuf = 0;
    if (A.vide && z && !z.classList.contains('vide')) {
      trFantome(A.tete, A.ou, [{ opacity: 1 }, { opacity: 0 }], { duration: 160 }); const p = trPlace(b);
      if (p && A.barre) va(b, [{ transformOrigin: '0 0', transform: `translate(${A.barre.x - p.x}px,${A.barre.y - p.y}px) scaleX(${A.barre.l / p.l})` }, { transformOrigin: '0 0', transform: 'none' }], 420);
      for (const x of [$('.trt', z), $('.trbt', z)]) va(x, [{ opacity: 0 }, { opacity: 1 }], 240, 180);
    } else if (!z && A.pied && !A.vide) {
      const i = A.ligne && $('i', A.ligne); trFantome(A.ligne, A.barre, [{ opacity: 1 }, { opacity: 1, offset: .55 }, { opacity: 0 }], { duration: 520 }); if (i) { i.getBoundingClientRect(); i.style.width = '100%'; }
      va($('.docscroll', v), [{ transform: `translateY(${A.pied.h + 4}px)` }, { transform: 'none' }], 420, 200);
    }
    T.forEach((x, k) => { const a = A.tours.get(x.dataset.a);
      if (a === undefined) va(x, [{ opacity: 0, transform: 'translateY(8px)' }, { opacity: 1, transform: 'none' }], 320, (A.vide ? 160 : 60) + 45 * neuf++);
      else if (Math.abs(a - y[k]) > .5) va(x, [{ transform: `translateY(${a - y[k]}px)` }, { transform: 'none' }], 360); });
    N.forEach((x, k) => va(x, [{ opacity: 0 }, { opacity: 1 }], 480, Math.min(k, 8) * 60));
  }
}
const trVide = d => !d.text && !trSuiteDe(d).length;
const trResteTete = (p, t) => p === 'voix' || p === 'transcription' ? trReste(t?.reste) : '';
function trPiedHtml(d) {
  if (!d.tr) return ''; const p = trPhase(d), ko = /erreur|perdue|sans/.test(p);
  const vide = trVide(d);
  return `<div class="trpied${vide ? ' vide' : ''}${ko ? ' ko' : ''}${p === 'pause' ? ' repos' : ''}" data-doc="${d.id}" data-phase="${p}" role="group" aria-label="Transcription">${vide ? trTeteHtml(d, p) : ''}
    ${trBarre(p) && !(p === 'erreur' && !trAvance(trTache(d))) ? `<div class="trbar"${p === 'modele' ? '' : ' data-vif'} role="progressbar" aria-label="${p === 'modele' ? 'Téléchargement du modèle' : 'Avancement de la transcription'}" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${trBarreVraie(d, p)}"><i style="width:${trBarreLarg(d, p)}"></i></div>` : ''}
    <p class="trt"${ko ? ' role="alert"' : ''}>${esc(trTexte(d, vide))}</p><div class="trbt">${trBoutons(d)}</div></div>`;
}
function trStatutHtml(d) {
  const p = trPhase(d), l = { pause: 'Transcription en pause', erreur: 'Transcription arrêtée', perdue: 'Transcription arrêtée', sans: 'Transcription arrêtée', 'modele-erreur': 'Transcription arrêtée', attente: 'Transcription en attente', modele: 'Transcription en attente', 'modele-absent': 'Transcription en attente' }[p] || 'Transcription en cours';
  return `<span class="relst trst"><i></i><span> ${l}</span></span>`;
}
/* mise à jour sur place : la barre glisse, rien n'est redessiné autour */
function trMaj(d) {
  if (!d?.tr) return; const p = trPhase(d);
  for (const r of $$(`.ditem[data-doc="${d.id}"]`)) { const c = $('.trc', r); if (!c) continue; const t = trCourt(d); if (c.textContent !== t) c.textContent = t; c.title = trTexte(d); const b = $('.trb', r); b.classList.toggle('vide', !trAvance(trTache(d))); b.firstElementChild.style.width = trLarg(d); r.classList.toggle('trko', /erreur|perdue/.test(p)); }
  for (const z of $$(`.trpied[data-doc="${d.id}"]`)) {
    if (z.dataset.phase !== p || z.classList.contains('vide') !== trVide(d)) { const f = z.contains(document.activeElement); const v = z.closest('.pane-doc'), tete = z.classList.contains('vide') && trVide(d); z.outerHTML = trPiedHtml(d); if (tete && motionOK()) $('.trpied .trtete', v)?.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 240, easing: 'ease-out' }); if (f) $(`.trpied[data-doc="${d.id}"] .btn`)?.focus({ preventScroll: true }); continue; }
    const q = $('.trreste', z), y = q && trResteTete(p, trTache(d)); if (q && q.textContent !== y) q.textContent = y; const h = $('.trtete h2', z), k = trTitre(p, trTache(d)); if (h && h.textContent !== k) h.textContent = k;
    const t = $('.trt', z), x = trTexte(d, trVide(d)); if (t.textContent !== x) t.textContent = x;
    const b = $('.trbar', z); if (b) { $('i', b).style.width = trBarreLarg(d, p); b.setAttribute('aria-valuenow', trBarreVraie(d, p)); }
  }
  trSuiteMaj(d);
  for (const pane of $$('.pane-doc')) if ((+pane.dataset.slot === 2 ? UI.docId2 : UI.docId) === d.id) { const s = $('.trst', pane), h = trStatutHtml(d); if (s && s.outerHTML !== h) s.outerHTML = h; }
}
const trMajTout = () => trDocs().forEach(trMaj);
/* gestes qui changent le texte : ils attendent la fin */
function trBloque(d) { if (!d?.tr) return false; toast('Le texte se corrige à la fin de la transcription', '', 4000); return true; }

/* ---------- le texte arrive ---------- */
/* résultat du moteur → même chemin qu'un fichier Whisper importé ; une nouvelle partie commence toujours un paragraphe */
/* les segments d'un résultat, assemblés ici plutôt que par l'enveloppe : paragraphes et voix se corrigent sans téléchargement complet */
const trSegments = res => res?.blocs ? ASSEMBLAGE.assembler(res.blocs, res.tours, attribuer) : (res?.segments || []).map(s => ({ ...s }));
function trExtrait(d, res, o = {}) {
  const segs = trSegments(res); if (o.manque) segs.push(o.manque); if (!segs.length) return null;
  if (multi(d)) for (const p of d.parties.slice(1)) { const s = segs.find(x => x.start >= p.debut - .01); if (s) s.coupe = true; }
  return transcriptExtract(JSON.stringify({ segments: segs }), 'json');
}
function trPoserParties(d, L) { if (!multi(d) || L?.length !== d.parties.length) return; d.parties = d.parties.map((p, k) => ({ ...p, debut: L[k].debut ?? p.debut, duree: L[k].duree ?? p.duree })); }
/* pose le texte r dans la source ; rend l'indice du premier paragraphe changé (-1 : rien de neuf) */
function trPoser(d, r) {
  const a = d.text, b = r.text; let i0 = -1;
  if (a !== b) {
    let k = 0; while (k < a.length && k < b.length && a[k] === b[k]) k++;
    let z = 0; if (k < a.length) while (z < a.length - k && z < b.length - k && a[a.length - 1 - z] === b[b.length - 1 - z]) z++;
    i0 = k === a.length && b[k] === '\n' ? paras(d).length : paraIndexAt(d, Math.max(0, k - 1));
    if (!a) i0 = 0; applyTextEdit(d, k, a.length - z, b.slice(k, b.length - z), false);
  }
  for (const [k, v] of Object.entries(r)) if (!['kind', 'text', 'marks', 'ptypes', 'transcript', 'warn'].includes(k)) d[k] = v;     // repères de temps, mots, passages douteux
  if (multi(d)) d.parties = d.parties.map((p, k) => { if (!k) return p; const x = (r.temps || []).find(y => y[1] >= p.debut - .01); return { ...p, pos: x ? paras(d)[paraIndexAt(d, x[0])].start : d.text.length }; });
  // rôles devinés d'après les questions : recalculés à mesure, sauf si le chercheur les a déjà réglés
  const libre = !Object.keys(d.speakers || {}).length || JSON.stringify(d.speakers) === TR.auto.get(d.id);
  d.speakers = detectSpeakers(d, libre ? {} : d.speakers); if (libre) { TR.auto.set(d.id, JSON.stringify(d.speakers)); if (Object.keys(d.speakers).length) d.rolesDevines = true; }
  return i0;
}
/* un choix en cours (souris ou fenêtre de codage) dans les paragraphes qui changent, à partir du n-ième : on attend qu'il soit fini.
   Une sélection oubliée plus haut dans le texte ne retient rien : ces paragraphes ne sont pas redessinés */
function trOccupe(d, n = 0) {
  if ($('#pop').style.display === 'block' && popState?.docId === d.id && paraIndexAt(d, popState.end) >= n) return true;
  const s = getSelection(); if (!s.rangeCount || s.isCollapsed) return false; const r = s.getRangeAt(0);
  return $$(`article.docview[data-doc="${d.id}"]`).some(a => $$('.para', a).slice(n).some(p => r.intersectsNode(p)));
}
/* premier paragraphe déjà affiché que le nouveau texte modifie (Infinity : la suite commence un paragraphe) */
function trTouche(d, b) { const a = d.text; let k = 0; while (k < a.length && a[k] === b[k]) k++; return !a || (k === a.length && b[k] === '\n') ? Infinity : paraIndexAt(d, Math.max(0, k - 1)); }
/* seuls les paragraphes nouveaux (ou le dernier, complété) sont dessinés : ni défilement, ni clignotement */
function trPeindre(d, i0) {
  const arts = $$(`article.docview[data-doc="${d.id}"]`); if (!arts.length || i0 < 0) return;
  const ps = paras(d), avant = $$('.para', arts[0]).length;
  if (i0 === 0 || marginMode() !== UI.mm) { rerenderViewerKeep(); return; }
  if (i0 < avant) rerenderRange(d.id, ps[i0].start, ps[Math.min(avant, ps.length) - 1].end);
  const ctx = paneCtx(d); d._cols = ctx.cols ? ctx.cols.join(',') : null; d._lanes = ctx.lanes;
  for (const art of arts) {
    $$('.para', art).slice(ps.length).forEach(x => x.remove());
    let h = ''; for (let i = $$('.para', art).length; i < ps.length; i++) h += paraHtml(ctx, i);
    if (h) art.insertAdjacentHTML('beforeend', h);
  }
  observeParas();
  if (FIND.open && FIND.docId === d.id) findRun(false);
}
async function trSync(d) {
  const x = TR.sync.get(d.id); if (x?.busy) { x.encore = true; return; }
  const e = { busy: true, t: Date.now(), encore: false }; TR.sync.set(d.id, e); const projet = P;
  try {
    const res = await trPont.resultat(d.tr.id); if (P !== projet || !d.tr || !res || !P.documents.includes(d) || TR.fin.has(d.id)) return;
    if (res.tours?.length && !TR_TOURS.has(d.tr.id)) { const g = trReleve(d); trToursPose(d, res.tours); trMaj(d); trGlisse(d, g); }
    trPoserParties(d, res.parties); if (d.tr.garde) return;                      // reprise à zéro : l'ancien texte reste jusqu'à la fin
    const r = trExtrait(d, res); if (!r || r.text === d.text) return;
    if (trOccupe(d, trTouche(d, r.text))) { e.encore = true; return; }
    const lab = Object.keys(d.speakers || {}).join(), g = trReleve(d), i0 = trPoser(d, r); touch();
    if (UI.view === 'code') lab === Object.keys(d.speakers).join() ? trPeindre(d, i0) : trOccupe(d) ? trPeindre(d, i0) : rerenderViewerKeep();
    if (lab !== Object.keys(d.speakers).join() && UI.insp?.type === 'doc' && UI.insp.id === d.id && !$('#right').contains(document.activeElement)) renderInspector();      // les voix entendues s'affichent à droite
    trMaj(d); trGlisse(d, g);
  } catch (err) { console.warn('transcription', err); }
  finally { e.busy = false; if (e.encore && d.tr && P === projet) setTimeout(() => P === projet && d.tr && trSync(d), 1500); }
}
function trSyncBientot(d) { const x = TR.sync.get(d.id), n = 2500 - (Date.now() - (x?.t || 0)); if (n <= 0) trSync(d); else if (!x.min) x.min = setTimeout(() => { x.min = 0; if (d.tr && P?.documents.includes(d)) trSync(d); }, n); }

/* fin : le texte devient une transcription comme les autres (« Non relue »), puis le moteur oublie son travail une fois le projet enregistré */
async function trFinir(d, o = {}) {
  if (!d.tr || TR.fin.has(d.id)) return; TR.fin.add(d.id); const projet = P, id = d.tr.id;
  try {
    const res = await trPont.resultat(id); if (P !== projet || !d.tr || !P.documents.includes(d)) return;
    trPoserParties(d, res?.parties); const r = res && trExtrait(d, res, o);
    if (!r) { TR.taches.set(id, { ...(TR.taches.get(id) || { id }), phase: 'erreur', code: 'son-vide', message: 'Aucune parole reconnue dans cet enregistrement.' }); trMaj(d); if (!o.muet) pretDire('arrets'); return; }
    let avant = null;
    if (d.tr.garde && d.text && d.text !== r.text) {
      await backup('avant-retranscription'); if (P !== projet || !d.tr) return; const old = avant = d.text; for (const k of ['refs', 'caseLinks', 'restricted', 'xends']) reanchor(P[k] || [], d.id, old, r.text); reanchorMemos(d.id, old, r.text); d.text = r.text; resetDocCaches(d);
    }
    trPoser(d, r); const perdu = r.transcript.perdu;
    d.transcript = { ...r.transcript, relue: false, glose: res.modele || d.tr.modele, ...(d.tr.voix ? { voix: d.tr.voix } : {}), ...(res.language ? { langue: res.language } : {}), ...(Object.keys(res.reglages || {}).length ? { reglages: Object.entries(res.reglages).map(x => x.join('=')).join(' ') } : {}) }; delete d.tr; trHistorique(d, avant);
    // une transcription faite ici passe par la même mise au propre qu'un fichier importé ; ⌘Z rend le texte de Whisper
    const devine = d.rolesDevines && TR.auto.get(d.id) === JSON.stringify(d.speakers);
    if (o.manque === undefined) { pushUndo([d.id]); const u = undoStack.at(-1), moi = !PRO.cours; if (moi) PRO.cours = d.id;
      try { if (PRO.etat.phase === 'telechargement') await Promise.race([NATIVE.ponct.installer().then(s => { PRO.etat = s; }), new Promise(z => setTimeout(z, 120e3))]); if (P === projet) await proNettoyer(d); } catch (e) { console.error('mise au propre', e); } finally { if (moi) PRO.cours = null; }
      if (P !== projet) return; if (!d.transcript.propre?.n && !d.transcript.propre?.ponct && d.text === JSON.parse(u.docs[d.id]).text && undoStack.includes(u)) undoStack.splice(undoStack.indexOf(u), 1); }
    if (devine) d.speakers = detectSpeakers(d, {});      // la ponctuation rétablie montre enfin qui pose les questions
    for (const m of [IAC, IAQ.docOk]) m.delete(d.id); TR.auto.delete(d.id); progOubli('tr:' + id); progOubli('trv:' + id);
    log(`Transcription ${o.manque ? 'arrêtée avant la fin' : 'terminée'} sur cet ordinateur : « ${d.name} » (${words(d.text).toLocaleString('fr-FR')} mots${perdu ? `, ${dureeMots(perdu)} non transcrites` : ''})`); touch();
    const vue = UI.view === 'code' && [UI.docId, UI.docId2].includes(d.id), g = vue && trReleve(d); renderLeft(); if (vue) rerenderViewerKeep(); renderInspector(); if (g) trGlisse(d, g);
    const net = d.transcript.propre?.n ? `, ${proCompte(d.transcript.propre)}` : '', dit = `« ${d.name} » est transcrite${perdu ? `, sauf ${dureeMots(perdu)}` : ''}${net}`;
    if (!o.manque && vue && net) toastUndo(dit); else if (!o.manque) toast(dit, '', 8000, vue ? undefined : { label: 'Ouvrir', run: () => docById(d.id) && openDoc(d.id) });
    if (!o.muet && !('manque' in o)) pretDire('prets');
    for (let n = 0; n < 20 && P === projet; n++) if (await save(true)) { if (o.manque !== undefined) await trPont.annuler(id).catch(() => { }); await trOublier(id); break; } else await new Promise(z => setTimeout(z, 1500));
  } catch (err) { console.error(err); toast(`« ${d.name} » : le texte n’a pas pu être mis en place (${trMsg(err)}). Il est conservé, Glose réessaiera à la prochaine ouverture.`, 'err'); }
  finally { TR.fin.delete(d.id); pretBilan(); }
}
/* projet supprimé : ses transcriptions en attente ou inachevées partent avec lui (son préparé, noms, vocabulaire) */
async function trOublierProjet(id) {
  if (!trPont || !id) return; const pre = 'g' + String(id).replace(/[^A-Za-z0-9_-]/g, '') + '-';
  for (const t of await trPont.file().catch(() => []) || []) if (String(t.id).startsWith(pre)) { await trPont.annuler(t.id).catch(() => { }); await trOublier(t.id); }
}
async function trOublier(id) { TR.taches.delete(id); TR_TOURS.delete(id); TR_PAS.delete(id); await trPont.oublier(id).catch(() => { }); }
/* annuler une action faite pendant la transcription ne doit pas ramener le texte incomplet de ce moment-là.
   avant : l'ancien texte, quand la transcription est repartie de zéro ; les codages gardés dans l'historique passent alors, eux aussi, sur le nouveau */
function trHistorique(d, avant) {
  if (avant != null) for (const pile of [undoStack, redoStack]) {
    let t = avant;                       // du plus récent au plus ancien : le texte sur lequel cet instantané était posé
    for (const s of [...pile].reverse()) {
      if (s.docs?.[d.id]) t = JSON.parse(s.docs[d.id]).text ?? t;
      if (t === d.text) continue;
      const o = JSON.parse(s.s); for (const k of ['refs', 'caseLinks', 'restricted', 'xends']) reanchor(o[k] || [], d.id, t, d.text); reanchorMemos(d.id, t, d.text, o.memos); s.s = JSON.stringify(o);
    }
  }
  const K = ['text', 'transcript', 'parties', 'media', 'marks', 'ptypes', 'speakers', ...Object.keys(d).filter(k => ['temps', 'mots', 'douteux'].includes(k))];
  for (const s of [...undoStack, ...redoStack]) if (s.docs?.[d.id]) { const x = JSON.parse(s.docs[d.id]); for (const k of K) x[k] = d[k]; s.docs[d.id] = JSON.stringify(x); }
}

/* ---------- événements du moteur ---------- */
const trAutre = id => String(id).startsWith('voix-');      // séparation des voix seule : suivie par sa propre fenêtre
function trRecu(t) {
  if (!t?.id || trAutre(t.id)) return; const av = TR.taches.get(t.id);
  const { segments, ...x } = t; TR.taches.set(t.id, x);
  if (x.phase === 'transcription' && x.reste > 0 && x.fait > 120) { try { localStorage.setItem('glose:trVit', ((x.total - x.fait) / x.reste).toFixed(2)); } catch { } }      // vitesse réelle, pour la prochaine estimation
  if (x.plage) { if (typeof retRecu === 'function') retRecu(x); return; }
  const d = trDocs().find(y => y.tr.id === t.id);
  if (!d) { if (x.phase === 'fini' && av && av.phase !== 'fini' && !(P && t.id.startsWith(trPrefixe()))) { toast(`« ${x.nom} » est transcrite. Ouvrez son projet pour la lire.`, '', 8000); pretDire('prets'); } return; }
  trMaj(d); if (av && av.phase !== x.phase) { trMajTout(); if (!iaAttend() && iaReady()) iaPumpSoon(); if (x.phase === 'erreur') pretDire('arrets'); else if (x.phase === 'pause' && !pretEncore()) pretOubli(); }
  if (x.phase === 'fini') trFinir(d); else if (x.phase !== 'voix' && x.fait !== av?.fait && (x.fait || x.phase === 'transcription')) trSyncBientot(d);
}
function trEtatRecu(e) {
  const av = TR.etat; TR.etat = { ...e }; if (e.phase === 'telechargement' && av.phase !== 'telechargement') progOubli('trmodele');
  if (e.phase !== av.phase) trPreparer();
  trEnvoyerTout(); trMajTout(); trReglagesMaj(); trAccueil();
}
/* les sources lancées avant l'arrivée du modèle partent dès qu'il est là */
async function trEnvoyerTout() { for (const d of trDocs()) if (!d.tr.envoye && trInstalle(d.tr.modele)) await trEnvoyer(d); }
async function trEnvoyer(d) {
  if (d.tr.envoye || TR.envoi === d.id) return; TR.envoi = d.id; const x = d.tr; (TR.connues ||= new Set()).add(x.id);
  try {
    const L = multi(d) ? d.parties : [{ media: d.media, debut: 0 }], sur = L.every((p, k) => !k || p.duree != null && L[k - 1].duree);
    const t = await trPont.ajouter({ id: x.id, nom: d.name, parties: L.map(p => ({ chemin: trChemin(p.media), ...(sur ? { debut: p.debut } : {}) })), modele: x.modele, langue: x.langue, voix: x.voix ?? null, reglages: TR_REGLAGES, ...(x.vocabulaire ? { vocabulaire: x.vocabulaire } : {}) });
    x.envoye = true; if (t?.id && !TR.taches.has(t.id)) TR.taches.set(t.id, t); touch();
  } catch (e) { x.envoye = true; TR.taches.set(x.id, { id: x.id, nom: d.name, phase: 'erreur', code: e.code || '', message: trMsg(e), jamais: true }); }
  finally { TR.envoi = null; }
  trMaj(d);
}
async function trLire() { try { const [e, L] = await Promise.all([trPont.etat(), trPont.file()]); TR.etat = { ...e }; TR.taches = new Map((L || []).filter(t => !trAutre(t.id)).map(t => [t.id, t])); TR.lu = true; } catch (e) { console.warn('moteur de transcription', e); } }
async function trOuvrir() {
  TR.orphelines.clear(); TR.sync.clear(); TR.auto.clear(); if (!trPont) return; const projet = P; await trLire(); if (P !== projet) return;
  for (const d of trDocs()) { const t = trTache(d); if (t?.phase === 'fini') trFinir(d, { muet: true }); else if (t?.fait) trSync(d); }
  if (typeof retOuvrir === 'function') retOuvrir(); trEnvoyerTout(); trMajTout();
}
/* source retirée pendant sa transcription : la tâche se met en pause (« Annuler » la rend et la relance), puis disparaît à la fermeture du projet */
const trVeille = debounce(() => {
  if (!P || !trPont || !TR.lu) return; const ici = new Set(trDocs().map(d => d.tr.id));
  for (const t of TR.taches.values()) {
    if (t.plage || !t.id.startsWith(trPrefixe())) continue;
    if (!ici.has(t.id) && TR.connues?.has(t.id) && !TR.orphelines.has(t.id)) { TR.orphelines.add(t.id); if (TR_ACTIF.has(t.phase)) trPont.pause(t.id).catch(() => { }); }
    else if (ici.has(t.id) && TR.orphelines.delete(t.id)) { if (t.phase === 'fini') trFinir(trDocs().find(d => d.tr.id === t.id), { muet: true }); else trPont.reprendre(t.id).catch(() => { }); }
  }
  TR.connues = new Set([...(TR.connues || []), ...ici]);
}, 700);
on('open', () => { TR.connues = new Set(trDocs().map(d => d.tr.id)); trOuvrir(); });
on('change', trVeille);
on('close', async () => { if (!trPont) return; for (const id of TR.orphelines) { await trPont.annuler(id).catch(() => { }); await trOublier(id); } TR.orphelines.clear(); });
function trBrancher() { if (!trPont) return; trPont.onEtat(trEtatRecu); trPont.onTache(trRecu); trLire().then(() => { trAccueil(); trPreparer(true); }); }
addEventListener('online', () => trPreparer(true));
trBrancher();

/* ---------- commandes ---------- */
/* le modèle de ponctuation suit celui de Whisper : le texte arrive ponctué sans rien demander de plus */
const trPonct = () => typeof NATIVE !== 'undefined' && NATIVE?.ponct && ['absent', 'erreur'].includes(PRO.etat.phase) ? 300e6 : 0;
async function trModele(m) { progOubli('trmodele'); localStorage.setItem('glose:trVeut', m); try { await trPont.installer(m); } catch (e) { toast('Le modèle n’a pas pu être téléchargé : ' + trMsg(e), 'err'); } }
async function trArreter(d) {
  const t = trTache(d), n = P.refs.filter(r => r.docId === d.id).length, fait = d.tr.garde ? 0 : t?.fait || (d.temps?.length ? d.temps[d.temps.length - 1][1] : 0);
  const r = d.text ? await askChoice('Arrêter la transcription ?', `« ${d.name} » contient déjà ${pl(words(d.text), 'mot(s)')}${n ? ` et ${pl(n, 'codage(s)')}` : ''}. Si vous gardez le texte, le passage manquant y sera signalé. Si vous retirez la source, ce texte${n ? ' et ces codages disparaissent' : ' disparaît'} du projet. Votre enregistrement d’origine n’est pas touché.`, ['Garder le texte obtenu', 'Retirer la source'])
    : await askConfirm(TR_FATAL.has(t?.code) ? 'Retirer cette source ?' : 'Arrêter la transcription ?', `« ${d.name} » n’a pas encore de texte : la source sera retirée du projet. Votre enregistrement d’origine n’est pas touché.`, { ok: 'Retirer la source', danger: true }) ? 1 : null;
  if (r == null || !d.tr) return; const id = d.tr.id, projet = P;
  if (d.text && r === 0) {
    if (trPont && t && !d.tr.garde) {
      await trPont.pause(id).catch(() => { }); const total = t.total || fait, manque = total - fait > 5 ? { start: fait, end: total, perte: total - fait, text: `[passage non transcrit : ${dureeMots(total - fait)}]` } : null;
      await trFinir(d, { manque }); return;
    }
    d.transcript = { format: 'json', segments: d.temps?.length || 0, timed: true, fin: fait, relue: false, glose: d.tr.modele }; delete d.tr; trHistorique(d); log(`Transcription arrêtée : « ${d.name} »`); touch(); renderAll();
    if (trPont) { await trPont.annuler(id).catch(() => { }); await trOublier(id); } return;
  }
  if (n) await backup('avant-retrait-source'); if (P !== projet) return;
  const copies = (multi(d) ? d.parties.map(p => p.media) : [d.media]).filter(m => cheminSain(m?.path) && m.path.startsWith(MEDIA_DIR + '/') && m.path.length > MEDIA_DIR.length + 1);
  mediaOublier(d); P.documents = P.documents.filter(x => x !== d); for (const k of ['refs', 'caseLinks', 'restricted']) P[k] = P[k].filter(x => x.docId !== d.id);
  for (const f of P.folders || []) f.docIds = f.docIds.filter(x => x !== d.id);
  if (UI.docId === d.id) UI.docId = null; if (UI.docId2 === d.id) UI.docId2 = null; if (UI.insp?.id === d.id) UI.insp = null;
  log(`Transcription abandonnée : « ${d.name} »`); touch(); renderAll(); toast(`« ${d.name} » a été retirée`);
  if (trPont) { await trPont.annuler(id).catch(() => { }); await trOublier(id); }
  if (!n) for (const m of copies) await NATIVE.remove(trChemin(m)).catch(() => { });                 // copie faite par Glose, pas l'original
}
async function trRefaire(d) { d.tr = { ...d.tr, id: trPrefixe() + uid(), envoye: false, ...(d.text ? { garde: true } : {}) }; touch(); if (trInstalle(d.tr.modele)) await trEnvoyer(d); trMaj(d); }
document.addEventListener('click', async e => {
  const b = e.target.closest('[data-tr]'); if (!b || !P) return; const d = docById(b.closest('.trpied')?.dataset.doc), a = b.dataset.tr; if (!d?.tr) return;
  if (a === 'arreter') { trArreter(d); return; }
  b.disabled = true;
  try {
    if (a === 'pause') await trPont.pause(d.tr.id);
    else if (a === 'reprendre') { if (trTache(d)?.jamais) { d.tr.envoye = false; TR.taches.delete(d.tr.id); await trEnvoyer(d); } else await trPont.reprendre(d.tr.id); }
    else if (a === 'modele') { const t = trTache(d); if (t?.code === 'modele-absent') { TR.taches.delete(d.tr.id); await trPont.oublier(d.tr.id).catch(() => { }); d.tr.envoye = false; } trModele(d.tr.modele); }
    else if (a === 'modele-stop') await trArret();
    else if (a === 'refaire') await trRefaire(d);
  } catch (err) { toast(trMsg(err), 'err'); }
  finally { b.disabled = false; trMaj(d); }
});

/* ---------- choisir les enregistrements ---------- */
const trEstSon = n => AUDIO_EXT.includes(n.split('.').pop().toLowerCase());
const trSansExt = n => n.replace(/\.[^.\/]+$/, '');
/* enregistrements du dossier du projet qui n'ont ni source, ni transcription de même nom */
async function trScan(dir = FS.dir, prefix = '', out = null) {
  const racine = !out; out ||= { sons: [], textes: new Set() };
  for await (const [name, h] of dir.entries()) {
    if (name.startsWith('.') || name === BACKUP_DIR || name === MEDIA_DIR || name === 'node_modules') continue;
    if (h.kind === 'directory') { if (prefix.split('/').length < 6) await trScan(h, prefix + name + '/', out); }
    else if (trEstSon(name)) out.sons.push({ nom: name, path: prefix + name });
    else if (SUPPORTED.includes(name.split('.').pop().toLowerCase())) out.textes.add(norm(trSansExt(prefix + name)));
  }
  if (!racine) return out;
  const pris = new Set(P.documents.flatMap(d => [d.media?.path, ...(d.parties || []).map(p => p.media?.path)]).filter(Boolean));
  return out.sons.filter(s => !pris.has(s.path) && !out.textes.has(norm(trSansExt(s.path)))).sort((a, b) => collator.compare(a.path, b.path));
}
async function trDuree(x) {
  if (x.path) return dureeMedia({ id: 'tmp' + uid(), media: { path: x.path } });
  const u = URL.createObjectURL(x.file);
  try { return await new Promise(res => { const a = document.createElement('audio'), fin = v => { clearTimeout(t); a.removeAttribute('src'); res(v); }, t = setTimeout(() => fin(null), 8000); a.preload = 'metadata'; a.onloadedmetadata = () => fin(isFinite(a.duration) ? a.duration : null); a.onerror = () => fin(null); a.src = u; }); }
  finally { URL.revokeObjectURL(u); }
}
/* items : [{ nom, path }] (dossier du projet) ou [{ nom, file }] (choisis ou glissés) */
/* Mesuré sur 34 enregistrements français : à deux ou trois, le nombre se devine bien ; à quatre ou plus, le résultat reste fragile, autant le dire avant. */
const trAideVoix = v => v === 'auto' ? 'Glose trouve le nombre seul. Indiquez-le si vous êtes quatre ou plus, ou si quelqu’un parle très peu.' : +v >= 4 ? 'À quatre ou plus, surtout quand on se coupe la parole, une bonne partie des tours sera à corriger.' : +v > 1 ? 'Glose cherchera exactement ce nombre de voix.' : 'Une seule voix : le texte ne sera pas partagé en tours de parole.';
function trDialogue(items) {
  if (FS.mode === 'demo') { toast('Le projet d’exemple ne permet pas de transcrire : créez votre propre projet'); return; }
  if (!trDispo()) { toast(trPont ? TR.etat.message || 'La transcription n’est pas disponible sur ' + THIS_PC : 'La transcription demande la version complète la plus récente de Glose', 'err'); return; }
  if (!items.length) return;
  const vues = groupesSuite(items.map(x => x.path || x.nom)), dans = new Set(vues.flat());
  const pret = m => trInstalle(m), M = TR.etat.modeles || {}, choix = ['large', 'turbo'].filter(m => M[m]);
  const S = { G: items.map((x, i) => dans.has(i) ? vues.find(g => g[0] === i) : [i]).filter(Boolean).map(g => [...g]), langue: 'fr', voix: TR.etat.voix || TR.etat.voixPrevue ? 'auto' : null, modele: TR.etat.modele || (!pret('large') && !pret('turbo') && trConseil()?.modele) || (pret('large') || !pret('turbo') ? 'large' : 'turbo') };
  if (!choix.includes(S.modele)) S.modele = choix[0] || 'large';
  const nom = g => g.length > 1 ? nomEntretien(trSansExt(items[g[0]].nom)) : trSansExt(items[g[0]].nom), tot = g => g.every(i => items[i].duree) ? g.reduce((s, i) => s + items[i].duree, 0) : null;
  const seg = (id, L, v) => `<div class="seg trseg" id="${id}" role="radiogroup">${L.map(([k, l]) => `<button type="button" role="radio" data-v="${k}" aria-checked="${k === String(v)}" class="${k === String(v) ? 'on' : ''}">${l}</button>`).join('')}</div>`;
  // une seule vraie question, le nombre de personnes ; la langue et le modèle ont une bonne réponse d'office, à changer au besoin
  openModal('Transcrire sur ' + THIS_PC, `
    <p class="trintro">Rien n’est envoyé, et vous pouvez continuer à travailler.</p>
    <div class="trl" id="trl"></div><p class="muted small" id="trg" hidden>Glissez un fichier sur un autre pour les réunir en un seul entretien.</p>
    ${TR.etat.voix || TR.etat.voixPrevue ? `<div class="trf trq"><span>Combien de personnes parlent ?</span>${seg('trVx', [['1', '1'], ['2', '2'], ['3', '3'], ['4', '4'], ['5', '5'], ['auto', 'Je ne sais pas']], 'auto')}<small class="muted trnb" id="trVa" aria-live="polite">${trAideVoix('auto')}</small></div>` : ''}
    <label class="trf trq"><span>Noms propres <em class="muted">facultatif</em></span><input id="trVo" maxlength="400" value="${esc(nomVocab())}" placeholder="Noms de lieux, de personnes, sigles…" spellcheck="false"></label>
    <details class="trplus"><summary aria-label="Langue et modèle"><b id="trRes"></b>${SVG('<path d="m7 10 5 5 5-5"/>')}</summary>
      <div class="trf"><span>Langue parlée</span><div class="trlg">${seg('trLg', [['fr', 'Français'], ['autre', 'Autre…']], 'fr')}<select id="trLs" aria-label="Autre langue" hidden>${optList(TR_LANGUES, 'en')}</select></div></div>
      ${choix.length > 1 && !choix.some(pret) ? `<div class="trf"><span>Modèle</span>${seg('trMd', [['large', `Précis · ${trMo(M.large.octets)}`], ['turbo', `Rapide · ${trMo(M.turbo.octets)}`]], S.modele)}${trConseil() ? `<small class="muted trnb" id="trCs">Conseillé pour ${THIS_PC} : ${trConseil().modele === 'turbo' ? 'rapide' : 'précis'}. ${esc(trConseil().raison || '')}</small>` : ''}</div>` : ''}
    </details>
    <p class="small" id="trBr" aria-live="polite" hidden></p>
    <div class="trfin"><div><b id="trEst"></b><p class="muted small" id="trd"></p></div><div class="btnrow trok"><button class="btn ghost" data-mclose>Annuler</button><button class="btn primary" id="trGo"></button></div></div>`, m => {
    $('.mbox', m).classList.add('trbox');
    const bas = () => {
      const n = S.G.length, T = S.G.map(tot), v = +localStorage.getItem('glose:trVit'), s = T.every(Boolean) ? T.reduce((a, b) => a + b, 0) : null;
      const faut = !pret(S.modele);
      $('#trRes', m).textContent = [S.langue === 'fr' ? 'Français' : $('#trLs', m).selectedOptions[0]?.textContent, S.modele === 'turbo' ? 'modèle rapide' : 'modèle précis'].filter(Boolean).join(', ');
      $('#trEst', m).textContent = v > 0 && s ? trReste(s / v).replace(/^./, c => c.toUpperCase()) + (n > 1 ? ' pour l’ensemble' : '') : '';
      $('#trd', m).textContent = (faut ? `Le modèle (${trMo((M[S.modele]?.octets || 0) + trPonct())}${trPonct() ? ' avec la ponctuation' : ''}) se télécharge d’abord, une seule fois. ` : trPonct() ? `La ponctuation (${trMo(trPonct())}) se télécharge en même temps, une seule fois. ` : '') + 'Si vous fermez Glose, la transcription reprend à la prochaine ouverture.';
      const long = trSurBatterie && T.reduce((a, b) => a + (b || 0), 0) >= 1200, c = $('#trBr', m); c.hidden = !long; c.textContent = long ? `${THIS_PC === 'ce Mac' ? 'Votre Mac' : 'Votre ordinateur'} est sur batterie. Mieux vaut le brancher et le laisser ouvert jusqu’à la fin.` : '';
      const b = $('#trGo', m); if (!m._tr) { b.textContent = !n ? 'Transcrire' : (faut ? 'Télécharger et transcrire ' : 'Transcrire ') + (n > 1 ? `${n} entretiens` : 'l’entretien'); b.disabled = !n; }
    };
    const dessine = foc => {
      $('#trl', m).innerHTML = S.G.map((g, gi) => { const t = tot(g); return `<section class="trg${g.length > 1 ? '' : ' seul'}" data-g="${gi}"><div class="trgh"><b>${esc(nom(g))}</b>${g.length > 1 ? `<span class="muted">${g.length} parties, mises bout à bout</span>` : ''}<span class="trga">${g.length > 1 ? `<button class="btn sm" data-tg="separer">Séparer</button>` : gi ? `<button class="btn sm" data-tg="reunir" title="Même entretien que « ${esc(nom(S.G[gi - 1]))} »">Réunir au précédent</button>` : ''}</span><span class="trdu">${t ? fmtDur(t) : ''}</span></div>${g.length > 1 && t ? `<div class="trpts" aria-hidden="true">${g.map(i => `<i style="flex-grow:${Math.max(1, Math.round(items[i].duree))}"></i>`).join('')}</div>` : ''}
        ${g.map((i, k) => `<div class="trfi${g.length < 2 && nom(g) === trSansExt(items[i].nom) ? ' meme' : ''}" draggable="true" data-f="${i}"><span class="ico-son">${ICO.ecoute}</span><span class="trfn" title="${esc(items[i].path || items[i].nom)}">${esc(items[i].nom)}</span>${g.length > 1 && k ? `<button class="icon" data-tg="monter" title="Placer avant" aria-label="Placer ${esc(items[i].nom)} avant">${SVG('<path d="M12 18.5v-13M6.5 11L12 5.5l5.5 5.5"/>')}</button>` : ''}<button class="icon" data-tg="oter" title="Ne pas transcrire ce fichier" aria-label="Ne pas transcrire ${esc(items[i].nom)}">${ICO.close}</button><span class="trkd">${items[i].duree === null ? 'durée inconnue' : g.length > 1 && items[i].duree ? fmtDur(items[i].duree) : ''}</span></div>`).join('')}</section>`; }).join('') || '<p class="muted">Aucun enregistrement choisi.</p>';
      $('#trg', m).hidden = items.length < 2; bas(); if (foc) ($(foc, m) || $('#trl button', m) || $('#trGo', m)).focus({ preventScroll: true });
    };
    dessine(); items.forEach(x => trDuree(x).then(v => { x.duree = v; if (m.contains($('#trl', m)) && !m._tr) dessine(); }));
    const box = $('#trl', m); let pris = null;
    const oter = i => { S.G = S.G.map(g => g.filter(x => x !== i)).filter(g => g.length); };
    box.onclick = e => {
      const b = e.target.closest('[data-tg]'); if (!b || m._tr) return; const gi = +b.closest('[data-g]').dataset.g, g = S.G[gi], a = b.dataset.tg, i = +b.closest('[data-f]')?.dataset.f;
      if (a === 'separer') S.G.splice(gi, 1, ...g.map(x => [x])); else if (a === 'reunir') { S.G[gi - 1].push(...g); S.G.splice(gi, 1); }
      else if (a === 'monter') { const k = g.indexOf(i); [g[k - 1], g[k]] = [g[k], g[k - 1]]; } else if (a === 'oter') oter(i);
      dessine(a === 'reunir' ? `[data-g="${gi - 1}"] [data-tg]` : `[data-g="${gi}"] [data-tg]`);
    };
    const sur = x => $$('.on', box).forEach(y => y !== x && y.classList.remove('on'));
    box.ondragstart = e => { const r = e.target.closest('[data-f]'); if (r && !m._tr) { pris = +r.dataset.f; e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', items[pris].nom); } };
    box.ondragover = e => { const g = pris != null && e.target.closest('.trg'); if (!g) return; e.preventDefault(); const r = e.target.closest('[data-f]'), t = r && S.G[+g.dataset.g].includes(pris) ? r : g; sur(t); t.classList.add('on'); };
    box.ondragend = () => { pris = null; sur(); };
    box.ondrop = e => {
      const z = e.target.closest('.trg'); if (pris == null || !z) return; e.preventDefault(); const g = S.G[+z.dataset.g], r = e.target.closest('[data-f]'), p = pris; pris = null;
      if (g.includes(p)) { const k = r ? g.indexOf(+r.dataset.f) : g.length - 1; g.splice(g.indexOf(p), 1); g.splice(k, 0, p); } else { S.G = S.G.map(x => x === g ? x : x.filter(i => i !== p)).filter(x => x.length); g.push(p); g.sort((a, b) => collator.compare(items[a].nom, items[b].nom)); }
      dessine();
    };
    const choisir = (id, fn) => { const s = $('#' + id, m); if (s) s.onclick = e => { const b = e.target.closest('[data-v]'); if (!b || m._tr) return; $$('button', s).forEach(x => { x.classList.toggle('on', x === b); x.setAttribute('aria-checked', x === b); }); fn(b.dataset.v); bas(); }; };
    choisir('trLg', v => { const s = $('#trLs', m); s.hidden = v === 'fr'; S.langue = v === 'fr' ? 'fr' : s.value; }); $('#trLs', m).onchange = e => { S.langue = e.target.value; bas(); };
    choisir('trVx', v => { S.voix = v === 'auto' ? 'auto' : +v > 1 ? +v : null; $('#trVa', m).textContent = trAideVoix(v); }); choisir('trMd', v => { S.modele = v; });
    $('#trGo', m).onclick = async e => {
      if (m._tr) return; m._tr = true; box.inert = true; S.vocabulaire = $('#trVo', m).value.replace(/\s+/g, ' ').trim();
      const bp = btnProgress(e.currentTarget, 'Préparation…'); try { await trLancer(items, S, nom, bp); } finally { m._tr = false; }
    };
  });
}
async function trLancer(items, S, nom, bp) {
  if (!pretEncore()) pretOubli(); const projet = P, faits = [], N = S.G.flat().length; let n = 0; P.settings.trNoms = S.vocabulaire;
  for (const g of S.G) {
    const d = { id: 'd_' + uid(), name: nom(g), path: null, kind: 'txt', text: '', marks: [], ptypes: {}, memo: '', attrs: { a_type: guessType('entretien', 'txt') }, caseIds: [], privacy: 'normal', pseudonym: '', citekey: '', ...(P.settings.aiNewExclude ? { aiExclude: true } : {}), importedAt: Date.now(), sourceModified: null, speakers: {} };
    try {
      const L = []; let debut = 0;
      for (const i of g) {
        const x = items[i], v = { id: g.length > 1 ? d.id + '~' + uid() : d.id, name: d.name }; bp.set(n / N, x.path || N < 2 ? 'Préparation…' : `Copie… ${n + 1}/${N}`); n++;
        if (x.path) { const ext = x.nom.split('.').pop().toLowerCase(); v.media = { path: x.path, name: x.nom, type: (['mp4', 'mov', 'm4v', 'webm'].includes(ext) ? 'video/' : 'audio/') + ({ m4a: 'mp4', mp3: 'mpeg' }[ext] || ext) }; }
        else await attachMedia(v, x.file);
        if (P !== projet) return; if (x.duree === undefined) x.duree = await trDuree(x);
        L.push({ media: v.media, debut, duree: x.duree ?? null, pos: 0 }); debut = Math.ceil(debut + (x.duree || 0));
      }
      if (P !== projet) return; d.media = L[0].media; if (L.length > 1) d.parties = L;
      d.tr = { id: trPrefixe() + uid(), modele: S.modele, langue: S.langue, voix: S.voix, ...(S.vocabulaire ? { vocabulaire: S.vocabulaire } : {}), envoye: false }; P.documents.push(d); faits.push(d);
      log(`Transcription lancée sur cet ordinateur : « ${d.name} » (${g.map(i => items[i].nom).join(', ')})`);
    } catch (e) { console.error(e); toast(`${d.name} : l’enregistrement n’a pas pu être copié (${trMsg(e)})`, 'err'); }
  }
  bp.set(1); await progFin(); if (P !== projet) return; if (!faits.length) { bp.done(); return; }
  closeModal(); touch(); UI.docId = faits[0].id; UI.view = 'code'; UI.insp = { type: 'doc', id: faits[0].id }; renderAll();
  if (!trInstalle(S.modele) && TR.etat.phase !== 'telechargement') trModele(S.modele); else if (trPonct()) { localStorage.setItem('glose:trVeut', S.modele); trPreparer(); }
  await trEnvoyerTout(); pretAutoriser();
}
/* un lot de fichiers : les sons sans transcription de même nom partent à la transcription, le reste à l'import habituel */
async function trRecevoir(L, importer) {
  const textes = L.filter(f => SUPPORTED.includes(f.name.split('.').pop().toLowerCase())), noms = new Set(textes.map(f => norm(trSansExt(f.name)))), sons = L.filter(f => trEstSon(f.name) && !noms.has(norm(trSansExt(f.name))));
  if (!textes.length && !sons.length) { toast('Glose ne lit pas ce type de fichier', 'err'); return; }
  if (sons.length && !trDispo() && !textes.length) { trDialogue(sons); return; }
  if (textes.length) { if (importer) await importer(textes); else { await importDialog(); const i = $('#ifiles'), dt = new DataTransfer(); textes.forEach(f => dt.items.add(f)); if (i) { i.files = dt.files; await i.onchange({ target: i }); } } }
  if (sons.length && trDispo()) trDialogue(sons.map(f => ({ nom: f.name, file: f })));
}

/* ---------- Réglages › Transcription ---------- */
function trReglages() {
  const E = TR.etat; if (!trPont || ['inconnu', 'indisponible'].includes(E.phase)) return stGroup('Transcription', 'pc', stRow('Transcrire les enregistrements', esc(trPont && E.message || 'Disponible avec la version complète la plus récente de Glose.'), ''));
  const L = { large: ['Modèle précis', 'Whisper large. Le plus fidèle, mais plus lent et plus lourd.'], turbo: ['Modèle rapide', 'Whisper turbo. Deux fois plus léger, un peu moins fidèle.'] }, dl = E.phase === 'telechargement';
  const T = [...TR.taches.values()].filter(t => !t.plage && t.phase !== 'fini');
  return `<div class="sbanner"><div><b>Les entretiens ne quittent pas votre ordinateur.</b><span>Le modèle se télécharge une fois. Ensuite, la transcription se fait ici, même sans connexion.</span></div></div>` +
    stGroup('Modèles', 'pc', Object.entries(L).filter(([k]) => E.modeles?.[k]).map(([k, [t, x]]) => stRow(t, `${x} ${trMo(E.modeles[k].octets)}.${trConseil()?.modele === k ? ` <b>Conseillé pour ${THIS_PC}.</b> ${esc(trConseil().raison || '')}` : ''}`, E.modeles[k].installe ? `<button class="btn sm danger" data-trm="sup:${k}">Supprimer</button>` : `<button class="btn sm" data-trm="ins:${k}"${dl ? ' disabled' : ''}>Télécharger</button>`)).join('') +
      (dl ? `<div class="srow sstate"><div class="stx"><b>Téléchargement</b><span id="trRt">${trMo(E.recu)} sur ${trMo(E.total)}</span></div><div class="sct"><div class="stbar" role="progressbar" aria-label="Téléchargement du modèle" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${E.total ? Math.round(100 * E.recu / E.total) : 0}"><i id="trRb" style="width:${progPc('trmodele', E.total ? E.recu / E.total : 0)}"></i></div><button class="btn sm" data-trm="stop">Arrêter</button></div></div>` : E.phase === 'erreur' ? stRow('Téléchargement interrompu', esc(E.message || ''), '') : '')) +
    (T.length ? stGroup('File d’attente', '', T.map(t => stRow(esc(t.nom || 'Entretien'), esc({ attente: 'En attente', pause: 'En pause', erreur: t.message || 'Arrêtée' }[t.phase] || 'En cours') + (P?.documents.some(d => d.tr?.id === t.id) ? '' : ' · autre projet'), P?.documents.some(d => d.tr?.id === t.id) ? '' : `<button class="btn sm" data-trm="abandon:${esc(t.id)}">Abandonner…</button>`)).join('')) : '') + pretReglages();
}
function trReglagesMaj() {
  const pane = STV.tab === 'transcription' && $('#modal').style.display === 'flex' && $('#modal .stpane'); if (!pane) return; const E = TR.etat;
  if (E.phase === 'telechargement' && $('#trRb', pane)) { $('#trRt', pane).textContent = `${trMo(E.recu)} sur ${trMo(E.total)}`; progBar($('#trRb', pane), E.total ? E.recu / E.total : 0, 'trmodele'); $('#trRb', pane).parentElement.setAttribute('aria-valuenow', E.total ? Math.round(100 * E.recu / E.total) : 0); return; }
  stShow($('#modal'), 'transcription');
}
document.addEventListener('click', async e => {
  const b = e.target.closest('[data-trm]'); if (!b) return; const [a, k] = b.dataset.trm.split(/:(.*)/); b.disabled = true;
  try {
    if (a === 'ins') { trModele(k); return; } if (a === 'stop') { await trArret(); return; }
    if (a === 'sup' && await askConfirm('Supprimer ce modèle de ' + THIS_PC + ' ?', 'Vos transcriptions ne sont pas touchées. Il faudra le télécharger de nouveau pour transcrire avec lui.', { ok: 'Supprimer', danger: true })) { await trPont.supprimer(k); localStorage.removeItem('glose:trVeut'); TR.etat = { ...(await trPont.etat()) }; }
    if (a === 'abandon' && await askConfirm('Abandonner cette transcription ?', 'Elle appartient à un autre projet. Ce qui n’y est pas encore enregistré sera perdu ; l’enregistrement n’est pas touché.', { ok: 'Abandonner', danger: true })) { await trPont.annuler(k); await trOublier(k); }
  } catch (err) { toast(trMsg(err), 'err'); } finally { b.disabled = false; trReglagesMaj(); }
});
