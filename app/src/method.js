/* Glose — © Enzo Jadot. Logiciel libre sous licence CeCILL v2.1 (voir LICENCE à la racine du dépôt). */
/* ===================== Méthode : livre de codes, journal, mémos, fiabilité ===================== */

const M_TABS = [['codebook', 'Livre de codes'], ['journal', 'Journal'], ['memos', 'Mémos'], ['rel', 'Fiabilité']];
function renderMethod() {
  const C = $('#center'); const T = UI.method.tab;
  const body = { codebook: codebookView, journal: journalView, memos: memosView, rel: relView }[T]();
  C.innerHTML = `<div class="pane"><div class="panehead"><h1>Méthode</h1><div class="tabs2">${M_TABS.map(([k, l]) => `<button data-mtab="${k}" class="${T === k ? 'on' : ''}">${l}</button>`).join('')}</div></div>${body}</div>`;
  $$('[data-mtab]').forEach(b => b.onclick = () => { UI.method.tab = b.dataset.mtab; renderMethod(); });
  ({ codebook: bindCodebook, journal: bindJournal, memos: bindMemos, rel: bindRel }[T])();
}

/* livre de codes */
function codebookView() {
  const rows = codesInTreeOrder(); const nodef = rows.filter(x => !x.code.memo).length;
  return `<p class="muted">Le livre de codes documente chaque code : définition, critères d’inclusion et d’exclusion, exemple type. ${nodef ? `<b>${pl(nodef, 'code(s)')} sans définition.</b>` : 'Tous les codes sont définis.'}</p>
    <div class="qctl"><button class="btn sm" data-act="cbdocx">Exporter (Word)</button><button class="btn sm" data-act="cbmd">Exporter (Markdown)</button><span class="sep"></span><button class="btn sm" id="snapNew">Figer une version…</button>${P.snapshots.length ? `<button class="btn sm" id="snapCmp">Comparer les versions (${P.snapshots.length})…</button>` : ''}</div>
    <div class="qwrap"><table class="cbook"><colgroup><col class="c1"><col class="c2"><col class="c3"><col class="c4"><col class="c5"></colgroup><thead><tr><th>Code</th><th>Définition</th><th>Inclusion</th><th>Exclusion</th><th>Passages</th></tr></thead><tbody>
    ${rows.map(({ code, depth }) => { const st = codeStats(code.id, true); return `<tr><th style="padding-left:${10 + depth * 16}px"><i style="background:${code.color}"></i><a class="lnk" data-cbcode="${code.id}">${esc(code.name)}</a></th>
      <td><textarea data-cb="${code.id}|memo" rows="3" class="${code.memo ? '' : 'warnfield'}">${esc(code.memo || '')}</textarea></td>
      <td><textarea data-cb="${code.id}|incl" rows="3">${esc(code.incl || '')}</textarea></td>
      <td><textarea data-cb="${code.id}|excl" rows="3">${esc(code.excl || '')}</textarea></td>
      <td class="num">${st.refs}<br><span class="muted small">${st.docs} src</span></td></tr>`; }).join('') || '<tr><td class="muted pad">Aucun code.</td></tr>'}
    </tbody></table></div>`;
}
function bindCodebook() {
  $('#snapNew').onclick = takeSnapshot; const sc = $('#snapCmp'); if (sc) sc.onclick = () => compareSnapshots();
  $$('[data-cb]').forEach(t => { const [id, k] = t.dataset.cb.split('|'); t.oninput = debounce(() => { const c = codeById(id); if (c) { c[k] = t.value; touch(); } }, 400); t.onchange = () => log(`Livre de codes : ${({ memo: 'définition', incl: 'inclusion', excl: 'exclusion' })[k]} de « ${codeById(id)?.name} » modifiée`); });
  $$('[data-cbcode]').forEach(a => a.onclick = () => { UI.codeId = a.dataset.cbcode; UI.leftTab = 'codes'; UI.insp = { type: 'code', id: UI.codeId }; renderLeft(); renderInspector(); });
}

/* journal */
function journalView() {
  const f = UI.method.jf || 'all';
  const items = [...P.journal].reverse().filter(j => f === 'all' || j.kind === f);
  return `<p class="muted">Le journal garde la trace datée des décisions de codage (créations, fusions, redéfinitions, imports…) et accueille vos notes réflexives. Il documente la démarche pour le chapitre méthodologique.</p>
    <div class="jadd"><textarea id="jNote" rows="3" placeholder="Note réflexive datée (décision, doute, changement d’orientation…)"></textarea><button class="btn primary sm" id="jAdd">Ajouter au journal</button></div>
    <div class="qctl"><label>Afficher <select id="jFilter">${optList([['all', 'tout'], ['note', 'mes notes'], ['auto', 'événements automatiques']], f)}</select></label>
      <button class="btn sm" id="jMd">Exporter (Markdown)</button><span class="muted small">${pl(P.journal.length, 'entrée(s)')}</span></div>
    <div class="journal">${items.slice(0, 600).map(j => `<div class="jent ${j.kind}"><span class="jt">${fmtDate(j.t)}</span><span class="jx">${esc(j.text).replace(/\n/g, '<br>')}</span></div>`).join('') || '<p class="muted">Journal vide.</p>'}</div>`;
}
function bindJournal() {
  $('#jAdd').onclick = () => { const v = $('#jNote').value.trim(); if (!v) return; log(v, 'note'); touch(); renderMethod(); };
  $('#jFilter').onchange = e => { UI.method.jf = e.target.value; renderMethod(); };
  $('#jMd').onclick = () => { const md = `# Journal de codage — ${P.name}\n\n` + P.journal.map(j => `- **${fmtDate(j.t)}** ${j.kind === 'note' ? '✎ ' : ''}${j.text.replace(/\n/g, ' ')}`).join('\n') + '\n'; saveBlob(new Blob([md], { type: 'text/markdown' }), `Journal — ${safeName(P.name)}.md`, 'Markdown', { 'text/markdown': ['.md'] }); };
}

/* mémos */
function memosView() {
  const ms = [...P.memos].sort((a, b) => b.modified - a.modified);
  return `<div class="qctl"><button class="btn sm primary" data-act="newmemo">＋ Nouveau mémo</button><span class="muted small">L’export vers Obsidian (onglet Exports) écrit chaque mémo comme une note liée.</span></div>
    <div class="memogrid">${ms.map(m => `<div class="memocard" data-memo="${m.id}"><h3>${esc(m.title)}</h3><p>${esc(m.text.slice(0, 320))}${m.text.length > 320 ? '…' : ''}</p><div class="chips">${m.links.map(linkLabel).filter(Boolean).map(l => `<span class="lpill">${esc(l)}</span>`).join('')}</div><span class="muted small">${fmtDate(m.modified)}</span></div>`).join('') || '<p class="muted pad">Aucun mémo.</p>'}</div>`;
}
function bindMemos() { }

/* fiabilité intra-codeur */
function kappa(pairs) {
  const n = pairs.length; if (!n) return { po: 0, k: null };
  let a = 0, b = 0, c = 0, d = 0; for (const [x, y] of pairs) { if (x && y) a++; else if (x && !y) b++; else if (!x && y) c++; else d++; }
  const po = (a + d) / n; const pe = ((a + b) / n) * ((a + c) / n) + ((c + d) / n) * ((b + d) / n);
  return { po, k: pe === 1 ? (po === 1 ? 1 : 0) : (po - pe) / (1 - pe), a, b, c, d };
}
function kLabel(k) { if (k == null) return '—'; return k < 0 ? 'désaccord' : k < .2 ? 'très faible' : k < .4 ? 'faible' : k < .6 ? 'modéré' : k < .8 ? 'fort' : 'presque parfait'; }
function relView() {
  const R = UI.method.rel || (UI.method.rel = { codes: new Set(), n: 30, sub: true, scope: {} });
  const run = P.reliability.find(t => !t.done);
  if (run) return relRunView(run);
  const done = [...P.reliability].filter(t => t.done).reverse();
  return `<p class="muted">Test de fiabilité intra-codeur : Glose tire au hasard des paragraphes et vous demande de les recoder <b>à l’aveugle</b> (sans voir votre codage). L’accord entre les deux passes est mesuré par le kappa de Cohen pour chaque code. Idéalement, laissez passer quelques semaines entre le codage initial et le test.</p>
    <div class="card"><h2>Nouveau test</h2>
      <div class="xcols"><div><h4>Codes à tester</h4><div class="xtree">${codesInTreeOrder().map(({ code, depth }) => `<label class="chk tr" style="padding-left:${depth * 18}px"><input type="checkbox" data-rc="${code.id}"${R.codes.has(code.id) ? ' checked' : ''}><i style="background:${code.color}"></i>${esc(code.name)} <span class="muted">${codeStats(code.id, true).refs}</span></label>`).join('') || '<p class="muted">Aucun code.</p>'}</div></div>
      <div class="xopts">
        <label>Nombre de paragraphes <input type="number" id="rN" min="5" max="500" value="${R.n}"></label>
        <label class="chk"><input type="checkbox" id="rSub"${R.sub ? ' checked' : ''}> compter les sous-codes avec leur parent</label>
        ${scopeHtml(R.scope, { noCase: true })}
        <p class="muted small">Le tirage privilégie pour moitié des paragraphes déjà codés avec ces codes, pour moitié des paragraphes quelconques (sinon le test serait dominé par des « non » faciles).</p>
        <div class="btnrow"><button class="btn primary" id="rStart">Commencer le test</button></div></div></div></div>
    ${done.length ? `<h2 class="h2s">Tests réalisés</h2>${done.map(relResultHtml).join('')}` : ''}`;
}
function relRunView(t) {
  const i = t.pos || 0; const u = t.units[i]; const d = docById(u.docId);
  const p = d ? paras(d)[u.p] : null;
  const ans = new Set(t.answers[u.docId + '|' + u.p] || []);
  return `<div class="relrun"><div class="relhead"><b>Test en cours</b> — paragraphe ${i + 1} / ${t.units.length}<div class="prog"><i style="width:${100 * i / t.units.length}%"></i></div></div>
    <div class="relpara"><div class="muted small">${esc(d?.name || '?')} · § ${u.p + 1}</div><p>${p ? esc(d.text.slice(p.start, p.end)) : '(paragraphe introuvable)'}</p></div>
    <h4>Quels codes s’appliquent à ce paragraphe ?</h4>
    <div class="relcodes">${t.codeIds.filter(codeById).map(id => `<label class="chk"><input type="checkbox" data-ra="${id}"${ans.has(id) ? ' checked' : ''}><i style="background:${codeById(id).color}"></i>${esc(codeById(id).name)}${codeById(id).memo ? `<span class="muted small"> — ${esc(codeById(id).memo.slice(0, 90))}</span>` : ''}</label>`).join('')}</div>
    <div class="btnrow"><button class="btn" id="rPrev"${i ? '' : ' disabled'}>← Précédent</button><button class="btn primary" id="rNext">${i === t.units.length - 1 ? 'Terminer et calculer' : 'Suivant →'}</button><button class="btn danger sm" id="rAbort">Abandonner le test</button></div></div>`;
}
function relResultHtml(t) {
  const r = t.result;
  return `<div class="card relres"><h3>Test du ${fmtDate(t.date)} — ${t.units.length} paragraphes</h3>
    <p>Kappa moyen : <b>${r.mean == null ? '—' : r.mean.toFixed(2)}</b> (${kLabel(r.mean)}) · accord brut moyen : ${(100 * r.po).toFixed(0)} %</p>
    <table class="matrix small"><thead><tr><th class="rh">Code</th><th>κ</th><th>Accord</th><th>oui/oui</th><th>oui/non</th><th>non/oui</th><th>non/non</th></tr></thead><tbody>
    ${r.codes.map(c => `<tr><th class="rh">${esc(codeById(c.id)?.name || '(code supprimé)')}</th><td><b>${c.k == null ? '—' : c.k.toFixed(2)}</b> <span class="muted small">${kLabel(c.k)}</span></td><td>${(100 * c.po).toFixed(0)} %</td><td>${c.a}</td><td>${c.b}</td><td>${c.c}</td><td>${c.d}</td></tr>`).join('')}</tbody></table>
    <p class="muted small">« oui/non » : codé initialement mais pas au recodage ; « non/oui » : l’inverse.</p>
    ${r.dis.length ? `<details><summary>${pl(r.dis.length, 'désaccord(s)')} à examiner</summary><div class="reflist">${r.dis.map(x => passageCard({ docId: x.docId, start: paras(docById(x.docId))[x.p].start, end: paras(docById(x.docId))[x.p].end }, `<span class="tag" style="--c:${codeById(x.code)?.color}">${esc(codeById(x.code)?.name || '')}</span><span class="muted small">${x.first ? 'codé au départ, pas au recodage' : 'ajouté au recodage'}</span>`)).join('')}</div></details>` : ''}
    <button class="lnk" data-reldel="${t.id}">supprimer ce test</button></div>`;
}
function sampleUnits(codeIds, n, sub, S) {
  const pred = scopePred(S); const dp = scopeDocPred(S);
  const all = [];
  for (const d of P.documents.filter(dp)) paras(d).forEach((p, i) => { if (p.end - p.start < 40) return; const u = { docId: d.id, start: p.start, end: p.end }; if (pred && !pred(u)) return; all.push({ docId: d.id, p: i, start: p.start, end: p.end }); });
  const ids = new Set(sub ? codeIds.flatMap(descendants) : codeIds);
  const coded = all.filter(u => P.refs.some(r => r.docId === u.docId && ids.has(r.codeId) && r.start < u.end && r.end > u.start));
  const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const pick = new Map();
  for (const u of shuffle([...coded]).slice(0, Math.ceil(n / 2))) pick.set(u.docId + '|' + u.p, u);
  for (const u of shuffle([...all])) { if (pick.size >= n) break; pick.set(u.docId + '|' + u.p, u); }
  return shuffle([...pick.values()]).map(u => ({ docId: u.docId, p: u.p }));
}
function finishRel(t) {
  const res = { codes: [], dis: [] };
  for (const id of t.codeIds) {
    const ids = new Set(t.sub ? descendants(id) : [id]); const pairs = [];
    for (const u of t.units) {
      const d = docById(u.docId); if (!d) continue; const p = paras(d)[u.p]; if (!p) continue;
      const first = P.refs.some(r => r.docId === u.docId && ids.has(r.codeId) && !r.orphan && r.start < p.end && r.end > p.start);
      const second = (t.answers[u.docId + '|' + u.p] || []).includes(id);
      pairs.push([first, second]); if (first !== second) res.dis.push({ docId: u.docId, p: u.p, code: id, first });
    }
    res.codes.push({ id, ...kappa(pairs) });
  }
  const ks = res.codes.map(c => c.k).filter(k => k != null);
  res.mean = ks.length ? ks.reduce((a, b) => a + b, 0) / ks.length : null;
  res.po = res.codes.length ? res.codes.reduce((a, c) => a + c.po, 0) / res.codes.length : 0;
  t.result = res; t.done = true;
  log(`Test de fiabilité intra-codeur : ${t.units.length} paragraphes, ${pl(t.codeIds.length, 'code(s)')}, kappa moyen ${res.mean == null ? '—' : res.mean.toFixed(2)}`);
  touch();
}
function bindRel() {
  const run = P.reliability.find(t => !t.done);
  if (run) {
    const key = () => { const u = run.units[run.pos || 0]; return u.docId + '|' + u.p; };
    $$('[data-ra]').forEach(c => c.onchange = () => { const s = new Set(run.answers[key()] || []); c.checked ? s.add(c.dataset.ra) : s.delete(c.dataset.ra); run.answers[key()] = [...s]; touch(); });
    $('#rPrev').onclick = () => { run.pos = Math.max(0, (run.pos || 0) - 1); renderMethod(); };
    $('#rNext').onclick = () => { if ((run.pos || 0) >= run.units.length - 1) finishRel(run); else run.pos = (run.pos || 0) + 1; touch(); renderMethod(); };
    $('#rAbort').onclick = async () => { if (await askConfirm('Abandonner ce test ?', 'Les réponses déjà données seront perdues.', { ok: 'Abandonner', danger: true })) { P.reliability = P.reliability.filter(t => t !== run); touch(); renderMethod(); } };
    return;
  }
  const R = UI.method.rel;
  $$('[data-rc]').forEach(c => c.onchange = () => { c.checked ? R.codes.add(c.dataset.rc) : R.codes.delete(c.dataset.rc); });
  $('#rN').onchange = e => { R.n = Math.max(5, Math.min(500, +e.target.value || 30)); };
  $('#rSub').onchange = e => { R.sub = e.target.checked; };
  bindScope($('#center'), R.scope, renderMethod);
  $('#rStart').onclick = () => {
    const codeIds = [...R.codes].filter(codeById); if (!codeIds.length) { toast('Choisissez au moins un code'); return; }
    const units = sampleUnits(codeIds, R.n, R.sub, R.scope); if (units.length < 5) { toast('Pas assez de paragraphes dans la portée choisie'); return; }
    P.reliability.push({ id: 'v_' + uid(), date: Date.now(), codeIds, sub: R.sub, units, answers: {}, pos: 0, done: false });
    log(`Test de fiabilité commencé : ${units.length} paragraphes, codes : ${codeIds.map(id => codeById(id).name).join(', ')}`); touch(); renderMethod();
  };
  $$('[data-reldel]').forEach(b => b.onclick = async () => { if (await askConfirm('Supprimer ce test ?', '', { ok: 'Supprimer', danger: true })) { P.reliability = P.reliability.filter(t => t.id !== b.dataset.reldel); touch(); renderMethod(); } });
}

/* versions figées du livre de codes */
function snapshotNow(label) {
  return { id: 's_' + uid(), t: Date.now(), label, codes: codesInTreeOrder().map(({ code, depth }) => ({ id: code.id, name: code.name, path: codePath(code.id), parentId: code.parentId, depth, memo: code.memo || '', incl: code.incl || '', excl: code.excl || '', refs: codeStats(code.id, false).refs })) };
}
async function takeSnapshot() {
  const label = await askText('Figer une version du livre de codes', `Version du ${fmtDay(Date.now())}`, 'Un instantané de l’arbre, des définitions et des effectifs est conservé dans le projet, pour documenter l’évolution de la grille.');
  if (!label) return;
  P.snapshots.push(snapshotNow(label)); log(`Livre de codes figé : « ${label} » (${P.codes.length} codes)`); touch(); renderMethod(); toast('Version figée');
}
function diffSnapshots(a, b) {
  const A2 = new Map(a.codes.map(c => [c.id, c])), B2 = new Map(b.codes.map(c => [c.id, c]));
  const out = { added: [], removed: [], renamed: [], moved: [], defs: [], counts: [] };
  for (const c of b.codes) if (!A2.has(c.id)) out.added.push(c);
  for (const c of a.codes) if (!B2.has(c.id)) out.removed.push(c);
  for (const c of b.codes) {
    const o = A2.get(c.id); if (!o) continue;
    if (o.name !== c.name) out.renamed.push([o, c]);
    else if (o.path !== c.path) out.moved.push([o, c]);
    if (o.memo !== c.memo || o.incl !== c.incl || o.excl !== c.excl) out.defs.push([o, c]);
    if (o.refs !== c.refs) out.counts.push([o, c]);
  }
  return out;
}
function compareSnapshots(ai, bi) {
  const opts = [...P.snapshots.map((s, i) => [String(i), `${s.label} (${fmtDate(s.t)})`]), ['now', 'État actuel']];
  ai = ai ?? String(Math.max(0, P.snapshots.length - 1)); bi = bi ?? 'now';
  const get = k => k === 'now' ? snapshotNow('État actuel') : P.snapshots[+k];
  const a = get(ai), b = get(bi); const D = diffSnapshots(a, b);
  const li = (arr, f) => arr.length ? `<ul>${arr.map(f).join('')}</ul>` : '<p class="muted small">—</p>';
  const html = `<div class="qctl"><label>De <select id="sA">${optList(opts, ai)}</select></label><label>à <select id="sB">${optList(opts, bi)}</select></label><button class="btn sm" id="sMd">Exporter (Markdown)</button></div>
    <div class="diffgrid">
      <div><h4>Codes ajoutés (${D.added.length})</h4>${li(D.added, c => `<li><b>${esc(c.path)}</b></li>`)}</div>
      <div><h4>Codes supprimés ou fusionnés (${D.removed.length})</h4>${li(D.removed, c => `<li>${esc(c.path)}</li>`)}</div>
      <div><h4>Renommés (${D.renamed.length})</h4>${li(D.renamed, ([o, c]) => `<li>${esc(o.name)} → <b>${esc(c.name)}</b></li>`)}</div>
      <div><h4>Déplacés (${D.moved.length})</h4>${li(D.moved, ([o, c]) => `<li>${esc(o.path)} → <b>${esc(c.path)}</b></li>`)}</div>
      <div class="wide"><h4>Définitions modifiées (${D.defs.length})</h4>${li(D.defs, ([o, c]) => `<li><b>${esc(c.name)}</b><div class="dold">${esc(o.memo || '(vide)')}</div><div class="dnew">${esc(c.memo || '(vide)')}</div></li>`)}</div>
      <div class="wide"><h4>Effectifs (${D.counts.length})</h4>${li(D.counts, ([o, c]) => `<li>${esc(c.name)} : ${o.refs} → <b>${c.refs}</b> (${c.refs - o.refs > 0 ? '+' : ''}${c.refs - o.refs})</li>`)}</div>
    </div>`;
  openModal('Évolution du livre de codes', html, m => {
    $('#sA', m).onchange = e => compareSnapshots(e.target.value, $('#sB', m).value);
    $('#sB', m).onchange = e => compareSnapshots($('#sA', m).value, e.target.value);
    $('#sMd', m).onclick = () => {
      const md = `# Évolution du livre de codes — ${P.name}\n\nDe « ${a.label} » (${fmtDate(a.t)}) à « ${b.label} »\n\n## Ajoutés\n${D.added.map(c => `- ${c.path}`).join('\n') || '—'}\n\n## Supprimés ou fusionnés\n${D.removed.map(c => `- ${c.path}`).join('\n') || '—'}\n\n## Renommés\n${D.renamed.map(([o, c]) => `- ${o.name} → ${c.name}`).join('\n') || '—'}\n\n## Déplacés\n${D.moved.map(([o, c]) => `- ${o.path} → ${c.path}`).join('\n') || '—'}\n\n## Définitions modifiées\n${D.defs.map(([o, c]) => `- **${c.name}**\n  - avant : ${o.memo || '(vide)'}\n  - après : ${c.memo || '(vide)'}`).join('\n') || '—'}\n`;
      saveBlob(new Blob([md], { type: 'text/markdown' }), `Évolution du livre de codes — ${safeName(P.name)}.md`, 'Markdown', { 'text/markdown': ['.md'] });
    };
  }, null, true);
}
