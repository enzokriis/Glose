/* Glose — © Enzo Jadot. Logiciel libre sous licence CeCILL v2.1 (voir LICENCE à la racine du dépôt). */
/* ===================== Portée commune (filtres) ===================== */

function caseAttrValue(k, attrId) {
  const t = caseTypeById(k.typeId); const a = t?.attrs.find(x => x.id === attrId); const v = k.attrs?.[attrId] || '';
  return a?.type === 'date' && v ? String(v).slice(0, 4) : v;
}
function allCaseAttrs() { const out = []; for (const t of P.cases.types) for (const a of t.attrs) out.push({ key: t.id + '|' + a.id, label: `${t.name} · ${a.name}`, t, a }); return out; }
function scopePred(S) {
  if (!S) return null;
  const preds = [];
  if (S.fAttr && S.fVal) preds.push(x => (attrValue(docVrai(docById(x.docId)), S.fAttr) || '—') === S.fVal);
  if (S.role) preds.push(x => { const d = docById(x.docId); return roleAt(d, x.start) === S.role; });
  if (S.caseId) preds.push(x => casesOfRange(x.docId, x.start, x.end).includes(S.caseId));
  if (S.kAttr && S.kVal) { const [, aid] = S.kAttr.split('|'); preds.push(x => casesOfRange(x.docId, x.start, x.end).some(id => (caseAttrValue(casVrai(caseById(id)), aid) || '—') === S.kVal)); }
  if (S.noRestricted) preds.push(x => !isRestricted(x.docId, x.start, x.end));
  if (S.folder && folderById(S.folder)) { const ids = docsInFolder(S.folder, true); preds.push(x => ids.has(x.docId)); }
  return preds.length ? x => preds.every(p => p(x)) : null;
}
function scopeDocPred(S) {
  const base = S?.fAttr && S?.fVal ? d => (attrValue(docVrai(d), S.fAttr) || '—') === S.fVal : () => true;
  if (!S?.folder || !folderById(S.folder)) return base;
  const ids = docsInFolder(S.folder, true); return d => ids.has(d.id) && base(d);
}
function scopeSummary(S) {
  const p = [];
  if (S.fAttr && S.fVal) p.push(`${P.attributes.find(a => a.id === S.fAttr)?.name} = ${S.fVal}`);
  if (S.role) p.push('parole : ' + ({ enquete: 'enquêtés', enqueteur: 'enquêteur', autre: 'autres' })[S.role]);
  if (S.caseId && caseById(S.caseId)) p.push('cas : ' + caseById(S.caseId).name);
  if (S.kAttr && S.kVal) p.push(`${allCaseAttrs().find(x => x.key === S.kAttr)?.label} = ${S.kVal}`);
  if (S.noRestricted) p.push('sans le non-citable');
  return p;
}
function scopeHtml(S, opts = {}) {
  const sum = scopeSummary(S);
  if (!S._open) return `<div class="scope compact"><span class="sc-l">Portée</span><span>${sum.length ? sum.map(x => `<span class="scpill">${esc(x)}</span>`).join(' ') : 'tout le corpus'}</span><button class="lnk" data-scopeopen>${sum.length ? 'Modifier' : 'Filtrer'}${gi('▾')}</button>${sum.length ? '<button class="lnk" data-scopeclear>tout effacer</button>' : ''}</div>`;
  const fVals = S.fAttr ? [...new Set(P.documents.map(d => attrValue(d, S.fAttr) || '—'))].sort(collator.compare) : [];
  const ka = allCaseAttrs();
  const kVals = S.kAttr ? (() => { const [tid, aid] = S.kAttr.split('|'); return [...new Set(P.cases.items.filter(k => k.typeId === tid).map(k => caseAttrValue(k, aid) || '—'))].sort(collator.compare); })() : [];
  const hasSpk = P.documents.some(d => Object.keys(d.speakers || {}).length);
  return `<div class="scope"><span class="sc-l">Portée</span>
    ${(P.folders || []).length ? `<label>Dossier <select data-sc="folder">${optList(P.folders.map(f => [f.id, folderPath(f.id)]).sort((a, b) => collator.compare(a[1], b[1])), S.folder, 'tous')}</select></label>` : ''}
    <label>Sources <select data-sc="fAttr">${optList(P.attributes.map(a => [a.id, a.name + (a.type === 'date' ? ' (année)' : '')]), S.fAttr, 'toutes')}</select>
      ${S.fAttr ? `= <select data-sc="fVal">${optList(fVals.map(v => [v, v]), S.fVal, '…')}</select>` : ''}</label>
    ${hasSpk ? `<label>Parole <select data-sc="role">${optList([['', 'tous'], ['enquete', 'enquêtés'], ['enqueteur', 'enquêteur'], ['autre', 'autres']], S.role)}</select></label>` : ''}
    ${P.cases.items.length && !opts.noCase ? `<label>Cas <select data-sc="caseId">${optList([...P.cases.items].sort((a, b) => collator.compare(a.name, b.name)).map(k => [k.id, k.name]), S.caseId, 'tous')}</select></label>` : ''}
    ${ka.length && !opts.noCase ? `<label>Cas où <select data-sc="kAttr">${optList(ka.map(x => [x.key, x.label]), S.kAttr, 'attribut de cas…')}</select>
      ${S.kAttr ? `= <select data-sc="kVal">${optList(kVals.map(v => [v, v]), S.kVal, '…')}</select>` : ''}</label>` : ''}
    ${opts.restricted ? `<label class="chk"><input type="checkbox" data-sc="noRestricted"${S.noRestricted ? ' checked' : ''}> exclure les passages non citables</label>` : ''}
    <button class="lnk" data-scopeclose>replier ▴</button>
  </div>`;
}
function bindScope(root, S, onChange) {
  $$('[data-scopeopen]', root).forEach(b => b.onclick = () => { S._open = true; onChange(); });
  $$('[data-scopeclose]', root).forEach(b => b.onclick = () => { S._open = false; onChange(); });
  $$('[data-scopeclear]', root).forEach(b => b.onclick = () => { for (const k of ['fAttr', 'fVal', 'role', 'caseId', 'kAttr', 'kVal', 'noRestricted', 'folder']) delete S[k]; onChange(); });
  $$('[data-sc]', root).forEach(el => el.onchange = () => {
    const k = el.dataset.sc; S[k] = el.type === 'checkbox' ? el.checked : el.value;
    if (k === 'fAttr') S.fVal = ''; if (k === 'kAttr') S.kVal = '';
    onChange();
  });
}
