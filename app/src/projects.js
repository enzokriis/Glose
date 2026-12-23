/* Glose — © Enzo Jadot. Logiciel libre sous licence CeCILL v2.1 (voir LICENCE à la racine du dépôt). */
/* ---------- supprimer un projet ---------- */
async function deleteProjectDialog(path, name) {
  const current = !path && P; if (current && FS.mode === 'demo') { toast('Le projet d’exemple n’est pas enregistré : il n’y a rien à supprimer'); return; }
  if (!current && !path) return;
  name = name || P?.name;
  const native = !!NATIVE && (current ? FS.dir?.native : true);
  const folder = current ? FS.dir?.path : path;
  if (current && FS.mode === 'idb') {
    if (!(await askConfirm(`Supprimer le projet « ${name} » ?`, 'Le projet est stocké dans ce navigateur : il sera effacé définitivement. Exportez d’abord une sauvegarde si besoin (menu Sauvegardes).', { ok: 'Supprimer définitivement', danger: true }))) return;
    const id = P.id; await closeProject(true); await idbDel('project'); await mirOublier(id); toast('Projet supprimé'); showStart(); return;
  }
  openModal(`Supprimer le projet « ${name} »`, `
    <div class="delopts">
      <label class="radio"><input type="radio" name="delw" value="glose" checked><span><b>Le projet Glose seulement</b><br><span class="muted small">Codages, cas, mémos, journal, sauvegardes de Glose et copies des enregistrements faites par Glose. <b>Vos fichiers sources (entretiens, PDF, notes…) restent en place</b> dans le dossier.</span></span></label>
      <label class="radio"><input type="radio" name="delw" value="all"><span><b>Tout le dossier, sources comprises</b><br><span class="muted small"><code>${esc(folder || '')}</code></span></span></label>
    </div>
    ${current ? '<label class="chk"><input type="checkbox" id="delBk"> exporter d’abord une sauvegarde complète (.json)</label>' : ''}
    <p class="muted small">${native ? 'Les éléments sont placés dans la Corbeille ' + (THIS_PC === 'ce Mac' ? 'du Mac' : 'de l’ordinateur') + ' : vous pouvez les récupérer tant qu’elle n’est pas vidée.' : 'Attention : dans le navigateur, la suppression est définitive.'}</p>
    <div class="btnrow"><button class="btn danger" id="delGo">Supprimer</button><button class="btn ghost" data-mclose>Annuler</button></div>`, m => {
    $('#delGo', m).onclick = async () => {
      const all = $('[name="delw"]:checked', m).value === 'all';
      if (all && !(await askConfirm('Mettre tout le dossier à la Corbeille ?', `Le dossier « ${folder} » et tous les fichiers qu’il contient, y compris vos sources, seront placés dans la Corbeille.`, { ok: 'Tout mettre à la Corbeille', danger: true }))) return;
      try {
        if (current && $('#delBk', m)?.checked) await saveBlob(new Blob([serialize()], { type: 'application/json' }), `${safeName(P.name)}-sauvegarde-finale-${stamp()}.json`, 'Sauvegarde Glose', { 'application/json': ['.json'] });
        let id = current ? P.id : null;
        if (!id && native) { try { const f = await NATIVE.readFile(pjoin(folder, PROJECT_FILE)); if (f) id = JSON.parse(new TextDecoder().decode(f.data)).id; } catch { } }
        closeModal();
        if (current) { await closeProject(true); }
        if (native) {
          if (all) await NATIVE.trash(folder);
          else for (const x of [PROJECT_FILE, BACKUP_DIR, MEDIA_DIR, LOCK_FILE, '.glose-ia']) { const p = pjoin(folder, x); if (await NATIVE.stat(p)) await NATIVE.trash(p); }
          localStorage.setItem('glose:recent', JSON.stringify(recentList().filter(r => r.path !== folder)));
        } else if (FS.dir) {
          const dir = FS.dir; for (const x of [PROJECT_FILE, BACKUP_DIR, MEDIA_DIR, '.glose-ia']) { try { await dir.removeEntry(x, { recursive: true }); } catch { } }
          await idbDel('lastDir');
        }
        if (id) await mirOublier(id, native ? folder : FS.dir);
        if (!(await mirAilleurs(id, folder))) { await aiForget(id); await trOublierProjet(id); }   // dossier dupliqué : l'autre s'en sert encore
        toast(native ? 'Projet placé dans la Corbeille' : 'Projet supprimé', '', 5000);
        showStart();
      } catch (e) { toast('Suppression impossible : ' + e.message, 'err', 7000); }
    };
  });
}

