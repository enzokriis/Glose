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
  claude: '<path d="M5 6.5h14a1.5 1.5 0 0 1 1.5 1.5v8a1.5 1.5 0 0 1-1.5 1.5H10l-4.5 3v-3H5A1.5 1.5 0 0 1 3.5 16V8A1.5 1.5 0 0 1 5 6.5z"/><path d="M8 11h8M8 14h5"/>',
  projet: '<path d="M3.5 7.5a2 2 0 0 1 2-2h4l2 2h7a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2z"/>',
};
const ST_TABS = [['general', 'Général'], ['lecture', 'Lecture'], ['codage', 'Codage'], ['ia', 'Assistance locale'], ['claude', 'Claude'], ['projet', 'Projet']];
const stIco = k => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ST_ICO[k]}</svg>`;
const stScope = w => `<span class="stscope ${w}">${w === 'pc' ? 'Sur ' + THIS_PC : 'Dans ce projet'}</span>`;
const stRow = (title, desc, ctl, extra = '') => `<div class="srow${extra}"><div class="stx"><b>${title}</b>${desc ? `<span>${desc}</span>` : ''}</div><div class="sct">${ctl}</div></div>`;
const stSwitch = (id, on, dis) => `<label class="switch acc"><input type="checkbox" id="${id}"${on ? ' checked' : ''}${dis ? ' disabled' : ''}><span></span></label>`;
const stSeg = (id, opts, v) => `<div class="seg stseg" id="${id}" role="radiogroup">${opts.map(([k, l]) => `<button type="button" role="radio" data-v="${k}" aria-checked="${k === String(v)}" class="${k === String(v) ? 'on' : ''}">${l}</button>`).join('')}</div>`;
const stGroup = (title, scope, rows) => `<section class="sgroup"><div class="sgh"><h3>${title}</h3>${scope ? stScope(scope) : ''}</div><div class="scard">${rows}</div></section>`;

function stPane(k) {
  const s = P ? P.settings : prefs(); const pr = prefs(); const th = localStorage.getItem('glose:theme') || 'auto';
  const val = (key, def) => (P ? P.settings[key] : pr[key]) ?? def;
  switch (k) {
    case 'general': return stGroup('Apparence', 'pc',
      stRow('Thème', 'Automatique : suit le réglage de ' + (NATIVE?.platform === 'win32' ? 'Windows' : 'macOS') + '.', stSeg('stTheme', [['auto', 'Automatique'], ['light', 'Clair'], ['dark', 'Sombre']], th)) +
      stRow('Animations', 'Les transitions et le reflet d’un passage qui vient d’être codé.', stSeg('stAnim', [['auto', 'Comme le système'], ['on', 'Oui'], ['off', 'Non']], pr.anim || 'auto'))) +
      (NATIVE ? stGroup('Mises à jour', 'pc',
        stRow('Vérifier chaque jour', 'Glose demande seulement à GitHub le numéro de la dernière version ; rien d’autre n’est envoyé.', stSwitch('stUpd', pr.updates !== false)) +
        stRow('Version installée', `Glose ${APP_VERSION}`, `<button class="btn sm" id="stUpdNow">Rechercher maintenant</button>`)) : '');
    case 'lecture': return stGroup('Texte des sources', 'pc',
      stRow('Taille du texte', '', `<div class="srange"><input type="range" id="stSize" min="13" max="22" step="0.5" value="${val('readSize', 16.5)}"><output id="stSizeV">${String(val('readSize', 16.5)).replace('.', ',')}</output></div>`) +
      stRow('Largeur de lecture', 'Une ligne de 60 à 80 signes se lit le plus confortablement.', `<div class="srange"><input type="range" id="stWidth" min="560" max="1200" step="20" value="${val('readWidth', 860)}"><output id="stWidthV">${val('readWidth', 860)}</output></div>`) +
      stRow('Texte justifié', 'Avec césure, comme dans un livre.', stSwitch('stJust', !!val('justify', true))) +
      `<div class="sprev" id="stPrev" style="font-size:${val('readSize', 16.5)}px;max-width:${Math.min(val('readWidth', 860), 560)}px;text-align:${val('justify', true) ? 'justify' : 'left'}">Le rappel à l’ordre relève du président de séance, il est décidé dans l’instant. Nous intervenons en amont : nous rappelons les articles du règlement applicables.</div>`) +
      stGroup('Marge', 'pc', stRow('Passages codés', 'Des bandes de couleur, discrètes, ou le nom des codes en toutes lettres.', stSeg('stMargin', [['stripes', 'Bandes'], ['labels', 'Étiquettes']], val('margin', 'stripes'))));
    case 'codage': return stGroup('Sélection', 'pc',
      stRow('Ajuster au mot entier', 'Une sélection commencée au milieu d’un mot s’étend au mot entier. Maintenir Alt pour s’en dispenser.', stSwitch('stSnap', val('snapWords', true) !== false))) +
      (P ? stGroup('Sources', 'projet',
        stRow('Tours de parole', 'Reconnaître « Nom : » en début de paragraphe comme un locuteur.', stSwitch('stSpk', s.speakers !== false)) +
        stRow('Reconnaissance de texte (OCR)', 'Langue des documents scannés.', `<select id="stOcr">${optList([['fra', 'Français'], ['eng', 'Anglais'], ['fra+eng', 'Français et anglais']], s.ocrLang || 'fra')}</select>`) +
        stRow('Attributs des sources', 'Type, date, fonction… : ce qui décrit chaque source.', `<button class="btn sm" data-stgo="attrs">Gérer…</button>`)) : '');
    case 'ia': return iaSettingsPane();
    case 'claude': return P ? stGroup('Claude', 'projet',
        stRow('Claude peut lire ce projet', 'Avec Claude Desktop. Désactivé, Claude n’a accès à rien.', stSwitch('stAiOn', !!s.ai, !NATIVE)) +
        stRow('Confidentialité', 'Sources partagées, pseudonymisation, mémos, cas.', `<button class="btn sm" data-stgo="aiset">Régler…</button>`) +
        stRow('Ce que Claude peut lire', 'Aperçu exact de ce qui lui est transmis.', `<button class="btn sm" data-stgo="aiprev">Voir…</button>`)) +
      (NATIVE ? stGroup('Extension', 'pc', stRow('Glose pour Claude Desktop', 'À installer une fois dans Claude Desktop.', `<button class="btn sm" data-stgo="aiinst">Installer…</button>`)) : '') : '';
    case 'projet': return P ? stGroup('Enregistrement', 'projet',
        stRow('Copies de sauvegarde', 'Une copie datée du projet, rangée dans « ' + esc(BACKUP_DIR) + ' ».', `<select id="stBk">${optList([[5, 'Toutes les 5 min'], [15, 'Toutes les 15 min'], [30, 'Toutes les 30 min'], [60, 'Toutes les heures']], s.backupMin)}</select>`) +
        stRow('Sauvegardes', 'Les consulter, en restaurer une.', `<button class="btn sm" data-stgo="backups">Ouvrir…</button>`)) +
      (FS.dir?.native ? stGroup('Dossier du projet', '', stRow(esc(P.name), `<span class="stpath">${esc(FS.dir.path)}</span>`, `<button class="btn sm" data-stgo="reveal">Afficher</button>`)) : '') : '';
  }
  return '';
}
function iaSettingsPane() {
  const e = IA.etat || {}; const busy = e.phase === 'telechargement';
  const pct = busy && e.total ? Math.round(100 * e.recu / e.total) : (iaReady() && P ? Math.round(100 * (iaCounts(), IA.done) / Math.max(1, IA.todo)) : 0);
  return `<div class="sbanner">${SPARK.replace('class="spark"', 'class="spark big"')}<div><b>Une assistance qui reste sur votre ordinateur.</b><span>Un modèle de langue propose le code qui correspond à un passage, retrouve les passages semblables et cherche par le sens. Aucun texte n’est envoyé, à personne ; rien n’est codé sans vous.</span></div></div>` +
    stGroup('Assistance', 'pc',
      stRow('Assistance locale', iaAvail() ? `Les modèles se téléchargent une fois : environ ${e.memoire || e.forcee ? '3 Go' : '470 Mo'} sur cet ordinateur.` : 'Disponible dans l’application pour Mac et Windows.', stSwitch('stIa', iaOn(), !iaAvail())) +
      `<div class="srow sstate${iaOn() ? '' : ' off'}"><div class="stx"><b>État</b><span id="stIaState">${esc(iaStatusText())}</span></div><div class="sct"><div class="stbar"><i id="stIaBar" style="width:${pct}%"></i></div></div></div>` +
      (iaAvail() && iaOn() && e.phase === 'pret' ? `<div class="srow"><div class="stx"><b>Noms de nouveaux codes</b><span id="stRedTxt">${iaRedText()}</span></div><div class="sct">${e.memoire ? '' : stSwitch('stIaRed', !!e.forcee, e.redPhase === 'telechargement')}</div></div>` : '') +
      stRow('Points dans la marge', 'Signaler d’un point les paragraphes non codés qui ressemblent nettement à un code.', stSwitch('stIaM', iaMarges(), !iaOn()))) +
    stGroup('Ce que l’assistance garde', '', stRow('Analyse de chaque projet', 'Des nombres, pas du texte, rangés dans le dossier du projet (sous-dossier caché « .glose-ia ») : rien n’est recalculé à la réouverture.', '') +
      (iaAvail() && IA.etat.phase === 'pret' ? stRow('Modèle', 'Libérer la place sur cet ordinateur. L’assistance sera désactivée.', `<button class="btn sm danger" id="stIaDel">Supprimer</button>`) : ''));
}
// la ligne « Noms de nouveaux codes » : d'où viennent les noms, et, si le modèle de rédaction est là, combien de temps il met
function iaRedText() {
  const e = IA.etat || {}; const t = iaNomTimes(); const fs = ms => (ms < 10000 ? (ms / 1000).toFixed(1).replace('.', ',') : Math.round(ms / 1000)) + ' s';
  const timing = t.length ? ` Dernier nom rédigé en ${fs(t[t.length - 1])}${t.length > 1 ? ` (moyenne des ${t.length} derniers : ${fs(t.reduce((a, b) => a + b, 0) / t.length)})` : ''}.` : ' Aucun nom rédigé pour l’instant sur cet ordinateur.';
  if (e.redPhase === 'telechargement') return `Téléchargement du modèle de rédaction : ${iaFmtMo(e.redRecu || 0)} sur ${iaFmtMo(e.redTotal || 0)}… L’assistance reste disponible pendant ce temps.`;
  if (e.redPhase === 'erreur') return `Le modèle de rédaction n’a pas pu être installé (${esc(e.redMessage || 'erreur inconnue')}). Désactivez puis réactivez pour réessayer.`;
  if (e.memoire) return 'Rédigés sur cet ordinateur par un petit modèle de langue, dans le style de votre grille.' + timing;
  if (e.forcee && e.redaction) return 'Rédigés par le modèle de rédaction, installé à votre demande.' + timing + ' S’il est trop lent, désactivez-le : il est supprimé et les noms viennent à nouveau des mots du passage.';
  return `Tirés des mots propres au passage. Cet ordinateur a ${e.ramGo ? e.ramGo + ' Go' : 'moins de 12 Go'} de mémoire : le modèle de rédaction (2,6 Go à télécharger, environ 3 Go de mémoire quand il écrit) risque d’y être lent. Vous pouvez l’essayer ; un nom provisoire s’affiche toujours au bout de 6 secondes.`;
}
iaUpdateStatus = function () {
  const el = $('#stIaState'); if (el) el.textContent = iaStatusText();
  const rt = $('#stRedTxt'); if (rt) rt.innerHTML = iaRedText();
  const rs = $('#stIaRed'); if (rs) { rs.checked = !!IA.etat?.forcee; rs.disabled = IA.etat?.redPhase === 'telechargement'; }
  const bar = $('#stIaBar'); if (bar) { const e = IA.etat || {}; const p = e.phase === 'telechargement' && e.total ? 100 * e.recu / e.total : (iaReady() && P ? 100 * IA.done / Math.max(1, IA.todo) : 0); bar.style.width = Math.round(p) + '%'; }
};

const STV = { tab: null };
function stBind(m, k) {
  const pane = $('.stpane', m);
  const set = (key, v, rerender) => { savePref(key, v); if (P) { P.settings[key] = v; touch(); } if (rerender && P && UI.view === 'code') rerenderViewerKeep(); };
  const seg = (id, fn) => { const g = $('#' + id, pane); if (!g) return; g.onclick = e => { const b = e.target.closest('button[data-v]'); if (!b) return; $$('button', g).forEach(x => { x.classList.toggle('on', x === b); x.setAttribute('aria-checked', x === b); }); fn(b.dataset.v); }; };
  const chk = (id, fn) => { const x = $('#' + id, pane); if (x) x.onchange = () => fn(x.checked, x); };
  const prev = () => { const p = $('#stPrev', pane); if (!p) return; const sz = +$('#stSize', pane).value, w = +$('#stWidth', pane).value; p.style.fontSize = sz + 'px'; p.style.maxWidth = Math.min(w, 560) + 'px'; p.style.textAlign = $('#stJust', pane).checked ? 'justify' : 'left'; };
  seg('stTheme', v => { localStorage.setItem('glose:theme', v); applyTheme(); });
  seg('stAnim', v => { savePref('anim', v); applyMotion(); });
  seg('stMargin', v => set('margin', v, true));
  chk('stUpd', v => savePref('updates', v));
  const un = $('#stUpdNow', pane); if (un) un.onclick = () => checkUpdates(true);
  const sz = $('#stSize', pane); if (sz) sz.oninput = () => { $('#stSizeV', pane).textContent = String(sz.value).replace('.', ','); prev(); set('readSize', +sz.value, true); };
  const wd = $('#stWidth', pane); if (wd) wd.oninput = () => { $('#stWidthV', pane).textContent = wd.value; prev(); set('readWidth', +wd.value, true); };
  chk('stJust', v => { prev(); set('justify', v, true); });
  chk('stSnap', v => set('snapWords', v));
  chk('stSpk', v => { P.settings.speakers = v; touch(); renderAll(); });
  const oc = $('#stOcr', pane); if (oc) oc.onchange = () => { P.settings.ocrLang = oc.value; touch(); };
  const bk = $('#stBk', pane); if (bk) bk.onchange = () => { P.settings.backupMin = +bk.value; touch(); };
  chk('stIa', v => { iaSetPref(v ? 'on' : 'off'); if (v) IA._announce = true; stShow(m, 'ia'); });
  chk('stIaRed', async (v, x) => {
    if (!v && !(await askConfirm('Retirer le modèle de rédaction ?', 'Il est supprimé de cet ordinateur ; les noms de nouveaux codes viendront à nouveau des mots du passage.', { ok: 'Retirer' }))) { x.checked = true; return; }
    IA.etat = { ...IA.etat, forcee: v }; iaUpdateStatus(); NATIVE.ia.redaction(v).then(s => { if (s) IA.etat = s; iaUpdateStatus(); }).catch(() => { });
  });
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
showSettings = function (tab) {
  const tabs = ST_TABS.filter(([k]) => P || !['claude', 'projet'].includes(k));
  let k = typeof tab === 'string' ? tab : (localStorage.getItem('glose:stTab') || 'general'); if (!tabs.some(t => t[0] === k)) k = 'general';
  openModal('Réglages', `<div class="stwrap"><nav class="stnav" role="tablist" aria-label="Rubriques">${tabs.map(([key, l]) => `<button role="tab" data-st="${key}">${stIco(key)}<span>${l}</span></button>`).join('')}</nav><div class="stpane" role="tabpanel"></div></div>`, m => {
    $('.mbox', m).classList.add('settings');
    $$('.stnav button', m).forEach(b => b.onclick = () => stShow(m, b.dataset.st));
    $('.stnav', m).onkeydown = e => { if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return; e.preventDefault(); const bs = $$('.stnav button', m); const i = bs.findIndex(b => b.classList.contains('on')); const n = bs[(i + (e.key === 'ArrowDown' ? 1 : bs.length - 1)) % bs.length]; n.focus(); stShow(m, n.dataset.st); };
    stShow(m, k);
  }, null, true);
};
