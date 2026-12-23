/* Glose — © Enzo Jadot. Logiciel libre sous licence CeCILL v2.1 (voir LICENCE à la racine du dépôt). */
/* ---------- signaler un problème : jamais de données du projet ---------- */
const ERRLOG = [];
/* un message d'erreur peut citer un fichier ou un extrait : guillemets et chemins sont vidés avant d'entrer dans un rapport */
const errPropre = t => String(t).slice(0, 400).replace(/«[^»]*»|“[^”]*”|"[^"]*"|'[^']*'/g, x => /^'[a-z_$][\w$]*'$/.test(x) ? x : '« … »').replace(/(\bJSON\b[^:]*:).*/s, '$1 …').replace(/(?:\p{Lu}[^\s:(]*[ \t]+|\d+[ \t]+)*[^\s:(]+\.(?:docx?|odt|rtf|pdf|txt|md|xlsx?|ods|csv|json|qdpx|html?|vtt|srt|mp[34]|m4a|wav|ogg|flac|aac|mov|webm|png|jpe?g)\b/giu, '[fichier]').replace(/(^|[\s(])(?:file:\/\/|[A-Za-z]:)?[\\/][^)\n]*/g, '$1[chemin]');
window.addEventListener('error', e => { ERRLOG.push(`${new Date().toISOString().slice(11, 19)} ${errPropre(e.message)} (${(e.filename || '').split('/').pop()}:${e.lineno})`); if (ERRLOG.length > 20) ERRLOG.shift(); });
window.addEventListener('unhandledrejection', e => { ERRLOG.push(`${new Date().toISOString().slice(11, 19)} ${errPropre(e.reason?.message || e.reason)}`); if (ERRLOG.length > 20) ERRLOG.shift(); });
async function techInfo() {
  const i = NATIVE ? await NATIVE.info().catch(() => ({})) : {};
  return [`Glose ${APP_RELEASE} · format ${SCHEMA}`,
    NATIVE ? `Application ${i.shellVersion || '?'} · enveloppe niveau ${i.shell ?? '?'} · ${i.patched ? 'correctif d’interface ' + (i.version || APP_RELEASE) + ' installé' : 'interface d’origine'}` : 'Version web (sans application)',
    `Système : ${i.platform || navigator.platform}${i.arch ? ' ' + i.arch : ''}${i.osVersion ? ' ' + i.osVersion : ''}`, `Écran : ${screen.width}×${screen.height} · ${document.documentElement.classList.contains('dark') ? 'sombre' : 'clair'}${document.documentElement.classList.contains('hc') ? ', contraste augmenté' : ''}`,
    P ? `Projet ouvert : ${pl(P.documents.length, 'source(s)')}, ${pl(P.codes.length, 'code(s)')}, ${pl(P.refs.length, 'passage(s)')} — aucun contenu transmis` : 'Aucun projet ouvert',
    ERRLOG.length ? 'Dernières erreurs :\n' + ERRLOG.join('\n') : 'Aucune erreur enregistrée'].join('\n');
}
async function reportProblem() {
  const info = await techInfo();
  openModal('Signaler un problème ou une idée', `
    <p class="small">Décrivez ce que vous faisiez, ce qui s’est passé et ce que vous attendiez. Une capture d’écran aide beaucoup (ajoutez-la à votre message).</p>
    <textarea id="rpTxt" rows="6" placeholder="Ex. : en important un .srt de ShareDocs, les locuteurs ne sont pas reconnus…"></textarea>
    <label class="chk"><input type="checkbox" id="rpInfo" checked> joindre les informations techniques ci-dessous</label>
    <pre class="rpinfo">${esc(info)}</pre>
    <p class="small muted">Aucun texte, nom de source ou de code de votre projet n’est joint. Vérifiez votre message avant l’envoi s’il cite un entretien.</p>
    <div class="btnrow"><button class="btn primary" id="rpMail">Envoyer par e-mail</button><button class="btn" id="rpGh">Ouvrir sur GitHub</button><button class="btn ghost" data-mclose>Annuler</button></div>
    <p class="small muted">E-mail : ${CONTACT} · GitHub (compte nécessaire) : github.com/${REPO}/issues</p>`, m => {
    const body = () => $('#rpTxt', m).value.trim() + ($('#rpInfo', m).checked ? '\n\n---\n' + info : '');
    const title = () => ($('#rpTxt', m).value.trim().split('\n')[0] || 'Problème').slice(0, 80);
    const open = u => NATIVE ? NATIVE.openExternal(u) : window.open(u, '_blank');
    $('#rpMail', m).onclick = () => { open(`mailto:${CONTACT}?subject=${encodeURIComponent('[Glose ' + APP_VERSION + '] ' + title())}&body=${encodeURIComponent(body())}`); closeModal(); };
    $('#rpGh', m).onclick = () => { open(`https://github.com/${REPO}/issues/new?title=${encodeURIComponent(title())}&body=${encodeURIComponent(body().slice(0, 6000))}`); closeModal(); };
    setTimeout(() => $('#rpTxt', m)?.focus(), 30);
  });
}

/* ---------- mises à jour : une fiche latest.json publiée avec chaque version sur GitHub ---------- */
const cmpVer = (a, b) => { const x = String(a).split('.').map(Number), y = String(b).split('.').map(Number); for (let i = 0; i < 3; i++) { if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) - (y[i] || 0); } return 0; };
/* taille réelle des archives complètes (4.1.3 : 133 Mo Mac, 162 Mo Windows) ; la fiche de version ne la transmet pas */
const FULL_MO = { mac: 135, win: 165 };
const WEEK = 7 * 864e5;
// correctif urgent (données, sécurité) : une note de la fiche commence par « Important : », « Sécurité : » ou « Données : »
const urgentUpdate = info => (info.notes || []).some(n => /^\s*(important|s[ée]curit[ée]|donn[ée]es)\s*:/i.test(n));
/* décide si la vérification automatique présente cette version maintenant (la vérification manuelle présente toujours) */
function updateDue(info, p = prefs(), now = Date.now()) {
  if (p.skip === info.version) return false;                                        // « Ignorer cette version » des versions précédentes
  if (p.remind?.v === info.version && now < p.remind.until) return false;           // « Me le rappeler dans une semaine »
  if (info.patch && !urgentUpdate(info) && now - (p.patchShown || 0) < WEEK) return false;   // correctifs ordinaires : au plus une fois par semaine
  return true;
}
const frDate = d => new Date(d).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' });
function updateNotes(info) {
  const n = (info.notes || []).map(String).filter(Boolean);
  if (!n.length) return '';
  const li = xs => xs.map(x => { const t = x.replace(/^\s*(important|s[ée]curit[ée]|donn[ée]es)\s*:\s*/i, ''); return `<li>${esc(t.charAt(0).toLocaleUpperCase('fr') + t.slice(1))}</li>`; }).join('');
  return `<h4>Pour vous</h4><ul class="small upnotes">${li(n.slice(0, 3))}</ul>${n.length > 3 ? `<details class="small" style="margin:0 0 12px"><summary>${pl(n.length - 3, 'autre(s) changement(s)')}</summary><ul class="upnotes">${li(n.slice(3))}</ul></details>` : ''}`;
}
async function checkUpdates(manual) {
  if (!NATIVE?.checkUpdate) { if (manual) toast('Les mises à jour se vérifient dans l’application Glose (Mac ou Windows)'); return; }
  const p = prefs();
  if (!manual && (p.updates === false || Date.now() - (p.lastCheck || 0) < 20 * 3600e3)) return;
  savePref('lastCheck', Date.now());
  let info; try { info = await NATIVE.checkUpdate(); } catch (e) { if (manual) toast('Impossible de vérifier les mises à jour : ' + e.message, 'err', 6000); return; }
  const i = await NATIVE.info(); const cur = i.version || APP_RELEASE;
  if (!info?.version || cmpVer(info.version, cur) <= 0) { if (manual) toast(`Glose est à jour (version ${cur})`); return; }
  // 4.2 : ce correctif a déjà été essayé ici et n'a pas démarré (Glose est revenue d'elle-même à la version d'avant)
  if (info.failed) { if (manual) toast(`Le correctif ${info.failed} n’a pas pu démarrer sur cet ordinateur : Glose garde la version ${cur}. Aide › Signaler un problème nous aide à le corriger.`, 'err', 9000); return; }
  if (!manual && !updateDue(info, p)) return;
  if (info.patch) savePref('patchShown', Date.now());
  const win = i.platform === 'win32';
  const url = (win ? info.url_win : i.arch === 'arm64' ? info.url_arm64 : info.url_x64) || info.page;
  const head = `<p>Glose ${esc(info.version)}${info.date ? `, publiée le ${esc(frDate(info.date))}` : ''}. Vous utilisez la ${esc(cur)}.</p>${updateNotes(info)}`;
  const later = `<button class="btn" id="upLater" title="Glose vous la représentera dans une semaine ; Aide › Rechercher des mises à jour la montre à tout moment">Me le rappeler dans une semaine</button>`;
  const bindLater = m => { $('#upLater', m).onclick = () => { savePref('remind', { v: info.version, until: Date.now() + WEEK }); closeModal(); }; };
  if (info.patch) {
    // correctif : l'interface seule, installée sur le clic, sans retélécharger l'application
    const mo = Math.max(1, Math.round(info.patch.size / 1e6));
    openModal(`Correctif Glose ${info.version}`, `
      <div class="upkind patch"><span class="upk">Correctif</span><span>S’installe en quelques secondes, sans retélécharger l’application (${mo} Mo).</span></div>
      ${head}
      <p class="small muted">Glose enregistre et ferme votre projet, installe le correctif, puis redémarre : vous rouvrez le projet d’un clic. En cas de problème au démarrage, Glose revient d’elle-même à la version actuelle.</p>
      <div class="btnrow"><button class="btn primary" id="upPatch">Installer et relancer</button>${later}</div>`, m => {
      $('#upPatch', m).onclick = async e => {
        const b = e.currentTarget; b.disabled = true; b.textContent = 'Installation…';
        try { if (P) await closeProject(true); await NATIVE.installPatch(); }
        catch (err) { b.disabled = false; b.textContent = 'Installer et relancer'; toast('Le correctif n’a pas pu être installé : ' + err.message + '. Vous pouvez télécharger la version complète.', 'err', 9000); if (!P) showStart(); }
      };
      bindLater(m);
    });
    return;
  }
  // mise à jour complète : l'application elle-même change
  if (info.full?.assisted && NATIVE.fullDownload) return showFullAssisted(info, i, head, later, bindLater);
  const mo = info.full?.size ? Math.round(info.full.size / 1e6) : win ? FULL_MO.win : FULL_MO.mac;
  openModal(`Glose ${info.version} est disponible`, `
    <div class="upkind full"><span class="upk">Version complète</span><span>Cette version modifie l’application elle-même : il faut la retélécharger (environ ${mo} Mo).</span></div>
    ${i.keys?.length ? '<p class="small warnbox">Glose n’a pas pu vérifier elle-même la signature de cette version. Si vous ne l’attendiez pas, écrivez-nous avant de l’installer (Aide › Signaler un problème).</p>' : ''}
    ${head}
    <div class="box small"><b>Installer</b><ol>${manualSteps(i)}<li>Vos projets, vos réglages et le modèle d’assistance déjà installé ne bougent pas.</li></ol>${win ? '' : '<p class="muted">Si macOS dit « Glose est endommagée », c’est le même blocage : la parade est dans le mode d’emploi, chapitre 2 « Installer l’application ».</p>'}</div>
    <div class="btnrow"><button class="btn primary" id="upGo">Télécharger</button>${later}</div>`, m => {
    $('#upGo', m).onclick = () => { NATIVE.openExternal(url); closeModal(); toast('Téléchargement lancé dans votre navigateur', '', 5000); };
    bindLater(m);
  });
}
/* étapes à la main (téléchargement par le navigateur) : versions sans téléchargement assisté, ou en secours */
function manualSteps(i) {
  return i.platform === 'win32' ? `
      <li>Téléchargez l’archive Windows. Avant de l’ouvrir : clic droit sur l’archive › <b>Propriétés</b>, cochez <b>Débloquer</b> en bas si la case est présente, puis OK.</li>
      <li>Quittez Glose. Clic droit sur l’archive › <b>Extraire tout…</b>, choisissez le dossier qui contient déjà le dossier « Glose » et remplacez-le (vos raccourcis continuent de fonctionner).</li>
      <li>Ouvrez Glose. Si Windows affiche « Windows a protégé votre ordinateur » : <b>Informations complémentaires</b> › <b>Exécuter quand même</b>. Cela peut revenir à chaque version complète, tant que Glose n’est pas signée.</li>` : `
      <li>Téléchargez l’archive (${i.arch === 'arm64' ? 'Mac Apple Silicon' : 'Mac Intel'}), puis ouvrez-la d’un double-clic.</li>
      <li>Quittez Glose et glissez la nouvelle Glose dans <b>Applications</b>, en choisissant « Remplacer ».</li>
      <li>Ouvrez Glose. Si macOS la bloque : cliquez <b>Terminé</b>, ouvrez <b>Réglages Système › Confidentialité et sécurité</b>, et en bas cliquez <b>Ouvrir quand même</b> (le mot de passe du Mac est demandé). Cela revient à chaque version complète, tant que Glose n’est pas signée par Apple.</li>`;
}
/* 4.2 : version complète téléchargée, vérifiée (empreinte et signature), décompressée dans Téléchargements (ou image disque
   ouverte, sur Mac) ; ce que Glose a déposé part à la corbeille au premier lancement de la nouvelle version ;
   l'utilisateur la glisse à la place de l'ancienne. Rien n'est remplacé sans lui. */
let fullProgressBound = false;
function showFullAssisted(info, i, head, later, bindLater) {
  const win = i.platform === 'win32', mo = Math.max(1, Math.round(info.full.size / 1e6));
  const loc = info.location || {};
  const browserUrl = (win ? info.url_win : i.arch === 'arm64' ? info.url_arm64 : info.url_x64) || info.page;
  openModal(`Glose ${info.version} est disponible`, `
    <div id="upIntro">
      <div class="upkind full"><span class="upk">Version complète</span><span>${mo} Mo, à installer vous-même en deux minutes. Glose la télécharge et la vérifie pour vous.</span></div>
      ${head}
    </div>
    <div id="upFull">
      ${!win && info.full.dmg ? '<p class="small">Glose la télécharge depuis GitHub, vérifie qu’elle vient bien de Glose et ouvre sa fenêtre d’installation : vous n’aurez plus qu’à la glisser sur Applications. Rien ne traîne ensuite : Glose efface ce qu’elle a téléchargé dès que la nouvelle version est ouverte.</p>'
        : `<p class="small">Glose la télécharge depuis GitHub, vérifie qu’elle vient bien de Glose et la range dans <b>Téléchargements</b>. Vous n’aurez plus qu’à la glisser à la place de l’ancienne ; une fois la nouvelle version ouverte, Glose met ce dossier à la corbeille.</p>
      ${win ? '' : '<p class="small muted">Si macOS demande l’accès au dossier Téléchargements, cliquez <b>Autoriser</b> (sinon, Glose la range dans son propre dossier).</p>'}`}
      <p class="small muted">Vos projets et vos réglages ne changent pas. Vous pouvez continuer à travailler pendant le téléchargement.</p>
      <div class="btnrow"><button class="btn primary" id="upFullGo">Télécharger et vérifier</button>${later}</div>
    </div>`, m => {
    bindLater(m);
    const box = $('#upFull', m);
    const intro = $('#upIntro', m);
    const fail = msg => {
      setModalTitle('Le téléchargement n’a pas abouti'); if (intro) intro.hidden = false;
      const bad = /empreinte|signature|taille|gros/.test(msg);
      box.innerHTML = `<p class="small" role="alert">${bad ? 'Le fichier reçu n’est pas identique à celui publié (coupure ou altération en route).' : esc(msg.charAt(0).toUpperCase() + msg.slice(1)) + '.'} <b>Rien n’a été installé, votre Glose n’a pas changé.</b></p>
        ${bad ? `<p class="small muted">Détail : ${esc(msg)}.</p>` : ''}
        <div class="btnrow"><button class="btn primary" id="upFullGo">Réessayer</button><button class="btn" id="upFullBrowser">Télécharger avec le navigateur</button></div>
        <details class="small"><summary>Installer à la main, avec le navigateur</summary><ol>${manualSteps(i)}</ol></details>`;
      $('#upFullGo', box).onclick = go;
      $('#upFullBrowser', box).onclick = () => { NATIVE.openExternal(browserUrl); closeModal(); toast('Téléchargement lancé dans votre navigateur', '', 5000); };
    };
    const ready = r => {
      const cur = r.current || loc;
      const warnPlace = !win && (cur.translocated || cur.inDownloads) ? `<p class="small warnbox">La Glose que vous utilisez n’est pas dans <b>Applications</b>${cur.translocated ? ' (macOS la fait tourner depuis un emplacement provisoire)' : ''} : glissez la nouvelle directement dans <b>Applications</b>, puis supprimez l’ancienne.</p>` : '';
      // Mac rangée ailleurs que dans Applications (dossier Applications personnel, autre dossier) : on nomme ce dossier-là
      const macDir = !win && !cur.translocated && !cur.inDownloads && cur.inApplications === false && cur.parent ? cur.parent : null;
      const folderName = String(r.folder).split(/[\\/]/).pop();
      const where = r.where === 'reglages' ? `dans un dossier de Glose (« ${esc(folderName)} »), car l’accès à Téléchargements a été refusé` : `dans Téléchargements › « ${esc(folderName)} »`;
      setModalTitle(`Glose ${r.version} est prête à installer`); if (intro) intro.hidden = true;
      // projet ouvert : « Créer un jalon puis quitter » garde l'état du projet avant la mise à jour, jamais effacé
      const mile = !!P && FS.mode === 'fs', saves = !!P && FS.mode !== 'demo';
      // fermeture automatique : la fenêtre d'installation passe devant, inutile de revenir dans Glose pour la quitter.
      // Pas quand Glose tourne hors de l'emplacement habituel : il faut d'abord lire les consignes particulières.
      const auto = !warnPlace && !macDir;
      const quitStep = auto ? `<li>Glose ${mile ? 'enregistre le projet, en garde une copie qu’elle n’effacera jamais (jalon)' : saves ? 'enregistre votre travail' : 'se ferme'}${saves ? ', puis se ferme' : ''} d’elle-même dans quelques secondes.</li>`
        : mile ? '<li>Cliquez <b>Créer un jalon puis quitter</b> : Glose enregistre le projet, en garde une copie qu’elle n’effacera jamais, puis se ferme.</li>'
        : `<li>Cliquez <b>${saves ? 'Enregistrer et quitter' : 'Quitter Glose'}</b> ci-dessous${saves ? ' : Glose enregistre votre travail puis se ferme' : ''}.</li>`;
      const AUTO_S = 5;
      const startAuto = quit => {
        box.dataset.auto = auto ? '1' : '0';
        if (!auto) return;
        const p = document.createElement('p'); p.className = 'small warnbox'; p.id = 'upAuto'; p.setAttribute('role', 'status');
        p.innerHTML = `${saves ? (mile ? 'Glose crée un jalon, enregistre' : 'Glose enregistre') + ' et se ferme' : 'Glose se ferme'} dans <b>${AUTO_S}</b> s, pour que vous glissiez la nouvelle version. <button class="btn ghost" id="upStay">Ne pas fermer</button>`;
        box.prepend(p);
        let n = AUTO_S; const b = p.querySelector('b');
        const stop = () => { clearInterval(t); p.remove(); };
        const t = setInterval(async () => {
          if (!document.body.contains(p)) return clearInterval(t);
          if (--n > 0) { b.textContent = n; return; }
          stop();
          const m = $('#upMile', box); if (m) m.click(); else await quit();
        }, 1000);
        p.querySelector('#upStay').onclick = stop;
        box.querySelectorAll('#upMile, #upQuit').forEach(x => x.addEventListener('click', stop));
      };
      const quitBtns = mile ? '<button class="btn primary" id="upMile">Créer un jalon puis quitter</button><button class="btn" id="upQuit">Enregistrer et quitter</button>'
        : `<button class="btn primary" id="upQuit">${saves ? 'Enregistrer et quitter' : 'Quitter Glose'}</button>`;
      // enregistrement vérifié avant de fermer : si l'écriture échoue, Glose reste ouverte (closeProject ignore l'échec)
      const saveOk = async () => {
        if (!P || FS.mode === 'demo') return true;
        for (let k = 0; SAVE.saving && k < 50; k++) await new Promise(res => setTimeout(res, 100));
        if (await save(true)) return true;
        toast('Enregistrement impossible : Glose reste ouverte. Réessayez, ou téléchargez une sauvegarde avant de quitter.', 'err', 10000); return false;
      };
      const bindMile = after => { const b = $('#upMile', box); if (b) b.onclick = async () => {
        b.disabled = true;
        try {
          if (!(await saveOk())) { b.disabled = false; return; }
          const t0 = SAVE.lastBackup;
          await backup('jalon-Avant-mise-a-jour-' + String(r.version).replace(/\./g, '-'));
          if (SAVE.lastBackup === t0) throw new Error('la sauvegarde n’a pas pu être écrite');
          log(`Jalon créé avant la mise à jour vers Glose ${r.version}.`); await save(true);
        }
        catch (e) { b.disabled = false; toast('Jalon impossible : ' + e.message + '. Rien n’a été fermé.', 'err', 8000); return; }
        await after();
      }; };
      if (r.dmg) {   // Mac, image disque : sa fenêtre « glissez sur Applications » est ouverte
        box.innerHTML = `<p class="small" role="status"><b>Glose ${esc(r.version)} est prête</b>, vérifiée. Sa fenêtre d’installation est ouverte (image disque « ${esc(folderName)} »).</p>
          ${warnPlace}
          <ol class="small">
            ${quitStep}
            ${macDir ? `<li>Dans la fenêtre « Glose ${esc(r.version)} », glissez Glose dans le dossier où se trouve l’actuelle (<code>${esc(macDir)}</code>) et choisissez <b>Remplacer</b>.</li>` : `<li>Dans la fenêtre « Glose ${esc(r.version)} », glissez Glose sur <b>Applications</b> et choisissez <b>Remplacer</b>.${cur.writable === false ? ' Le Finder demande alors le mot de passe du Mac.' : ''}</li>`}
            <li>Ouvrez Glose${macDir ? '' : ' depuis Applications'} : c’est la ${esc(r.version)}. Elle éjecte et efface l’image disque d’elle-même peu après.</li>
          </ol>
          <div class="btnrow">${quitBtns}<button class="btn" id="upShow">Montrer la fenêtre d’installation</button></div>`;
        const quit = async () => { if (!(await saveOk())) return; if (P) await closeProject(true); NATIVE.quitApp(); };
        $('#upQuit', box).onclick = quit; bindMile(quit);
        $('#upShow', box).onclick = () => NATIVE.fullReveal();
        startAuto(quit);
        return;
      }
      box.innerHTML = `<p class="small" role="status"><b>Glose ${esc(r.version)} est prête</b>, vérifiée, ${where}. ${win ? 'L’Explorateur' : 'Le Finder'} vient de l’afficher.</p>
        ${warnPlace}
        <ol class="small">${win ? `
          ${quitStep}
          <li>Glissez le nouveau dossier « Glose » dans le dossier qui contient l’actuel${cur.parent ? ` (<code>${esc(cur.parent)}</code>, que Glose ouvre en quittant)` : ''}. Windows propose de remplacer des fichiers : choisissez <b>Remplacer les fichiers dans la destination</b>.${cur.writable === false ? ' Windows demandera aussi une autorisation d’administrateur : cliquez <b>Continuer</b>.' : ''} Vos raccourcis continuent de fonctionner.</li>
          <li>Ouvrez Glose : c’est la ${esc(r.version)}.</li>` : `
          ${quitStep}
          ${macDir ? `<li>Dans la fenêtre du Finder, glissez la nouvelle Glose dans le dossier où se trouve l’actuelle (<code>${esc(macDir)}</code>) et choisissez <b>Remplacer</b>.</li>
          <li>Ouvrez Glose depuis ce dossier : c’est la ${esc(r.version)}.</li>` : `<li>Dans la fenêtre du Finder, glissez la nouvelle Glose sur <b>Applications</b>, dans la colonne de gauche, et choisissez <b>Remplacer</b>.${cur.writable === false ? ' Le Finder demande alors le mot de passe du Mac.' : ''}</li>
          <li>Ouvrez Glose depuis Applications : c’est la ${esc(r.version)}.</li>`}`}
        </ol>
        ${r.guide ? `<p class="small muted">Ces étapes sont aussi dans le fichier « ${esc(String(r.guide).split(/[\\/]/).pop())} », à côté de la nouvelle version.</p>` : ''}
        <div class="btnrow">${quitBtns}<button class="btn" id="upShow">Montrer la nouvelle version</button>${win ? '<button class="btn ghost" id="upShowCur">Montrer l’actuelle</button>' : ''}</div>`;
      const quit = async () => { if (!(await saveOk())) return; if (P) await closeProject(true); if (win) await NATIVE.appReveal().catch(() => { }); NATIVE.quitApp(); };   // Windows : les deux dossiers ouverts, prêts pour le glisser
      $('#upQuit', box).onclick = quit; bindMile(quit);
      $('#upShow', box).onclick = () => NATIVE.fullReveal();
      if (win) $('#upShowCur', box).onclick = () => NATIVE.appReveal();
      startAuto(quit);
    };
    async function go() {
      setModalTitle(`Téléchargement de Glose ${info.version}`); if (intro) intro.hidden = true; progOubli('maj');
      box.innerHTML = `<p class="small" id="upStep" role="status" aria-live="polite">Téléchargement…</p><div class="prog" role="progressbar" aria-label="Téléchargement de Glose ${esc(info.version)}" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0"><i style="width:0%"></i></div>
        <div class="btnrow" style="margin-top:12px"><button class="btn" id="upCancel">Annuler</button></div>`;
      $('#upCancel', box).onclick = () => NATIVE.fullCancel();
      try { ready(await NATIVE.fullDownload()); }
      catch (e) { const msg = String(e.message || e).replace(/^Error invoking remote method '[^']+': (Error: )?/, ''); if (/annulé/.test(msg)) { closeModal(); toast('Téléchargement annulé : rien n’a été installé'); } else fail(msg); }
    }
    if (!fullProgressBound && NATIVE.onFullProgress) {
      fullProgressBound = true;
      NATIVE.onFullProgress(p => {
        const st = document.getElementById('upStep'), bar = document.querySelector('#upFull .prog'); if (!st) return;
        if (p.step === 'download') {
          const pc = p.total ? Math.floor(100 * p.got / p.total) : 0, txt = `${Math.round(p.got / 1e6)} Mo sur ${Math.round(p.total / 1e6)}`;
          // texte annoncé par les lecteurs d'écran : tous les 10 % seulement
          if (Math.floor(pc / 10) !== Number(st.dataset.dix ?? -1)) { st.dataset.dix = Math.floor(pc / 10); st.textContent = `Téléchargement… ${txt}`; }   // des Mo plutôt qu'un % : rien à comparer à la barre, qui suit la courbe commune
          if (bar) { progBar(bar.firstElementChild, p.total ? p.got / p.total : 0, 'maj'); bar.setAttribute('aria-valuenow', pc); bar.setAttribute('aria-valuetext', txt); bar.title = txt; }
        }
        else if (p.step === 'extract') { st.textContent = info.full?.dmg ? 'Fichier vérifié. Ouverture de la fenêtre d’installation…' : 'Fichier vérifié. Décompression…'; if (bar) { progBar(bar.firstElementChild, 1, 'maj'); bar.setAttribute('aria-valuenow', 100); } const c = document.getElementById('upCancel'); if (c) c.disabled = true; }
      });
    }
    $('#upFullGo', m).onclick = go;
  });
}
function askUpdateConsent() {
  return new Promise(res => openModal('Mises à jour', `<p>Glose peut vérifier une fois par jour, au démarrage, si une nouvelle version est disponible.</p>
    <p class="small muted">Seule la question « quelle est la dernière version ? » est envoyée à GitHub : aucune donnée de vos projets, aucun identifiant. Réglable à tout moment dans les Réglages.</p>
    <div class="btnrow"><button class="btn primary" id="ucYes">Vérifier automatiquement</button><button class="btn" id="ucNo">Non merci</button></div>`, m => {
    $('#ucYes', m).onclick = () => { savePref('updates', true); closeModal(); res(true); };
    $('#ucNo', m).onclick = () => { savePref('updates', false); closeModal(); res(false); };
  }));
}

/* ---------- nouveautés de la version (3.9.1 : présentation soignée) ----------
   À la première ouverture après une mise à jour : la version, une phrase, les nouveautés principales en cartes (avec un
   bouton qui y mène), les améliorations plus petites, et — si l'on a sauté des versions — ce qu'elles apportaient. */
const NEWS = {
  // image : fichier de app/img (origine et droits : design/annonce/LISEZ-MOI.md). Invisible tant que APP_RELEASE < 4.3
  '4.3.2': { title: 'Des panneaux plus réguliers', items: ['Sélecteurs en pilule partout ; la source et le code choisis portent la même pastille claire', 'Livre de codes : les noms longs s’affichent en entier', 'Colonne de gauche : tout est aligné, et les noms de codes ont plus de place', 'Analyses : les exports sont de vrais boutons'] },
  '4.3.1': { title: 'Une barre du haut plus nette', items: ['Barre du haut : l’onglet choisi est une pastille claire, en relief', 'Connexion à Claude : le dossier d’échange reste à jour, même sur un disque lent'] },
  '4.3': { nom: 'Verbatim', image: 'verbatim',
    title: 'Écouter, et noter mot pour mot', lead: 'Un entretien vaut par les mots de la personne. Glose les écrit sur votre ordinateur, les souligne à l’écoute, signale ce dont il doute, et ne remplace jamais un mot sans vous.',
    cards: [
      { ic: 'voix', t: 'La transcription par locuteur', d: 'Glose écrit tout seul qui dit quoi. À vérifier si l’on se coupe la parole ou à quatre et plus.' },
      { ic: 'interface', t: 'Une nouvelle interface', d: 'Des panneaux nets autour du texte, et une page qui se remplit pendant la transcription.' },
    ] },
  '4.2': { title: 'Vos projets à l’abri, une page pour lire', lead: 'Glose protège mieux vos projets, se lit comme une page annotée et se met à jour en sûreté. Vos projets et vos codages ne changent pas.',
    cards: [
      { ic: 'history', t: 'Vos projets à l’abri', d: 'Un jalon jamais effacé avant chaque nouvelle version, et une copie vers une clé USB ou un dossier synchronisé : Fichier › Sauvegarder une copie vers…', go: { label: 'Ouvrir les sauvegardes', when: () => !!P && FS.mode === 'fs', run: () => showBackups() } },
      { ic: 'surligne', t: 'Une page annotée', d: 'Les codes en glose dans la marge quand la fenêtre est large, les locuteurs en petites capitales, des titres en sérif. Bouton Marge pour revenir aux bandes.' },
      { ic: 'lire', t: 'Reprendre la lecture', d: 'Chaque source rouvre là où vous l’aviez laissée, texte et audio ; l’accueil du projet propose « Reprendre la lecture ».' },
      { ic: '⤓', t: 'Des mises à jour sûres', d: 'Chaque mise à jour est signée. Les versions complètes se téléchargent et se vérifient d’elles-mêmes ; Glose enregistre et se ferme, il ne reste qu’à glisser la nouvelle.' },
    ],
    items: ['Tableaux d’analyse intégrés : lavis d’encre au lieu de cases colorées, co-occurrences en triangle, tuiles arrondies', 'Nouvelle icône : un G d’encre dont un passage, en rouge, est codé ; sur Mac, une fenêtre « glissez Glose sur Applications »', 'Fenêtre de codage : elle suit le passage quand le texte défile et reste entière à l’écran après une longue sélection', 'Analyses : relier ou déplier des échos ne ramène plus en haut ; survoler un code proposé ne fait plus bouger le texte', 'Claude Desktop : l’extension Glose s’installe de nouveau, et Glose propose de la mettre à jour quand elle date d’une version précédente', 'Mode sombre plus lisible, icônes accordées au texte, menus qui naissent du point cliqué ; « Animations : Non » respecté partout', 'Retirer une source se rattrape avec « Annuler » ; les erreurs restent affichées jusqu’à ce que vous les fermiez', 'Sécurité : l’interface n’a plus accès au réseau, les liens vers d’autres sites sont confirmés avant ouverture', 'Réglages › Mises à jour : « Recevoir les préversions », pour essayer les versions avant leur sortie'] },
  '4.2.5': { title: 'Annulation et mémos réparés', items: ['Annuler la relecture d’un fichier source rend aussi l’ancien texte ; avant, seuls les codages revenaient, posés au mauvais endroit', 'Mémos de la marge : après la correction d’un texte ou la relecture d’un fichier source, les mémos attachés à un passage suivent ce passage au lieu de se retrouver en face d’un autre'] },
  '4.2.4': { title: 'Import réparé', items: ['Importer des sources : après un premier import, les suivants ne faisaient plus rien, sans message, jusqu’à ce qu’on relance Glose ; ils fonctionnent de nouveau'] },
  '4.2.3': { title: 'Plus fluide', items: ['Dépliages en douceur : sous-codes, dossiers, sections de l’inspecteur, sources dans la recherche et blocs repliables s’ouvrent et se referment en glissant', 'Plus de sauts : quand une liste change (statut d’une source, code replié, source repliée dans la recherche), les lignes glissent à leur place, et la liste garde sa position au lieu de remonter tout en haut', 'Arbre des codes : les boutons « Tout replier » et « Tout déplier », qui débordaient du volet, sont de nouveau visibles'] },
  '4.2.2': { title: 'Retouches', items: ['Toutes les pastilles glissent de la même façon : statut de la source, outils d’analyse, sous-onglets de Comparer et menu des Réglages s’y ajoutent', 'Marge : l’étiquette d’un code proposé ne s’affiche plus au mauvais endroit après un redimensionnement, ni par-dessus la fenêtre de codage ; modifier la note d’une correspondance met aussi la source à jour', 'Fenêtre de codage : le surlignage « en attente » suit l’étendue choisie (paragraphe, phrase ou tour de parole) ; un en-tête « Favoris et récents » quand des favoris occupent les touches 1 à 9', 'Mode sombre : les avertissements et la pastille des mémos prennent un ocre plus lisible sur le fond sombre'] },
  '4.2.1': { title: 'Retouche', items: ['Barre du haut et sélecteurs : la pastille glisse d’un onglet à l’autre au lieu de s’effacer puis de réapparaître'] },
  '4.1.5': { title: 'Confidentialité tenue', items: ['Confidentialité : quand « respecter la confidentialité » est cochée, le livre de codes (exemple type), le journal, le tableau des passages (.csv), les figures, l’export Obsidian et le rapport l’appliquent aussi ; le lieu, l’établissement ou le contact d’une personne pseudonymisée ne sortent plus', 'Pseudonymisation par mot entier : « Paul » ne transforme plus « Paulette », et « PAUL » ou « paul » sont remplacés aussi (y compris dans ce que lit Claude)', 'Mises à jour : la fenêtre donne la vraie taille à télécharger, les changements qui vous concernent et les étapes exactes pour macOS et Windows', 'Les correctifs ordinaires sont proposés au plus une fois par semaine, ceux qui protègent vos données tout de suite ; « Me le rappeler dans une semaine » remplace « Ignorer »', 'Texte d’aide plus lisible et contour bien visible autour de l’élément actif au clavier', 'Un seul numéro de version partout ; « Signaler un problème » précise l’application et le correctif installés', 'Barre du haut : l’indicateur « Enregistré · heure » n’est plus coupé quand la fenêtre est moyennement large'] },
  '4.1.4': { title: 'Retouche', items: ['Liste des passages : au survol d’un passage, les boutons Déplacer, Code et Retirer se rangent sur la ligne de « ± contexte » et « citer » au lieu de les recouvrir ; « citer » redevient cliquable'] },
  '4.1.3': { title: 'Sauvegardes protégées', items: ['Sauvegardes : celles prises avant une opération risquée (suppression de code, fusion, import…) ne sont plus effacées au bout de quelques heures ; les sauvegardes courantes s’espacent avec le temps au lieu de disparaître', 'Jalons : « Créer un jalon… », dans la fenêtre des sauvegardes, garde pour toujours une version nommée du projet (version envoyée au directeur, avant la soutenance…)', 'Fusionner ou supprimer un code ne détache plus en silence les mémos qui lui étaient liés ; l’exemple type suit la fusion', 'Écran Cas : la colonne « Passages codés » compte aussi la parole du locuteur rattaché au cas', 'Inspecteur : le rôle « Enquêteur » s’affiche en entier', 'Sélection : un horodatage [00:01:05] coupé au bord de la sélection n’est plus codé', 'Import PDF : protection contre une faille connue de la bibliothèque qui lit les PDF'] },
  '4.1.2': { title: 'Retouche', items: ['Marge : l’étiquette d’un code proposé, au survol de sa bande pointillée, n’est plus coupée au bord du paragraphe'] },
  '4.1.1': { title: 'Cinquante couleurs', items: ['Palette des codes : cinquante teintes au lieu de douze, toutes aussi douces et choisies pour se distinguer le plus possible ; le nuancier les range par teinte', 'Dans le nuancier, les teintes déjà prises par un autre code sont estompées (son nom au survol)', 'À l’ouverture d’un projet, les codes qui partageaient une couleur en reçoivent une propre, leurs surlignages avec ; les autres ne bougent pas, les couleurs choisies à la main non plus, et l’original est gardé dans les sauvegardes', 'Premier correctif installé sans retélécharger Glose'] },
  '4.1': { title: 'Correctifs en un clic', lead: 'Désormais, quand une version ne change que l’interface, elle s’installe en quelques secondes, sans retélécharger Glose.', items: ['Mises à jour : un correctif est présenté comme tel (« s’installe en quelques secondes »), une mise à jour complète aussi (« à retélécharger ») ; rien ne s’installe sans votre clic', 'Un correctif n’est accepté que s’il vient du dépôt de Glose et que son empreinte correspond ; le mode d’emploi suit', 'Si un correctif ne démarrait pas, Glose reviendrait de lui-même à la version précédente ; Réglages › Général permet aussi de revenir à l’origine', 'Cette version-ci est une mise à jour complète : c’est elle qui apprend à Glose à installer les correctifs', 'Fenêtre de codage : elle ne sursaute plus au survol d’un code proposé quand elle s’ouvre au-dessus du passage', 'Modifier un paragraphe : un appel de note en exposant (ou un italique) ne s’étend plus à tout le texte saisi ; les passages déjà touchés sont réparés à l’ouverture du projet'] },
  '4.0.2': { title: 'Finitions', items: ['Écrans d’analyse, de recherche, des cas, de méthode et d’export centrés dans une colonne, au lieu d’être collés à gauche', 'Cartes de passage : l’en-tête passe à la ligne au lieu de déborder sur le texte', 'Liste des sources : une icône par indicateur (média, pseudonymisée, non citable, exclue de Claude) ; le filtre d’état retrouve ses marges', 'Inspecteur d’un code : le nuancier tient sur une ligne'] },
  '4.0.1': { title: 'Correctifs', lead: 'L’ouverture des projets est plus sûre, l’affichage plus net et plus rapide.', items: ['Ouvrir un projet depuis l’accueil : « Ouverture de… » pendant le chargement, et un message clair (avec accès aux sauvegardes) si le projet ne peut pas être ouvert — plus jamais un clic sans effet', 'Projets aux données inhabituelles (un code rangé sous lui-même, des couleurs non standard) : ils s’ouvrent normalement', 'Colonne de gauche plus claire et plus nette ; fenêtre plus chaude sous la translucidité de macOS ; surlignages un peu plus présents', 'Longs entretiens : défilement et affichage plus rapides', 'Mode sombre : titres du livre de codes et bouton principal accordés'] },
  '4.0': { title: 'Une nouvelle allure', lead: 'Glose change de visage : plus calme, plus net, fait pour lire et coder des heures. Vos projets et vos codages ne changent pas.',
    cards: [
      { ic: 'lire', t: 'Une page faite pour lire', d: 'Un sérif contemporain, un papier doux, ni blanc ni noir purs. Les horodatages s’effacent, les intervenants ressortent.' },
      { ic: 'verre', t: 'Le verre, là où l’on navigue', d: 'La colonne de gauche et les barres laissent deviner le bureau (macOS, Windows 11). La page et l’inspecteur restent opaques, pour le calme.' },
      { ic: 'palette', t: 'Des couleurs accordées', d: 'Douze teintes de même intensité ; un sous-code prend une nuance de son parent. Vos couleurs ont été converties, l’original est gardé dans les sauvegardes.' },
      { ic: 'surligne', t: 'La légende se range', d: 'Une pastille « N codes » en haut de la source : tous les codes, un seul, ou aucun surligné. Le passage choisi ressort, les autres restent visibles.' },
    ],
    items: ['Fenêtre de codage : « Non citable » et « Mémo » à côté de l’extrait, « Étendre » sur une seule ligne, le code avant son parent', 'Inspecteur : bornes sur une ligne, « Décoder » devient une gomme, à l’écart des actions courantes', 'Propositions dans la marge : une bande en pointillés à côté des bandes de codage (une étiquette « Code ? » en mode étiquettes)', 'Accueil : projets récents avec leurs couleurs et des dates comme « Il y a 3 jours »', 'Icônes redessinées, d’un seul trait ; pluriels exacts partout', 'Mode sombre accordé ; « Réduire la transparence » et « Réduire les animations » sont respectés'] },
  '3.9.1': { title: 'Finitions', lead: 'Quelques détails soignés, pour un outil plus agréable au quotidien.', items: ['Petits boutons plus lisibles, en pastilles, avec un seul style dans toute l’application', 'Près du bas de l’écran, la fenêtre de codage s’ouvre au-dessus de la sélection', 'Les icônes sont bien centrées sur leurs boutons', 'Corriger le texte d’une source n’est plus présenté comme « exceptionnel »', 'Glose devient un logiciel libre, sous licence CeCILL (voir « À propos »)'] },
  '3.9': { title: 'Une assistance qui sait se taire', lead: 'Glose met en avant le bon code — et ne dit rien quand rien ne convient. Tout est calculé sur votre ordinateur.',
    cards: [
      { ic: '◎', t: 'Une mise en avant fiable', d: 'Glose apprend de vos codages : un code n’est « proposé » que s’il est quasi sûr. Sur un vrai projet, 9 fois sur 10 le code du chercheur.', go: { label: 'Fiabilité sur ce projet', when: () => P && typeof iaReady === 'function' && iaReady(), run: () => showSettings('ia') } },
      { kbd: 'Tab', t: 'Tab pour appliquer', d: 'Le code mis en avant s’applique d’une touche. Entrée et les chiffres gardent leur effet.' },
      { ic: '⇄', t: 'Échos entre entretiens', d: 'Le même point, abordé dans un autre entretien : sur le passage codé, et en pointillés dans Analyses › Comparer. À vous de les relier.', go: { label: 'Ouvrir Comparer', when: () => !!P, run: () => { UI.ana = UI.ana || {}; UI.ana.tab = 'cmp'; if (typeof A !== 'undefined' && A.cmp) A.cmp.sub = 'links'; setView('ana'); renderAll(); } } },
      { ic: '⤓', t: 'Bien plus léger', d: '470 Mo à télécharger au lieu de 3 Go : le modèle de rédaction est retiré, et ses 2,9 Go libérés s’il était installé.' },
    ] },
  '3.8': { items: ['Fenêtre de codage : une seule suggestion, le code de votre grille qui convient', '« Parent › Nom » dans la fenêtre de codage crée un code directement sous son parent', 'Locuteurs : un × retire une fausse détection sans toucher au texte', 'Application plus légère (environ 15 % de moins à télécharger) et plus rapide à démarrer'] },
  '3.7': ['Assistance locale bien plus juste : nouveau modèle de langue (bge-m3), choisi et réglé sur de vrais entretiens', 'Fenêtre de codage : un code est mis en avant quand il se détache nettement', 'Recherche : résultats classés par pertinence (mots, sens et occurrences mêlés), ou dans l’ordre du texte, au choix', 'Les titres, lignes de sommaire, fiches d’entretien et noms de locuteurs ne faussent plus les résultats'],
  '3.6': ['Assistance locale : un modèle de langue tourne sur votre ordinateur — aucun texte n’est envoyé, rien n’est codé sans vous', 'Fenêtre de codage : le code qui correspond est mis en avant (« proposé ») ; au survol, le passage qui le justifie.', 'Clic droit › Passages semblables, dans tout le corpus, à coder d’un coup', 'Inspecteur d’un code : passages qui pourraient en relever, passages à revoir, codes qui se recoupent', 'Recherche : les passages proches par le sens, même sans le mot cherché', 'Claude peut aussi chercher par le sens (calcul local, mêmes règles de confidentialité)', 'Un seul interrupteur dans les Réglages pour tout désactiver', 'Réglages refaits : six rubriques, aperçu du texte, et pour chaque réglage s’il vaut sur cet ordinateur ou dans ce projet'],
  '3.5': ['Analyses : une page d’accueil qui présente chaque outil, puis un sélecteur pour passer de l’un à l’autre ; Glose rouvre le dernier utilisé', 'Recherche : résultats regroupés par source, contexte plus large, navigation au clavier (↑ ↓, Espace, Entrée), cocher toute une source d’un coup', 'Cas : un vrai tableau, trié d’un clic sur une colonne, modifiable en lot ; le détail d’un cas s’ouvre à droite', 'Méthode : le livre de codes se lit comme un document et se modifie sur place ; le journal devient une chronologie filtrable ; la fiabilité suit trois étapes', 'Exports : une galerie de sorties, chacune avec sa page', 'Les volets latéraux n’apparaissent que s’ils ont quelque chose à montrer ; la colonne de gauche se replie (⌘\\)', 'Beaucoup plus rapide sur les gros corpus (enregistrement, lexique, codage dans un long entretien)'],
  '3.4': ['Nouveau logo, en léger relief', 'Lecteur audio et vidéo en bas du texte (la vidéo flotte dans un coin, déplaçable) ; le paragraphe en cours de lecture est signalé, et le texte peut suivre la lecture', 'Légende des codes plus lisible : un clic isole un code, avec le nombre de passages', 'Les mémos liés à un passage apparaissent dans la marge : un clic les ouvre, modifiables sur place', 'Analyses : dans la liste des passages, déplacez, ajoutez ou retirez un code au survol, ou plusieurs à la fois', 'Un passage codé sur plusieurs paragraphes garde une barre continue', 'Un clic dans le texte ramène le volet de droite sur la source'],
  '3.3': ['Dossiers pour ranger les sources (une source peut être dans plusieurs) : « Par dossier » en haut de la liste', 'Fiche de l’entretien dans l’inspecteur : durée, mode, consentement, conditions…', 'Renommer une source : double-clic ou F2', 'Analyses › Comparer : correspondances entre passages, tableau par thème, proximité, convergences et silences', 'Relier deux passages : clic droit sur une sélection › Relier à un autre passage', 'Table des enquêtés et pseudonymes (Excel), dans Exports', 'Le clignotement prend la couleur du code ; barres de marge à la hauteur exacte du passage'],
  '3.2': ['Vérification des mises à jour (une fois par jour, réglable)', 'Animations sobres ; elles suivent le réglage « Réduire les animations » de macOS', 'Supprimer un code, un cas, un mémo ou un codage se fait tout de suite, avec « Annuler » dans le message', 'Réglages séparés : vos préférences de lecture (pour tous vos projets) et celles du projet', 'Modèles de projet pour la sociologie, l’histoire, la science politique et le droit', 'Premiers pas guidés dans un nouveau projet', 'Aide › Signaler un problème (e-mail ou GitHub, sans données du projet)', 'Recherche dans le corpus beaucoup plus rapide sur les gros corpus', 'Sécurité renforcée : Glose n’accède qu’aux dossiers que vous avez ouverts'],
};
// les anciennes entrées (simples listes) deviennent { items }
for (const [k, v] of Object.entries(NEWS)) if (Array.isArray(v)) NEWS[k] = { items: v };
const verCmp = (a, b) => { const x = String(a).split('.').map(Number), y = String(b).split('.').map(Number); for (let i = 0; i < 3; i++) { const d = (x[i] || 0) - (y[i] || 0); if (d) return d; } return 0; };
const GI_NEWS = {
  voix: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"/>',
  interface: '<rect x="3" y="4" width="18" height="16" rx="3"/><path d="M9 4v16M13 9h4M13 13h4"/>',
  '⤓': '<path d="M12 4.5v11M7.5 11l4.5 4.5 4.5-4.5M5 19.5h14"/>',
  lire: '<path d="M12 5v16"/><path d="M16 13h2"/><path d="M16 9h2"/><path d="M20.001 19A2 2 0 0 0 22 17V5a2 2 0 0 0-1.999-2L16 3.002A5 5 0 0 0 12 5a5 5 0 0 0-4-2H4a2 2 0 0 0-2 2v12a2 2 0 0 0 1.999 2H8a5 5 0 0 1 4 2 5 5 0 0 1 4-2z"/><path d="M6 13h2"/><path d="M6 9h2"/>',
  verre: '<path d="M12.83 2.18a2 2 0 0 0-1.66 0L2.6 6.08a1 1 0 0 0 0 1.83l8.58 3.91a2 2 0 0 0 1.66 0l8.58-3.9a1 1 0 0 0 0-1.83z"/><path d="M2 12a1 1 0 0 0 .58.91l8.6 3.91a2 2 0 0 0 1.65 0l8.58-3.9A1 1 0 0 0 22 12"/><path d="M2 17a1 1 0 0 0 .58.91l8.6 3.91a2 2 0 0 0 1.65 0l8.58-3.9A1 1 0 0 0 22 17"/>',
  palette: '<path d="M12 22a1 1 0 0 1 0-20 10 9 0 0 1 10 9 5 5 0 0 1-5 5h-2.25a1.75 1.75 0 0 0-1.4 2.8l.3.4a1.75 1.75 0 0 1-1.4 2.8z"/><circle cx="13.5" cy="6.5" r=".6" fill="currentColor"/><circle cx="17.5" cy="10.5" r=".6" fill="currentColor"/><circle cx="6.5" cy="12.5" r=".6" fill="currentColor"/><circle cx="8.5" cy="7.5" r=".6" fill="currentColor"/>',
  surligne: '<path d="m9 11-6 6v3h9l3-3"/><path d="m22 12-4.6 4.6a2 2 0 0 1-2.8 0l-5.2-5.2a2 2 0 0 1 0-2.8L14 4"/>', get history() { return LU_PATH.history; } };   // LU_PATH (icons.js) est chargé après ce fichier
const newsIcon = ch => GI_NEWS[ch] ? `<svg class="gi" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${GI_NEWS[ch]}</svg>` : gi(ch);
function whatsNew() {
  const lastR = localStorage.getItem('glose:lastRelease'), lastV = localStorage.getItem('glose:lastVersion');
  localStorage.setItem('glose:lastVersion', APP_VERSION); localStorage.setItem('glose:lastRelease', APP_RELEASE);
  if (!lastR && !lastV) return false;                                   // première ouverture : la visite guidée s'en charge
  const from = lastR || (lastV === APP_VERSION ? APP_VERSION + '.0' : lastV);
  const vs = Object.keys(NEWS).filter(v => verCmp(v, from) > 0 && verCmp(v, APP_RELEASE) <= 0).sort((a, b) => -verCmp(a, b));
  if (!vs.length) return false;
  showNews(vs);
  return true;
}
// dernière version installée qui porte un nom (4.3 « Verbatim »…), ou undefined
const newsNommee = () => Object.keys(NEWS).filter(v => NEWS[v].nom && verCmp(v, APP_RELEASE) <= 0).sort((a, b) => -verCmp(a, b))[0];
function showNews(vs) {
  // la version qui porte la présentation : la plus récente qui a des cartes, sinon la plus récente
  const hero = vs.find(v => NEWS[v].cards) || vs[0]; const H = NEWS[hero];
  // une grande version à image tient dans la fenêtre sans défiler : ses correctifs rejoignent la ligne repliée
  const newer = H.image ? [] : vs.filter(v => verCmp(v, hero) > 0), older = vs.filter(v => v !== hero && !newer.includes(v));
  const shown = vs[0];
  const cards = (H.cards || []).map((c, i) => `<div class="nw-card" style="--i:${i}"><div class="nw-ic">${c.kbd ? `<kbd>${esc(c.kbd)}</kbd>` : newsIcon(c.ic)}</div><h4>${esc(c.t)}</h4><p>${esc(c.d)}</p>${c.go && (!c.go.when || c.go.when()) ? `<button class="lnk" data-nwgo="${i}">${esc(c.go.label)} ›</button>` : ''}</div>`).join('');
  const list = items => `<ul class="nw-list">${items.map(x => `<li>${gi('✓')}<span>${esc(x)}</span></li>`).join('')}</ul>`;
  const html = `<div class="nw">
    <div class="nw-hero${H.image ? ' nw-image nw-img-' + H.image : ''}"><div class="nw-title"><span class="nw-brand">Glose<span>.</span></span> <b>${esc(shown)}</b></div>${H.nom ? `<div class="nw-nom">${esc(H.nom)}</div>` : ''}</div>
    ${H.title || H.lead ? `<div class="nw-intro">${H.title ? `<div class="nw-sub">${esc(H.title)}</div>` : ''}${H.lead ? `<p class="nw-lead">${esc(H.lead)}</p>` : ''}</div>` : ''}
    ${cards ? `<div class="nw-cards">${cards}</div>` : ''}
    ${!H.cards && H.items ? `<div class="nw-sec">${list(H.items)}</div>` : ''}
    ${H.cards && H.items ? `<div class="nw-sec"><h5>Aussi dans la ${esc(hero)}</h5>${list(H.items)}</div>` : ''}
    ${newer.map(v => `<div class="nw-sec"><h5>Et dans la ${esc(v)}${NEWS[v].title ? ' · ' + esc(NEWS[v].title.toLowerCase()) : ''}</h5>${list(NEWS[v].items || [])}</div>`).join('')}
    ${older.length ? `<details class="nw-sec nw-past"><summary>Depuis votre dernière ouverture, ${older.length > 1 ? `les versions ${esc(older[older.length - 1])} à ${esc(older[0])} ont` : `la version ${esc(older[0])} a`} aussi apporté…</summary>${older.map(v => `<h5>${esc(v)}${NEWS[v].title ? ' · ' + esc(NEWS[v].title) : ''}</h5>${list([...(NEWS[v].cards || []).map(c => c.t + ' — ' + c.d), ...(NEWS[v].items || [])])}`).join('')}</details>` : ''}
    <div class="nw-foot">${NATIVE ? '<button class="lnk txt" data-act="manual">Tout le détail dans le mode d’emploi</button>' : '<span class="muted small">Tout le détail dans le mode d’emploi.</span>'}<button class="btn primary" data-mclose>Continuer</button></div>
  </div>`;
  openModal(`Nouveautés de Glose ${shown}`, html, M => {
    M.querySelector('.mbox').classList.add('news');
    $$('[data-nwgo]', M).forEach(b => b.onclick = () => { const c = H.cards[+b.dataset.nwgo]; closeModal(); c.go.run(); });
    setTimeout(() => M.querySelector('.nw-foot .btn.primary')?.focus(), 50);
  });
}
/* n'ouvre une fenêtre d'information que si aucune autre n'est affichée (sinon elle la remplacerait) */
const busyUI = () => ['#modal', '#dlg', '#palette'].some(s => $(s)?.style.display === 'flex') || !['', 'none'].includes($('#tour')?.style.display || '');
async function startup32(tries = 0) {
  if (busyUI()) { if (tries < 60) setTimeout(() => startup32(tries + 1), 2000); return; }
  if (whatsNew()) return;
  if (!NATIVE) return;
  if (prefs().updates === undefined) { if (localStorage.getItem('glose:toured') || localStorage.getItem('glose:recent')) { if (await askUpdateConsent()) checkUpdates(); } return; }
  checkUpdates();
}
