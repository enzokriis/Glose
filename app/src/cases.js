/* Glose — © Enzo Jadot. Logiciel libre sous licence CeCILL v2.1 (voir LICENCE à la racine du dépôt). */
/* ===================== Cas ===================== */

function ensureCaseType(name) {
  let t = P.cases.types.find(x => collator.compare(x.name, name) === 0);
  if (!t) { t = { id: 't_' + uid(), name, attrs: [] }; P.cases.types.push(t); log(`Type de cas créé : « ${name} »`); touch(); }
  return t;
}
function renderCases() {
  const C = $('#center');
  if (!UI.caseType || !caseTypeById(UI.caseType)) UI.caseType = P.cases.types[0]?.id || null;
  const t = caseTypeById(UI.caseType);
  const items = t ? P.cases.items.filter(k => k.typeId === t.id) : [];
  const f = norm(UI.caseFilter || '');
  const shown = items.filter(k => !f || norm(k.name).includes(f) || Object.values(k.attrs || {}).some(v => norm(v).includes(f))).sort((a, b) => collator.compare(a.name, b.name));
  const cnt = new Map(); for (const l of P.caseLinks) cnt.set(l.caseId, (cnt.get(l.caseId) || 0) + 1);
  for (const d of P.documents) { for (const k of d.caseIds) cnt.set(k, (cnt.get(k) || 0) + 1); for (const s of Object.values(d.speakers || {})) if (s.caseId) cnt.set(s.caseId, (cnt.get(s.caseId) || 0) + 1); }
  C.innerHTML = `<div class="pane">
    <div class="panehead"><h1>Cas</h1>
      <div class="tabs2">${P.cases.types.map(x => `<button data-ctype="${x.id}" class="${x.id === UI.caseType ? 'on' : ''}">${esc(x.name)} <span class="muted">${P.cases.items.filter(k => k.typeId === x.id).length}</span></button>`).join('')}<button data-act="newcasetype">＋ type</button></div></div>
    <p class="muted">Un cas est une unité d’analyse : une personne, une institution, une affaire, un événement… Il porte des attributs (parti, date, type…) et peut être rattaché à une source entière, à un locuteur ou à des passages. Les attributs des cas servent ensuite de colonnes, de filtres et de dates dans les analyses.</p>
    <div class="qctl">
      <label class="btn sm">Importer un tableau (CSV, Excel)…<input type="file" id="caseImport" accept=".csv,.tsv,.txt,.xlsx,.xlsm,.ods" hidden></label>
      ${t ? `${t.source ? `<button class="btn sm" id="caseResync" title="${esc(t.source.path || '')}">⟳ Resynchroniser depuis « ${esc(t.source.name)} »</button>` : ''}<button class="btn sm" id="caseDups">Doublons…</button><button class="btn sm" data-act="newcaserow">＋ Nouveau cas</button><button class="btn sm" data-act="casetypes">Attributs de « ${esc(t.name)} »…</button><button class="btn sm" id="caseCsv">Exporter (CSV)</button><input class="filter" id="caseFilter" placeholder="Filtrer…" value="${esc(UI.caseFilter || '')}">` : ''}
    </div>
    ${t ? `<div class="qwrap ctab"><table class="cases"><thead><tr><th>Nom</th>${t.attrs.map(a => `<th>${esc(a.name)}</th>`).join('')}<th title="Rattachements">⛓</th><th></th></tr></thead><tbody>
      ${shown.slice(0, 1500).map(k => `<tr data-krow="${k.id}" class="${k.id === UI.caseId ? 'on' : ''}"><td><input class="kn" value="${esc(k.name)}"></td>${t.attrs.map(a => `<td>${attrInput(a, k.attrs?.[a.id], 'kcell')}</td>`).join('')}<td class="num"><button class="lnk txt" data-kopen="${k.id}">${cnt.get(k.id) || 0}</button></td><td><button class="icon danger" data-kdel="${k.id}" title="Supprimer">✕</button></td></tr>`).join('')}
      </tbody></table>${shown.length > 1500 ? `<p class="muted pad">${shown.length - 1500} cas supplémentaires non affichés : utilisez le filtre.</p>` : ''}</div>` : '<p class="muted pad">Créez un type de cas (« Personne », « Sanction », « Institution »…) ou importez un tableau.</p>'}
  </div>`;
  $$('[data-ctype]').forEach(b => b.onclick = () => { UI.caseType = b.dataset.ctype; renderCases(); });
  const fi = $('#caseFilter'); if (fi) fi.oninput = debounce(() => { UI.caseFilter = fi.value; renderCases(); const x = $('#caseFilter'); x.focus(); x.setSelectionRange(x.value.length, x.value.length); }, 250);
  $('#caseImport').onchange = e => { const file = e.target.files[0]; if (file) importCaseTable(file); };
  $$('tr[data-krow]').forEach(tr => {
    const k = caseById(tr.dataset.krow);
    tr.querySelector('.kn').onchange = e => { k.name = e.target.value.trim() || k.name; touch(); renderLeft(); };
    $$('[data-kcell]', tr).forEach(el => el.onchange = async () => { const a = t.attrs.find(x => x.id === el.dataset.kcell); let v = el.value; if (v === '__new') { v = ((await askText(`Nouvelle valeur pour « ${a.name} »`)) || '').trim(); if (v && !a.options.includes(v)) a.options.push(v); k.attrs[a.id] = v; touch(); renderCases(); return; } k.attrs[a.id] = v; touch(); });
    tr.onclick = e => { if (e.target.closest('input,select,button')) return; UI.caseId = k.id; UI.insp = { type: 'case', id: k.id }; $$('tr.on').forEach(x => x.classList.remove('on')); tr.classList.add('on'); renderInspector(); };
  });
  $$('[data-kopen]').forEach(b => b.onclick = () => { UI.caseId = b.dataset.kopen; UI.insp = { type: 'case', id: b.dataset.kopen }; renderInspector(); });
  $$('[data-kdel]').forEach(b => b.onclick = () => deleteCase(b.dataset.kdel));
  const rs = $('#caseResync'); if (rs) rs.onclick = () => resyncCases(t).catch(e => toast('Resynchronisation impossible : ' + e.message, 'err', 8000));
  const dp = $('#caseDups'); if (dp) dp.onclick = () => showDuplicates(t);
  const csv = $('#caseCsv'); if (csv) csv.onclick = () => {
    const q = s => `"${String(s ?? '').replace(/"/g, '""')}"`;
    const lines = [['Nom', ...t.attrs.map(a => a.name), 'Rattachements'].map(q).join(';'), ...items.map(k => [k.name, ...t.attrs.map(a => k.attrs?.[a.id] || ''), cnt.get(k.id) || 0].map(q).join(';'))];
    downloadBlob(new Blob(['﻿' + lines.join('\n')], { type: 'text/csv;charset=utf-8' }), `cas-${safeName(t.name)}.csv`);
  };
}
function manageCaseTypes() {
  const t = caseTypeById(UI.caseType) || caseTypeById(caseById(UI.caseId)?.typeId) || P.cases.types[0];
  if (!t) { toast('Créez d’abord un type de cas'); return; }
  const html = () => `<label class="row">Nom du type <input id="ctName" value="${esc(t.name)}"></label>` + attrManagerHtml(t.attrs, 'Attributs décrivant les cas de ce type. Un attribut « date » permet de placer les cas sur la frise.') + `<div class="btnrow"><button class="btn sm danger" id="ctDel">Supprimer ce type et ses cas</button></div>`;
  openModal('Type de cas', html(), m => {
    const refresh = () => { $('.mbody', m).innerHTML = html(); bind(); };
    const bind = () => {
      $('#ctName', m).onchange = e => { t.name = e.target.value.trim() || t.name; touch(); };
      bindAttrManager(m, t.attrs, refresh, id => { for (const k of P.cases.items) if (k.typeId === t.id) delete k.attrs?.[id]; });
      $('#ctDel', m).onclick = async () => {
        const ids = P.cases.items.filter(k => k.typeId === t.id).map(k => k.id);
        if (!(await askConfirm(`Supprimer le type « ${t.name} » ?`, `Ses ${ids.length} cas et leurs rattachements seront supprimés.`, { ok: 'Supprimer', danger: true }))) return;
        backup('avant-suppression-cas'); pushUndo();
        P.cases.types = P.cases.types.filter(x => x !== t); P.cases.items = P.cases.items.filter(k => k.typeId !== t.id); P.caseLinks = P.caseLinks.filter(l => !ids.includes(l.caseId));
        for (const d of P.documents) { d.caseIds = d.caseIds.filter(x => !ids.includes(x)); for (const s of Object.values(d.speakers || {})) if (ids.includes(s.caseId)) s.caseId = ''; }
        log(`Type de cas supprimé : « ${t.name} » (${ids.length} cas)`); touch(); closeModal();
      };
    };
    bind();
  }, () => renderAll());
}
function excelDate(v) {
  if (v instanceof Date && !isNaN(v)) { const d = new Date(v.getTime() + 6 * 3600e3), p = n => String(n).padStart(2, '0'); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`; }
  if (typeof v === 'number' && v > 3000 && v < 80000) { const d = new Date(Math.round((v - 25569) * 86400000)); return d.toISOString().slice(0, 10); }
  const s = String(v).trim(); let m;
  if ((m = s.match(/^(\d{4})-(\d{2})-(\d{2})/))) return `${m[1]}-${m[2]}-${m[3]}`;
  if ((m = s.match(/^(\d{1,2})[/.](\d{1,2})[/.](\d{4})$/))) return `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`;
  if ((m = s.match(/^(\d{4})$/))) return `${m[1]}-01-01`;
  return null;
}
async function importCaseTable(file) {
  let wb;
  try { wb = XLSX.read(await file.arrayBuffer(), { type: 'array', cellDates: true, raw: false, dateNF: 'yyyy-mm-dd' }); } catch (e) { toast('Tableau illisible : ' + e.message, 'err'); return; }
  const st = { sheet: wb.SheetNames[0], nameCol: 0, type: UI.caseType || '__new', newType: file.name.replace(/\.[^.]+$/, ''), cols: null, path: NATIVE ? NATIVE.pathForFile(file) : null };
  const rowsOf = () => XLSX.utils.sheet_to_json(wb.Sheets[st.sheet], { header: 1, raw: true, defval: '' }).filter(r => r.some(c => String(c).trim()));
  const guess = (vals) => {
    const ne = vals.filter(v => String(v).trim()); if (!ne.length) return 'text';
    if (ne.every(v => excelDate(v) && !/^\d+$/.test(String(v).trim()) || v instanceof Date)) return 'date';
    if (ne.every(v => !isNaN(+String(v).replace(',', '.')))) return 'number';
    const dist = new Set(ne.map(String)); if (dist.size <= 15 && ne.length >= dist.size * 2) return 'choice';
    return 'text';
  };
  const html = () => {
    const rows = rowsOf(); const head = rows[0] || [];
    if (!st.cols) st.cols = head.map((h, i) => ({ on: i !== st.nameCol, type: guess(rows.slice(1).map(r => r[i])) }));
    return `<p class="muted">${pl(rows.length - 1, 'ligne(s)')} · ${pl(head.length, 'colonne(s)')}. La première ligne est utilisée comme en-tête. Un cas déjà présent (même nom, même type) est mis à jour.</p>
      ${wb.SheetNames.length > 1 ? `<label class="row">Feuille <select id="ciSheet">${optList(wb.SheetNames.map(n => [n, n]), st.sheet)}</select></label>` : ''}
      <label class="row">Type de cas <select id="ciType">${optList([...P.cases.types.map(t => [t.id, t.name]), ['__new', '＋ nouveau type…']], st.type)}</select>
        ${st.type === '__new' ? `<input id="ciNewType" value="${esc(st.newType)}">` : ''}</label>
      <label class="row">Colonne du nom <select id="ciName">${optList(head.map((h, i) => [i, h || 'colonne ' + (i + 1)]), st.nameCol)}</select></label>
      <h4>Colonnes à importer comme attributs</h4>
      <div class="ilist">${head.map((h, i) => i === st.nameCol ? '' : `<div class="cirow"><label class="chk"><input type="checkbox" data-ci="${i}"${st.cols[i].on ? ' checked' : ''}> ${esc(h || 'colonne ' + (i + 1))}</label>
        <select data-cit="${i}">${optList([['text', 'texte'], ['choice', 'liste'], ['date', 'date'], ['number', 'nombre']], st.cols[i].type)}</select>
        <span class="muted small">ex. ${esc(String(rows[1]?.[i] ?? '').slice(0, 30))}</span></div>`).join('')}</div>
      <div class="btnrow"><button class="btn primary" id="ciGo">Importer</button></div>`;
  };
  openModal('Importer des cas — ' + file.name, html(), m => {
    const refresh = () => { $('.mbody', m).innerHTML = html(); bind(); };
    const bind = () => {
      const s = $('#ciSheet', m); if (s) s.onchange = () => { st.sheet = s.value; st.cols = null; refresh(); };
      $('#ciType', m).onchange = e => { st.type = e.target.value; refresh(); };
      const nt = $('#ciNewType', m); if (nt) nt.onchange = () => { st.newType = nt.value; };
      $('#ciName', m).onchange = e => { st.nameCol = +e.target.value; st.cols = null; refresh(); };
      $$('[data-ci]', m).forEach(c => c.onchange = () => { st.cols[+c.dataset.ci].on = c.checked; });
      $$('[data-cit]', m).forEach(c => c.onchange = () => { st.cols[+c.dataset.cit].type = c.value; });
      $('#ciGo', m).onclick = () => {
        const rows = rowsOf(); const head = rows[0];
        pushUndo(); backup('avant-import-cas');
        const t = st.type === '__new' ? ensureCaseType(st.newType.trim() || 'Cas') : caseTypeById(st.type);
        const amap = {};
        head.forEach((h, i) => {
          if (i === st.nameCol || !st.cols[i].on) return;
          const name = String(h || 'colonne ' + (i + 1)).trim();
          let a = t.attrs.find(x => collator.compare(x.name, name) === 0);
          if (!a) { a = { id: 'a_' + uid(), name, type: st.cols[i].type, options: [] }; t.attrs.push(a); }
          amap[i] = a;
        });
        const { created, updated } = applyCaseRows(t, rows, st.nameCol, amap);
        if (st.path) t.source = { path: st.path, name: file.name, sheet: st.sheet, nameCol: st.nameCol, map: Object.fromEntries(Object.entries(amap).map(([i, a]) => [i, a.id])), t: Date.now() };
        log(`Import de cas depuis « ${file.name} » : ${pl(created, 'créé(s)')}, ${updated} mis à jour (type « ${t.name} »)`);
        UI.caseType = t.id; touch(); closeModal(); toast(`${pl(created, 'cas créé(s)')}, ${updated} mis à jour`);
      };
    };
    bind();
  }, () => renderAll(), true);
}

function applyCaseRows(t, rows, nameCol, amap) {
  let created = 0, updated = 0;
  for (const r of rows.slice(1)) {
    const name = String(r[nameCol] ?? '').trim(); if (!name) continue;
    let k = P.cases.items.find(x => x.typeId === t.id && collator.compare(x.name, name) === 0);
    if (!k) { k = { id: 'k_' + uid(), typeId: t.id, name, attrs: {}, memo: '' }; P.cases.items.push(k); created++; } else updated++;
    for (const [i, a] of Object.entries(amap)) {
      let v = r[i]; if (v === '' || v == null) continue;
      if (a.type === 'date') v = excelDate(v) || String(v);
      else if (v instanceof Date) v = excelDate(v);
      else v = String(v).trim();
      if (a.type === 'choice' && v && !a.options.includes(v)) a.options.push(v);
      k.attrs[a.id] = v;
    }
  }
  return { created, updated };
}
async function resyncCases(t) {
  const s = t.source; if (!s || !NATIVE) return;
  const f = await NATIVE.readFile(s.path); if (!f) throw new Error(`fichier introuvable (${s.path})`);
  const wb = XLSX.read(f.data, { type: 'array', cellDates: true, raw: false });
  const ws = wb.Sheets[s.sheet] || wb.Sheets[wb.SheetNames[0]];
  const rows = XLSX.utils.sheet_to_json(ws, { header: 1, raw: true, defval: '' }).filter(r => r.some(c => String(c).trim()));
  const amap = {}; for (const [i, aid] of Object.entries(s.map)) { const a = t.attrs.find(x => x.id === aid); if (a) amap[i] = a; }
  backup('avant-resynchro-cas'); pushUndo();
  const before = new Set(P.cases.items.filter(k => k.typeId === t.id).map(k => k.name));
  const { created, updated } = applyCaseRows(t, rows, s.nameCol, amap);
  const names = new Set(rows.slice(1).map(r => String(r[s.nameCol] ?? '').trim()));
  const missing = [...before].filter(n => !names.has(n));
  s.t = Date.now(); log(`Resynchronisation des cas « ${t.name} » depuis « ${s.name} » : ${created} nouveau(x), ${updated} mis à jour${missing.length ? `, ${pl(missing.length, 'absent(s)')} du fichier (conservés)` : ''}`);
  touch(); renderAll(); toast(`${created} nouveau(x) cas, ${updated} mis à jour${missing.length ? ` · ${missing.length} cas absents du fichier, conservés` : ''}`, '', 6000);
}
/* doublons probables et fusion de cas */
function caseKey(n) { return norm(n).replace(/^(m|mme|mlle|mm|monsieur|madame|dr|pr)\.?\s+/, '').replace(/[^a-z0-9]+/g, ' ').trim(); }
function lev(a, b) { if (Math.abs(a.length - b.length) > 3) return 9; const d = Array.from({ length: b.length + 1 }, (_, i) => i); for (let i = 1; i <= a.length; i++) { let p = d[0]; d[0] = i; for (let j = 1; j <= b.length; j++) { const t = d[j]; d[j] = Math.min(d[j] + 1, d[j - 1] + 1, p + (a[i - 1] === b[j - 1] ? 0 : 1)); p = t; } } return d[b.length]; }
function showDuplicates(t) {
  const items = P.cases.items.filter(k => k.typeId === t.id); const pairs = [];
  for (let i = 0; i < items.length; i++) for (let j = i + 1; j < items.length; j++) {
    const a = caseKey(items[i].name), b = caseKey(items[j].name);
    if (a && b && (a === b || (a.length > 4 && lev(a, b) <= (a.length > 10 ? 2 : 1)) || (a.length > 5 && (a.includes(b) || b.includes(a))))) pairs.push([items[i], items[j]]);
    if (pairs.length > 200) break;
  }
  const html = () => `<p class="muted">Paires de cas dont les noms se ressemblent (titres « M. », accents, ponctuation et petites fautes ignorés). Fusionner transfère les rattachements et complète les attributs manquants.</p>
    <div class="ilist">${pairs.map(([a, b], i) => `<div class="duprow"><span><b>${esc(a.name)}</b> ↔ <b>${esc(b.name)}</b></span><span class="btnrow"><button class="btn sm" data-dm="${i}|0">garder « ${esc(a.name)} »</button><button class="btn sm" data-dm="${i}|1">garder « ${esc(b.name)} »</button></span></div>`).join('') || '<p class="muted">Aucun doublon probable.</p>'}</div>`;
  openModal(`Doublons probables — ${t.name}`, html(), m => {
    const bind = () => $$('[data-dm]', m).forEach(btn => btn.onclick = () => { const [i, w] = btn.dataset.dm.split('|').map(Number); const [a, b] = pairs[i]; mergeCases(w ? b : a, w ? a : b); pairs.splice(i, 1); $('.mbody', m).innerHTML = html(); bind(); });
    bind();
  }, () => renderAll(), true);
}
function mergeCases(keep, drop) {
  pushUndo();
  for (const l of P.caseLinks) if (l.caseId === drop.id) l.caseId = keep.id;
  for (const d of P.documents) { d.caseIds = [...new Set(d.caseIds.map(x => x === drop.id ? keep.id : x))]; for (const s of Object.values(d.speakers || {})) if (s.caseId === drop.id) s.caseId = keep.id; }
  for (const [k, v] of Object.entries(drop.attrs || {})) if (!keep.attrs[k] && v) keep.attrs[k] = v;
  if (drop.memo) keep.memo = [keep.memo, drop.memo].filter(Boolean).join('\n\n');
  for (const m of P.memos) for (const l of m.links) if (l.t === 'case' && l.id === drop.id) l.id = keep.id;
  P.cases.items = P.cases.items.filter(x => x !== drop);
  log(`Cas fusionnés : « ${drop.name} » → « ${keep.name} »`); touch(); toast(`« ${drop.name} » fusionné dans « ${keep.name} »`);
}
