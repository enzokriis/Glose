/* Glose — © Enzo Jadot. Logiciel libre sous licence CeCILL v2.1 (voir LICENCE à la racine du dépôt). */
/* ===================== Déposer des fichiers n'importe où dans la fenêtre =====================
   Un seul endroit écoute les fichiers venus du Finder ou de l'Explorateur, sur tous les onglets et sur
   l'accueil. Le tri décide de la suite ; chaque sorte de fichier passe ensuite par son import habituel :
   textes et transcriptions (importDialog), sauvegarde Glose, tableau de cas, projet REFI-QDA, sons. */
const DEPOT_TABLES = ['csv', 'xlsx', 'xlsm', 'ods'], DEPOT_QDPX = ['qdpx', 'qde'];
// Whisper écrit souvent le même entretien dans plusieurs formats : on garde le plus riche
const DEPOT_RANG = ['json', 'srt', 'vtt', 'tsv', 'txt'];
const depotExt = n => (/\.([^.]+)$/.exec(n) || ['', ''])[1].toLowerCase();
const depotNu = n => norm(n.split('/').pop().replace(/\.[^.]+$/, ''));
const depotListe = L => L.slice(0, 3).map(n => `« ${n} »`).join(', ') + (L.length > 3 ? ` et ${L.length - 3} de plus` : '');

/* chemin d'un fichier déposé, relatif au dossier du projet ; null s'il vient d'ailleurs (ou dans un navigateur) */
function cheminRelatif(racine, chemin) {
  if (!racine || !chemin) return null;
  const R = racine.replace(/\/+$/, '').split('/'), C = chemin.split('/'), cle = x => x.normalize('NFC').toLowerCase();
  if (C.length <= R.length || R.some((x, i) => cle(x) !== cle(C[i]))) return null;
  const r = C.slice(R.length); return r[0] === BACKUP_DIR || r[0] === MEDIA_DIR ? null : r.join('/');
}
const cheminProjet = f => FS.mode === 'fs' && FS.dir?.native ? cheminRelatif(FS.dir.path, NATIVE.pathForFile(f)) : null;
const memeChemin = (a, b) => !!a && !!b && a.normalize('NFC').toLowerCase() === b.normalize('NFC').toLowerCase();
function sourceDeja(f) {
  const p = cheminProjet(f);
  if (p) return P.documents.find(d => memeChemin(d.path, p) || (d.parties || []).some(x => memeChemin(x.path, p)));
  return P.documents.find(d => !d.path && d.sourceModified && d.sourceModified === f.lastModified && norm(d.name) === depotNu(f.name));
}
/* un fichier qui est déjà dans le dossier du projet reste suivi, qu'il soit déposé ou choisi dans la fenêtre d'import */
{
  const base = importFile;
  importFile = function (file, path, ...r) { return base.call(this, file, path || (sourceDeja(file) ? null : cheminProjet(file)), ...r); };
}

/* où en est la fenêtre : 'accueil', 'projet', 'import' (fenêtre d'import ouverte) ou null (dépôt impossible) */
function depotLieu() {
  const vu = id => { const e = document.getElementById(id); return !!e && !!e.firstChild && getComputedStyle(e).display !== 'none'; };
  if (vu('dlg') || vu('palette') || vu('tour')) return null;
  if (vu('modal')) { const m = $('#modal'); return P && $('#ifiles', m) && !m._importing ? 'import' : null; }
  if (vu('start')) return $('#start').classList.contains('busy') ? null : 'accueil';
  return P ? 'projet' : null;
}

/* trie les fichiers sans rien importer */
async function depotTrier(files) {
  const T = { textes: [], sons: [], tables: [], qdpx: [], sauvegardes: [], doublons: [], refus: [] };
  for (const f of files) {
    const ext = depotExt(f.name);
    if (AUDIO_EXT.includes(ext)) T.sons.push(f);
    else if (DEPOT_QDPX.includes(ext)) T.qdpx.push(f);
    else if (DEPOT_TABLES.includes(ext)) T.tables.push(f);
    else if (ext === 'json') { let o = null; try { o = JSON.parse(await f.text()); } catch { } (o?.app === 'glose' ? T.sauvegardes : T.textes).push(f); }
    // un .tsv est une transcription Whisper s'il a une colonne « text », un tableau sinon
    else if (ext === 'tsv') (/(^|\t)\s*text\s*(\t|\r|\n|$)/i.test((await f.slice(0, 2000).text()).split('\n')[0]) ? T.textes : T.tables).push(f);
    else if (SUPPORTED.includes(ext)) T.textes.push(f);
    else T.refus.push(f);
  }
  const rang = f => DEPOT_RANG.indexOf(depotExt(f.name));
  T.textes = T.textes.filter(f => {
    const mieux = rang(f) > 0 && T.textes.some(g => g !== f && depotNu(g.name) === depotNu(f.name) && rang(g) >= 0 && rang(g) < rang(f));
    if (mieux) T.doublons.push(f); return !mieux;
  });
  return T;
}

async function depotAssocier(d, f) {
  const path = cheminProjet(f);
  if (path) {
    const ext = depotExt(f.name), video = ['mp4', 'mov', 'm4v', 'webm'].includes(ext);
    d.media = { path, name: f.name, type: f.type || (video ? 'video/' : 'audio/') + ({ m4a: 'mp4', mp3: 'mpeg' }[ext] || ext) };
    mediaURLs.delete(d.id); log(`Média associé à « ${d.name} » : ${f.name}`); touch();
  } else { toast('Copie de l’enregistrement…', '', 600000); await attachMedia(d, f); }
}
/* sons : associés à la source de même nom ; les autres vont à la transcription si Glose sait la faire, sinon à la source ouverte */
async function depotSons(sons, non) {
  const projet = P, reste = [], faits = [], rates = [];
  const associer = async (d, f) => { try { await depotAssocier(d, f); faits.push(d.name); } catch (e) { console.error(e); rates.push(f.name); } };
  for (const f of sons) {
    const L = P.documents.filter(d => [d.name, d.path || ''].some(n => n && (norm(n) === depotNu(f.name) || depotNu(n) === depotNu(f.name))));
    const d = L.find(d => !d.media);
    if (d) await associer(d, f); else if (!L.length) reste.push(f);
    if (P !== projet) return;
  }
  if (reste.length && typeof trDialogue === 'function' && trDispo()) {
    trDialogue(reste.map(f => { const path = cheminProjet(f); return path ? { nom: f.name, path } : { nom: f.name, file: f }; }));
  } else if (reste.length) {
    const d = UI.view === 'code' && docById(UI.docId);
    if (reste.length === 1 && d && !d.media) {
      if (await askConfirm('Associer cet enregistrement à la source ouverte ?', `« ${reste[0].name} » sera lié à « ${d.name} », pour écouter le texte en le lisant.`, { ok: 'Associer' })) { if (P !== projet) return; await associer(d, reste[0]); }
    } else non.push(`${depotListe(reste.map(f => f.name))} : aucune source de ce nom. Déposez l’enregistrement avec sa transcription (même nom), ou ouvrez d’abord la source à laquelle l’associer`);
  }
  if (rates.length) non.push(`${depotListe(rates)} : l’enregistrement n’a pas pu être copié`);
  if (faits.length) { renderLeft(); renderInspector(); rerenderIfCode(); toast(faits.length > 1 ? `${faits.length} enregistrements associés` : `Enregistrement associé à « ${faits[0]} »`); }
}

async function depotRecevoir(files, dossiers = []) {
  const lieu = depotLieu(); if (!lieu) return;
  if (!files.length) { if (dossiers.length) toast('Glose importe des fichiers, pas un dossier entier : ouvrez le dossier et déposez les fichiers qu’il contient', 'err'); return; }
  const T = await depotTrier(files), refus = dossiers.concat(T.refus.map(f => f.name));
  if (lieu === 'accueil') {
    if (T.sauvegardes.length) return $('#openJson').onchange({ target: { files: T.sauvegardes } });
    return toast('Ouvrez ou créez d’abord un projet, puis déposez vos fichiers dans la fenêtre', 'err');
  }
  if (FS.mode === 'demo') return toast('Le projet d’exemple ne permet pas d’importer : créez votre propre projet');
  const projet = P, deja = T.textes.map(f => [f, sourceDeja(f)]).filter(x => x[1]), neufs = T.textes.filter(f => !deja.some(x => x[0] === f));
  if (neufs.length) {
    if (lieu !== 'import') await importDialog();
    const i = $('#ifiles', $('#modal')); if (P !== projet || !i) return;
    await i.onchange({ target: { files: neufs, closest: s => i.closest(s) } });
    if (P !== projet) return;
  } else if (deja.length) {
    if (lieu === 'import') closeModal();
    openDoc(deja[0][1].id); toast(deja.length > 1 ? 'Ces sources sont déjà dans le projet' : `« ${deja[0][1].name} » est déjà dans le projet`);
  }
  const non = [], tt = $('#toast');   // ce qui n'a pas été pris est toujours dit, en une fois, avec les erreurs de l'import
  if (neufs.length && tt.classList.contains('show') && tt.classList.contains('err')) non.push(tt.firstChild.textContent);
  if (T.sons.length) await depotSons(T.sons, non);
  if (P !== projet) return;
  if (T.qdpx.length) { if (lieu === 'import') closeModal(); await importQdpx(T.qdpx[0]).catch(e => toast('Import REFI-QDA impossible : ' + e.message, 'err')); }
  else if (T.tables.length) await importCaseTable(T.tables[0]);
  if (T.sauvegardes.length) non.push(`${depotListe(T.sauvegardes.map(f => f.name))} : c’est une sauvegarde de projet Glose, à déposer sur l’écran d’accueil`);
  if (refus.length) non.push(`${depotListe(refus)} : Glose ne lit pas ce type de fichier`);
  const trop = T.qdpx.slice(1).concat(T.qdpx.length ? T.tables : T.tables.slice(1));
  if (trop.length) non.push(`${depotListe(trop.map(f => f.name))} : à déposer séparément, un projet ou un tableau à la fois`);
  if (non.length) toast(non.join('. '), 'err');
  else if (T.doublons.length && neufs.length) toast(`${pl(neufs.length, 'source(s) importée(s)')}. Même transcription en plusieurs formats : seul le plus complet est gardé`, '', 6000);
}

{
  let interne = false, voile = null, t;
  const montrer = lieu => {
    clearTimeout(t);
    if (lieu) t = setTimeout(() => montrer(null), 400);   // filet : certains systèmes ne signalent pas la sortie de la fenêtre
    else if (!voile) return;
    if (!voile) { voile = document.createElement('div'); voile.id = 'depot'; voile.setAttribute('aria-hidden', 'true'); document.body.append(voile); voile.offsetWidth; }
    if (lieu && voile.dataset.lieu !== lieu) {
      voile.dataset.lieu = lieu;
      voile.innerHTML = lieu === 'accueil' ? '<div><b>Déposez une sauvegarde Glose pour l’ouvrir</b><span>Pour des entretiens, ouvrez d’abord un projet</span></div>'
        : '<div><b>Déposez pour importer</b><span>Textes, transcriptions, enregistrements, tableaux de cas</span></div>';
    }
    voile.classList.toggle('on', !!lieu);
  };
  // les glissers internes (codes, passages, sources, dossiers) ne sont pas des fichiers : on ne s'en mêle pas
  const fichiers = e => !interne && !!e.dataTransfer?.types.includes('Files');
  window.addEventListener('dragstart', () => { interne = true; }, true);
  window.addEventListener('dragend', () => { interne = false; }, true);
  for (const n of ['dragenter', 'dragover']) window.addEventListener(n, e => {
    if (!fichiers(e)) return; e.preventDefault(); e.stopImmediatePropagation();
    const lieu = depotLieu(); e.dataTransfer.dropEffect = lieu ? 'copy' : 'none'; montrer(lieu);
  }, true);
  window.addEventListener('dragleave', e => { if (fichiers(e) && !e.relatedTarget) montrer(null); }, true);
  window.addEventListener('drop', e => {
    if (!fichiers(e)) { interne = false; return; } e.preventDefault(); e.stopImmediatePropagation(); montrer(null);
    // à lire tout de suite : la liste se vide dès la fin de l'événement
    const F = [...e.dataTransfer.files], E = [...e.dataTransfer.items].filter(i => i.kind === 'file').map(i => i.webkitGetAsEntry?.());
    const dossier = i => !!E[i]?.isDirectory;
    depotRecevoir(F.filter((f, i) => !dossier(i)), F.filter((f, i) => dossier(i)).map(f => f.name)).catch(err => { console.error('dépôt', err); toast('Import impossible : ' + err.message, 'err'); });
  }, true);
}
