/* Glose — © Enzo Jadot. Logiciel libre sous licence CeCILL v2.1 (voir LICENCE à la racine du dépôt). */
/* ===================== Copie du projet hors de l'ordinateur (4.2.1) =====================
   Les sauvegardes horodatées restent dans le dossier du projet : un vol ou une panne de disque les emporte avec lui.
   « Sauvegarder une copie vers… » recopie le projet dans un dossier choisi (clé USB, disque externe, dossier
   synchronisé ShareDocs Huma-Num…) : le fichier du projet, ses sauvegardes et jalons, ses sources et enregistrements.
   Rien d'autre du dossier n'est copié (un projet peut être rangé dans un dossier bien plus large).
   La copie est incrémentale (seuls les fichiers nouveaux ou modifiés sont recopiés), vérifiée (taille de chaque
   fichier, relecture du projet) et ne supprime jamais rien à destination. Un rappel discret vient chaque semaine.
   Tout passe par les fonctions déjà offertes par l'application (choix d'un dossier, copie de fichier) : c'est un
   correctif d'interface, sans nouvelle version complète. */
'use strict';
const COPY_MANIFEST = '.glose-copie.json';
const COPY_README = 'LISEZ-MOI – copie de sauvegarde Glose.txt';
const COPY_WEEK = 7 * 864e5;
/* une clé USB perdue livre les entretiens à qui la trouve : conseil de chiffrement, avec des moyens gratuits */
const COPY_CRYPT = 'Sur une clé USB, vos entretiens sont lisibles par qui la trouve : utilisez une clé chiffrée (Mac : Utilitaire de disque › Effacer, format « APFS (chiffré) » ; Windows : BitLocker, ou VeraCrypt, gratuit). Chiffrer une clé efface son contenu : faites-le avant d’y copier quoi que ce soit.';
const COPY = { busy: false, cancel: false };

const copyKey = () => 'glose:copie:' + (P?.id || 'x');
function copyState() { try { return JSON.parse(localStorage.getItem(copyKey()) || '{}'); } catch { return {}; } }
function copySetState(o) { const s = Object.assign(copyState(), o); try { localStorage.setItem(copyKey(), JSON.stringify(s)); } catch { } return s; }
const copyAvail = () => !!(NATIVE && FS.mode === 'fs' && FS.dir?.native && P);

/* chemins : comparaison sans tenir compte du séparateur, ni de la casse sous macOS et Windows */
const cpNorm = p => { let s = String(p || '').replace(/\\/g, '/').replace(/\/+$/, ''); if (NATIVE?.platform !== 'linux') s = s.toLowerCase(); return s; };
const cpInside = (p, root) => { const a = cpNorm(p), b = cpNorm(root); return a === b || a.startsWith(b + '/'); };
/* service en ligne derrière un dossier synchronisé (pour un rappel sur le plan de gestion des données) */
function copyCloud(p) {
  const s = String(p).replace(/\\/g, '/');
  const m = /\/(OneDrive)[^/]*|\/(Dropbox)\b|\/(Google ?Drive|GoogleDrive-[^/]*|Mon Drive|My Drive)\b|\/(Mobile Documents|iCloud ?Drive)\b|\/Library\/CloudStorage\/([A-Za-z]+)/i.exec(s);
  if (!m) return null; const n = (m[1] || m[2] || m[3] || m[4] || m[5] || '').toLowerCase();
  return /onedrive/.test(n) ? 'OneDrive' : /dropbox/.test(n) ? 'Dropbox' : /google|drive/.test(n) ? 'Google Drive' : /icloud|mobile/.test(n) ? 'iCloud' : m[5] || null;
}
/* la destination est-elle sur le même disque que le projet ? (alors la copie ne protège ni du vol ni de la panne)
   Heuristique prudente : macOS, les autres disques sont sous /Volumes ; Windows, une autre lettre de lecteur ou un partage réseau. */
function copySameDisk(src, dest, platform = NATIVE?.platform) {
  if (copyCloud(dest)) return false;
  const s = String(src).replace(/\\/g, '/'), d = String(dest).replace(/\\/g, '/');
  if (platform === 'win32') {
    if (d.startsWith('//')) return false;
    const L = x => (/^([a-z]):/i.exec(x)?.[1] || '').toLowerCase();
    return L(s) === L(d);
  }
  if (platform === 'darwin') { const v = x => x.startsWith('/Volumes/') ? x.split('/').slice(0, 3).join('/').toLowerCase() : '/'; return v(s) === v(d); }
  const v = x => /^\/(media|mnt|run\/media)\//.test(x) ? x.split('/').slice(0, 4).join('/') : '/'; return v(s) === v(d);
}

/* ce qui fait le projet, en chemins relatifs à son dossier */
async function copyListFiles() {
  const out = new Set([PROJECT_FILE]);
  const walk = async (rel) => {
    let list; try { list = await NATIVE.list(pjoin(FS.dir.path, rel)); } catch { return; }
    for (const e of list) { if (e.name.endsWith('.tmp') || e.name === '.DS_Store') continue; const r = rel + '/' + e.name; if (e.dir) await walk(r); else out.add(r); }
  };
  await walk(BACKUP_DIR); await walk(MEDIA_DIR);
  for (const d of P.documents) { if (d.path) out.add(d.path); if (d.media?.path) out.add(d.media.path); for (const p of d.parties || []) { if (p.path) out.add(p.path); if (p.media?.path) out.add(p.media.path); } }
  return [...out].filter(r => !/(^|\/)\.\.(\/|$)/.test(r));
}
function copyFolderName() { return safeName(FS.dir.name || P.name || 'Projet').trim() + ' (copie Glose)'; }
async function copyReadManifest(dir) { try { const r = await NATIVE.readFile(pjoin(dir, COPY_MANIFEST)); return r ? JSON.parse(new TextDecoder().decode(r.data)) : null; } catch { return null; } }
/* dossier de la copie dans la destination choisie : on réutilise une copie du même projet, jamais celle d'un autre */
async function copyTarget(dest) {
  const own = await copyReadManifest(dest); if (own) return own.projectId === P.id ? dest : null;
  const base = pjoin(dest, copyFolderName());
  const m = await copyReadManifest(base);
  if (!m || m.projectId === P.id) return base;
  return pjoin(dest, copyFolderName().replace(/\)$/, ' ' + String(P.id).slice(0, 6) + ')'));
}
const copyMo = n => n >= 1e9 ? (n / 1e9).toFixed(1).replace('.', ',') + ' Go' : n >= 1e6 ? Math.round(n / 1e6) + ' Mo' : Math.max(1, Math.round(n / 1e3)) + ' Ko';
function copyErrText(e) {
  const m = String(e?.message || e);
  if (/ENOSPC/.test(m)) return 'il n’y a plus assez de place à destination';
  if (/EROFS|EACCES|EPERM/.test(m)) return 'Glose n’a pas le droit d’écrire dans ce dossier (clé verrouillée ou en lecture seule ?)';
  if (/ENOENT|ENODEV|EIO|ENXIO/.test(m)) return 'la destination n’est plus accessible (clé débranchée ?)';
  if (/ce dossier n’a pas été ouvert/.test(m)) return 'Glose n’a plus accès à ce dossier : choisissez-le de nouveau';
  return m.replace(/^Error invoking remote method '[^']+': (Error: )?/, '');
}

/* fenêtre de choix du dossier, avec les vérifications qui comptent pour une vraie sauvegarde */
async function copyPickDest() {
  const p = await NATIVE.pickDir({ title: 'Où ranger la copie du projet ? (clé USB, disque externe, dossier ShareDocs…)', buttonLabel: 'Sauvegarder ici' });
  if (!p) return null;
  if (cpInside(p, FS.dir.path)) { await askConfirm('Choisissez un dossier hors du projet', 'Ce dossier est à l’intérieur du dossier du projet : la copie disparaîtrait avec lui. Choisissez une clé USB, un disque externe ou un dossier synchronisé.', { ok: 'Compris' }); return null; }
  if (copySameDisk(FS.dir.path, p) && !(await askConfirm('Ce dossier est sur le même disque que le projet', `En cas de vol ou de panne de ${THIS_PC}, la copie serait perdue avec l’original. Préférez une clé USB, un disque externe ou un dossier synchronisé avec ShareDocs (Huma-Num). Sauvegarder ici quand même ?`, { ok: 'Sauvegarder ici quand même' }))) return null;
  const cl = copyCloud(p);
  if (cl && !copyState().cloudOk) {
    if (!(await askConfirm('Dossier synchronisé avec ' + cl, `Les fichiers de ce dossier sont envoyés sur les serveurs de ${cl}, entretiens compris. Vérifiez que votre plan de gestion des données (ou votre délégué à la protection des données) l’autorise. ShareDocs de Huma-Num est hébergé en France pour la recherche.`, { ok: 'Sauvegarder ici' }))) return null;
    copySetState({ cloudOk: true });
  }
  return p;
}

/* fenêtre de progression */
function copyProgressOpen() {
  progOubli('copie');
  openModal('Copie du projet', `<p id="cpMsg">Préparation…</p><div class="stbar cpbar" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0" aria-label="Progression de la copie"><i id="cpBar" style="width:0%"></i></div>
    <p class="muted small" id="cpSub" aria-live="polite"></p><div class="btnrow"><button class="btn sm" id="cpStop">Arrêter</button></div>`, m => {
    $('#cpStop', m).onclick = () => { COPY.cancel = true; $('#cpStop', m).disabled = true; $('#cpMsg', m).textContent = 'Arrêt après le fichier en cours…'; };
  }, () => { if (COPY.busy) COPY.cancel = true; });
}
function copyProgress(msg, frac, sub) {
  const b = $('#cpBar'); if (!b) return; $('#cpMsg').textContent = msg;
  const pc = Math.round(100 * Math.max(0, Math.min(1, frac))); progBar(b, frac, 'copie'); b.parentNode.setAttribute('aria-valuenow', pc);
  if (sub != null) $('#cpSub').textContent = sub;
}

/* la copie elle-même. o.pick : choisir un autre dossier. Renvoie true si la copie est complète. */
async function copyOut(o = {}) {
  if (!P) return false;
  if (!copyAvail()) { toast(FS.mode === 'demo' ? 'Le projet d’exemple n’a pas besoin de copie' : 'Dans le navigateur, utilisez « Exporter une sauvegarde (.json) » et rangez le fichier hors de l’ordinateur', '', 6000); return false; }
  if (COPY.busy) { toast('Une copie est déjà en cours'); return false; }
  let st = copyState(), target = null;
  // 1. destination : celle de la dernière fois si elle est branchée, sinon on la choisit
  if (st.folder && !o.pick) {
    const parent = st.folder.replace(/[\\/][^\\/]+$/, '');
    if (await NATIVE.stat(parent).catch(() => null)) target = st.folder;
    else {
      const c = await askChoice('Destination introuvable', `« ${st.label || st.folder} » n’est pas accessible. Si c’est une clé USB ou un disque externe, branchez-le puis réessayez.`, ['Réessayer', 'Choisir un autre dossier…']);
      if (c === 0) return copyOut(o);
      if (c !== 1) return false;
    }
  }
  if (!target) { const dest = await copyPickDest(); if (!dest) return false; target = await copyTarget(dest); if (!target) { toast('Ce dossier est la copie d’un autre projet : choisissez-en un autre', 'err', 6000); return false; } }
  // projet ouvert depuis sa propre copie : ne jamais copier un dossier sur lui-même
  if (cpInside(target, FS.dir.path) || cpInside(FS.dir.path, target)) {
    await askConfirm('Vous travaillez dans la copie', 'Le projet ouvert est cette copie de sauvegarde elle-même. Rouvrez le projet d’origine pour mettre sa copie à jour.', { ok: 'Compris' });
    return false;
  }
  // dossier de projet dupliqué : même identifiant, mais cette sauvegarde est celle de l'autre dossier, toujours en place
  const m = await copyReadManifest(target);
  if (m && m.projectId === P.id && m.from && cpNorm(m.from) !== cpNorm(FS.dir.path) && await NATIVE.stat(pjoin(m.from, PROJECT_FILE)).catch(() => null)) {
    const c = await askChoice('Cette sauvegarde est celle d’un autre dossier', `Elle a été faite depuis « ${m.from} ». Le projet ouvert est dans « ${FS.dir.path} ». La mettre à jour remplacerait la sauvegarde de l’autre.`, ['Choisir un autre dossier…', 'La remplacer']);
    if (c === 0) return copyOut({ pick: true });
    if (c !== 1) return false;
  }
  COPY.busy = true; COPY.cancel = false;
  const t0 = Date.now(); let done = 0, bytes = 0, copied = 0, total = 0, missing = [];
  copyProgressOpen();
  try {
    await save(true);
    const files = (await copyListFiles()).filter(r => r !== PROJECT_FILE);
    // tailles d'abord, pour une progression honnête et pour ne recopier que ce qui a changé
    const plan = [];
    for (const r of files) {
      const s = await NATIVE.stat(pjoin(FS.dir.path, r)).catch(() => null);
      if (!s || s.isDir) { if (P.documents.some(d => d.path === r || d.media?.path === r || d.parties?.some(p => p.path === r || p.media?.path === r))) missing.push(r); continue; }
      const t = await NATIVE.stat(pjoin(target, r)).catch(() => null);
      const same = t && !t.isDir && t.size === s.size && t.mtime >= s.mtime;
      total += s.size; plan.push({ r, size: s.size, same });
    }
    const todo = plan.filter(x => !x.same), todoBytes = todo.reduce((a, x) => a + x.size, 0) || 1;
    let moved = 0;
    for (const x of todo) {
      if (COPY.cancel) throw Object.assign(new Error('arrêtée'), { stopped: true });
      copyProgress(`Copie de ${copied + 1} sur ${todo.length} fichier${todo.length > 1 ? 's' : ''} modifié${todo.length > 1 ? 's' : ''}…`, moved / todoBytes, x.r);
      await NATIVE.copyFile(pjoin(FS.dir.path, x.r), pjoin(target, x.r));
      const v = await NATIVE.stat(pjoin(target, x.r)).catch(() => null);
      if (!v || v.size !== x.size) throw new Error(`la copie de « ${x.r} » est incomplète`);
      moved += x.size; copied++;
    }
    done = plan.length; bytes = total;
    // le projet en dernier, juste après un enregistrement, puis relu pour vérifier qu'il s'ouvrira
    copyProgress('Copie du projet et vérification…', .97, PROJECT_FILE);   // pas 100 % : le projet reste à copier et relire
    await save(true);
    const src = await NATIVE.readFile(pjoin(FS.dir.path, PROJECT_FILE));
    await NATIVE.writeAtomic(pjoin(target, PROJECT_FILE), src.data);
    const back = await NATIVE.readFile(pjoin(target, PROJECT_FILE));
    const txt = back && new TextDecoder().decode(back.data);
    let okJson = false; try { okJson = !!txt && JSON.parse(txt).id === P.id && back.data.length === src.data.length; } catch { }
    if (!okJson) throw new Error('le projet copié ne se relit pas correctement');
    bytes += src.data.length; done++;
    await copyPruneBackups(target);
    const info = await NATIVE.info().catch(() => ({}));
    const man = { glose: APP_RELEASE, projectId: P.id, name: P.name, from: FS.dir.path, host: info.host || '', date: new Date().toISOString(), files: done, bytes };
    await NATIVE.writeAtomic(pjoin(target, COPY_MANIFEST), new TextEncoder().encode(JSON.stringify(man, null, 1)));
    await NATIVE.writeAtomic(pjoin(target, COPY_README), new TextEncoder().encode(copyReadme(man)));
    const label = target.replace(/\\/g, '/').split('/').slice(-2, -1)[0] || target;
    st = copySetState({ folder: target, label, last: Date.now(), files: done, bytes, asked: 0 });
    log(`Copie de sauvegarde hors du projet : ${target} (${done} fichiers, ${copyMo(bytes)})`);
    copyProgress('Copie terminée', 1); await progFin();
    COPY.busy = false; closeModal();
    const secs = Math.round((Date.now() - t0) / 1000);
    toast(`Copie à jour dans « ${label} » : ${done} fichiers, ${copyMo(bytes)}${copied ? `, dont ${copied} recopié${copied > 1 ? 's' : ''}` : ''}${secs > 5 ? ` en ${secs} s` : ''}.${missing.length ? ` ${missing.length} source${missing.length > 1 ? 's' : ''} introuvable${missing.length > 1 ? 's' : ''} dans le dossier du projet.` : ''}`, missing.length ? 'err' : '', 8000,
      { label: 'Afficher', run: () => NATIVE.openPath(target) });
    return true;
  } catch (e) {
    COPY.busy = false; closeModal();
    if (e.stopped) { toast('Copie arrêtée. Les fichiers déjà copiés sont gardés ; la prochaine copie reprendra là.', '', 7000); return false; }
    console.warn('copie', e);
    await askConfirm('La copie n’a pas abouti', `Raison : ${copyErrText(e)}. Votre projet n’est pas touché. Les fichiers déjà copiés sont gardés ; la prochaine copie reprendra là.`, { ok: 'Compris' });
    return false;
  } finally { COPY.busy = false; }
}
/* les sauvegardes courantes que Glose a espacées dans le projet le sont aussi dans la copie (sinon elle grossirait sans fin) ;
   les jalons, les sauvegardes « avant-… » et tout fichier au nom inconnu ne sont jamais effacés */
async function copyPruneBackups(target) {
  try {
    const here = new Set((await NATIVE.list(pjoin(FS.dir.path, BACKUP_DIR))).map(e => e.name));
    for (const e of await NATIVE.list(pjoin(target, BACKUP_DIR))) {
      if (e.dir || here.has(e.name)) continue;
      const m = BK_RE.exec(e.name); if (!m || !BK_ROUTINE.has(m[7])) continue;
      await NATIVE.remove(pjoin(pjoin(target, BACKUP_DIR), e.name)).catch(() => { });
    }
  } catch { }
}
function copyReadme(m) {
  return [`Copie de sauvegarde du projet Glose « ${m.name} »`, `Faite le ${new Date(m.date).toLocaleString('fr-FR')}${m.host ? ' sur « ' + m.host + ' »' : ''}, avec Glose ${m.glose}.`,
    `Dossier d’origine : ${m.from}`, '',
    'Ce dossier contient le projet (projet-glose.json), ses sauvegardes horodatées et ses jalons (sauvegardes-glose), ses sources et ses enregistrements.', '',
    'Pour reprendre le travail à partir de cette copie :',
    '1. copiez ce dossier entier sur votre ordinateur (ne travaillez pas directement sur la clé) ;',
    '2. dans Glose : Fichier › Ouvrir un projet…, puis choisissez le dossier copié.', '',
    'Ce dossier contient vos entretiens : s’il est sur une clé USB, gardez-la chiffrée et en lieu sûr.', '',
    'Une copie plus ancienne se restaure aussi depuis Glose : indicateur d’enregistrement › Sauvegardes › Restaurer.', ''].join('\r\n');
}

/* ---------- état, rappel hebdomadaire ---------- */
function copyStatusText() {
  const s = copyState();
  if (!s.last) return 'Aucune copie hors de ' + THIS_PC + ' pour l’instant.';
  return `Dernière copie : ${copyWhen(s.last)}, dans « ${s.label || s.folder} » (${copyMo(s.bytes || 0)}).`;
}
const copyWhen = t => { const r = fmtRel(t); return /^\d/.test(r) ? 'le ' + r : r.charAt(0).toLowerCase() + r.slice(1); };
const copyLate = (s = copyState(), now = Date.now()) => s.last ? now - s.last > COPY_WEEK : now - (s.seen || now) > COPY_WEEK;
function copyBlock() {
  if (!copyAvail()) return '';
  const s = copyState(), late = copyLate(s);
  return `<div class="cpblock${late ? ' late' : ''}"><div><b>Copie hors de ${THIS_PC}</b><span>${esc(copyStatusText())} Les sauvegardes ci-dessous restent dans le dossier du projet : un vol ou une panne les emporte avec lui.</span>
    <span class="cpkey">${esc(COPY_CRYPT)}</span></div>
    <div class="btnrow"><button class="btn sm${late ? ' primary' : ''}" id="cpGo">${s.folder ? 'Mettre la copie à jour' : 'Sauvegarder une copie vers…'}</button>${s.folder ? '<button class="btn sm ghost" id="cpOther">Changer de dossier…</button>' : ''}</div></div>`;
}
function copyBind(m) {
  const g = $('#cpGo', m); if (g) g.onclick = () => { closeModal(); copyOut(); };
  const x = $('#cpOther', m); if (x) x.onclick = () => { closeModal(); copyOut({ pick: true }); };
}
function copyRemind() {
  if (!copyAvail() || COPY.busy) return;
  const s = copyState(), now = Date.now();
  if (!s.seen) { copySetState({ seen: now }); if (!s.last) return; }
  if (s.remind === false || !copyLate(s, now) || now - (s.asked || 0) < 2 * 864e5) return;
  if ($('#modal').style.display === 'flex' || $('#dlg').style.display === 'flex') return;   // jamais par-dessus une fenêtre
  copySetState({ asked: now });
  const msg = s.last ? `Dernière copie de « ${P.name} » hors de ${THIS_PC} : ${copyWhen(s.last).replace(/\.$/, '')}.` : `« ${P.name} » n’a encore aucune copie hors de ${THIS_PC} (clé USB, ShareDocs…).`;
  toast(msg, '', 12000, { label: s.folder ? 'Mettre à jour' : 'Sauvegarder…', run: () => copyOut() });
}
/* une copie ouverte comme projet : le dire, pour ne pas travailler sans le savoir loin de l'original */
async function copyOpenedNotice() {
  if (!copyAvail()) return;
  const m = await copyReadManifest(FS.dir.path);
  if (m && m.projectId === P.id && cpNorm(m.from) !== cpNorm(FS.dir.path))
    toast(`Ceci est une copie de sauvegarde, faite le ${fmtDay(m.date)}. Vos modifications seront enregistrées dans cette copie, pas dans l’original.`, '', 10000);
}
on('open', () => { setTimeout(() => { copyOpenedNotice(); copyRemind(); }, 5000); });
setInterval(copyRemind, 3 * 36e5);
// Fichier › Sauvegarder une copie vers… (menu de l'application, depuis l'enveloppe 7 ; sans effet avant)
NATIVE?.setMenuExtras?.([{ id: 'copyOut', label: 'Sauvegarder une copie vers…', menu: 'Fichier' }]).catch?.(() => { });
