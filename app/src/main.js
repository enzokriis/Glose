/* Glose — © Enzo Jadot. Logiciel libre sous licence CeCILL v2.1 (voir LICENCE à la racine du dépôt). */
/* ===================== Démarrage, projet, événements (v3) ===================== */

const HAS_FS = 'showDirectoryPicker' in window && !window.__GLOSE_NOFS;
if (NATIVE) document.documentElement.classList.add('native', 'plat-' + NATIVE.platform);
/* l'accueil affiché : l'interface vide est masquée derrière (sans sélecteur :has, coûteux sur les longs textes) */
{ const st = document.getElementById('start'); const sync = () => document.documentElement.classList.toggle('starting', st.style.display === 'flex'); new MutationObserver(sync).observe(st, { attributes: true, attributeFilter: ['style'] }); sync(); }
/* un passage codé sélectionné : les autres surlignages s'atténuent */
function syncAct() { document.documentElement.classList.toggle('hasact', !!(UI.activeRef && P?.refs.some(r => r.id === UI.activeRef))); }
/* matière de fenêtre : translucide (macOS, Windows 11) ou opaque (réglage « Réduire la transparence ») */
const setGlass = g => { const r = document.documentElement; r.classList.toggle('vibrant', !!g?.on); r.classList.toggle('opaque', !!g?.reduce); };
if (NATIVE?.glass) { NATIVE.glass().then(setGlass).catch(() => { }); NATIVE.onGlass?.(setGlass); }
else if (window.matchMedia) { const mq = matchMedia('(prefers-reduced-transparency: reduce)'); setGlass({ on: false, reduce: mq.matches }); mq.addEventListener?.('change', () => setGlass({ on: false, reduce: mq.matches })); }
if (MOD !== '⌘') { $$('[title*="⌘"]').forEach(e => e.title = modText(e.title)); $$('kbd').forEach(e => { if (e.textContent.includes('⌘')) e.textContent = modText(e.textContent); }); }

function renderTop() {
  $('#pname').textContent = P ? P.name : '';
  $$('#nav button').forEach(b => b.classList.toggle('on', b.dataset.view === UI.view));
  $('#modeinfo').textContent = FS.mode === 'fs' ? (FS.dir?.name || '') : FS.mode === 'idb' ? 'stocké dans le navigateur' : FS.mode === 'demo' ? 'projet d’exemple' : '';
  $('#modeinfo').title = FS.dir?.path || '';
  document.body.classList.toggle('demo', FS.mode === 'demo');
  renderNavBtns(); aiRender();
}
function renderCenter() {
  ({ code: renderViewer, search: renderSearch, ana: renderAnalyses, cases: renderCases, method: renderMethod, export: renderExport }[UI.view] || renderViewer)();
}
function renderAll() { if (!P) return; renderTop(); applyInspVisibility(); renderLeft(); renderCenter(); renderInspector(); }
function setView(v) { if (UI.view === v) return; navPush(); UI.view = v; if (v === 'code' && UI.docId && !UI.insp) UI.insp = { type: 'doc', id: UI.docId }; renderAll(); viewIn(); }
/* changer de vue : la page centrale apparaît en fondu court */
function viewIn() { const c = $('#center'); if (!c || !motionOK()) return; c.classList.remove('vin'); void c.offsetWidth; c.classList.add('vin'); clearTimeout(c._vin); c._vin = setTimeout(() => c.classList.remove('vin'), 400); }

/* ---------- écran d'accueil ---------- */
/* vignette d'un projet récent : une page et, en marge, les couleurs de ses codes */
function recentThumb(r) {
  const lines = [17, 15, 17, 12, 16].map((w, k) => `<i style="top:${7 + k * 6}px;width:${w}px"></i>`).join('');
  const bars = (r.cols || []).slice(0, 3).map((c, k) => `<b style="background:${c};top:${6 + k * 9}px;height:${[12, 8, 10][k]}px"></b>`).join('');
  return `<span class="rthumb" aria-hidden="true">${lines}${bars}</span>`;
}
async function showStart() {
  noteRecentColors(); P = null; const S = $('#start'); S.style.display = 'flex';
  document.title = 'Glose'; NATIVE?.setTitle('Glose');
  const last = HAS_FS && !NATIVE ? await idbGet('lastDir') : null;
  const local = !HAS_FS ? await idbGet('project') : null;
  let localName = ''; try { localName = local ? JSON.parse(local).name : ''; } catch { }
  const recents = NATIVE ? recentList() : [];
  if (NATIVE) NATIVE.setRecentMenu(recents);
  S.innerHTML = `<div class="sbox">
    <div class="brand-big">Glose<span>.</span></div>
    <p class="tagline">Lisez, codez et comparez vos entretiens, archives et notes. Tout reste sur votre ordinateur.</p>
    ${NATIVE ? `
      ${recents.length ? `<div class="recents"><h4>Récents</h4>${recents.slice(0, 6).map((r, i) => `<button class="recent" data-recent="${i}" title="${esc(r.path)}">${recentThumb(r)}<b>${esc(r.name)}</b><span>${esc(fmtRel(r.t))} · ${esc(String(r.path).replace(/^(\/Users\/|\/home\/)[^/]+/, '~'))}</span><em>${fmtDate(r.t)}</em></button>`).join('')}</div>` : ''}
      <div class="srow"><button class="btn primary big" id="newNative" title="Un projet est un dossier : celui de vos sources, par exemple. Glose y enregistre en continu ${PROJECT_FILE} et des sauvegardes horodatées.">Nouveau projet…</button><button class="btn big" id="openNative">Ouvrir un projet…</button></div>`
    : HAS_FS ? `
      <div class="srow">${last ? `<button class="btn primary big" id="reopen" title="${esc(last.name)}">Rouvrir « ${esc(last.name)} »</button>` : ''}
      <button class="btn ${last ? '' : 'primary'} big" id="openDir">${last ? 'Ouvrir un autre dossier…' : 'Ouvrir ou créer un projet (choisir un dossier)…'}</button></div>
      <p class="muted small" title="${PROJECT_FILE} et ${BACKUP_DIR}/">Choisissez le dossier qui contient (ou contiendra) vos sources. Glose y enregistre tout au fur et à mesure, avec des copies de sécurité datées.</p>`
    : `<div class="warnbox"><b>Mode navigateur.</b> Ce navigateur ne permet pas de travailler dans un dossier (Safari, Firefox). Le projet est conservé dans le navigateur ; téléchargez régulièrement une sauvegarde. L’application Glose (Mac ou Windows) ou Chrome/Edge/Brave/Arc permettent de travailler dans un dossier.</div>
      <div class="srow">${local ? `<button class="btn primary big" id="resume">Reprendre « ${esc(localName || 'le projet')} »</button>` : ''}
      <button class="btn big" id="newLocal">Nouveau projet</button></div>`}
    <div id="trAcc"></div>
    <div class="srow sec"><button class="btn ghost" id="demo">${lu('book-open')}Projet d’exemple</button>
    <label class="btn ghost">${lu('history')}Ouvrir une sauvegarde…<input type="file" id="openJson" accept=".json" hidden></label></div>
    <p class="muted small ver">Glose ${APP_RELEASE} · <a class="lnk" data-act="help">aide</a>${NATIVE ? ' · <a class="lnk" data-act="manual">mode d’emploi</a>' : ''}</p>
  </div>`;
  trAccueil();
  const go = () => { S.style.display = 'none'; renderAll(); if (!localStorage.getItem('glose:toured') && FS.mode !== 'demo') setTimeout(() => startTour(), 400); };
  // ouverture : « Ouverture de … » pendant le chargement ; une erreur est toujours affichée (jamais un clic sans effet)
  const opening = (on, name) => { S.classList.toggle('busy', !!on); const b = $('.sbox', S); if (b) b.setAttribute('aria-busy', on ? 'true' : 'false'); if (on) toast(`Ouverture de « ${name} »…`, '', 60000); else { const t = $('#toast'); if (t && /^Ouverture de/.test(t.textContent)) t.className = ''; } };
  const openNative = async dir => {
    if (S.classList.contains('busy')) return;
    opening(true, dir.name);
    try { const ok = await openProject(dir); opening(false); if (ok) go(); }
    catch (e) { opening(false); console.error('ouverture du projet', e); openFailed(dir, e); }
  };
  $$('[data-recent]').forEach(b => b.onclick = async () => {
    const r = recents[+b.dataset.recent]; let st = null;
    try { st = await NATIVE.stat(r.path); } catch (e) { console.error(e); }
    if (!st) { toast(`Dossier introuvable : ${r.path}`, 'err', 6000); localStorage.setItem('glose:recent', JSON.stringify(recents.filter(x => x !== r))); return showStart(); }
    openNative(new NDir(r.path));
  });
  if ($('#newNative')) $('#newNative').onclick = async () => { try { const d = await showDirectoryPicker(); openNative(d); } catch (e) { if (e.name !== 'AbortError') toast(e.message, 'err'); } };
  if ($('#openNative')) $('#openNative').onclick = $('#newNative').onclick;
  if ($('#reopen')) $('#reopen').onclick = async () => {
    try { if ((await last.requestPermission({ mode: 'readwrite' })) !== 'granted') return toast('Accès au dossier refusé'); if (await openProject(last)) go(); }
    catch (e) { toast('Impossible de rouvrir : ' + e.message, 'err'); }
  };
  if ($('#openDir')) $('#openDir').onclick = async () => {
    try { const d = await showDirectoryPicker({ mode: 'readwrite', id: 'glose' }); if (await openProject(d)) go(); }
    catch (e) { if (e.name !== 'AbortError') toast(e.message, 'err'); }
  };
  if ($('#resume')) $('#resume').onclick = async () => { const o = migrate(JSON.parse(local)); if (!(await lockOrWarn(o))) return; P = o; FS.mode = 'idb'; afterOpen(); go(); };
  if ($('#newLocal')) $('#newLocal').onclick = async () => {
    if (local && !(await askConfirm('Remplacer le projet du navigateur ?', `Le projet « ${localName} » est déjà stocké dans ce navigateur. Téléchargez-en d’abord une sauvegarde si besoin.`, { ok: 'Remplacer', danger: true }))) return;
    newProjectDialog('Mon projet', async p => { P = p; FS.mode = 'idb'; await lockOrWarn(P); FS.creation = true; try { afterOpen(); await save(true); go(); await importDialog(); } finally { FS.creation = false; } });
  };
  $('#demo').onclick = () => { FS.mode = 'demo'; FS.dir = null; P = buildDemo(); afterOpen(); UI.docId = P.documents[0].id; UI.insp = { type: 'doc', id: UI.docId }; go(); toast('Projet d’exemple : explorez librement, rien n’est enregistré', '', 5000); };
  $('#openJson').onchange = async e => {
    const f = e.target.files[0]; if (!f) return;
    try {
      const o = JSON.parse(await f.text()); if (o.app !== 'glose') throw new Error('ce fichier n’est pas un projet Glose');
      migrate(o);
      if (HAS_FS) {
        toast('Choisissez maintenant le dossier où travailler sur ce projet', '', 5000);
        const d = await showDirectoryPicker({ mode: 'readwrite', id: 'glose' });
        let exists = false; try { await d.getFileHandle(PROJECT_FILE); exists = true; } catch { }
        if (exists && !(await askConfirm('Remplacer le projet de ce dossier ?', 'Ce dossier contient déjà un projet Glose : il sera mis de côté dans les sauvegardes et remplacé par la sauvegarde choisie.', { ok: 'Remplacer', danger: true }))) return;
        FS.dir = d; FS.mode = 'fs'; rememberDir(d);
        if (exists) { const cur = await (await d.getFileHandle(PROJECT_FILE)).getFile(); P = o; await backup('remplace-par-restauration', await cur.text()); }
        await holdFolderLock(d);
      } else FS.mode = 'idb';
      if (!(await lockOrWarn(o))) return;
      P = o; log(`Projet restauré depuis la sauvegarde « ${f.name} »`); afterOpen(); await save(true); await checkSourceChanges(); go();
    } catch (err) { if (err.name !== 'AbortError') toast('Sauvegarde illisible : ' + err.message, 'err'); }
  };
}
function rememberDir(d) { if (d.native) rememberRecent(d); else idbSet('lastDir', d).catch(() => { }); }
function newProjectDialog(defName, cb, onCancel) {
  let done = false;
  openModal('Nouveau projet', `<label class="row">Nom du projet <input id="npName" value="${esc(defName)}"></label>
    <h4>Modèle d’attributs des sources</h4>
    <div class="tpls">${Object.entries(TEMPLATES).map(([k, t]) => `<label class="tpl"><input type="radio" name="tpl" value="${k}"${k === 'mixte' ? ' checked' : ''}><b>${esc(t.label)}</b><span class="muted small">${t.attrs.map(a => a[0]).join(', ')}</span></label>`).join('')}</div>
    <p class="muted small">Tout reste modifiable ensuite (bouton « gérer… » des attributs).</p>
    <div class="btnrow"><button class="btn primary" id="npGo">Créer le projet</button></div>`, m => {
    $('#npName', m).focus(); $('#npName', m).select();
    $('#npGo', m).onclick = () => { done = true; const k = $('input[name=tpl]:checked', m).value; const p = newProject($('#npName', m).value.trim() || defName, k); log(`Projet créé (modèle « ${TEMPLATES[k].label} »)`); closeModal(); cb(p); };
  }, () => { if (!done && onCancel) onCancel(); });
}
async function lockOrWarn(o) {
  if (await acquireLock(o.id)) return true;
  return askConfirm('Projet déjà ouvert', 'Ce projet semble déjà ouvert dans une autre fenêtre. Travailler dans deux fenêtres en même temps ferait perdre des modifications. Fermez l’autre fenêtre puis réessayez.', { ok: 'Ouvrir quand même (déconseillé)', danger: true });
}
/* une ouverture qui échoue : le dire clairement, avec la cause et une issue (sauvegardes) */
function openFailed(dir, e) {
  const msg = String(e?.message || e || 'erreur inconnue').slice(0, 300);
  askConfirm('Impossible d’ouvrir le projet', `« ${dir?.name || 'Ce projet'} » n’a pas pu être ouvert : ${msg}. Vos fichiers ne sont pas modifiés. Vous pouvez réessayer, ou rouvrir une sauvegarde : Glose en garde dans le dossier « ${BACKUP_DIR} » du projet.`, { ok: 'Voir les sauvegardes', cancel: 'Fermer' })
    .then(go => { if (go && dir) { FS.dir = dir; FS.mode = 'fs'; showBackups(true); } });
}
async function openProject(dir) {
  if (P && FS.mode !== 'demo') await closeProject(true);
  if (!(await checkFolderLock(dir))) return false;
  const ok = await loadDir(dir);
  if (ok) { await holdFolderLock(dir); rememberDir(dir); noteRecentColors(); NATIVE?.setRecentMenu(recentList()); }
  return ok;
}
async function loadDir(dir) {
  let text = null, o = null;
  try { const fh = await dir.getFileHandle(PROJECT_FILE); const f = await fh.getFile(); text = await f.text(); if (!text.trim()) { const e = new Error('vide'); e.name = 'NotFoundError'; throw e; } o = JSON.parse(text); SAVE.fileMod = f.lastModified; }
  catch (e) {
    if (e.name === 'NotFoundError') {
      FS.dir = dir; FS.mode = 'fs';
      return new Promise(res => newProjectDialog(dir.name, async p => { P = p; P.lastApp = APP_VERSION; if (!(await lockOrWarn(P))) return res(false); FS.creation = true; try { afterOpen(); SAVE.fileMod = 0; await save(true); await backup('creation'); res(true); await importDialog(); } finally { FS.creation = false; } }, () => res(false)));
    }
    if (e instanceof SyntaxError) {
      toast('Le fichier du projet est illisible (endommagé). Restaurez une sauvegarde : Glose en garde dans « ' + BACKUP_DIR + ' ».', 'err', 12000);
      FS.dir = dir; FS.mode = 'fs'; showBackups(true); return false;
    }
    throw e;
  }
  try { migrate(o); } catch (e) { if (e.name === 'VersionError') { askConfirm('Version de Glose trop ancienne', 'Impossible d’ouvrir « ' + (o.name || dir.name) + ' » : ' + e.message, { ok: 'Compris', cancel: null }); return false; } throw e; }
  SAVE.repris = null; const sec = await mirChercher(o, dir);
  if (sec) {
    const quand = `« ${o.name} » (${fmtDate(sec.mir.modified)})`, fin = ' La version que vous ne choisissez pas sera conservée dans les sauvegardes.';
    const dit = sec.origine === 'ici' ? `Une version plus récente de ${quand} a été gardée par Glose : la dernière session s’est probablement fermée avant l’enregistrement dans le dossier.`
      : sec.origine === 'deplace' ? `Glose a gardé une version plus récente de ${quand}, qui n’avait pas pu être enregistrée dans « ${pbase(sec.mir.dossier)} ». Ce dossier n’est plus à sa place : reprenez-la si vous l’avez déplacé ou renommé.`
        : `Glose a gardé une version plus récente de ${quand}, sans savoir dans quel dossier. Reprenez-la si la dernière session s’est fermée avant l’enregistrement. Si vous avez travaillé dans une copie de ce projet, elle vient sans doute de là : gardez alors la version du dossier.`;
    // d'où vient cette version ? Sans certitude, le choix proposé d'abord (touche Entrée) est celui qui ne remplace rien, et l'on peut renoncer à ouvrir
    let reprendre;
    if (sec.origine === 'ici') reprendre = await dialog({ title: 'Reprendre la version la plus récente ?', message: dit + fin, ok: 'Reprendre la version récente', cancel: 'Garder celle du dossier' });
    else { const c = await askChoice('Quelle version ouvrir ?', dit + fin, ['Garder celle du dossier', 'Reprendre la version récente']); if (c == null) return false; reprendre = c === 1; }
    FS.dir = dir; FS.mode = 'fs';
    if (reprendre) {
      await backup('avant-reprise', text); o = migrate(JSON.parse(sec.mir.data));
      o.journal.push({ t: Date.now(), kind: 'auto', text: 'Reprise automatique de la version la plus récente gardée par Glose.' });
      if (sec.origine !== 'ici') SAVE.repris = sec.cle;   // effacée une fois le projet enregistré ici
    } else if (await backup('version-ecartee', sec.mir.data) && sec.origine === 'inconnue') await idbDel(sec.cle);   // rangée dans le dossier : la question ne revient pas
  }
  if (!(await lockOrWarn(o))) return false;
  FS.dir = dir; FS.mode = 'fs';
  P = o; afterOpen();
  // première ouverture dans une nouvelle version de Glose (4.2, 4.3…) : l'état d'avant est gardé comme jalon, jamais effacé
  if (verCmp(APP_VERSION, o.lastApp || '0') > 0) {
    await backup('jalon-Avant-Glose-' + APP_VERSION.replace(/\./g, '-'), text);
    log(`Jalon « Avant Glose ${APP_VERSION} » créé : le projet tel qu’il était avant cette version est gardé dans les sauvegardes.`);
    o.lastApp = APP_VERSION;
  }
  await backup(o._recolored ? 'avant-' + o._recolored : o._repare ? 'avant-controle' : 'ouverture', text);
  if (o._recolored) toast(o._recolored === 'glose-4' ? 'Couleurs des codes harmonisées pour Glose 4 ; l’original est gardé dans les sauvegardes.' : 'Palette élargie à 50 teintes : les codes qui partageaient une couleur en ont reçu une propre ; l’original est gardé dans les sauvegardes.', 'ok', 8000);
  await checkSourceChanges();
  if (changedDocs.size) toast(`${pl(changedDocs.size, 'source(s) modifiée(s)')} depuis leur import — point orange dans la liste`, 'err', 6000);
  if (await save(true) && SAVE.repris) { await idbDel(SAVE.repris); await idbDel(mirEcrit(SAVE.repris)); }
  SAVE.repris = null;
  return true;
}
function afterOpen() {
  UI.docId = null; UI.docId2 = null; UI.codeId = null; UI.caseId = null; UI.insp = null; UI.view = 'code'; undoStack = []; redoStack = []; EX.sel = null; A.net = null;
  UI.search.results = []; mediaURLs.clear(); SAVE.lastBackup = Date.now(); HIST.back = []; HIST.fwd = [];
  document.title = P.name + ' — Glose'; NATIVE?.setTitle(P.name + ' — Glose');
  setStatus(FS.mode === 'demo' ? 'Démonstration — rien n’est enregistré' : 'Ouvert', FS.mode === 'demo' ? '' : 'ok');
  emit('open');
}
async function closeProject(silent) {
  if (P && FS.mode !== 'demo') { await save(true); }
  await Promise.all((EVT.close || []).map(fn => Promise.resolve().then(fn).catch(e => console.error('close', e))));
  await releaseFolderLock(); releaseLock(); closePop(); if ($('#modal').style.display === 'flex') closeModal();
  P = null; FS.dir = null; FS.mode = null;
  if (!silent) showStart();
}

/* ---------- import ---------- */
async function importDialog() {
  if (FS.mode === 'demo') { toast('Le projet d’exemple ne permet pas d’importer : créez votre propre projet'); return; }
  let found = [];
  if (FS.mode === 'fs') { try { found = await scanFolder(); } catch (e) { console.warn(e); } }
  const have = new Set(P.documents.flatMap(d => [d.path, ...(d.parties || []).map(p => p.path)]).filter(Boolean));
  const deja = new Set([...have].map(p => p.replace(/\.[^.]+$/, '')));
  const fresh = found.filter(f => !have.has(f.path) && !(/\.json$/i.test(f.path) && deja.has(f.path.slice(0, -5))));
  // entretiens en plusieurs fichiers : groupes proposés d'après les noms, que l'on peut défaire ou compléter
  const sons = FS.mode === 'fs' && trDispo() ? await trScan().catch(e => (console.warn(e), [])) : [];
  let G = groupesSuite(fresh.map(f => dupOf(f, fresh) || /\.pdf$/i.test(f.path) ? '' : f.path));
  // d'abord déposer ou choisir ; puis ce qui attend déjà dans le dossier du projet ; le détail des formats à la demande
  openModal('Importer des sources', `
    <div class="izone"><span class="izi" aria-hidden="true">${ICO.ecoute}</span><div><b>Déposez vos fichiers dans la fenêtre</b><span>${trDispo() ? 'Enregistrements, transcriptions' : 'Transcriptions'}, Word, PDF, texte</span></div>
      <label class="btn${fresh.length || sons.length ? '' : ' primary'}">Choisir des fichiers…<input type="file" id="ifiles" multiple accept=".docx,.pdf,.md,.txt,.srt,.vtt,.json,.tsv${trDispo() ? ',' + AUDIO_EXT.map(x => '.' + x).join() : ''}" hidden></label></div>
    ${FS.mode === 'fs' && (fresh.length || sons.length) ? `<h4>Déjà dans le dossier du projet</h4>
      ${sons.length ? `<div class="trimp"><span>${sons.length > 1 ? `${sons.length} enregistrements sans transcription` : `« ${esc(sons[0].nom)} » n’a pas de transcription`}</span><button class="btn${fresh.length ? '' : ' primary'}" id="itr">Transcrire…</button></div>` : ''}
      ${fresh.length ? `<div class="ilist" id="ifl"></div><p class="muted small" id="ifg" hidden>Les fichiers dont le nom se suit forment un seul entretien. Glissez un fichier sur un autre pour les réunir.</p>
      <div class="iact"><span class="muted"${fresh.length > 1 ? '' : ' hidden'}><button class="lnk txt" id="iall">Tout cocher</button> <button class="lnk txt" id="inone">Tout décocher</button></span><button class="btn primary" id="idoit">Importer la sélection</button></div>` : ''}` : ''}
    <details class="iaide"><summary>Formats et précisions</summary><dl>
      ${trDispo() ? `<dt>Enregistrement</dt><dd>.mp3, .m4a, .wav… Seul, il est transcrit sur ${THIS_PC}. À côté d’une transcription de même nom, il lui est associé.</dd>` : '<dt>Enregistrement</dt><dd>Placé à côté d’une transcription de même nom, il lui est associé.</dd>'}
      <dt>Transcription</dt><dd>Whisper, Huma-Num ShareDocs ou autre. <b>Préférez le .json</b> : il garde les passages à réécouter. .srt, .vtt, .tsv et .txt conviennent.</dd>
      <dt>Texte</dt><dd>Word (.docx, avec mise en forme et notes), PDF${NATIVE ? ' (les PDF scannés sont lus)' : ''}, Markdown, .txt.</dd>
      <dt>Autre logiciel</dt><dd>NVivo, ATLAS.ti, MAXQDA : <button class="lnk txt" data-act="importQdpx">importer un fichier REFI-QDA (.qdpx)</button></dd>
      <dt>Plusieurs fichiers</dt><dd>07a et 07b deviennent un seul entretien.</dd>
      <dt>Copie</dt><dd>Un fichier venu d’ailleurs est copié dans le projet${FS.mode === 'fs' ? ' ; s’il change ensuite, Glose ne le suit pas' : ''}.</dd></dl></details>
    <div id="iprog" class="muted"></div>`, m => {
    const run = async (items, btn, groupes) => {
      if (m._importing) { toast('Un import est déjà en cours'); return; } if (!items.length) { toast('Cochez au moins une source à importer'); return; }
      // #modal sert à toutes les fenêtres : sans cette remise à zéro, plus aucun import ne partirait ensuite
      m._importing = true; try { await importer(items, btn, groupes); } finally { m._importing = false; }
    };
    const importer = async (items, btn, groupes) => {
      const pr = $('#iprog', m); let n = 0, ok = 0, last = null; const rates = [];
      // le bouton qui a lancé l'import devient sa barre de progression ; l'autre ne peut plus relancer
      $$('#idoit, label.btn:has(#ifiles)', m).forEach(b => b !== btn && b.classList.add('wait'));
      const bp = btnProgress(btn, `Import… 0/${items.length}`);
      const faits = new Map();
      for (const it of items) {
        pr.textContent = `Lecture de ${it.name}… (${++n}/${items.length})`; bp.set((n - 1) / items.length, `Import… ${n}/${items.length}`);
        try { last = await importFile(await it.get(), it.path, msg => pr.textContent = `${it.name} — ${msg}`); ok++; faits.set(it, last); } catch (e) { console.warn('import', it.name, e); rates.push(`${it.name} : ${e.message}`); }
      }
      for (const g of groupes || []) {
        const L = g.map(k => faits.get(items[k])).filter(Boolean); if (L.length < 2 || !L.every(joignable)) continue; pr.textContent = 'Mise bout à bout…';
        const nom = nomEntretien(L[0].name); try { for (const b of L.slice(1)) { await joindre(L[0], b, { muet: true }); ok--; } L[0].name = nom; last = L[0]; } catch (e) { console.error(e); rates.push(`${nom} : les parties n’ont pas pu être réunies (${e.message})`); }
      }
      const nets = [...new Set(faits.values())].filter(d => P.documents.includes(d) && proNouvelle(d));
      for (const d of nets) { pr.textContent = `Mise au propre de ${d.name}…`; try { await proNettoyer(d); } catch (e) { console.error('mise au propre', e); } }
      bp.set(1); touch(); await progFin(); closeModal(); if (last) { UI.docId = last.id; UI.insp = { type: 'doc', id: last.id }; UI.view = 'code'; }
      renderAll();
      // un fichier refusé est toujours dit : le compte des réussites n'efface plus le message d'erreur
      if (rates.length) toast((ok ? pl(ok, 'source(s) importée(s)') + '. ' : '') + rates.slice(0, 3).join('. ') + (rates.length > 3 ? `. Et ${rates.length - 3} de plus.` : ''), 'err');
      else if (nets.some(d => d.transcript.propre?.n)) toast(`${pl(ok, 'source(s) importée(s)')}, ${proBilan(nets)}`, '', 9000, { label: 'Garder le texte brut', run: () => proBrut(nets) });
      else toast(`${pl(ok, 'source(s) importée(s)')}`);
    };
    if ($('#iall', m)) { $('#iall', m).onclick = () => $$('[data-fi]', m).forEach(c => { c.checked = true; coche.add(+c.dataset.fi); }); $('#inone', m).onclick = () => $$('[data-fi]', m).forEach(c => { c.checked = false; coche.delete(+c.dataset.fi); }); }
    const coche = new Set(fresh.map((f, i) => dupOf(f, fresh) ? -1 : i));
    const dessine = () => {
      const box = $('#ifl', m); if (!box) return; const vu = new Set();
      const ligne = i => `<label class="chk" draggable="true" data-row="${i}"><input type="checkbox" data-fi="${i}"${coche.has(i) ? ' checked' : ''}><span class="kind ${fresh[i].path.split('.').pop()}">${fresh[i].path.split('.').pop()}</span>${esc(fresh[i].path)}</label>`;
      box.innerHTML = fresh.map((f, i) => { if (vu.has(i)) return ''; const g = G.find(x => x.includes(i)); if (!g) return ligne(i); g.forEach(k => vu.add(k)); return `<div class="igrp"><div class="igh"><b>${esc(nomEntretien(fresh[g[0]].path.split('/').pop().replace(/\.[^.]+$/, '')))}</b><span class="muted">${g.length} parties, mises bout à bout</span><button class="btn sm" data-sep="${g[0]}">Séparer</button></div>${g.map(ligne).join('')}</div>`; }).join('');
      $('#ifg', m).hidden = fresh.length < 2;
    };
    dessine();
    { const box = $('#ifl', m); let pris = null;
      if (box) {
        box.onchange = e => { const c = e.target.closest('[data-fi]'); if (c) c.checked ? coche.add(+c.dataset.fi) : coche.delete(+c.dataset.fi); };
        box.onclick = e => { const b = e.target.closest('[data-sep]'); if (b) { G = G.filter(g => g[0] !== +b.dataset.sep); dessine(); } };
        const but = e => e.target.closest('[data-row], .igrp'), sur = x => $$('.on', box).forEach(y => y !== x && y.classList.remove('on'));
        box.ondragstart = e => { const r = e.target.closest('[data-row]'); if (r) { pris = +r.dataset.row; e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', fresh[pris].path); } };
        box.ondragover = e => { const t = but(e); if (pris == null || !t || +t.dataset.row === pris) return; e.preventDefault(); sur(t); t.classList.add('on'); };
        box.ondragend = () => { pris = null; sur(); };
        box.ondrop = e => {
          const t = but(e); if (pris == null || !t) return; e.preventDefault(); const k = +(t.dataset.row ?? $('[data-row]', t).dataset.row), p = pris; pris = null; if (k === p) return dessine();
          if ([k, p].some(i => /\.pdf$/i.test(fresh[i].path))) { toast('Un PDF ne peut pas être réuni avec un autre fichier'); return dessine(); }
          G = G.map(g => g.filter(i => i !== p)); let g = G.find(x => x.includes(k)); if (!g) G.push(g = [k]); g.push(p); g.sort((a, b) => collator.compare(fresh[a].path, fresh[b].path)); G = G.filter(x => x.length > 1); coche.add(p).add(k); dessine();
        };
      } }
    if ($('#itr', m)) $('#itr', m).onclick = () => trDialogue(sons);
    if ($('#idoit', m)) $('#idoit', m).onclick = () => { const L = $$('[data-fi]:checked', m).map(c => +c.dataset.fi).sort((a, b) => a - b); run(L.map(i => { const f = fresh[i]; return { name: f.path, path: f.path, get: () => f.handle.getFile() }; }), $('#idoit', m), G.map(g => g.map(i => L.indexOf(i)).filter(k => k >= 0))); };
    const choisis = async (fs, btn) => {
      let g = groupesSuite(fs.map(f => /\.pdf$/i.test(f.name) ? '' : f.name));
      if (g.length) { const r = await askChoice('Un seul entretien ?', g.map(x => x.map(i => `« ${fs[i].name} »`).join(' puis ')).join(' ; ') + ' : ces fichiers se suivent.', ['Mettre bout à bout', 'Garder séparés']); if (r == null) return; if (r !== 0) g = []; }
      await run(fs.map(f => ({ name: f.name, path: null, get: async () => f })), btn, g);
    };
    $('#ifiles', m).onchange = e => { const fs = [...e.target.files], btn = e.target.closest('label'); return fs.some(f => trEstSon(f.name)) ? trRecevoir(fs, L => choisis(L, btn)) : choisis(fs, btn); };
  });
}

/* ---------- sauvegardes, réglages, aide ---------- */
async function showBackups(fromBroken) {
  const list = await listBackups();
  openModal('Enregistrement et sauvegardes', `
    ${P ? `<p>${FS.mode === 'fs' ? `Le projet est enregistré en continu dans <code>${esc(FS.dir?.path || FS.dir?.name)}/${PROJECT_FILE}</code> (écriture atomique et vérifiée), avec une copie de secours gardée par Glose.` : FS.mode === 'demo' ? 'Projet d’exemple : rien n’est enregistré.' : 'Le projet est enregistré dans ce navigateur. Téléchargez régulièrement une sauvegarde.'}
      ${SAVE.lastOk ? `Dernier enregistrement : ${fmtDate(SAVE.lastOk)}.` : ''}</p>
      ${copyBlock()}
      <div class="btnrow"><button class="btn sm" id="bkNow">Enregistrer et créer une sauvegarde maintenant</button>${FS.mode !== 'demo' ? '<button class="btn sm" id="bkMile">Créer un jalon…</button>' : ''}<button class="btn sm" data-act="backup">Exporter une sauvegarde (.json)…</button>${FS.dir?.native ? '<button class="btn sm" id="bkReveal">Ouvrir le dossier des sauvegardes</button>' : ''}</div>` : ''}
    <h4>Sauvegardes horodatées (${list.length})</h4>
    <p class="muted small">Créées à l’ouverture, toutes les ${P?.settings.backupMin || 15} minutes de travail, et avant chaque opération risquée (fusion, suppression, relecture d’une source, import). Les sauvegardes courantes s’espacent avec le temps : les 12 plus récentes, une par heure sur la journée, une par jour pendant un mois, une par semaine pendant six mois, une par mois au-delà. Les 10 dernières de chaque opération risquée sont gardées à part. Les jalons (« version envoyée au directeur »…) ne sont jamais effacés.</p>
    <div class="ilist bk">${list.map((b, i) => `<div class="bkrow"><span>${bkLabel(b.name).startsWith('jalon-') ? '<b>Jalon</b> · ' : ''}${esc(b.name.replace(/^projet-/, '').replace(/\.json$/, '').replace(/-jalon-/, ' · '))}</span>${b.size ? `<span class="muted small">${(b.size / 1024).toFixed(0)} Ko</span>` : ''}<button class="btn sm" data-bk="${i}">Restaurer</button></div>`).join('') || '<p class="muted">Aucune sauvegarde pour l’instant.</p>'}</div>`, m => {
    const now = $('#bkNow', m); if (now) now.onclick = async () => { await save(true); await backup('manuelle'); closeModal(); toast('Projet enregistré et sauvegarde créée'); };
    const mi = $('#bkMile', m); if (mi) mi.onclick = async () => {
      const t = await askText('Créer un jalon', '', 'Un jalon est une sauvegarde que Glose n’efface jamais : version envoyée au directeur, avant la soutenance…', 'Version envoyée au directeur');
      const slug = String(t || '').normalize('NFC').trim().replace(/[\\/:*?"<>|.\s]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60);
      if (!slug) return;
      await save(true); await backup('jalon-' + slug); log(`Jalon créé : « ${String(t).trim()} »`); closeModal(); toast('Jalon créé : cette sauvegarde ne sera jamais effacée');
    };
    copyBind(m);
    const rv = $('#bkReveal', m); if (rv) rv.onclick = () => NATIVE.openPath(pjoin(FS.dir.path, BACKUP_DIR));
    $$('[data-bk]', m).forEach(b => b.onclick = async () => {
      const it = list[+b.dataset.bk];
      if (!(await askConfirm('Restaurer cette sauvegarde ?', `« ${it.name} » remplacera le projet actuel, qui sera lui-même sauvegardé avant.`, { ok: 'Restaurer' }))) return;
      try {
        const lent = setTimeout(() => toast('Lecture de la sauvegarde… Si elle est restée en ligne (iCloud, par exemple), son téléchargement peut prendre un moment.', '', 60000), 1200);
        const o = migrate(JSON.parse(await it.get().finally(() => clearTimeout(lent))));
        if (P) await backup('avant-restauration');
        P = o; log(`Restauration de la sauvegarde « ${it.name} »`); afterOpen(); await save(true);
        if (fromBroken) { await acquireLock(P.id); await holdFolderLock(FS.dir); rememberDir(FS.dir); $('#start').style.display = 'none'; }
        closeModal(); renderAll(); toast('Sauvegarde restaurée');
      } catch (e) { toast('Restauration impossible : ' + e.message, 'err'); }
    });
  });
}
function showSettings(tab) {
  const tabs = ST_TABS.filter(([k]) => (P || !['claude', 'projet'].includes(k)) && (k !== 'transcription' || trPont));
  let k = typeof tab === 'string' ? tab : (localStorage.getItem('glose:stTab') || 'general'); if (!tabs.some(t => t[0] === k)) k = 'general';
  openModal('Réglages', `<div class="stwrap"><nav class="stnav" role="tablist" aria-label="Rubriques">${tabs.map(([key, l]) => `<button role="tab" data-st="${key}">${stIco(key)}<span>${l}</span></button>`).join('')}</nav><div class="stpane" role="tabpanel"></div></div>`, m => {
    $('.mbox', m).classList.add('settings');
    $$('.stnav button', m).forEach(b => b.onclick = () => stShow(m, b.dataset.st));
    $('.stnav', m).onkeydown = e => { if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return; e.preventDefault(); const bs = $$('.stnav button', m); const i = bs.findIndex(b => b.classList.contains('on')); const n = bs[(i + (e.key === 'ArrowDown' ? 1 : bs.length - 1)) % bs.length]; n.focus(); stShow(m, n.dataset.st); };
    stShow(m, k);
  }, null, true);
}
function showHelp() {
  const k = s => s.split('+').map(x => `<kbd>${x === 'Mod' ? MOD : x}</kbd>`).join('+');
  const rows = [['1 … 9', 'appliquer le code favori n° 1 à 9 à la sélection'], ['R', 'répéter le dernier code utilisé'], ['Mod+K', 'ouvrir la fenêtre de codage sur la sélection'], ['Alt (en sélectionnant)', 'ne pas ajuster la sélection au mot entier'], ['Mod+P', 'palette : aller à une source, un code, un cas, une action'], ['Mod+F', 'rechercher dans la source ouverte (↵ suivante, ⇧↵ précédente)'], ['Mod+Shift+F', 'rechercher dans tout le corpus'], ['Mod+Shift+C', 'citer la sélection (citation + note)'], ['F2 / double-clic', 'renommer la source (dans la liste)'], [IS_MAC ? '⌥ Espace' : 'Ctrl+Espace', 'lecture / pause de l’enregistrement'], [IS_MAC ? '⌥← / ⌥→' : 'Alt+← / Alt+→', 'reculer / avancer de 5 s'], ['Échap', 'quitter l’ajustement des bornes d’un passage'], ['Clic droit', 'menu : sur une source, un code, un passage ou une sélection'], ['Mod+[  /  Mod+]', 'retour / avancer'], ['Mod+1 … Mod+6', 'changer d’espace'], ['Mod+I', 'masquer / afficher l’inspecteur'], ['Mod+\\', 'replier / déplier la colonne de gauche'], ['Mod+Z  /  Mod+Shift+Z', 'annuler / rétablir'], ['Mod+S', 'enregistrer immédiatement'], ['F2', 'renommer le code sélectionné'], ['↑ ↓ ← →', 'parcourir l’arbre des codes (après un clic dedans)'], ['Alt+clic', 'lire le média depuis le dernier horodatage'], ['Échap', 'fermer une fenêtre']];
  openModal('Aide rapide', `<div class="help">
    <h4>Coder</h4><p>Sélectionnez un passage : une fenêtre propose les codes (tapez pour filtrer, ↵ pour valider, un nom nouveau crée le code). <kbd>Tab</kbd> bascule vers « Rattacher à un cas ». Plus rapide : marquez vos codes les plus fréquents comme favoris (★ dans l’arbre) puis tapez leur numéro, ou glissez la sélection sur un code de l’arbre.</p>
    <h4>Raccourcis</h4><table class="kb">${rows.map(([a, b]) => `<tr><td>${a.includes('Mod') || a.length < 4 ? a.split('  /  ').map(k).join(' / ') : esc(a)}</td><td>${b}</td></tr>`).join('')}</table>
    <h4>Enregistrement</h4><p>Tout est enregistré automatiquement (indicateur en haut à droite ; cliquez-le pour voir et restaurer les sauvegardes).</p>
    <div class="btnrow"><button class="btn sm" data-act="tour">Revoir la visite guidée</button>${NATIVE ? '<button class="btn sm" data-act="manual">Mode d’emploi (PDF)</button>' : ''}</div></div>`);
}
async function showAbout() { const i = NATIVE ? await NATIVE.info() : {}; openModal('À propos de Glose', `<div class="about"><div class="brand-big">Glose<span>.</span></div><p>Version ${esc(i.version || APP_RELEASE)} · format de projet ${SCHEMA}</p><p class="muted">Analyse qualitative de données textuelles. Fonctionne entièrement sur votre ordinateur : aucune donnée n’est transmise, sauf à Claude si vous l’activez pour un projet (et seulement ce que vous autorisez).</p><p class="muted small">© Enzo Jadot. Logiciel libre sous licence CeCILL v2.1, fourni tel quel, sans garantie.</p><p class="muted small">Composants libres intégrés : Electron, PDF.js, Mammoth, docx, SheetJS, JSZip, Tesseract.js, ONNX Runtime ; modèle de langue bge-m3 (BAAI, licence MIT). Transcription : whisper.cpp et modèles Whisper d’OpenAI (licence MIT) ; séparation des voix : pyannote segmentation 3.0 (© 2022 CNRS, licence MIT) et WeSpeaker ResNet34-LM (équipe WeSpeaker, licence CC BY 4.0). Ponctuation : punctuate-all (licence MIT).</p></div>`); }
function pickSplit() {
  const others = P.documents.filter(d => d.id !== UI.docId);
  if (!others.length) { toast('Il faut au moins deux sources'); return; }
  openModal('Comparer avec…', `<div class="ilist">${others.map(d => `<button class="recent" data-split="${d.id}"><b>${esc(d.name)}</b><span>${esc(d.attrs?.a_type || '')}</span></button>`).join('')}</div>`, m => {
    $$('[data-split]', m).forEach(b => b.onclick = () => { UI.docId2 = b.dataset.split; closeModal(); UI.view = 'code'; renderAll(); });
  });
}

/* ---------- actions ---------- */
function doAct(act, arg) {
  const d = docById(UI.docId);
  const A2 = {
    import: importDialog, importQdpx: () => { closeModal(); pickQdpx(); }, newcode: () => newCodeInline(), subcode: () => newCodeInline(UI.insp?.id), delcode: () => deleteCode(UI.insp.id),
    attrs: manageAttributes, settings: showSettings, help: showHelp, about: showAbout, tour: () => { closeModal(); startTour(); }, palette: openPalette, backups: () => P && showBackups(), copyOut: () => P && copyOut(),
    manual: async () => NATIVE && NATIVE.openPath(await NATIVE.manualPath()),
    backup: () => saveBlob(new Blob([serialize()], { type: 'application/json' }), `${safeName(P.name)}-sauvegarde-${stamp()}.json`, 'Sauvegarde Glose', { 'application/json': ['.json'] }),
    close: () => closeProject(), toggleinsp: toggleInspector, toggleleft: () => toggleLeft(), split: pickSplit, unsplit: () => { UI.docId2 = null; renderViewer(); },
    margin: () => { P.settings.margin = marginMode() === 'labels' ? 'stripes' : 'labels'; touch(); rerenderViewerKeep(); },
    projmenu: () => menuSous('projmenu', [{ label: 'Renommer le projet…', icon: '✎', run: () => $('#pname').click() }, { label: 'Sauvegardes…', icon: '⟳', run: showBackups }, '-', { label: 'Fermer le projet', icon: '✕', run: closeProject }]),
    codemenu: () => menuSous('codemenu', (x, y) => codeMenu(codeById(UI.insp?.id), x, y)),
    srcmenu: () => menuSous('srcmenu', srcMenu),
    treemenu: () => menuSous('treemenu', [{ label: 'Tout replier', icon: '⊟', run: () => doAct('foldall') }, { label: 'Tout déplier', icon: '⊞', run: () => doAct('unfoldall') }]),
    foldall: () => { for (const c of P.codes) if (childrenOf(c.id).length) UI.collapsed.add(c.id); renderLeft(); },
    unfoldall: () => { UI.collapsed.clear(); renderLeft(); },
    reimport: () => d && reimportDoc(d).catch(err => toast(err.message, 'err')),
    ocr: async () => { if (d && await askConfirm('Lire ce PDF par reconnaissance de caractères ?', 'Le texte sera remplacé par celui obtenu par OCR ; vos codages seront replacés lorsque c’est possible (sinon listés pour être recodés). Une sauvegarde est faite avant.', { ok: 'Lancer l’OCR' })) reimportDoc(d, { ocr: true }).catch(err => toast(err.message, 'err')); },
    opensrc: () => d?.path && FS.dir?.native && NATIVE.openPath(pjoin(FS.dir.path, d.path)),
    deldoc: async () => { if (!d) return; const n = P.refs.filter(r => r.docId === d.id).length; if (!(await askConfirm(`Retirer « ${d.name} » du projet ?`, `Ses ${pl(n, 'codage(s)')} seront supprimés. Le fichier source n’est pas touché. Une sauvegarde est faite avant.`, { ok: 'Retirer', danger: true }))) return; backup('avant-retrait-source'); pushUndo(null, true); log(`Source retirée du projet : « ${d.name} » (${pl(n, 'codage(s)')})`); P.documents = P.documents.filter(x => x !== d); for (const k of ['refs', 'caseLinks', 'restricted']) P[k] = P[k].filter(r => r.docId !== d.id); if (UI.docId2 === d.id) UI.docId2 = null; UI.docId = null; UI.insp = null; touch(); renderAll(); toastUndo(`« ${d.name} » retiré du projet`); },
    redetect: () => { if (!d) return; d.noSpeakers = false; d.speakers = detectSpeakers(d, d.speakers || {}); touch(); renderAll(); toast(`${pl(Object.keys(d.speakers).length, 'locuteur(s) détecté(s)')}`); },
    unmedia: () => { if (!d) return; pushUndo([d.id]); delete d.media; if (d.parties) d.parties = d.parties.map(({ media, ...p }) => p); mediaOublier(d); touch(); renderAll(); },
    newcase: async () => { const n = await askText('Nouveau cas', '', 'Une personne, une institution, une affaire, un événement…', 'Nom du cas'); if (!n) return; const k = createCase(n, UI.caseType || null); UI.caseId = k.id; UI.leftTab = 'cases'; UI.insp = { type: 'case', id: k.id }; renderAll(); },
    newcaserow: async () => { const n = await askText('Nouveau cas', '', '', 'Nom du cas'); if (!n) return; const k = createCase(n, UI.caseType); UI.caseId = k.id; UI.insp = { type: 'case', id: k.id }; renderAll(); },
    newcasetype: async () => { const n = await askText('Nouveau type de cas', '', 'Par exemple : Personne, Sanction, Institution, Séance.'); if (!n) return; UI.caseType = ensureCaseType(n.trim()).id; renderAll(); },
    casetypes: manageCaseTypes, delcase: () => deleteCase(UI.insp.id),
    newmemo: () => { const m = newMemo('Nouveau mémo', []); UI.insp = { type: 'memo', id: m.id }; showInspector(); renderAll(); setTimeout(() => $('#memoTitle')?.select(), 30); },
    memocode: () => { const c = codeById(UI.insp.id); const m = newMemo('Mémo — ' + c.name, [{ t: 'code', id: c.id }]); UI.insp = { type: 'memo', id: m.id }; renderAll(); },
    memocase: () => { const k = caseById(UI.insp.id); const m = newMemo('Mémo — ' + k.name, [{ t: 'case', id: k.id }]); UI.insp = { type: 'memo', id: m.id }; renderAll(); },
    delmemo: async () => { const m = memoById(UI.insp.id); pushUndo(); P.memos = P.memos.filter(x => x !== m); log(`Mémo supprimé : « ${m.title} »`); UI.insp = null; touch(); renderAll(); toastUndo(`Mémo « ${m.title} » supprimé`); },
    cbdocx: () => exportCodebookDocx().catch(err => toast(err.message, 'err')), cbmd: exportCodebookMd, periods: managePeriods,
    toggleDone: () => d && setDocStatus(d, d.status === 'done' ? null : 'done'), justify: toggleJustify, speakers: () => d && assignSpeakers(d), edittext: () => d && editWholeText(d),
    cite: () => openCite(), findDoc: () => openFind(), deleteProject: () => deleteProjectDialog(),
    report: reportProblem, renamedoc: () => d && renameDoc(d), newfolder: () => createFolder(null), pseudotable: () => exportPseudoTable().catch(err => toast(err.message, 'err')), compare: () => { UI.ana.tab = 'cmp'; setView('ana'); }, checkUpdates: () => checkUpdates(true), viewexport: () => setView('export'),
    aiToggle: () => aiToggle(), aiSuggestions: () => aiShowSuggestions(), aiPreview: () => aiPreview(), aiSettings: () => aiSettings(), aiInstall: () => aiInstall(),
  };
  if (A2[act]) A2[act](arg);
}
/* commandes des menus de l'application Mac */
NATIVE?.onMenu(async (cmd, arg) => {
  if ($('#dlg').style.display === 'flex') return;
  const needP = !['report', 'settings', 'checkUpdates', 'aiInstall', 'newProject', 'openProject', 'openRecent', 'clearRecent', 'about', 'help', 'tour', 'theme'].includes(cmd);
  if (needP && !P) return;
  switch (cmd) {
    case 'newProject': case 'openProject': { try { const d = await showDirectoryPicker(); if (await openProject(d)) { $('#start').style.display = 'none'; renderAll(); } } catch (e) { if (e.name !== 'AbortError') toast(e.message, 'err'); } break; }
    case 'openRecent': { const st = await NATIVE.stat(arg); if (!st) { toast('Dossier introuvable : ' + arg, 'err'); break; } try { if (await openProject(new NDir(arg))) { $('#start').style.display = 'none'; renderAll(); } } catch (e) { console.error('ouverture du projet', e); openFailed(new NDir(arg), e); } break; }
    case 'clearRecent': localStorage.setItem('glose:recent', '[]'); NATIVE.setRecentMenu([]); break;
    case 'save': if (await save(true)) toast('Enregistré'); break;
    case 'reveal': if (FS.dir?.native) NATIVE.showItem(pjoin(FS.dir.path, PROJECT_FILE)); break;
    case 'closeProject': closeProject(); break;
    case 'undo': if (document.activeElement?.closest('input, textarea')) document.execCommand('undo'); else undo(); break;
    case 'redo': if (document.activeElement?.closest('input, textarea')) document.execCommand('redo'); else redo(); break;
    case 'codeSel': { const s = currentSelectionOffsets(); if (s) openCodePopover(s); break; }
    case 'find': setView('search'); setTimeout(() => $('#sq')?.focus(), 0); break;
    case 'findDoc': openFind(); break;
    case 'findNext': if (FIND.open) findStep(1); else openFind(); break;
    case 'findPrev': if (FIND.open) findStep(-1); break;
    case 'cite': openCite(); break;
    case 'view': setView(arg); break;
    case 'back': navBack(); break; case 'fwd': navFwd(); break;
    case 'theme': localStorage.setItem('glose:theme', arg); applyTheme(); break;
    case 'importQdpx': pickQdpx(); break;
    default: doAct(cmd, arg);
  }
});
NATIVE?.onCloseRequest(async () => {
  let ok = true;
  // un enregistrement automatique peut être en cours : save() répondrait « non » tout de suite, et Glose annoncerait un échec qui n'en est pas un.
  // On attend sa fin ; s'il dure plus de 8 s, la coquille le dit (« L'enregistrement ne répond pas ») et laisse le choix.
  try { while (SAVE.saving) await new Promise(r => setTimeout(r, 50)); if (P && FS.mode !== 'demo') ok = await save(true); await releaseFolderLock(); await aiShutdown(); } catch { ok = false; }
  NATIVE.closeReply(ok);
});

/* ---------- événements globaux ---------- */
document.addEventListener('click', e => {
  const t = e.target;
  if (t.closest('#pop')) { const pi = t.closest('.pi[data-code], .pi[data-new], .pi[data-case], .pi[data-newcase], [data-pop], [data-pmode]'); if (pi) popAction(pi); return; }
  if ($('#pop').style.display === 'block' && !t.closest('#pop')) closePop();
  if (t.closest('[data-mclose]') || t.id === 'modal') return closeModal();
  if (t.closest('#status')) { if (P) showBackups(); return; }
  if (t.closest('#navBack')) return navBack(); if (t.closest('#navFwd')) return navFwd(); if (t.closest('#palBtn')) return openPalette();
  const nav = t.closest('#nav button'); if (nav) { setView(nav.dataset.view); return; }
  const lt = t.closest('[data-ltab]'); if (lt) { UI.leftTab = lt.dataset.ltab; renderLeft(); return; }
  const act = t.closest('[data-act]')?.dataset.act;
  if (act) { doAct(act); return; }
  const ts = t.closest('span.ts[data-t]'); if (ts && getSelection().isCollapsed) { seekMedia(+ts.dataset.t, t.closest('.pane-doc')?.dataset.slot || 1); return; }
  if (e.altKey && t.closest('.para') && $('.mbar')) { const p = t.closest('.para'); const art = p.closest('article.docview'); const d = docById(art.dataset.doc); const before = d.text.slice(0, +p.dataset.end); let m, last = null; TS_RE.lastIndex = 0; while ((m = TS_RE.exec(before))) last = m[1]; if (last) seekMedia(tsToSec(last), p.closest('.pane-doc')?.dataset.slot || 1); else toast('Aucun horodatage avant ce paragraphe'); return; }
  const g = (sel, fn) => { const el = t.closest(sel); if (el) { fn(el); return true; } return false; };
  if (g('[data-ctx]', el => { e.stopPropagation(); const card = el.closest('.ref'); const bq = card.querySelector('blockquote'); if (card.classList.toggle('ctxon')) { card._bq = bq.innerHTML; const [doc, s, en] = el.dataset.ctx.split('|'); bq.innerHTML = contextHtml(doc, +s, +en); el.textContent = '− contexte'; } else { bq.innerHTML = card._bq; el.textContent = '± contexte'; } })) return;
  if (g('[data-fav]', el => { e.stopPropagation(); const c = codeById(el.dataset.fav); c.fav = !c.fav; if (c.fav) c.favOrder = Math.max(0, ...P.codes.filter(x => x.fav && x !== c).map(x => x.favOrder ?? 0)) + 1; if (P.codes.filter(x => x.fav).length > 9 && c.fav) toast('Seuls les 9 premiers favoris ont un numéro'); touch(); renderLeft(); })) return;
  if (g('[data-delref]', el => deleteRef(el.dataset.delref))) return;
  if (g('[data-dellink]', el => { pushUndo(); P.caseLinks = P.caseLinks.filter(l => l.id !== el.dataset.dellink); touch(); renderAll(); })) return;
  if (g('[data-delrx]', el => { pushUndo(); P.restricted = P.restricted.filter(x => x.id !== el.dataset.delrx); log('Passage rendu citable'); touch(); renderAll(); })) return;
  if (g('[data-delorphan]', el => { pushUndo(); P.refs = P.refs.filter(r => r.id !== el.dataset.delorphan); P.caseLinks = P.caseLinks.filter(r => r.id !== el.dataset.delorphan); touch(); renderAll(); })) return;
  if (g('[data-extend]', el => { const r = P.refs.find(x => x.id === el.dataset.extend); const d = docById(r.docId); const [s, en] = turnRange(d, r.start); UI.activeRef = r.id; setRefBounds(r, Math.min(s, r.start), Math.max(en, r.end)); })) return;
  if (g('[data-bd]', el => { e.stopPropagation(); boundAction(el.dataset.bd, e.shiftKey); })) return;
  if (g('[data-xlfrom]', el => { e.stopPropagation(); const r = P.refs.find(x => x.id === el.dataset.xlfrom); if (r) startLink(r); })) return;
  if (g('[data-cite]', el => { e.stopPropagation(); const r = P.refs.find(x => x.id === el.dataset.cite); if (r) openCite(r); })) return;
  if (g('[data-dst]', el => { e.stopPropagation(); const d = docById(el.dataset.dst); setDocStatus(d, d.status === 'done' ? null : 'done'); })) return;
  if (g('[data-dstf]', el => { UI.docStatus = el.dataset.dstf; renderLeft(); })) return;
  if (g('[data-pin]', el => { e.stopPropagation(); const r = P.refs.find(x => x.id === el.dataset.pin); const c = codeById(UI.insp?.id) || codeById(r.codeId); c.exampleRefId = c.exampleRefId === r.id ? null : r.id; log(`Exemple type de « ${c.name} » ${c.exampleRefId ? 'défini' : 'retiré'}`); touch(); renderInspector(); })) return;
  if (g('[data-stcode]', el => { const d = docById(el.closest('article.docview').dataset.doc); const p = el.closest('.para'); const ids = P.refs.filter(r => r.docId === d.id && r.codeId === el.dataset.stcode && !r.orphan && r.start < +p.dataset.end && r.end > +p.dataset.start).map(r => r.id); UI.insp = { type: 'refs', ids }; showInspector(); renderInspector(); })) return;
  if (g('[data-lgall]', () => { UI.hlMode = 'all'; rerenderViewerKeep(); })) return;
  if (g('[data-lgmore]', el => { const l = el.closest('.legend'); l.classList.toggle('open'); el.setAttribute('aria-expanded', l.classList.contains('open')); })) return;
  if (g('[data-lgcode]', el => { const same = UI.hlMode === 'focus' && UI.codeId === el.dataset.lgcode; UI.codeId = el.dataset.lgcode; UI.hlMode = same ? 'all' : 'focus'; UI.insp = { type: 'code', id: UI.codeId }; renderLeft(); rerenderViewerKeep(); renderInspector(); })) return;
  if (g('.ditem', el => { if (e.metaKey || e.ctrlKey) { if (el.dataset.doc !== UI.docId) { UI.docId2 = el.dataset.doc; UI.view = 'code'; renderAll(); } } else openDoc(el.dataset.doc); })) return;
  if (g('a[data-doc]', el => openDoc(el.dataset.doc))) return;
  const cnode = t.closest('.cnode');
  if (cnode) {
    const id = cnode.dataset.code;
    if (t.closest('.car') && childrenOf(id).length) { UI.collapsed.has(id) ? UI.collapsed.delete(id) : UI.collapsed.add(id); renderLeft(); return; }
    if (t.closest('input.rename')) return;
    UI.codeId = id; UI.insp = { type: 'code', id };
    renderLeft(); renderInspector(); $(`.cnode[data-code="${id}"]`)?.focus({ preventScroll: true }); if (UI.view === 'code' && UI.hlMode === 'focus') rerenderViewerKeep();
    return;
  }
  if (g('.chip[data-ref]', el => { UI.insp = { type: 'refs', ids: [el.dataset.ref] }; showInspector(); renderInspector(); })) return;
  if (g('.chip[data-link]', el => { UI.insp = { type: 'refs', links: [el.dataset.link] }; showInspector(); renderInspector(); })) return;
  if (g('.chip[data-rx]', el => { UI.insp = { type: 'refs', rx: [el.dataset.rx] }; showInspector(); renderInspector(); })) return;
  if (g('.kitem[data-case], .kpill[data-case]', el => { if (t.closest('.x')) return; UI.caseId = el.dataset.case; UI.insp = { type: 'case', id: el.dataset.case }; showInspector(); renderLeft(); renderInspector(); })) return;
  if (g('.mitem[data-memo], .mpill[data-memo], .memocard[data-memo]', el => { UI.insp = { type: 'memo', id: el.dataset.memo }; showInspector(); renderLeft(); renderInspector(); })) return;
  if (g('.cbar[data-code], .tag[data-code]', el => { UI.codeId = el.dataset.code; UI.leftTab = 'codes'; UI.insp = { type: 'code', id: el.dataset.code }; renderLeft(); renderInspector(); })) return;
  if (g('[data-open]', el => { const r = P.refs.find(x => x.id === el.dataset.open); if (r) { const keep = UI.insp; openDoc(r.docId, r); if (['code', 'case', 'memo', 'list'].includes(keep?.type)) { UI.insp = keep; renderInspector(); } } })) return;
  if (g('[data-goto-doc]', el => { const keep = UI.insp; openDoc(el.dataset.gotoDoc, { start: +el.dataset.s, end: +el.dataset.e }); if (['code', 'case', 'memo', 'list', 'sim'].includes(keep?.type)) { UI.insp = keep; renderInspector(); } })) return;
});
document.addEventListener('dblclick', e => { const n = e.target.closest('.cnode'); if (n) { e.preventDefault(); startRename(n.dataset.code); } });
document.addEventListener('mousedown', e => { UI._altSel = e.altKey; });
document.addEventListener('mouseup', e => {
  if (UI.view !== 'code' || e.target.closest('#pop') || !e.target.closest('.docscroll') || UI._hdlJust || e.button !== 0) return;
  UI._altSel = e.altKey;
  setTimeout(() => {
    const sel = currentSelectionOffsets(e.altKey);
    if (sel && UI.linkFrom) { linkDialog(sel); return; }
    if (sel) { if (P.settings.popOnSelect !== false) openCodePopover(sel); return; }
    const span = e.target.closest('.ptext span[data-s]');
    if (span && getSelection().isCollapsed && (span.classList.contains('hl') || span.classList.contains('kl') || span.classList.contains('rx'))) {
      const docId = span.closest('article.docview').dataset.doc;
      const r = getSelection().rangeCount ? getSelection().getRangeAt(0) : null;
      let off = r ? pointToOffset(r.startContainer, r.startOffset) : null; if (off == null) off = +span.dataset.s;
      const ids = refsAtOffset(docId, off).map(x => x.id);
      const links = P.caseLinks.filter(l => l.docId === docId && !l.orphan && l.start <= off && l.end > off).map(l => l.id);
      const rx = P.restricted.filter(x => x.docId === docId && !x.orphan && x.start <= off && x.end > off).map(x => x.id);
      if (ids.length || links.length || rx.length) { UI.insp = { type: 'refs', ids, links, rx }; showInspector(); renderInspector(); return; }
    }
    // clic dans le texte, hors passage surligné et hors bouton : le volet de droite revient à la source
    if (getSelection().isCollapsed && !e.target.closest('button, a, input, select, textarea, .chip, .st, .hdl, .ts, .pn, .mbar, .mvid')) backToDoc(e.target.closest('article.docview')?.dataset.doc || (e.target.closest('.pane-doc')?.dataset.slot === '2' ? UI.docId2 : UI.docId));
  }, 0);
});
const MENU_KEYS = new Set(['z', 's', 'f', 'g', 'c', 'p', 'k', 'i', '[', ']', '1', '2', '3', '4', '5', '6', '/', ',', 'n', 'o']);
document.addEventListener('keydown', e => {
  if (!P || $('#dlg').style.display === 'flex' || $('#palette').style.display === 'flex') return;
  const inField = e.target.closest('input, textarea, select, [contenteditable]');
  const mod = e.metaKey || e.ctrlKey; const k = e.key.toLowerCase();
  if (e.key === 'Escape') { closePop(); if ($('#modal').style.display === 'flex') closeModal(); else if (!inField && UI.codeId && document.activeElement?.closest('#ctree')) { UI.codeId = null; renderLeft(); } return; }
  if (mod && !(NATIVE && MENU_KEYS.has(k))) {
    if (k === 'z' && !inField) { e.preventDefault(); e.shiftKey ? redo() : undo(); }
    else if (k === 's') { e.preventDefault(); save(true).then(ok => ok && FS.mode !== 'demo' && toast('Enregistré')); }
    else if (k === 'f') { e.preventDefault(); if (e.shiftKey) { setView('search'); setTimeout(() => $('#sq')?.focus(), 0); } else openFind(); }
    else if (k === 'g') { e.preventDefault(); if (FIND.open) findStep(e.shiftKey ? -1 : 1); }
    else if (k === 'c' && e.shiftKey) { e.preventDefault(); openCite(); }
    else if (k === 'k' && UI.view === 'code') { const s = currentSelectionOffsets(); if (s) { e.preventDefault(); openCodePopover(s); } }
    else if (k === 'p') { e.preventDefault(); openPalette(); }
    else if (k === 'i') { e.preventDefault(); toggleInspector(); }
    else if (k === '[') { e.preventDefault(); navBack(); } else if (k === ']') { e.preventDefault(); navFwd(); }
    else if (/^[1-6]$/.test(k)) { e.preventDefault(); setView(['code', 'search', 'ana', 'cases', 'method', 'export'][+k - 1]); }
    return;
  }
  if (inField || mod || $('#modal').style.display === 'flex' || $('#pop').style.display === 'block') return;
  // codage au clavier : 1–9 favoris, R répéter
  if (UI.view === 'code' && (/^[1-9]$/.test(e.key) || k === 'r')) {
    const id = k === 'r' ? UI.recent[0] : quickCodes()[+e.key - 1];
    if (id && currentSelectionOffsets()) { e.preventDefault(); codeSelectionWith(id); return; }
  }
  if (e.key === 'F2' && UI.codeId) { e.preventDefault(); startRename(UI.codeId); return; }
  // navigation clavier dans l'arbre des codes
  if (document.activeElement?.closest('#ctree') && ['ArrowDown', 'ArrowUp', 'ArrowLeft', 'ArrowRight', 'Enter'].includes(e.key)) {
    e.preventDefault(); const nodes = $$('#ctree .cnode'); let i = nodes.findIndex(n => n.dataset.code === UI.codeId);
    const id = UI.codeId;
    if (e.key === 'ArrowDown') i = Math.min(nodes.length - 1, i + 1); else if (e.key === 'ArrowUp') i = Math.max(0, i - 1);
    else if (e.key === 'ArrowLeft' && id) { if (childrenOf(id).length && !UI.collapsed.has(id)) UI.collapsed.add(id); else if (codeById(id).parentId) UI.codeId = codeById(id).parentId; }
    else if (e.key === 'ArrowRight' && id) UI.collapsed.delete(id);
    else if (e.key === 'Enter' && id) { startRename(id); return; }
    if (['ArrowDown', 'ArrowUp'].includes(e.key) && nodes[i]) UI.codeId = nodes[i].dataset.code;
    UI.insp = UI.codeId ? { type: 'code', id: UI.codeId } : UI.insp; renderLeft(); renderInspector(); $(`.cnode[data-code="${UI.codeId}"]`)?.focus();
  }
});
/* glisser-déposer : codes dans l'arbre, et passages sélectionnés vers un code */
let dragSel = null;
document.addEventListener('dragstart', e => {
  const n = e.target.closest?.('.cnode');
  if (n) { e.dataTransfer.setData('text/x-code', n.dataset.code); e.dataTransfer.effectAllowed = 'move'; document.body.classList.add('dragging'); return; }
  if (e.target.nodeType === 3 || e.target.closest?.('article.docview')) { const s = currentSelectionOffsets(UI._altSel); if (s) { dragSel = s; e.dataTransfer.setData('text/x-glose-sel', '1'); e.dataTransfer.effectAllowed = 'copy'; document.body.classList.add('dragsel'); } }
});
document.addEventListener('dragend', () => { document.body.classList.remove('dragging', 'dragsel'); $$('.dropon, .dropbefore, .dropafter').forEach(x => x.classList.remove('dropon', 'dropbefore', 'dropafter')); setTimeout(() => { dragSel = null; }, 50); });
document.addEventListener('dragover', e => {
  const n = e.target.closest?.('.cnode, .rootdrop'); if (!n) return;
  const isCode = e.dataTransfer.types.includes('text/x-code'), isSel = e.dataTransfer.types.includes('text/x-glose-sel');
  if (!isCode && !isSel) return;
  e.preventDefault(); $$('.dropon, .dropbefore, .dropafter').forEach(x => x.classList.remove('dropon', 'dropbefore', 'dropafter'));
  if (isCode && n.classList.contains('cnode')) { const r = n.getBoundingClientRect(); const y = (e.clientY - r.top) / r.height; n.classList.add(y < .28 ? 'dropbefore' : y > .72 ? 'dropafter' : 'dropon'); }
  else n.classList.add('dropon');
});
document.addEventListener('drop', e => {
  const n = e.target.closest?.('.cnode, .rootdrop'); if (!n) return;
  e.preventDefault(); document.body.classList.remove('dragging', 'dragsel');
  if (e.dataTransfer.types.includes('text/x-glose-sel') && dragSel && n.classList.contains('cnode')) {
    const s = dragSel; dragSel = null; const r = addRef(s.docId, n.dataset.code, s.start, s.end);
    getSelection().removeAllRanges(); rerenderRange(s.docId, s.start, s.end); renderLeft(); if (r) toast('Codé sous « ' + codeById(n.dataset.code).name + ' »'); return;
  }
  const id = e.dataTransfer.getData('text/x-code'); if (!id) return;
  if (n.classList.contains('rootdrop')) return moveCode(id, null);
  const pos = n.classList.contains('dropbefore') ? 'before' : n.classList.contains('dropafter') ? 'after' : 'inside';
  $$('.dropon, .dropbefore, .dropafter').forEach(x => x.classList.remove('dropon', 'dropbefore', 'dropafter'));
  if (pos === 'inside') moveCode(id, n.dataset.code); else moveCode(id, codeById(n.dataset.code).parentId || null, n.dataset.code, pos);
});
/* enregistrement à la fermeture ou mise en arrière-plan */
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden' && P && SAVE.dirty) save(); });
window.addEventListener('pagehide', () => { if (P && SAVE.dirty) save(); });
if (!NATIVE) window.addEventListener('beforeunload', e => { if (P && FS.mode !== 'demo' && (SAVE.dirty || SAVE.saving)) { save(); e.preventDefault(); e.returnValue = ''; } });
window.addEventListener('mouseup', e => { if (e.button === 3) navBack(); if (e.button === 4) navFwd(); });
setInterval(() => { if (P && FS.mode !== 'demo' && Date.now() - SAVE.lastBackup > (P.settings.backupMin || 15) * 60000 && SAVE.lastOk > SAVE.lastBackup) backup('auto'); }, 60000);

/* ---------- init ---------- */
// le moteur de lecture des PDF est installé à son premier usage (voir build.mjs)
document.getElementById('pname').onclick = async () => { if (!P) return; const n = await askText('Nom du projet', P.name); if (n) { P.name = n.trim(); document.title = P.name + ' — Glose'; NATIVE?.setTitle(P.name + ' — Glose'); touch(); renderTop(); } };
showStart();
/* correctifs : l'interface signale qu'elle a démarré (sinon Glose reviendra à l'interface d'origine au prochain lancement) */
let NINFO = null;
if (NATIVE) {
  NATIVE.info().then(i => { NINFO = i; }).catch(() => { });
  NATIVE.uiReady?.().then(n => { if (n?.reverted) setTimeout(() => toast(`Le correctif ${n.reverted} ${n.why} : Glose est revenu à la version d’origine.`, 'err', 10000), 1200); }).catch(() => { });
}
setTimeout(() => startup32().catch(e => console.warn('démarrage', e)), 1500);
