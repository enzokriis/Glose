/* Glose — © Enzo Jadot. Logiciel libre sous licence CeCILL v2.1 (voir LICENCE à la racine du dépôt). */
/* =====================================================================
   Glose 3.6 — Réglages : une vraie fenêtre de préférences.
   Rubriques à gauche, réglages regroupés à droite ; chaque réglage dit
   s'il vaut pour cet ordinateur ou pour ce projet.
   ===================================================================== */

const ST_ICO = {
  general: '<circle cx="12" cy="12" r="3.2"/><path d="M12 3.5v2.2M12 18.3v2.2M3.5 12h2.2M18.3 12h2.2M6 6l1.6 1.6M16.4 16.4L18 18M6 18l1.6-1.6M16.4 7.6L18 6"/>',
  lecture: '<path d="M4 5.5h6.5a2 2 0 0 1 2 2V19a2 2 0 0 0-2-2H4z"/><path d="M20 5.5h-6.5a2 2 0 0 0-2 2V19a2 2 0 0 1 2-2H20z"/>',
  codage: '<path d="M5 18.5l1-4L15.5 5a2 2 0 0 1 2.8 0l.7.7a2 2 0 0 1 0 2.8L9.5 18l-4.5.5z"/><path d="M13.5 7l3.5 3.5"/>',
  ia: '<path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z"/><path d="M18.5 15.5l.7 1.8 1.8.7-1.8.7-.7 1.8-.7-1.8-1.8-.7 1.8-.7z"/>',
  transcription: '<path d="M4 10v4M8 7v10M12 4.5v15M16 8v8M20 10.5v3"/>',
  claude: '<path d="M5 6.5h14a1.5 1.5 0 0 1 1.5 1.5v8a1.5 1.5 0 0 1-1.5 1.5H10l-4.5 3v-3H5A1.5 1.5 0 0 1 3.5 16V8A1.5 1.5 0 0 1 5 6.5z"/><path d="M8 11h8M8 14h5"/>',
  projet: '<path d="M3.5 7.5a2 2 0 0 1 2-2h4l2 2h7a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2z"/>',
};
const ST_TABS = [['general', 'Général'], ['lecture', 'Lecture'], ['codage', 'Codage'], ['ia', 'Assistance locale'], ['transcription', 'Transcription'], ['claude', 'Claude'], ['projet', 'Projet']];
const stIco = k => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ST_ICO[k]}</svg>`;
const stScope = w => `<span class="stscope ${w}">${w === 'pc' ? 'Sur ' + THIS_PC : 'Dans ce projet'}</span>`;
// 4.2 : le contrôle de la ligne prend son titre comme nom accessible (lecteurs d'écran), s'il n'en a pas déjà un
const stRow = (title, desc, ctl, extra = '') => `<div class="srow${extra}"><div class="stx"><b>${title}</b>${desc ? `<span>${desc}</span>` : ''}</div><div class="sct">${String(ctl).replace(/<(input|select)\b(?![^>]*aria-label)/, `<$1 aria-label="${String(title).replace(/<[^>]+>/g, '').replace(/"/g, '&quot;')}"`)}</div></div>`;
const stSwitch = (id, on, dis) => `<label class="switch acc"><input type="checkbox" id="${id}"${on ? ' checked' : ''}${dis ? ' disabled' : ''}><span></span></label>`;
const stSeg = (id, opts, v) => `<div class="seg stseg" id="${id}" role="radiogroup">${opts.map(([k, l]) => `<button type="button" role="radio" data-v="${k}" aria-checked="${k === String(v)}" class="${k === String(v) ? 'on' : ''}">${l}</button>`).join('')}</div>`;
const stGroup = (title, scope, rows) => `<section class="sgroup"><div class="sgh"><h3>${title}</h3>${scope ? stScope(scope) : ''}</div><div class="scard">${rows}</div></section>`;

// la présentation de la dernière grande version (celle qui porte un nom) reste à portée, même après des correctifs
function stPresentation() { const v = newsNommee(); return v ? stRow(`Présentation de ${esc(NEWS[v].nom)}`, `Ce que la version ${esc(v)} a apporté.`, '<button class="btn sm" id="stNews">Revoir…</button>') : ''; }
function stPane(k) {
  const s = P ? P.settings : prefs(); const pr = prefs(); const th = localStorage.getItem('glose:theme') || 'auto';
  const val = (key, def) => (P ? P.settings[key] : pr[key]) ?? def;
  switch (k) {
    case 'general': return stGroup('Apparence', 'pc',
      stRow('Thème', 'Automatique : suit le réglage de ' + (NATIVE?.platform === 'win32' ? 'Windows' : 'macOS') + '.', stSeg('stTheme', [['auto', 'Automatique'], ['light', 'Clair'], ['dark', 'Sombre']], th)) +
      stRow('Contraste', 'Textes plus foncés, contours nets, aucune transparence. «\u00a0Comme le système\u00a0» suit ' + (NATIVE?.platform === 'win32' ? 'les thèmes de contraste de Windows.' : '«\u00a0Augmenter le contraste\u00a0» de macOS.'), stSeg('stContrast', [['normal', 'Standard'], ['high', 'Augmenté'], ['auto', 'Comme le système']], pr.contrast || 'normal')) +
      stRow('Animations', 'Les transitions et le reflet d’un passage qui vient d’être codé.', stSeg('stAnim', [['auto', 'Comme le système'], ['on', 'Oui'], ['off', 'Non']], pr.anim || 'auto')) +
      stRow('Petites attentions', 'De rares clins d’œil cachés dans l’interface. Ils ne touchent jamais à vos données.', stSwitch('stEgg', pr.attentions !== false))) +
      (NATIVE ? stGroup('Mises à jour', 'pc',
        stRow('Vérifier chaque jour', 'Glose demande seulement à GitHub le numéro de la dernière version ; rien d’autre n’est envoyé.', stSwitch('stUpd', pr.updates !== false)) +
        (NATIVE.setChannel ? stRow('Recevoir les préversions', 'Essayez les prochaines versions avant leur sortie et signalez ce qui ne va pas. Elles peuvent contenir des défauts : travaillez sur une copie de votre projet, pas sur votre corpus de thèse. Quand la version publiée les rattrape, Glose y revient d’elle-même.', stSwitch('stBeta', false)) : '') +
        stRow('Version installée', `Glose ${esc(NINFO?.version || APP_RELEASE)}${NINFO?.patched ? ` <span class="muted">· correctif installé (application ${esc(NINFO.shellVersion)})</span>` : ''}`, `${NINFO?.patched ? '<button class="btn sm ghost" id="stUpdRevert" title="Retirer le correctif et revenir à la version de l’application">Revenir à l’origine</button>' : ''}<button class="btn sm" id="stUpdNow">Rechercher maintenant</button>`) + stPresentation()) : stPresentation() && stGroup('Mises à jour', 'pc', stPresentation()));
    case 'lecture': return stGroup('Texte des sources', 'pc',
      stRow('Taille du texte', '', `<div class="srange"><input type="range" id="stSize" min="13" max="22" step="0.5" value="${val('readSize', 16.5)}"><output id="stSizeV">${String(val('readSize', 16.5)).replace('.', ',')}</output></div>`) +
      stRow('Largeur de lecture', 'Une ligne de 60 à 80 signes se lit le plus confortablement.', `<div class="srange"><input type="range" id="stWidth" min="560" max="1200" step="20" value="${val('readWidth', 860)}"><output id="stWidthV">${val('readWidth', 860)}</output></div>`) +
      stRow('Texte justifié', 'Avec césure, comme dans un livre.', stSwitch('stJust', !!val('justify', false))) +
      `<div class="sprev" id="stPrev" style="font-size:${val('readSize', 16.5)}px;max-width:${Math.min(val('readWidth', 860), 560)}px;text-align:${val('justify', false) ? 'justify' : 'left'}">Le rappel à l’ordre relève du président de séance, il est décidé dans l’instant. Nous intervenons en amont : nous rappelons les articles du règlement applicables.</div>`) +
      stGroup('Marge', 'pc', stRow('Passages codés', 'Le nom des codes à la hauteur de leur passage, ou des bandes de couleur, plus discrètes. Automatique : les noms quand la fenêtre est assez large.', stSeg('stMargin', [['auto', 'Automatique'], ['labels', 'Étiquettes'], ['stripes', 'Bandes']], ['auto', 'labels'].includes(P?.settings.margin) ? P.settings.margin : 'stripes')));
    case 'codage': return stGroup('Sélection', 'pc',
      stRow('Ajuster au mot entier', 'Une sélection commencée au milieu d’un mot s’étend au mot entier. Maintenir Alt pour s’en dispenser.', stSwitch('stSnap', val('snapWords', true) !== false))) +
      (P ? stGroup('Sources', 'projet',
        stRow('Tours de parole', 'Reconnaître « Nom : » en début de paragraphe comme un locuteur.', stSwitch('stSpk', s.speakers !== false)) +
        stRow('Reconnaissance de texte (OCR)', 'Langue des documents scannés.', `<select id="stOcr">${optList([['fra', 'Français'], ['eng', 'Anglais'], ['fra+eng', 'Français et anglais']], s.ocrLang || 'fra')}</select>`) +
        stRow('Attributs des sources', 'Type, date, fonction… : ce qui décrit chaque source.', `<button class="btn sm" data-stgo="attrs">Gérer…</button>`)) : '');
    case 'ia': return iaSettingsPane();
    case 'transcription': return trReglages();
    case 'claude': return P ? stGroup('Claude', 'projet',
        stRow('Claude peut lire ce projet', 'Avec Claude Desktop. Désactivé, Claude n’a accès à rien.', stSwitch('stAiOn', !!s.ai, !NATIVE)) +
        stRow('Confidentialité', 'Sources partagées, pseudonymisation, mémos, cas.', `<button class="btn sm" data-stgo="aiset">Régler…</button>`) +
        stRow('Ce que Claude peut lire', 'Aperçu exact de ce qui lui est transmis.', `<button class="btn sm" data-stgo="aiprev">Voir…</button>`)) +
      (NATIVE ? stGroup('Extension', 'pc', stRow('Glose pour Claude Desktop', 'À installer une fois dans Claude Desktop.', `<button class="btn sm" data-stgo="aiinst">Installer…</button>`)) : '') : '';
    case 'projet': return P ? stGroup('Enregistrement', 'projet',
        stRow('Copies de sauvegarde', 'Une copie datée du projet, rangée dans « ' + esc(BACKUP_DIR) + ' ».', `<select id="stBk">${optList([[5, 'Toutes les 5 min'], [15, 'Toutes les 15 min'], [30, 'Toutes les 30 min'], [60, 'Toutes les heures']], s.backupMin)}</select>`) +
        stRow('Sauvegardes', 'Les consulter, en restaurer une.', `<button class="btn sm" data-stgo="backups">Ouvrir…</button>`) +
        (copyAvail() ? stRow('Copie hors de ' + THIS_PC, esc(copyStatusText()) + ' Clé USB, disque externe ou dossier ShareDocs (Huma-Num).', `<button class="btn sm" data-stgo="copyout">${copyState().folder ? 'Mettre à jour' : 'Sauvegarder…'}</button>`) +
          stRow('Rappel chaque semaine', 'Un message discret quand la dernière copie date de plus de sept jours.', stSwitch('stCpRem', copyState().remind !== false)) : '')) +
      (FS.dir?.native ? stGroup('Dossier du projet', '', stRow(esc(P.name), `<span class="stpath">${esc(FS.dir.path)}</span>`, `<button class="btn sm" data-stgo="reveal">Afficher</button>`)) : '') : '';
  }
  return '';
}
function iaSettingsPane() {
  const g = iaProg();   // longueur à la courbe commune des barres (finition.js), chiffre vrai pour les lecteurs d'écran
  return `<div class="sbanner">${SPARK.replace('class="spark"', 'class="spark big"')}<div><b>Une assistance qui reste sur votre ordinateur.</b><span>Un modèle de langue met en avant le code qui correspond à un passage, retrouve les passages semblables et les échos d’un entretien à l’autre, et cherche par le sens. Aucun texte n’est envoyé, à personne ; rien n’est codé sans vous.</span></div></div>` +
    stGroup('Assistance', 'pc',
      stRow('Assistance locale', iaAvail() ? 'Le modèle (environ 470 Mo) se télécharge une fois.' : 'Disponible dans l’application pour Mac et Windows.', stSwitch('stIa', iaOn(), !iaAvail())) +
      `<div class="srow sstate${iaOn() ? '' : ' off'}"><div class="stx"><b>État</b><span id="stIaState">${esc(iaStatusText())}</span></div><div class="sct"><div class="stbar" role="progressbar" aria-label="Avancée de l’assistance" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${Math.round(100 * g.f)}"><i id="stIaBar" style="width:${progPc(g.cle, g.f)}"></i></div></div></div>` +
      (iaReady() && P ? `<div class="srow"><div class="stx"><b>Fiabilité sur ce projet</b><span id="stIaRel">${esc(iaReliabilityText())}</span></div><div class="sct"></div></div>` : '') +
      stRow('Propositions dans la marge', 'Signaler d’une bande en pointillés les paragraphes non codés qui ressemblent nettement à un code (plein = codé, pointillé = proposé).', stSwitch('stIaM', iaMarges(), !iaOn()))) +
    stGroup('Ce que l’assistance garde', '', stRow('Analyse de chaque projet', 'Des nombres, pas du texte, rangés dans le dossier du projet (sous-dossier caché « .glose-ia ») : rien n’est recalculé à la réouverture.', '') +
      (iaAvail() && IA.etat.phase === 'pret' ? stRow('Modèle', 'Libérer la place sur cet ordinateur. L’assistance sera désactivée.', `<button class="btn sm danger" id="stIaDel">Supprimer</button>`) : ''));
}

const STV = { tab: null };
function stBind(m, k) {
  const pane = $('.stpane', m);
  const set = (key, v, rerender) => { savePref(key, v); if (P) { P.settings[key] = v; touch(); } if (rerender && P && UI.view === 'code') rerenderViewerKeep(); };
  const seg = (id, fn) => { const g = $('#' + id, pane); if (!g) return; g.onclick = e => { const b = e.target.closest('button[data-v]'); if (!b) return; $$('button', g).forEach(x => { x.classList.toggle('on', x === b); x.setAttribute('aria-checked', x === b); }); fn(b.dataset.v); }; };
  const chk = (id, fn) => { const x = $('#' + id, pane); if (x) x.onchange = () => fn(x.checked, x); };
  const prev = () => { const p = $('#stPrev', pane); if (!p) return; const sz = +$('#stSize', pane).value, w = +$('#stWidth', pane).value; p.style.fontSize = sz + 'px'; p.style.maxWidth = Math.min(w, 560) + 'px'; p.style.textAlign = $('#stJust', pane).checked ? 'justify' : 'left'; };
  seg('stTheme', v => { localStorage.setItem('glose:theme', v); applyTheme(); });
  seg('stAnim', v => { savePref('anim', v); applyMotion(); });
  seg('stContrast', v => { savePref('contrast', v); applyContrast(); });
  chk('stEgg', v => savePref('attentions', v));
  seg('stMargin', v => set('margin', v, true));
  chk('stUpd', v => savePref('updates', v));
  // canal des mises à jour (4.2) : gardé par l'application, hors des préférences de l'interface
  if ($('#stBeta', pane)) { NATIVE.getChannel().then(c => { const x = $('#stBeta', pane); if (x) x.checked = c === 'test'; }).catch(() => { }); chk('stBeta', async v => { await NATIVE.setChannel(v ? 'test' : 'stable'); toast(v ? 'Préversions activées : Glose les proposera à la prochaine vérification (Aide › Rechercher des mises à jour)' : 'Préversions coupées : vous gardez la version installée, et recevrez la prochaine version publiée', '', 7000); }); }
  const nw = $('#stNews', pane); if (nw) nw.onclick = () => { const v = newsNommee(); closeModal(); showNews([v]); };
  const un = $('#stUpdNow', pane); if (un) un.onclick = () => checkUpdates(true);
  const ur = $('#stUpdRevert', pane); if (ur) ur.onclick = async () => { if (!(await askConfirm('Revenir à la version d’origine ?', `Le correctif ${NINFO.version} sera retiré ; Glose redémarre avec la version ${NINFO.shellVersion} de l’application. Votre projet est enregistré et fermé avant.`, { ok: 'Revenir à l’origine' }))) return; closeModal(); if (P) await closeProject(true); await NATIVE.revertPatch(); };
  const sz = $('#stSize', pane); if (sz) sz.oninput = () => { $('#stSizeV', pane).textContent = String(sz.value).replace('.', ','); prev(); set('readSize', +sz.value, true); };
  const wd = $('#stWidth', pane); if (wd) wd.oninput = () => { $('#stWidthV', pane).textContent = wd.value; prev(); set('readWidth', +wd.value, true); };
  chk('stJust', v => { prev(); set('justify', v, true); });
  chk('stSnap', v => set('snapWords', v));
  chk('stSpk', v => { P.settings.speakers = v; touch(); renderAll(); });
  const oc = $('#stOcr', pane); if (oc) oc.onchange = () => { P.settings.ocrLang = oc.value; touch(); };
  chk('stCpRem', v => copySetState({ remind: v }));
  const bk = $('#stBk', pane); if (bk) bk.onchange = () => { P.settings.backupMin = +bk.value; touch(); };
  chk('stIa', v => { iaSetPref(v ? 'on' : 'off'); if (v) IA._announce = true; stShow(m, 'ia'); });
  chk('stIaM', v => { localStorage.setItem('glose:iaMarges', v ? '1' : '0'); iaMarginPaint(); });
  const del = $('#stIaDel', pane); if (del) del.onclick = async () => { if (!(await askConfirm('Supprimer le modèle de cet ordinateur ?', 'L’assistance locale sera désactivée. Les analyses rangées dans vos projets sont conservées ; vous pourrez la réactiver.', { ok: 'Supprimer', danger: true }))) return; iaSetPref('off'); await NATIVE.ia.supprimer(); stShow(m, 'ia'); };
  chk('stAiOn', async (v, x) => { x.checked = !!P.settings.ai; await aiSetEnabled(v); x.checked = !!P.settings.ai; });
  $$('[data-stgo]', pane).forEach(b => b.onclick = () => {
    const g = b.dataset.stgo;
    if (g === 'attrs') { closeModal(); manageAttributes(); }
    else if (g === 'aiset') { closeModal(); aiSettings(); }
    else if (g === 'aiprev') { closeModal(); aiPreview(); }
    else if (g === 'aiinst') aiInstall();
    else if (g === 'backups') { closeModal(); showBackups(); }
    else if (g === 'copyout') { closeModal(); copyOut(); }
    else if (g === 'reveal') NATIVE.showItem(pjoin(FS.dir.path, PROJECT_FILE));
  });
}
function stShow(m, k) {
  STV.tab = k; try { localStorage.setItem('glose:stTab', k); } catch { }
  $$('.stnav button', m).forEach(b => { const on = b.dataset.st === k; b.classList.toggle('on', on); b.setAttribute('aria-selected', on); });
  const t = ST_TABS.find(x => x[0] === k);
  $('.stpane', m).innerHTML = `<h2>${t[1]}</h2>${stPane(k)}`; $('.stpane', m).scrollTop = 0;
  stBind(m, k);
}
