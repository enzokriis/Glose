/* Glose — © Enzo Jadot. Logiciel libre sous licence CeCILL v2.1 (voir LICENCE à la racine du dépôt). */
/* ===================== Claude : passerelle avec Claude Desktop (extension MCP « Glose pour Claude ») =====================
   Principe : Glose écrit, dans un dossier d'échange local, une vue FILTRÉE du projet ouvert (contexte.json).
   L'extension, lancée par Claude Desktop, ne lit que ce fichier : jamais le projet lui-même.
   - interrupteur par projet (P.settings.ai), désactivé par défaut ; désactivé = fichiers effacés ;
   - sources « ne jamais citer » et sources exclues : absentes ; passages non citables : remplacés ;
   - pseudonymisation (table du projet, pseudonymes des locuteurs et des sources) ;
   - Claude ne modifie rien : il dépose des suggestions, que vous acceptez ou refusez dans Glose ;
   - chaque lecture par Claude est notée dans le journal du projet. */

const AI = { dir: null, timer: null, logPos: 0, sugs: [], lastCtx: '', selTimer: null };
const AI_REDACT = '[passage non communiqué]';
const aiOn = () => !!(P && P.settings.ai && NATIVE && FS.mode !== 'demo');
const aiDocAllowed = d => d.privacy !== 'nocite' && !d.aiExclude && !d.tr;      // une transcription en cours n'est lue qu'une fois finie
const aiPairs = d => pseudoPairs(d);
function aiStrictes() { const L = LOT_CONF?.get('strictes') || nomPaires(pairesProjet(null, true)); LOT_CONF?.set('strictes', L); return L; }
function aiPseudo(t, d) {
  if (P.settings.aiPseudo === false && d?.privacy !== 'pseudo') return d ? t : pseudoApply(t, aiStrictes());      // sans la table : au moins les sources marquées
  return pseudoApply(t, aiPairs(d));
}
function aiSlice(d, s, e) {
  const rx = P.restricted.filter(x => x.docId === d.id && !x.orphan && x.start < e && x.end > s).sort((a, b) => a.start - b.start);
  let out = '', pos = s;
  for (const x of rx) { if (x.start > pos) out += d.text.slice(pos, x.start); if (x.end > pos) { out += AI_REDACT; pos = x.end; } }
  if (pos < e) out += d.text.slice(pos, e);
  return aiPseudo(out, d);
}
function aiDocName(d) { return d.privacy === 'pseudo' ? (d.pseudonym || 'Source pseudonymisée') : aiPseudo(d.name, d); }
function aiAttrs(d) {
  const o = {};
  for (const a of P.attributes) { const v = d.attrs?.[a.id]; if (!v) continue; const c = attrConf(a, d, true); if (c === '') continue; if (c != null) { o[aiPseudo(a.name, null)] = c; continue; } o[aiPseudo(a.name, null)] = aiPseudo(attrDisplay(a, v), d); }
  return o;
}
function aiContext() {
  const docs = P.documents.filter(aiDocAllowed);
  const ok = new Set(docs.map(d => d.id));
  const cnt = new Map(); for (const r of P.refs) if (!r.orphan && ok.has(r.docId)) cnt.set(r.codeId, (cnt.get(r.codeId) || 0) + 1);
  const ctx = {
    format: 'glose-claude/1', genere: new Date().toISOString(), glose: APP_VERSION,
    projet: { id: P.id, nom: aiPseudo(P.name, null) }, nettoyage: 1,
    regles: [
      'Ces données viennent d’un projet de recherche qualitative ouvert dans Glose. Elles ont été filtrées par le chercheur.',
      `Les passages remplacés par « ${AI_REDACT} » sont confidentiels : ne cherchez pas à les reconstituer.`,
      'Certains noms ont pu être remplacés par des pseudonymes : utilisez-les tels quels.',
      'Vous ne pouvez rien modifier directement : vos propositions (codages, mémos, définitions) sont soumises au chercheur, qui les accepte ou les refuse dans Glose.',
      'Pour citer un passage, indiquez la source et le numéro de paragraphe (§).',
    ],
    sources: docs.map(d => {
      const ps = paras(d);
      return {
        id: d.id, nom: aiDocName(d), type: d.kind, attributs: aiAttrs(d), statut: d.status === 'done' ? 'traitée' : d.status === 'wip' ? 'en cours' : 'à traiter',
        pseudonymisee: d.privacy === 'pseudo', ...(d.transcript ? { transcription: relEtat(d) } : {}),
        locuteurs: Object.entries(d.speakers || {}).map(([l, s]) => ({ nom: aiPseudo(l, d), role: ROLES[s.role] || '' })),
        paragraphes: ps.map(p => aiSlice(d, p.start, p.end)),
      };
    }),
    sources_non_communiquees: P.documents.length - docs.length,
    codes: codesInTreeOrder().map(({ code: c }) => ({ id: c.id, nom: aiPseudo(c.name, null), chemin: aiPseudo(codePath(c.id), null), parent: c.parentId || null, definition: aiPseudo(c.memo || '', null), inclusion: aiPseudo(c.incl || '', null), exclusion: aiPseudo(c.excl || '', null), passages: cnt.get(c.id) || 0 })),
    codages: P.refs.filter(r => !r.orphan && ok.has(r.docId)).map(r => { const d = docById(r.docId); const t = aiSlice(d, r.start, r.end); return { id: r.id, code: r.codeId, source: r.docId, debut: paraIndexAt(d, r.start) + 1, fin: paraIndexAt(d, Math.max(r.start, r.end - 1)) + 1, citation: t.length > 800 ? t.slice(0, 800) + '…' : t, ...(r.comment ? { annotation: aiPseudo(r.comment, d) } : {}) }; }),
  };
  if (P.settings.aiMemos) ctx.memos = P.memos.map(m => ({ id: m.id, titre: aiPseudo(m.title, null), texte: aiPseudo(m.text || '', null) }));
  if (P.settings.aiCases) ctx.noms_propres = P.cases.items.map(k => aiPseudo(k.name, null));
  if (P.settings.aiCases) ctx.cas = P.cases.items.map(k => ({ id: k.id, nom: aiPseudo(k.name, null), type: aiPseudo(caseTypeById(k.typeId)?.name || '', null) }));
  return ctx;
}
const aiEnc = o => new TextEncoder().encode(JSON.stringify(o, null, 1));
async function aiBridge() { if (!AI.dir) AI.dir = await NATIVE.bridgeDir(); return AI.dir; }
async function aiWriteState(ferme) {
  if (!NATIVE) return; const dir = await aiBridge();
  await NATIVE.writeAtomic(pjoin(dir, 'etat.json'), aiEnc({ app: 'glose', version: APP_VERSION, enabled: !ferme && aiOn(), open: !ferme && !!P && FS.mode !== 'demo', projet: P && !ferme ? { id: P.id, nom: aiPseudo(P.name, null) } : null, maj: new Date().toISOString() }));
}
async function aiWriteContext(force) {
  if (!aiOn()) return; const dir = await aiBridge();
  const ctx = aiContext(); const s = JSON.stringify(ctx.sources.map(x => x.paragraphes.length)) + ctx.codes.length + ctx.codages.length + P.modified;
  if (!force && s === AI.lastCtx) return; AI.lastCtx = s;
  await aiPoser('contexte.json', aiEnc(ctx), P.id);
}
/* écritures et effacements du dossier d'échange passent l'un après l'autre : une écriture lente, encore en route quand on
   désactive Claude ou qu'on ferme le projet, ne doit pas reposer le fichier après son effacement */
function aiPoser(nom, donnees, id) {
  const f = (AI.file || Promise.resolve()).then(() => aiOn() && P.id === id && !AI.ferme ? NATIVE.writeAtomic(pjoin(AI.dir, nom), donnees) : null);
  AI.file = f.catch(() => { }); return f;
}
const aiSoon = debounce(() => { if (aiOn()) aiWriteContext().catch(e => console.warn('claude', e)); }, 2500);
async function aiClearFiles() {
  if (!NATIVE) return; const dir = await aiBridge();
  AI.lastCtx = '';
  return AI.file = (AI.file || Promise.resolve()).then(async () => { for (const f of ['contexte.json', 'selection.json', 'sens.bin']) await NATIVE.remove(pjoin(dir, f)).catch(() => { }); });
}
/* Claude désactivé, ou projet supprimé : ce qui reste du projet dans le dossier d'échange part aussi, propositions en attente
   (elles citent les sources) et trace des lectures (déjà recopiée dans le journal). Rien ne bouge pour les autres projets. */
async function aiEffacer(id) {
  if (!NATIVE || !id) return; const dir = await aiBridge(), sd = pjoin(dir, 'suggestions');
  for (const e of (await NATIVE.list(sd).catch(() => [])).filter(e => !e.dir)) {
    try { const r = await NATIVE.readFile(pjoin(sd, e.name)); if (r && JSON.parse(new TextDecoder().decode(r.data)).projet === id) await NATIVE.remove(pjoin(sd, e.name)); } catch { }
  }
  const f = await NATIVE.readFile(pjoin(dir, 'acces.jsonl')).catch(() => null), cle = 'glose:aiLogPos:'; if (!f) return;
  const autre = l => { try { return JSON.parse(l).projet !== id; } catch { return false; } }, reste = t => t.split('\n').filter(l => l && autre(l)).map(l => l + '\n').join('');
  const txt = new TextDecoder().decode(f.data), neuf = reste(txt);
  for (const k of Object.keys(localStorage).filter(k => k.startsWith(cle))) localStorage.setItem(k, String(reste(txt.slice(0, +localStorage.getItem(k) || 0)).length));      // chaque projet garde sa place dans la trace
  localStorage.removeItem(cle + id);
  if (neuf) await NATIVE.writeAtomic(pjoin(dir, 'acces.jsonl'), new TextEncoder().encode(neuf)); else await NATIVE.remove(pjoin(dir, 'acces.jsonl'));
}
/* au lancement, aucun projet ouvert : un arrêt brutal a pu laisser la dernière vue transmise */
if (NATIVE) setTimeout(async () => { try { if (!P) await aiClearFiles(); if (!P) await aiWriteState(); } catch (e) { console.warn('claude', e); } }, 400);
async function aiShutdown() { if (!NATIVE) return; try { await aiClearFiles(); await aiWriteState(true); } catch { } }
async function aiForget(id) { if (NATIVE) { await aiClearFiles().catch(() => { }); await aiEffacer(id).catch(() => { }); } }
async function aiSync() {
  if (!NATIVE) return;
  clearInterval(AI.timer); AI.timer = null;
  try {
    await aiWriteState();
    if (aiOn()) { await aiWriteContext(true); AI.timer = setInterval(aiPoll, 4000); aiPoll(); aiExtCheck().catch(() => { }); }
    else if (!P || FS.mode === 'demo' || !P.settings.ai) await aiClearFiles();
  } catch (e) { console.warn('claude', e); }
  aiRender();
}
/* lecture des accès (journal) et des suggestions déposées par l'extension */
async function aiPoll() {
  if (!aiOn()) return;
  try {
    const dir = await aiBridge();
    // le journal n'est relu que s'il a changé depuis la dernière lecture pour ce projet
    const jp = pjoin(dir, 'acces.jsonl'), js = await NATIVE.stat(jp), sceau = js ? `${P.id}:${js.size}:${js.mtime}` : null;
    const f = sceau && sceau !== AI.sceau ? await NATIVE.readFile(jp) : null;
    if (f) { AI.sceau = sceau;
      const txt = new TextDecoder().decode(f.data); const key = 'glose:aiLogPos:' + P.id;
      let pos = +(localStorage.getItem(key) || 0); if (pos > txt.length) pos = 0;
      const fresh = txt.slice(pos).split('\n').filter(Boolean);
      let n = 0;
      for (const line of fresh) { try { const o = JSON.parse(line); if (o.projet === P.id && o.resume) { log('Claude (Claude Desktop) — ' + o.resume, 'claude'); n++; } } catch { } }
      localStorage.setItem(key, String(txt.length)); if (n) touch();
    }
    const items = [], relu = []; const sd = pjoin(dir, 'suggestions');
    for (const e of (await NATIVE.list(sd).catch(() => [])).filter(e => !e.dir && e.name.endsWith('.json'))) {
      try { const r = await NATIVE.readFile(pjoin(sd, e.name)); const o = JSON.parse(new TextDecoder().decode(r.data)); if (o.projet && o.projet !== P.id) continue; if (o.type === 'corrections' || o.type === 'locuteurs') { relu.push({ file: e.name, type: o.type, date: o.date, it: o.items?.[0] }); continue; } (o.items || []).forEach((it, i) => { if (!it._fait) items.push({ file: e.name, i, type: o.type, date: o.date, it }); }); } catch { }
    }
    if (relu.length) await relRecevoir(relu);   // corrections et tours de parole : posés dans le texte (relecture.js)
    const changed = items.length !== AI.sugs.length;
    AI.sugs = items; if (changed) { aiRender(); if (items.length && $('#aiSugBox')) aiShowSuggestions(); }
  } catch (e) { console.warn('claude', e); }
}
/* sélection courante, pour l'outil « glose_selection » */
document.addEventListener('selectionchange', () => { if (!aiOn()) return; clearTimeout(AI.selTimer); AI.selTimer = setTimeout(aiWriteSelection, 700); });
async function aiWriteSelection() {
  if (!aiOn()) return; const dir = await aiBridge();
  const s = UI.view === 'code' ? currentSelectionOffsets(true) : null; const d = docById(s?.docId || UI.docId);
  let o = { maj: new Date().toISOString(), projet: P.id };
  if (d && !aiDocAllowed(d)) o.exclue = true;
  else if (d) {
    o.source = { id: d.id, nom: aiDocName(d) };
    if (s) { const a = paraIndexAt(d, s.start), b = paraIndexAt(d, Math.max(s.start, s.end - 1)); o.selection = { debut: a + 1, fin: b + 1, texte: aiSlice(d, s.start, s.end) }; }
    const sc = $('#docscroll'); const anc = sc ? viewAnchor(sc) : null; if (anc) o.paragraphe_visible = anc.i + 1;
  }
  await aiPoser('selection.json', aiEnc(o), o.projet).catch(() => { });
}
/* les modifications du projet rafraîchissent la vue transmise */
on('change', () => { if (aiOn()) aiSoon(); });
on('open', () => { AI.ferme = false; AI.sugs = []; AI.lastCtx = ''; setTimeout(aiSync, 50); });
on('close', async () => { AI.ferme = true; clearInterval(AI.timer); AI.timer = null; await aiShutdown(); AI.sugs = []; });

/* ---------- interface ---------- */
function aiRender() {
  let b = $('#aiBtn');
  if (!b) { const st = $('.hright'); if (!st) return; st.insertAdjacentHTML('beforebegin', '<button id="aiBtn" class="aipill" title="Claude"></button>'); b = $('#aiBtn'); b.onclick = aiMenu; }
  if (!P || FS.mode === 'demo') { b.style.display = 'none'; return; }
  b.style.display = '';
  const on = aiOn(); b.classList.toggle('on', on);
  const n = AI.sugs.length + relDocs().length;
  b.innerHTML = `<span class="aidot"></span>Claude${n ? ` <b>${n}</b>` : ''}`;
  b.title = !NATIVE ? 'Claude : disponible dans l’application Glose (Mac ou Windows)' : on ? `Claude peut lire ce projet (filtré)${AI.sugs.length ? ' — ' + pl(AI.sugs.length, 'suggestion(s)') + ' en attente' : ''}` : 'Claude est désactivé pour ce projet';
}
function aiMenu(e) {
  if (!NATIVE) { toast('Claude est disponible dans l’application Glose (Mac ou Windows)'); return; }
  const r = e.currentTarget.getBoundingClientRect(); const on = aiOn();
  ctxMenu(r.left, r.bottom + 4, [
    { head: on ? 'Claude peut lire ce projet' : 'Claude est désactivé' },
    on ? { label: `Suggestions de Claude${AI.sugs.length ? ' (' + AI.sugs.length + ')' : ''}…`, icon: '✳', run: aiShowSuggestions } : null,
    ...relDocs().slice(0, 6).map(d => ({ label: `Relire « ${d.name.length > 28 ? d.name.slice(0, 27) + '…' : d.name} » (${d.props.length})`, icon: '✎', run: () => relOuvrir(d) })),
    on ? { label: 'Nettoyer les transcriptions…', icon: '✳', run: relAide } : null,
    on ? { label: 'Ce que Claude peut voir…', icon: '◎', run: aiPreview } : null,
    { label: 'Réglages et confidentialité…', icon: '⚙', run: aiSettings },
    '-',
    on ? { label: 'Désactiver Claude pour ce projet', icon: '⏻', run: () => aiSetEnabled(false) } : { label: 'Activer Claude pour ce projet…', icon: '⏻', run: () => aiSetEnabled(true) },
  ]);
}
async function aiSetEnabled(v) {
  if (!P || !NATIVE) return;
  if (v && !(await askConfirm('Permettre à Claude de lire ce projet ?', `Claude Desktop (avec votre abonnement Claude) pourra lire, quand vous le lui demandez, une version filtrée de « ${P.name} » : les sources « ne jamais citer » et celles que vous excluez ne lui sont jamais transmises, les passages non citables sont masqués et la pseudonymisation est appliquée. Ce que Claude lit est envoyé aux serveurs d’Anthropic pour répondre. Claude ne modifie rien : il propose, vous validez.`, { ok: 'Activer Claude' }))) return;
  if (!v && AI.sugs.length && !(await askConfirm('Désactiver Claude pour ce projet ?', `${pl(AI.sugs.length, 'proposition(s)')} de Claude en attente ${AI.sugs.length > 1 ? 'seront effacées' : 'sera effacée'}, avec tout ce qui lui était transmis.`, { ok: 'Désactiver' }))) return;
  if (!v) await aiPoll();                                         // dernières lectures notées dans le journal avant d'effacer leur trace
  P.settings.ai = v; log(v ? 'Claude activé pour ce projet (lecture filtrée, via Claude Desktop)' : 'Claude désactivé pour ce projet', 'claude'); touch();
  await aiSync(); if (!v) { AI.sugs = []; await aiEffacer(P.id).catch(e => console.warn('claude', e)); aiRender(); } renderLeft(); if (UI.insp?.type === 'doc') renderInspector();
  toast(v ? 'Claude activé — ouvrez Claude Desktop et demandez-lui de regarder votre projet Glose' : 'Claude désactivé : il n’a plus accès au projet', '', 5000);
  if (v && !localStorage.getItem('glose:aiInstalled')) setTimeout(aiSettings, 300);
}
function aiToggle() { aiSetEnabled(!P?.settings.ai); }
function setAiExclude(d, v) {
  if (d.privacy === 'nocite') return;
  if (v) d.aiExclude = true; else delete d.aiExclude;
  log(`« ${d.name} » ${v ? 'exclue de' : 'de nouveau lisible par'} Claude`, 'claude'); touch(); renderLeft();
  if (UI.insp?.type === 'doc' && UI.insp.id === d.id) renderInspector();
  if (aiOn()) aiWriteContext(true);
}
/* extension fournie avec l'interface : un correctif peut ainsi apporter une extension plus récente que celle de l'application.
   L'application n'ouvre pas elle-même un fichier .mcpb écrit par l'interface : on le montre dans son dossier, un double-clic l'installe. */
async function aiInstall() {
  if (!NATIVE) return;
  try {
    const i = await NATIVE.info().catch(() => ({})), E = window.__GLOSE_EXT;
    if (E && aiExtOutdated(i.shellVersion, E.v)) {
      const p = pjoin(await aiBridge(), 'Glose pour Claude.mcpb');
      await NATIVE.writeAtomic(p, Uint8Array.from(atob(E.b64), c => c.charCodeAt(0))); await NATIVE.showItem(p);
      localStorage.setItem('glose:aiInstalled', E.v); AI.extOld = false;
      toast('Double-cliquez sur « Glose pour Claude.mcpb » : Claude Desktop l’installe', '', 9000); return;
    }
    const r = await NATIVE.installExtension(); localStorage.setItem('glose:aiInstalled', i.shellVersion || '1'); AI.extOld = false; if (r?.err) toast('Fichier enregistré dans Téléchargements : ' + r.path + ' — ouvrez-le avec Claude Desktop', '', 9000); else toast('Claude Desktop va proposer d’installer l’extension « Glose » : acceptez', '', 7000);
  }
  catch (e) { toast('Impossible de préparer l’extension : ' + e.message, 'err'); }
}
/* extension dans Claude Desktop : c'est Claude qui l'installe, Glose ne peut pas la remplacer lui-même ; sans rappel, chacun
   garderait l'extension (serveur compris) de sa première installation. Version installée : celle que l'extension note en
   démarrant (extension.json, depuis 4.2.0), sinon celle notée par Glose à l'installation (« 1 » avant 4.2.0 : inconnue, donc
   ancienne). L'extension fournie est la plus récente de celle de l'application (shellVersion) et de celle de l'interface
   (__GLOSE_EXT, qui suit les correctifs) ; on ne le propose qu'une fois par version de l'application, seulement si l'extension a déjà été installée. */
function aiExtOutdated(installed, bundled) {
  if (!installed || !bundled) return false;
  const v = x => String(x).split('.').map(n => parseInt(n, 10) || 0), a = v(installed === '1' ? '0' : installed), b = v(bundled);
  for (let i = 0; i < Math.max(a.length, b.length); i++) { const d = (b[i] || 0) - (a[i] || 0); if (d) return d > 0; }
  return false;
}
async function aiExtInstalled() {
  try { const f = await NATIVE.readFile(pjoin(await aiBridge(), 'extension.json')); const v = f && JSON.parse(new TextDecoder().decode(f.data)).version; if (v) return String(v); } catch { }
  return localStorage.getItem('glose:aiInstalled');
}
async function aiExtCheck() {
  if (!NATIVE) return false;
  const [inst, info] = await Promise.all([aiExtInstalled(), NATIVE.info().catch(() => ({}))]);
  const ev = window.__GLOSE_EXT?.v, fournie = ev && aiExtOutdated(info.shellVersion, ev) ? ev : info.shellVersion;
  AI.extOld = aiExtOutdated(inst, fournie);
  if (!AI.extOld || localStorage.getItem('glose:aiExtAsked') === fournie) return false;
  localStorage.setItem('glose:aiExtAsked', fournie);
  toast('Claude Desktop utilise une ancienne version de l’extension Glose', '', 12000, { label: 'Mettre à jour', run: aiInstall });
  return true;
}
function aiSettings() {
  if (!P) return; const s = P.settings;
  const docs = [...P.documents].sort((a, b) => collator.compare(a.name, b.name));
  openModal('Claude — réglages et confidentialité', `
    ${!NATIVE ? '<div class="warnbox">Claude n’est disponible que dans l’application Glose (Mac ou Windows).</div>' : ''}
    <div class="aiswitch"><label class="switch"><input type="checkbox" id="aiOn"${s.ai ? ' checked' : ''}${NATIVE ? '' : ' disabled'}><span></span></label><div><b>Claude peut lire ce projet</b><br><span class="muted small">Désactivé : Claude n’a accès à rien (les fichiers d’échange sont effacés).</span></div></div>
    <h4>Comment ça marche</h4>
    <ol class="small steps"><li>Installez une fois l’extension « Glose » dans <b>Claude Desktop</b> (l’application Claude pour Mac ou Windows, incluse dans l’abonnement Pro) : <button class="btn sm" id="aiInst">${AI.extOld ? 'Mettre à jour l’extension…' : 'Installer l’extension…'}</button>${AI.extOld ? ' <span class="muted">(Claude utilise une version précédente)</span>' : ''}</li>
      <li>Dans Claude Desktop, demandez par exemple : « Regarde ma sélection dans Glose et propose des codes », « Nettoie les nouveaux entretiens », « Résume l’entretien 3 », « Quels passages illustrent le code Sanction ? ».</li>
      <li>Claude Desktop vous demande d’autoriser chaque outil de Glose. Ses propositions arrivent dans Glose (bouton <b>Claude</b> en haut) : vous les acceptez ou les refusez.</li></ol>
    <h4>Ce qui n’est jamais transmis</h4>
    <ul class="small"><li>les sources marquées « Ne jamais citer » ;</li><li>les sources que vous excluez ci-dessous ;</li><li>les passages marqués non citables (remplacés par « ${AI_REDACT} ») ;</li><li>le journal, les sauvegardes, les chemins de vos fichiers${s.aiMemos ? '' : ', les mémos'}${s.aiCases ? '' : ', les cas'}.</li></ul>
    <div class="attrs">
      <label><span>Pseudonymisation</span><label class="chk"><input type="checkbox" id="aiPs"${s.aiPseudo !== false ? ' checked' : ''}> appliquer la table de pseudonymisation et les pseudonymes des locuteurs à toutes les sources</label></label>
      <label><span>Mémos</span><label class="chk"><input type="checkbox" id="aiMe"${s.aiMemos ? ' checked' : ''}> partager les mémos</label></label>
      <label><span>Cas</span><label class="chk"><input type="checkbox" id="aiCa"${s.aiCases ? ' checked' : ''}> partager la liste des cas</label></label>
      <label><span>Nouvelles sources</span><label class="chk"><input type="checkbox" id="aiNew"${s.aiNewExclude ? ' checked' : ''}> exclure par défaut les sources importées à l’avenir</label></label>
    </div>
    <h4>Sources lisibles par Claude</h4>
    <div class="ilist aidocs">${docs.map(d => `<label class="chk${d.privacy === 'nocite' ? ' dim' : ''}"><input type="checkbox" data-aidoc="${d.id}"${aiDocAllowed(d) ? ' checked' : ''}${d.privacy === 'nocite' ? ' disabled' : ''}>${esc(d.name)}${d.privacy === 'nocite' ? ' <span class="badge red">ne jamais citer</span>' : d.privacy === 'pseudo' ? ' <span class="badge">pseudonymisée</span>' : ''}</label>`).join('') || '<p class="muted small">Aucune source.</p>'}</div>
    <div class="btnrow"><button class="btn sm" id="aiPrev">Voir ce que Claude peut lire…</button><button class="btn sm" id="aiJ">Accès de Claude (journal)</button></div>`, m => {
    const re = () => { touch(); if (aiOn()) aiWriteContext(true); };
    $('#aiOn', m).onchange = async e => { const want = e.target.checked; e.target.checked = !!P.settings.ai; await aiSetEnabled(want); e.target.checked = !!P.settings.ai; };
    $('#aiInst', m).onclick = aiInstall;
    $('#aiPs', m).onchange = e => { s.aiPseudo = e.target.checked; re(); };
    $('#aiMe', m).onchange = e => { s.aiMemos = e.target.checked; re(); };
    $('#aiCa', m).onchange = e => { s.aiCases = e.target.checked; re(); };
    $('#aiNew', m).onchange = e => { s.aiNewExclude = e.target.checked; touch(); };
    $$('[data-aidoc]', m).forEach(c => c.onchange = () => setAiExclude(docById(c.dataset.aidoc), !c.checked));
    $('#aiPrev', m).onclick = aiPreview;
    $('#aiJ', m).onclick = () => { const L = P.journal.filter(j => j.kind === 'claude').slice(-80).reverse(); openModal('Accès de Claude', L.length ? `<div class="jlist">${L.map(j => `<div class="jrow"><span class="muted small">${fmtDate(j.t)}</span> ${esc(j.text)}</div>`).join('')}</div>` : '<p class="muted">Aucun accès pour l’instant.</p>'); };
  }, null, true);
}
function aiPreview() {
  if (!P) return; const ctx = aiContext();
  let cur = ctx.sources[0]?.id;
  const body = () => { const s = ctx.sources.find(x => x.id === cur); return s ? `<div class="aiattrs small">${Object.entries(s.attributs).map(([k, v]) => `<b>${esc(k)}</b> ${esc(v)}`).join(' · ')}</div>${s.paragraphes.map((p, i) => `<p class="aip"><span class="muted">§ ${i + 1}</span> ${esc(p).split(esc(AI_REDACT)).join(`<mark class="red">${esc(AI_REDACT)}</mark>`)}</p>`).join('')}` : '<p class="muted">Aucune source transmise.</p>'; };
  openModal('Ce que Claude peut lire', `<p class="small">${pl(ctx.sources.length, 'source(s) transmise(s)')}${ctx.sources_non_communiquees ? `, <b>${pl(ctx.sources_non_communiquees, 'non communiquée(s)')}</b>` : ''} · ${pl(ctx.codes.length, 'code(s)')} avec leurs définitions · ${pl(ctx.codages.length, 'passage(s) codé(s)')}${ctx.memos ? ` · ${pl(ctx.memos.length, 'mémo(s)')}` : ''}${ctx.cas ? ` · ${ctx.cas.length} cas` : ''}. ${aiOn() ? '' : '<b>Claude est actuellement désactivé : rien n’est accessible.</b>'}</p>
    <div class="aiprev"><div class="ailist">${ctx.sources.map(s => `<button class="recent${s.id === cur ? ' on' : ''}" data-aip="${s.id}"><b>${esc(s.nom)}</b><span>${s.paragraphes.length} §</span></button>`).join('')}</div><div class="aibody" id="aiBody">${body()}</div></div>`, m => {
    $$('[data-aip]', m).forEach(b => b.onclick = () => { cur = b.dataset.aip; $$('[data-aip]', m).forEach(x => x.classList.toggle('on', x === b)); $('#aiBody', m).innerHTML = body(); });
  }, null, true);
}

/* ---------- suggestions de Claude : validation ---------- */
function aiFindCode(ref) {
  if (!ref) return null; const s = String(ref).trim();
  return codeById(s) || P.codes.find(c => collator.compare(codePath(c.id), s) === 0) || P.codes.find(c => collator.compare(c.name, s) === 0)
    || enLot(() => P.codes.find(c => collator.compare(aiPseudo(codePath(c.id), null), s) === 0 || collator.compare(aiPseudo(c.name, null), s) === 0))      // Claude a lu le nom pseudonymisé
    || P.codes.find(c => norm(c.name) === norm(s.split('›').pop()));
}
function aiFindDoc(ref) {
  if (!ref) return null; const s = String(ref).trim();
  return docById(s) || P.documents.find(d => aiDocAllowed(d) && (collator.compare(aiDocName(d), s) === 0 || collator.compare(d.name, s) === 0)) || null;
}
function aiLocate(d, citation, para) {
  if (!d || !citation) return null;
  let vu = String(citation).replace(/^[«"“\s]+|[»"”\s]+$/g, '').replace(/…$/, '').trim();
  if (vu.includes(AI_REDACT)) return { err: 'contient un passage confidentiel' };
  const q = pseudoApply(vu, aiPairs(d).filter(p => p.to && !p.alias).map(p => ({ from: p.to, to: p.from })));
  const hay = foldedText(d, true, false); const ps = paras(d);
  const near = para ? ps[Math.max(0, Math.min(ps.length - 1, para - 1))]?.start ?? 0 : 0;
  const find = frag => { const fq = foldStr(frag, true, false).replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/\s+/g, '\\s+'); const re = new RegExp(fq, 'gu'); let m, best = null; while ((m = re.exec(hay))) { if (!best || Math.abs(m.index - near) < Math.abs(best[0] - near)) best = [m.index, m.index + m[0].length]; if (!m[0].length) re.lastIndex++; } return best; };
  let hit = find(q);
  // le texte dit « Monsieur Kibouz », Claude a lu « Monsieur Agent A » : on cherche dans ce qu'il a lu, puis on revient au texte
  { const v = relVue(d, 0, d.text.length), hv = foldStr(v.text, true, false); if (v.sur && hv.length === v.text.length) { const re = new RegExp(foldStr(vu, true, false).replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/\s+/g, '\\s+'), 'gu'); let b = null; for (const m of hv.matchAll(re)) { if (!m[0]) break; const r = v.raw(m.index, m.index + m[0].length); if (r && (!b || Math.abs(r[0] - near) < Math.abs(b[0] - near))) b = r; } if (b && (!hit || (para && Math.abs(b[0] - near) < Math.abs(hit[0] - near)))) hit = b; } }
  if (hit) return { start: hit[0], end: hit[1] };
  if (q.length > 50) { const a = find(q.slice(0, 40)), b = find(q.slice(-40)); if (a && b && b[1] > a[0] && b[1] - a[0] < q.length * 1.5 + 40) return { start: a[0], end: b[1], approx: true }; }
  return { err: 'citation introuvable dans le texte' };
}
const aiPar = v => Number.isInteger(+v) && +v > 0 ? +v : null;             // numéro de paragraphe venu d'une suggestion : un nombre ou rien
function aiSugHtml(x, k) {
  const it = x.it;
  if (x.type === 'codages') {
    const d = aiFindDoc(it.source); const c = aiFindCode(it.code); const loc = d ? aiLocate(d, it.citation, it.paragraphe) : { err: 'source inconnue' };
    x._d = d; x._c = c; x._loc = loc;
    return `<div class="sug" data-sug="${k}"><div class="rmeta"><span class="tag" style="--c:${c?.color || '#888'}" title="${esc(c ? codePath(c.id) : it.code)}">${c ? codeTagHtml(c.id) : esc(it.code)}</span>${c ? '' : '<span class="badge">nouveau code</span>'}<span class="src">${esc(d ? d.name : it.source)}${aiPar(it.paragraphe) ? ' · § ' + aiPar(it.paragraphe) : ''}</span>${loc?.err ? `<span class="badge red">${esc(loc.err)}</span>` : loc?.approx ? '<span class="badge">position approximative</span>' : ''}</div>
      <blockquote>${esc(it.citation || '')}</blockquote>${it.justification ? `<p class="small muted">✳ ${esc(it.justification)}</p>` : ''}
      <div class="btnrow"><button class="btn sm primary" data-sok="${k}"${loc?.err ? ' disabled' : ''}>Accepter</button>${d && loc && !loc.err ? `<button class="btn sm" data-sgo="${k}">Voir dans le texte</button>` : ''}<button class="btn sm ghost" data-sno="${k}">Refuser</button></div></div>`;
  }
  if (x.type === 'memo') return `<div class="sug" data-sug="${k}"><div class="rmeta"><span class="eyebrow">Mémo proposé</span></div><h4>${esc(it.titre || 'Mémo')}</h4><div class="small sugtxt">${esc(it.texte || '').replace(/\n/g, '<br>')}</div><div class="btnrow"><button class="btn sm primary" data-sok="${k}">Créer le mémo</button><button class="btn sm ghost" data-sno="${k}">Refuser</button></div></div>`;
  if (x.type === 'definition') {
    const c = aiFindCode(it.code); x._c = c;
    return `<div class="sug" data-sug="${k}"><div class="rmeta"><span class="eyebrow">Définition proposée</span><span class="tag" style="--c:${c?.color || '#888'}" title="${esc(c ? codePath(c.id) : it.code)}">${c ? codeTagHtml(c.id) : esc(it.code)}</span>${c ? '' : '<span class="badge red">code introuvable</span>'}</div>
      <div class="small sugtxt"><b>Définition.</b> ${esc(it.definition || '')}${it.inclusion ? `<br><b>Inclusion.</b> ${esc(it.inclusion)}` : ''}${it.exclusion ? `<br><b>Exclusion.</b> ${esc(it.exclusion)}` : ''}</div>
      ${c?.memo ? `<p class="small muted">Définition actuelle : ${esc(c.memo)}</p>` : ''}
      <div class="btnrow"><button class="btn sm primary" data-sok="${k}"${c ? '' : ' disabled'}>${c?.memo ? 'Remplacer' : 'Accepter'}</button>${c?.memo ? `<button class="btn sm" data-sadd="${k}">Ajouter à la suite</button>` : ''}<button class="btn sm ghost" data-sno="${k}">Refuser</button></div></div>`;
  }
  return '';
}
async function aiResolve(x, accepted) {
  const dir = await aiBridge(); const p = pjoin(dir, 'suggestions', x.file);
  try {
    const r = await NATIVE.readFile(p); if (!r) return; const o = JSON.parse(new TextDecoder().decode(r.data));
    if (o.items?.[x.i]) { o.items[x.i]._fait = accepted ? 'accepte' : 'refuse'; }
    if ((o.items || []).every(i => i._fait)) await NATIVE.remove(p); else await NATIVE.writeAtomic(p, aiEnc(o));
  } catch (e) { console.warn(e); }
}
function aiShowSuggestions() {
  if (!P) return;
  const draw = m => {
    const box = $('#aiSugBox', m); if (!box) return;
    box.innerHTML = AI.sugs.length ? AI.sugs.map((x, k) => aiSugHtml(x, k)).join('') : `<p class="muted">Aucune suggestion en attente.${aiOn() ? ' Demandez à Claude, dans Claude Desktop, de proposer des codages, des définitions ou un mémo : ils apparaîtront ici.' : ' Claude est désactivé pour ce projet.'}</p>`;
    const n = AI.sugs.filter(x => x.type === 'codages' && x._loc && !x._loc.err).length; const all = $('#aiAll', m); if (all) all.style.display = n > 1 ? '' : 'none';
  };
  const accept = async (x, mode) => {
    const it = x.it;
    if (x.type === 'codages') {
      let c = x._c; if (!c) { const parent = it.parent ? aiFindCode(it.parent) : null; c = { id: 'c_' + uid(), name: String(it.code).split('›').pop().trim(), parentId: parent?.id || null, color: nextColor(parent?.id || null), memo: '', created: Date.now() }; P.codes.push(c); log(`Code créé sur proposition de Claude : « ${c.name} »`, 'claude'); }
      const r = addRef(x._d.id, c.id, x._loc.start, x._loc.end); if (r) { r.by = 'claude'; if (it.justification) r.comment = (r.comment ? r.comment + '\n' : '') + '✳ ' + it.justification; }
      log(`Codage proposé par Claude accepté : « ${c.name} » — ${x._d.name}, § ${paraIndexAt(x._d, x._loc.start) + 1}`, 'claude');
      if (UI.view === 'code' && UI.docId === x._d.id) rerenderRange(x._d.id, x._loc.start, x._loc.end);
    } else if (x.type === 'correspondances') {
      createLink(x._a, x._b, x._type, it.justification ? '✳ ' + it.justification : '', 'claude');
    } else if (x.type === 'memo') {
      const links = []; for (const l of it.liens || []) { const c = aiFindCode(l); if (c) links.push({ t: 'code', id: c.id }); else { const d = aiFindDoc(l); if (d) links.push({ t: 'doc', id: d.id }); } }
      const mm = newMemo(it.titre || 'Mémo proposé par Claude', links); mm.text = it.texte || ''; mm.by = 'claude'; log(`Mémo proposé par Claude accepté : « ${mm.title} »`, 'claude');
    } else if (x.type === 'definition') {
      const c = x._c; pushUndo();
      const add = (k, v) => { if (!v) return; c[k] = mode === 'add' && c[k] ? c[k] + '\n\n' + v : v; };
      add('memo', it.definition); add('incl', it.inclusion); add('excl', it.exclusion);
      log(`Définition proposée par Claude ${mode === 'add' ? 'ajoutée' : 'acceptée'} : « ${c.name} »`, 'claude');
    }
    touch(); await aiResolve(x, true);
  };
  openModal('Suggestions de Claude', `<p class="muted small">Claude ne modifie jamais votre projet : chaque proposition attend votre décision. Les codages acceptés sont marqués comme proposés par Claude (journal et annotation).</p>
    <div id="aiSugBox"></div><div class="btnrow"><button class="btn sm" id="aiAll">Accepter tous les codages localisés</button><button class="btn sm ghost" id="aiRef">Actualiser</button></div>`, m => {
    draw(m);
    const done = k => { AI.sugs.splice(k, 1); draw(m); aiRender(); renderLeft(); if (UI.insp) renderInspector(); };
    m.onclick = async e => {
      const ok = e.target.closest('[data-sok]'), add = e.target.closest('[data-sadd]'), no = e.target.closest('[data-sno]'), go = e.target.closest('[data-sgo]');
      if (ok || add) { const k = +(ok || add).dataset[ok ? 'sok' : 'sadd']; await accept(AI.sugs[k], add ? 'add' : 'replace'); done(k); }
      else if (no) { const k = +no.dataset.sno; await aiResolve(AI.sugs[k], false); log('Suggestion de Claude refusée', 'claude'); touch(); done(k); }
      else if (go) { const x = AI.sugs[+go.dataset.sgo]; closeModal(); openDoc(x._d.id, x._loc); }
    };
    $('#aiAll', m).onclick = async () => { const L = AI.sugs.filter(x => x.type === 'codages' && x._loc && !x._loc.err); for (const x of L) await accept(x); AI.sugs = AI.sugs.filter(x => !L.includes(x)); draw(m); aiRender(); renderAll(); toast(`${pl(L.length, 'codage(s) accepté(s)')}`); };
    $('#aiRef', m).onclick = async () => { await aiPoll(); draw(m); };
  }, null, true);
}
