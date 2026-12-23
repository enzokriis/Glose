/* Glose — © Enzo Jadot. Logiciel libre sous licence CeCILL v2.1 (voir LICENCE à la racine du dépôt). */
/* ===================== Analyses ===================== */

const A = UI.ana;
Object.assign(A, { scope: {}, cols: 'doc', measure: 'refs', pct: '', agg: true, coMode: 'overlap', coLevel: 'all', sel: null,
  q: { rows: [{ op: '', code: '', sub: true }, { op: 'and', code: '', sub: true }], unit: 'para', near: 0, res: null },
  tl: { date: '', gran: 'auto' }, lex: { src: 'all', code: '', stop: true, min: 3 }, net: null });

const ANA_TABS = [['matrix', 'Matrice'], ['cooc', 'Co-occurrences'], ['net', 'Réseau'], ['query', 'Requête'], ['time', 'Frise'], ['lex', 'Lexique'], ['frame', 'Synthèse'], ['cmp', 'Comparer']];
function renderAnalyses() {
  const C = $('#center');
  let body = '';
  if (!P.documents.length) body = '<p class="muted pad">Importez et codez des sources pour lancer des analyses.</p>';
  else body = ({ matrix: matrixView, cooc: coocView, net: netView, query: queryView, time: timeView, lex: lexView, frame: frameView, cmp: compareView }[A.tab] || matrixView)();
  C.innerHTML = `<div class="pane">
    <div class="panehead"><h1>Analyses</h1><div class="tabs2">${ANA_TABS.map(([k, l]) => `<button data-atab="${k}" class="${A.tab === k ? 'on' : ''}">${l}</button>`).join('')}</div></div>
    ${A.tab !== 'frame' ? scopeHtml(A.scope) : ''}
    <div id="anabody">${body}</div><div id="qdetail"></div></div>`;
  $$('[data-atab]').forEach(b => b.onclick = () => { A.tab = b.dataset.atab; A.sel = null; renderAnalyses(); });
  bindScope(C, A.scope, () => { A.sel = null; A.q.res = null; renderAnalyses(); });
  ({ matrix: bindMatrix, cooc: bindCooc, net: bindNet, query: bindQuery, time: bindTime, lex: bindLex, frame: bindFrame, cmp: bindCompare }[A.tab] || bindMatrix)();
}
function showList(title, items) {
  UI.insp = { type: 'list', title, items }; showInspector(); renderInspector(); $('#right').scrollTop = 0;
}
/* Quantités : lavis d'encre (jetons --q-* de tables.css). --t = part du maximum (0..1).
   Le chiffre s'inverse au point où le noir et le blanc se valent (≥ 4,5:1 des deux côtés) : « qa » en sombre, « qb » en clair. */
const qT = (v, max) => Math.min(1, v / max);
/* option « couleurs des codes » : la case prend la couleur du code de sa ligne. Le chiffre passe en encre ou en blanc
   selon la teinte, calculé pour le thème clair (--qtl) et sombre (--qtd) : contraste ≥ 4,5:1 quelle que soit la couleur. */
A.qColor = localStorage.getItem('glose:qColor') === '1';
const QC = { l: [[253, 252, 250], .10, .80], d: [[35, 34, 32], .12, .64] };
const qLum = c => c.map(v => { v /= 255; return v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; }).reduce((s, v, i) => s + v * [.2126, .7152, .0722][i], 0);
function qcStyle(hex, t) {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex || ''); if (!m) return '';
  const c = [0, 2, 4].map(i => parseInt(m[1].slice(i, i + 2), 16)); let out = `;--qc:#${m[1]}`;
  for (const [k, [paper, a, b]] of Object.entries(QC)) { const w = a + (b - a) * t; const L = qLum(c.map((v, i) => v * w + paper[i] * (1 - w))); out += `;--qt${k}:${(L + .05) / .05 >= 1.05 / (L + .05) ? '#000' : '#fff'}`; }
  return out;
}
const heatAttr = (v, max, color) => { if (!v) return ' class="z"'; const t = qT(v, max); const qc = A.qColor && color ? qcStyle(color, t) : ''; return ` class="q${t >= .62 ? ' qa' : ''}${t >= .79 ? ' qb' : ''}${qc ? ' qc' : ''}" style="--t:${t.toFixed(3)}${qc}"`; };
const qColorChk = () => `<label class="chk" title="Chaque case prend la couleur du code de sa ligne"><input type="checkbox" id="qcolor"${A.qColor ? ' checked' : ''}> couleurs des codes</label>`;
const bindQColor = () => { const el = $('#qcolor'); if (el) el.onchange = () => { A.qColor = el.checked; try { localStorage.setItem('glose:qColor', A.qColor ? '1' : '0'); } catch { } renderAnalyses(); }; };
const rowHead = (code, depth, num) => `<th class="rh${depth ? ' sub' : ''}" style="padding-left:${depth * 18}px" title="${esc(codePath(code.id))}"><span class="rl">${num ? `<b class="rn">${num}</b>` : ''}<i style="background:${code.color}"></i><span>${esc(code.name)}</span></span></th>`;
const totCell = (v, max, attrs = '') => `<td class="tot"${attrs}>${v ? `${v}<i class="tb" style="--t:${(v / Math.max(1, max)).toFixed(3)}"></i>` : ''}</td>`;
/* survol en croix : ligne et colonne de la case survolée */
function bindCross(root = document) {
  $$('table.matrix', root).forEach(t => {
    const clear = () => t.querySelectorAll('.xh').forEach(x => x.classList.remove('xh'));
    t.onmouseover = e => { const td = e.target.closest('td'); clear(); if (!td || td.classList.contains('up')) return; const tr = td.parentElement; tr.classList.add('xh'); const j = [...tr.children].indexOf(td); const hr = t.tHead?.rows[t.tHead.rows.length - 1]; hr?.children[j]?.classList.add('xh'); for (const r of t.tBodies[0]?.rows || []) r.children[j]?.classList.add('xh'); };
    t.onmouseleave = clear;
  });
}
const figBtns = (extra = '') => '<span class="figb">' + extra + '<button class="btn sm" data-fig="svg" title="Figure vectorielle pour Word ou LaTeX">Figure SVG</button><button class="btn sm" data-fig="png" title="Image haute définition">PNG</button></span>';
const bindFig = () => $$('[data-fig]').forEach(b => b.onclick = () => exportFigure(b.dataset.fig).catch(e => toast('Figure : ' + e.message, 'err')));
const ctlRow = inner => `<div class="qctl">${inner}</div>`;
function bindSel(id, obj, key, after, cast = v => v) { const el = $(id); if (el) el.onchange = () => { obj[key] = cast(el.type === 'checkbox' ? el.checked : el.value); after(); }; }

/* ---------- matrice ---------- */
function colDefs() {
  const pred = scopePred(A.scope); const dp = scopeDocPred(A.scope);
  const c = A.cols;
  if (c === 'doc') return P.documents.filter(dp).map(d => ({ key: d.id, label: d.name, keys: r => [r.docId] }));
  if (c === 'folder') { const fs = [...P.folders].sort((a, b) => collator.compare(folderPath(a.id), folderPath(b.id))); return fs.map(f => { const ids = docsInFolder(f.id, true); return { key: f.id, label: folderPath(f.id), keys: r => ids.has(r.docId) ? [f.id] : [] }; }); }
  if (c === 'role') return Object.entries(ROLES).filter(([k]) => k).map(([k, l]) => ({ key: k, label: l })).concat([{ key: '∅', label: 'sans locuteur' }]).map(x => ({ ...x, keys: r => [roleAt(docById(r.docId), r.start) || '∅'] }));
  if (c.startsWith('attr:')) { const id = c.slice(5); const vals = [...new Set(P.documents.filter(dp).map(d => attrValue(d, id) || '—'))].sort((a, b) => a === '—' ? 1 : b === '—' ? -1 : collator.compare(a, b)); return vals.map(v => ({ key: v, label: v === '—' ? 'non renseigné' : v, keys: r => [attrValue(docById(r.docId), id) || '—'] })); }
  if (c.startsWith('case:')) { const tid = c.slice(5); return P.cases.items.filter(k => k.typeId === tid).sort((a, b) => collator.compare(a.name, b.name)).map(k => ({ key: k.id, label: k.name, keys: r => casesOfRange(r.docId, r.start, r.end) })); }
  if (c.startsWith('kattr:')) { const [tid, aid] = c.slice(6).split('|'); const vals = [...new Set(P.cases.items.filter(k => k.typeId === tid).map(k => caseAttrValue(k, aid) || '—'))].sort(collator.compare); return vals.map(v => ({ key: v, label: v === '—' ? 'non renseigné' : v, keys: r => casesOfRange(r.docId, r.start, r.end).map(caseById).filter(k => k.typeId === tid).map(k => caseAttrValue(k, aid) || '—') })); }
  return [];
}
function matrixData() {
  const cols = colDefs(); const pred = scopePred(A.scope);
  const rows = codesInTreeOrder();
  const anc = id => { const out = [id]; if (!A.agg) return out; let c = codeById(id); while (c?.parentId) { out.push(c.parentId); c = codeById(c.parentId); } return out; };
  const cells = new Map(); const tot = new Map();
  const colKeyFn = cols[0]?.keys;
  const colSet = new Set(cols.map(c => c.key));
  for (const r of P.refs) {
    if (r.orphan || (pred && !pred(r))) continue;
    if (A.cols === 'doc' && !colSet.has(r.docId)) continue;
    const ks = [...new Set((colKeyFn ? colKeyFn(r) : []).filter(k => colSet.has(k)))];
    for (const cid of anc(r.codeId)) {
      for (const k of ks) { const key = cid + '§' + k; if (!cells.has(key)) cells.set(key, []); cells.get(key).push(r); }
      if (!tot.has(cid)) tot.set(cid, []); tot.get(cid).push(r);
    }
  }
  const meas = rs => !rs ? 0 : A.measure === 'docs' ? new Set(rs.map(r => r.docId)).size : A.measure === 'words' ? rs.reduce((s, r) => s + words(refText(r)), 0) : new Set(rs.map(r => r.id)).size;
  const colAll = new Map(); for (const [k, rs] of cells) { const ck = k.split('§')[1]; if (!colAll.has(ck)) colAll.set(ck, new Map()); for (const r of rs) colAll.get(ck).set(r.id, r); }
  const colDen = cols.map(c => meas([...(colAll.get(c.key)?.values() || [])]));
  const data = rows.map(({ code, depth }) => ({ code, depth, cells: cols.map(c => meas(cells.get(code.id + '§' + c.key))), refs: cols.map(c => cells.get(code.id + '§' + c.key) || []), total: meas(tot.get(code.id)), totRefs: tot.get(code.id) || [] }));
  for (const r of data) r.disp = r.cells.map((v, j) => A.pct === 'row' ? (r.total ? 100 * v / r.total : 0) : A.pct === 'col' ? (colDen[j] ? 100 * v / colDen[j] : 0) : v);
  return { cols, data, colDen };
}
function colOptions() {
  const o = [['doc', 'chaque source'], ...((P.folders || []).length ? [['folder', 'chaque dossier']] : []), ...P.attributes.map(a => ['attr:' + a.id, 'source · ' + a.name + (a.type === 'date' ? ' (année)' : '')])];
  if (P.documents.some(d => Object.keys(d.speakers || {}).length)) o.push(['role', 'rôle du locuteur']);
  for (const t of P.cases.types) { o.push(['case:' + t.id, 'chaque cas · ' + t.name]); for (const a of t.attrs) o.push(['kattr:' + t.id + '|' + a.id, 'cas · ' + t.name + ' · ' + a.name]); }
  return o;
}
function matrixView() {
  if (!P.codes.length) return '<p class="muted pad">Codez quelques passages pour croiser codes et sources.</p>';
  if (A.measure === 'docs') A.pct = '';
  const { cols, data, colDen } = matrixData(); A._m = { cols, data, colDen };
  const max = Math.max(1e-9, ...data.flatMap(r => r.disp));
  const fmtv = v => A.pct ? (v ? (v < 10 ? v.toFixed(1).replace('.', ',') : Math.round(v)) + ' %' : '') : (v || '');
  const tmax = Math.max(1, ...data.map(r => r.total));
  return ctlRow(`<label>Colonnes <select id="qcols">${optList(colOptions(), A.cols)}</select></label>
      <label>Mesure <select id="qmeas">${optList([['refs', 'nombre de passages'], ['docs', 'nombre de sources'], ['words', 'mots codés']], A.measure)}</select></label>
      <label>Afficher <select id="qpct"${A.measure === 'docs' ? ' disabled' : ''}>${optList([['', 'effectifs'], ['row', '% de la ligne'], ['col', '% de la colonne']], A.pct)}</select></label>
      <label class="chk"><input type="checkbox" id="qagg"${A.agg ? ' checked' : ''}> agréger les sous-codes</label>${qColorChk()}
      ${figBtns('<button class="btn sm" id="qcsv" title="Tableau pour Excel, R ou SPSS">CSV</button>')}`) + (A.pct === 'col' ? '<p class="muted small">% de la colonne : part des passages de la colonne qui portent le code (un passage peut porter plusieurs codes : les colonnes ne somment pas à 100 %).</p>' : '') +
    (!cols.length ? '<p class="muted pad">Aucune colonne pour ce choix.</p>' : `<div class="qwrap"><table class="matrix"><thead><tr><th class="rh">Code</th>${cols.map(c => `<th title="${esc(c.label)}"><div>${esc(c.label)}</div></th>`).join('')}<th class="tot">Total</th></tr></thead><tbody>
    ${data.map((r, i) => `<tr>${rowHead(r.code, r.depth)}
      ${r.disp.map((v, j) => `<td data-cell="${i}|${j}"${heatAttr(r.cells[j] ? v : 0, max, r.code.color)}>${fmtv(v)}</td>`).join('')}
      ${totCell(r.total, tmax, ` data-cell="${i}|t"`)}</tr>`).join('')}
      ${A.pct === 'col' ? `<tr class="den"><th class="rh">Passages de la colonne</th>${colDen.map(v => `<td>${v}</td>`).join('')}<td></td></tr>` : ''}</tbody></table></div>`);
}
function bindMatrix() {
  bindSel('#qcols', A, 'cols', renderAnalyses); bindSel('#qmeas', A, 'measure', renderAnalyses); bindSel('#qagg', A, 'agg', renderAnalyses); bindSel('#qpct', A, 'pct', renderAnalyses); bindFig(); bindQColor(); bindCross($('#anabody'));
  $$('td[data-cell]').forEach(td => td.onclick = () => {
    if (td.classList.contains('z') || !td.textContent) return;
    const [i, j] = td.dataset.cell.split('|'); const r = A._m.data[+i];
    const rs = j === 't' ? r.totRefs : r.refs[+j]; const uniq = [...new Map(rs.map(x => [x.id, x])).values()];
    $$('td.sel').forEach(x => x.classList.remove('sel')); td.classList.add('sel');
    showList(`${r.code.name} — ${j === 't' ? 'total' : A._m.cols[+j].label}`, uniq);
  });
  const csv = $('#qcsv'); if (csv) csv.onclick = enConf(() => {
    const { cols, data } = A._m, q = celluleCsv;
    const lines = [['Code', 'Chemin', ...cols.map(colNom), 'Total'].map(q).join(';')];
    for (const r of data) lines.push([codeById(r.code.id).name, codePath(r.code.id), ...r.cells, r.total].map(q).join(';'));
    downloadBlob(new Blob(['﻿' + lines.join('\n')], { type: 'text/csv;charset=utf-8' }), `matrice-${safeName(P.name)}.csv`);
  });
}
/* titre d'une colonne tel qu'il peut sortir : une source, un cas ou une valeur d'attribut peuvent nommer quelqu'un */
const colNom = c => A.cols === 'doc' && docById(c.key) ? docById(c.key).name : sortieConf(c.label);

/* ---------- co-occurrences et réseau ---------- */
function coCodes() {
  const pred = scopePred(A.scope);
  const list = A.coLevel === 'root' ? childrenOf(null).map(c => ({ code: c, ids: descendants(c.id), depth: 0 })) : codesInTreeOrder().map(x => ({ code: x.code, ids: [x.code.id], depth: x.depth }));
  return list.map(x => ({ ...x, refs: refsFor(x.ids, pred) })).filter(x => x.refs.length);
}
function coPairs(Aa, B) {
  const out = [];
  if (A.coMode === 'overlap') {
    const byDoc = B.parDoc ||= Map.groupBy(B.refs, b => b.docId);
    for (const a of Aa.refs) for (const b of byDoc.get(a.docId) || []) if (a.id !== b.id && a.start < b.end && b.start < a.end) out.push({ docId: a.docId, start: Math.min(a.start, b.start), end: Math.max(a.end, b.end) });
  } else {
    const unit = (r) => { const d = docById(r.docId); if (A.coMode === 'turn') { const t = turnRange(d, r.start); return { docId: r.docId, start: t[0], end: t[1] }; } const p = paras(d)[paraIndexAt(d, r.start)]; return { docId: r.docId, start: p.start, end: p.end }; };
    const kb = new Set(B.refs.map(r => { const u = unit(r); return u.docId + '|' + u.start; }));
    for (const a of Aa.refs) { const u = unit(a); if (kb.has(u.docId + '|' + u.start)) out.push(u); }
  }
  const u = new Map(); for (const o of out) u.set(o.docId + ':' + o.start + ':' + o.end, o);
  return [...u.values()];
}
function coControls() {
  return `<label>Proximité <select id="qco">${optList([['overlap', 'passages qui se chevauchent'], ['para', 'même paragraphe'], ['turn', 'même tour de parole']], A.coMode)}</select></label>
    <label>Codes <select id="qlev">${optList([['all', 'tous'], ['root', 'codes racines (agrégés)']], A.coLevel)}</select></label>${qColorChk()}`;
}
function coocView() {
  const cs = coCodes(); A._co = cs;
  if (cs.length < 2) return ctlRow(coControls()) + '<p class="muted pad">Il faut au moins deux codes utilisés dans la portée choisie.</p>';
  const M = cs.map(() => new Array(cs.length).fill(null)); cs.forEach((a, i) => { for (let j = 0; j < i; j++) M[i][j] = M[j][i] = coPairs(a, cs[j]).length; }); A._coM = M;   // A avec B = B avec A
  const max = Math.max(1, ...M.flat().filter(v => v != null));
  return ctlRow(coControls() + figBtns()) + `<div class="qwrap"><table class="matrix cooc"><thead><tr><th class="rh">Code</th>${cs.map((c, j) => `<th title="${esc(codePath(c.code.id))}"><div class="cn">${j + 1}</div></th>`).join('')}</tr></thead><tbody>
  ${cs.map((a, i) => `<tr>${rowHead(a.code, a.depth || 0, i + 1)}${cs.map((b, j) => j > i ? '<td class="up"></td>' : i === j ? '<td class="diag"></td>' : `<td data-co="${i}|${j}"${heatAttr(M[i][j], max, a.code.color)} title="${esc(a.code.name)} ∩ ${esc(b.code.name)}">${M[i][j] || ''}</td>`).join('')}</tr>`).join('')}
  </tbody></table></div>`;
}
function bindCoControls() { bindSel('#qco', A, 'coMode', renderAnalyses); bindSel('#qlev', A, 'coLevel', renderAnalyses); bindQColor(); }
function bindCooc() {
  bindCoControls(); bindFig(); bindCross($('#anabody'));
  $$('td[data-co]').forEach(td => td.onclick = () => { if (td.classList.contains('z')) return; const [i, j] = td.dataset.co.split('|').map(Number); const a = A._co[i], b = A._co[j]; $$('td.sel').forEach(x => x.classList.remove('sel')); td.classList.add('sel'); showList(`${a.code.name} ∩ ${b.code.name}`, coPairs(a, b), 'passages'); });
}
function netView() {
  const cs = coCodes(); A._co = cs;
  if (cs.length < 2) return ctlRow(coControls()) + '<p class="muted pad">Il faut au moins deux codes utilisés.</p>';
  const edges = []; for (let i = 0; i < cs.length; i++) for (let j = i + 1; j < cs.length; j++) { const w = coPairs(cs[i], cs[j]).length; if (w) edges.push({ i, j, w }); }
  const W = 900, H = 560;
  const key = cs.map(c => c.code.id).join(',');
  if (!A.net || A.net.key !== key) {
    const nodes = cs.map((c, k) => ({ x: W / 2 + 220 * Math.cos(2 * Math.PI * k / cs.length), y: H / 2 + 200 * Math.sin(2 * Math.PI * k / cs.length), vx: 0, vy: 0 }));
    for (let it = 0; it < 400; it++) {
      for (let a = 0; a < nodes.length; a++) for (let b = a + 1; b < nodes.length; b++) {
        const dx = nodes[b].x - nodes[a].x, dy = nodes[b].y - nodes[a].y; const d2 = Math.max(80, dx * dx + dy * dy); const f = 9000 / d2; const d = Math.sqrt(d2);
        nodes[a].vx -= f * dx / d; nodes[a].vy -= f * dy / d; nodes[b].vx += f * dx / d; nodes[b].vy += f * dy / d;
      }
      for (const e of edges) { const a = nodes[e.i], b = nodes[e.j]; const dx = b.x - a.x, dy = b.y - a.y; const d = Math.sqrt(dx * dx + dy * dy) || 1; const f = (d - 150) * 0.012 * Math.min(3, 1 + Math.log(e.w)); a.vx += f * dx / d; a.vy += f * dy / d; b.vx -= f * dx / d; b.vy -= f * dy / d; }
      for (const n of nodes) { n.vx += (W / 2 - n.x) * 0.004; n.vy += (H / 2 - n.y) * 0.004; n.x += n.vx * 0.5; n.y += n.vy * 0.5; n.vx *= 0.6; n.vy *= 0.6; n.x = Math.max(60, Math.min(W - 60, n.x)); n.y = Math.max(40, Math.min(H - 40, n.y)); }
    }
    A.net = { key, nodes };
  }
  A._edges = edges;
  const nodes = A.net.nodes; const maxw = Math.max(1, ...edges.map(e => e.w)); const maxr = Math.max(1, ...cs.map(c => c.refs.length));
  return ctlRow(coControls() + figBtns() + '<span class="muted small">Taille des nœuds : nombre de passages · épaisseur des liens : co-occurrences · glissez les nœuds pour réorganiser</span>') +
    `<div class="netwrap"><svg id="net" viewBox="0 0 ${W} ${H}">
      ${edges.map((e, k) => `<line class="edge" data-edge="${k}" x1="${nodes[e.i].x}" y1="${nodes[e.i].y}" x2="${nodes[e.j].x}" y2="${nodes[e.j].y}" stroke-width="${1 + 7 * e.w / maxw}"><title>${esc(cs[e.i].code.name)} ∩ ${esc(cs[e.j].code.name)} : ${e.w}</title></line>`).join('')}
      ${cs.map((c, k) => { const r = 8 + 22 * Math.sqrt(c.refs.length / maxr); return `<g class="node" data-node="${k}" transform="translate(${nodes[k].x},${nodes[k].y})"><circle r="${r}" fill="${c.code.color}"/><text y="${r + 14}">${esc(c.code.name)}</text><title>${esc(codePath(c.code.id))} : ${pl(c.refs.length, 'passage(s)')}</title></g>`; }).join('')}
    </svg></div>`;
}
let netRO = null;
function bindNet() {
  bindCoControls(); bindFig();
  const svg = $('#net'); if (!svg) return;
  // étiquettes à taille fixe à l'écran : le graphe est mis à l'échelle de la fenêtre, pas son texte
  const fit = () => { const r = svg.getBoundingClientRect(), vb = svg.viewBox.baseVal; const k = Math.min(r.width / vb.width, r.height / vb.height); if (k > 0) svg.style.setProperty('--nk', (1 / k).toFixed(3)); };
  netRO?.disconnect(); netRO = new ResizeObserver(fit); netRO.observe(svg); fit();
  let drag = null, moved = false;
  const pt = e => { const r = svg.getBoundingClientRect(); const vb = svg.viewBox.baseVal; return { x: (e.clientX - r.left) * vb.width / r.width, y: (e.clientY - r.top) * vb.height / r.height }; };
  $$('.node', svg).forEach(g => g.onpointerdown = e => { drag = +g.dataset.node; moved = false; g.setPointerCapture(e.pointerId); });
  svg.onpointermove = e => {
    if (drag == null) return; moved = true; const p = pt(e); const n = A.net.nodes[drag]; n.x = p.x; n.y = p.y;
    $(`.node[data-node="${drag}"]`, svg).setAttribute('transform', `translate(${p.x},${p.y})`);
    A._edges.forEach((ed, k) => { const l = $(`[data-edge="${k}"]`, svg); if (ed.i === drag) { l.setAttribute('x1', p.x); l.setAttribute('y1', p.y); } if (ed.j === drag) { l.setAttribute('x2', p.x); l.setAttribute('y2', p.y); } });
  };
  svg.onpointerup = () => { if (drag != null && !moved) { const c = A._co[drag]; showList(c.code.name, c.refs); } drag = null; };
  $$('.edge', svg).forEach(l => l.onclick = () => { const e = A._edges[+l.dataset.edge]; showList(`${A._co[e.i].code.name} ∩ ${A._co[e.j].code.name}`, coPairs(A._co[e.i], A._co[e.j]), 'passages'); });
}

/* ---------- requête booléenne ---------- */
function queryView() {
  const Q = A.q;
  const rowsHtml = Q.rows.map((r, i) => `<div class="qrow">
      ${i === 0 ? '<span class="qop0">passages avec</span>' : `<select data-qop="${i}">${optList([['and', 'ET'], ['or', 'OU'], ['not', 'SAUF']], r.op)}</select>`}
      <select data-qcode="${i}">${codeOptions(r.code, 'choisir un code…')}</select>
      <label class="chk small"><input type="checkbox" data-qsub="${i}"${r.sub ? ' checked' : ''}> sous-codes</label>
      ${i > 1 || (i === 1 && Q.rows.length > 2) ? `<button class="icon" data-qdel="${i}">✕</button>` : ''}</div>`).join('');
  const res = Q.res;
  return `<div class="qbuild">${rowsHtml}<button class="lnk" id="qadd">＋ ajouter une condition</button>
    <div class="qctl"><label>Unité <select id="qunit">${optList([['para', 'paragraphe'], ['turn', 'tour de parole'], ['doc', 'source entière']], Q.unit)}</select></label>
    ${Q.unit === 'para' ? `<label>Proximité <select id="qnear">${optList([['0', 'même paragraphe'], ['1', '± 1 paragraphe'], ['2', '± 2 paragraphes'], ['3', '± 3 paragraphes']], Q.near)}</select></label>` : ''}
    <button class="btn primary sm" id="qrun">Lancer</button></div></div>
    ${res ? `<div class="codebar"><span><b>${res.length}</b> ${pl(res.length, 'unité(s) trouvée(s)').replace(/^\S+ /, '')}</span><span class="cb-r"><button class="btn sm" id="qsave">Enregistrer comme code…</button></span></div>
      <div class="reflist">${res.slice(0, 300).map(u => passageCard(u, u.codes.map(id => `<span class="tag" style="--c:${codeById(id).color}">${esc(codeById(id).name)}</span>`).join(''))).join('') || '<p class="muted">Aucun résultat.</p>'}</div>${res.length > 300 ? '<p class="muted">… résultats suivants non affichés</p>' : ''}` : '<p class="muted pad">Choisissez au moins un code, puis « Lancer ».</p>'}`;
}
function runQuery() {
  const Q = A.q; const rows = Q.rows.filter(r => r.code && codeById(r.code)); if (!rows.length) { toast('Choisissez au moins un code'); return; }
  const pred = scopePred(A.scope); const dp = scopeDocPred(A.scope);
  const sets = rows.map(r => new Set(r.sub ? descendants(r.code) : [r.code]));
  const out = [];
  for (const d of P.documents.filter(dp)) {
    const drefs = P.refs.filter(x => x.docId === d.id && !x.orphan);
    let units = [];
    if (Q.unit === 'doc') units = [{ start: 0, end: d.text.length }];
    else if (Q.unit === 'turn') { const seen = new Set(); for (const p of paras(d)) { const t = turnRange(d, p.start); if (!seen.has(t[0])) { seen.add(t[0]); units.push({ start: t[0], end: t[1] }); } } }
    else units = paras(d).map(p => ({ ...p }));
    const ps = paras(d);
    units.forEach((u, ui) => {
      let win = u;
      if (Q.unit === 'para' && +Q.near) { const n = +Q.near; win = { start: ps[Math.max(0, ui - n)].start, end: ps[Math.min(ps.length - 1, ui + n)].end }; }
      const present = s => drefs.some(r => s.has(r.codeId) && r.start < win.end && r.end > win.start);
      let ok = present(sets[0]);
      rows.forEach((r, k) => { if (!k) return; const h = present(sets[k]); ok = r.op === 'or' ? ok || h : r.op === 'not' ? ok && !h : ok && h; });
      if (!ok) return;
      const unit = { docId: d.id, start: u.start, end: u.end };
      if (pred && !pred(unit)) return;
      unit.codes = [...new Set(drefs.filter(r => r.start < win.end && r.end > win.start).map(r => r.codeId))].filter(id => rows.some((r, k) => sets[k].has(id)));
      out.push(unit);
    });
  }
  Q.res = out; Q.label = rows.map((r, k) => (k ? ({ and: ' ET ', or: ' OU ', not: ' SAUF ' })[r.op] : '') + codeById(r.code).name).join('');
}
function bindQuery() {
  const Q = A.q;
  $$('[data-qop]').forEach(s => s.onchange = () => { Q.rows[+s.dataset.qop].op = s.value; });
  $$('[data-qcode]').forEach(s => s.onchange = () => { Q.rows[+s.dataset.qcode].code = s.value; });
  $$('[data-qsub]').forEach(s => s.onchange = () => { Q.rows[+s.dataset.qsub].sub = s.checked; });
  $$('[data-qdel]').forEach(b => b.onclick = () => { Q.rows.splice(+b.dataset.qdel, 1); renderAnalyses(); });
  $('#qadd').onclick = () => { Q.rows.push({ op: 'and', code: '', sub: true }); renderAnalyses(); };
  bindSel('#qunit', Q, 'unit', renderAnalyses); bindSel('#qnear', Q, 'near', () => { });
  $('#qrun').onclick = () => { runQuery(); renderAnalyses(); };
  const sv = $('#qsave'); if (sv) sv.onclick = async () => {
    const name = await askText('Enregistrer comme code', 'Requête : ' + Q.label, 'Les unités trouvées seront codées sous ce nouveau code ; sa définition rappellera la requête.'); if (!name) return;
    const c = createCode(name, null); pushUndo(); let n = 0; for (const u of Q.res) if (addRef(u.docId, c.id, u.start, u.end, { noUndo: true })) n++;
    c.memo = `Résultat de la requête « ${Q.label} » (unité : ${Q.unit}), enregistré le ${fmtDate(Date.now())}.`;
    log(`Requête « ${Q.label} » enregistrée comme code « ${name} » (${n} passages)`); renderLeft(); toast(`${pl(n, 'passage(s) codé(s)')} sous « ${name} »`);
  };
}

/* ---------- frise ---------- */
function dateSources() {
  const o = P.attributes.filter(a => a.type === 'date').map(a => ['doc:' + a.id, 'source · ' + a.name]);
  for (const t of P.cases.types) for (const a of t.attrs) if (a.type === 'date') o.push(['case:' + t.id + '|' + a.id, 'cas · ' + t.name + ' · ' + a.name]);
  return o;
}
function refDate(r, src) {
  if (src.startsWith('doc:')) { const v = docById(r.docId)?.attrs?.[src.slice(4)]; return v ? new Date(v) : null; }
  const [tid, aid] = src.slice(5).split('|');
  for (const id of casesOfRange(r.docId, r.start, r.end)) { const k = caseById(id); if (k.typeId === tid && k.attrs?.[aid]) return new Date(k.attrs[aid]); }
  return null;
}
function timeView() {
  const srcs = dateSources(); const T = A.tl;
  if (!srcs.length) return '<p class="muted pad">La frise a besoin d’une date : ajoutez un attribut de type « date » aux sources (bouton « gérer… » de l’inspecteur) ou aux cas (onglet Cas), puis renseignez-le.</p><div class="btnrow"><button class="btn sm" data-act="periods">Gérer périodes et événements…</button></div>';
  if (!T.date || !srcs.some(s => s[0] === T.date)) T.date = srcs[0][0];
  const pred = scopePred(A.scope);
  const rs = P.refs.filter(r => !r.orphan && (!pred || pred(r)));
  const dated = rs.map(r => ({ r, d: refDate(r, T.date) }));
  const ok = dated.filter(x => x.d && !isNaN(x.d));
  const undated = dated.length - ok.length;
  if (!ok.length) return ctlRow(timeCtl(srcs)) + `<p class="muted pad">Aucun passage daté avec cette source de date (${pl(undated, 'passage(s)')} sans date).</p>`;
  const years = ok.map(x => x.d.getFullYear()); const y0 = Math.min(...years), y1 = Math.max(...years);
  let gran = T.gran; if (gran === 'auto') gran = P.periods.length ? 'period' : (y1 - y0 > 60 ? 'decade' : 'year');
  let bins = [];
  if (gran === 'period' && P.periods.length) bins = [...P.periods].sort((a, b) => (a.start || '').localeCompare(b.start || '')).map(p => ({ label: p.name, color: p.color, test: d => (!p.start || d >= new Date(p.start)) && (!p.end || d <= new Date(p.end + 'T23:59:59')) }));
  else if (gran === 'decade') { for (let y = Math.floor(y0 / 10) * 10; y <= y1; y += 10) bins.push({ label: y + 's', test: d => Math.floor(d.getFullYear() / 10) * 10 === y, y0: y, y1: y + 9 }); }
  else if (gran === 'month') { const s = new Date(Math.min(...ok.map(x => +x.d))), e = new Date(Math.max(...ok.map(x => +x.d))); for (let d = new Date(s.getFullYear(), s.getMonth(), 1); d <= e && bins.length < 240; d.setMonth(d.getMonth() + 1)) { const y = d.getFullYear(), m = d.getMonth(); bins.push({ label: `${String(m + 1).padStart(2, '0')}/${y}`, test: x => x.getFullYear() === y && x.getMonth() === m, y0: y, y1: y }); } }
  else { for (let y = y0; y <= y1; y++) bins.push({ label: String(y), test: d => d.getFullYear() === y, y0: y, y1: y }); }
  const rows = codesInTreeOrder();
  const anc = id => { const out = [id]; let c = codeById(id); while (c?.parentId) { out.push(c.parentId); c = codeById(c.parentId); } return out; };
  const cell = new Map();
  for (const x of ok) { const bi = bins.findIndex(b => b.test(x.d)); if (bi < 0) continue; for (const cid of anc(x.r.codeId)) { const k = cid + '§' + bi; if (!cell.has(k)) cell.set(k, []); cell.get(k).push(x.r); } }
  A._tl = { bins, cell, rows };
  const max = Math.max(1, ...[...cell.values()].map(v => v.length));
  const evs = P.events.filter(e => e.date).map(e => ({ ...e, bi: bins.findIndex(b => b.test(new Date(e.date))) })).filter(e => e.bi >= 0);
  return ctlRow(timeCtl(srcs)) + `<div class="qwrap"><table class="matrix tl"><thead>
      ${evs.length ? `<tr class="evrow"><th class="rh">Événements</th>${bins.map((b, i) => { const es = evs.filter(e => e.bi === i); return `<td>${es.length ? `<span class="ev" title="${esc(es.map(e => fmtDay(e.date) + ' — ' + e.label).join('\n'))}">▼${es.length > 1 ? es.length : ''}</span>` : ''}</td>`; }).join('')}</tr>` : ''}
      <tr><th class="rh">Code</th>${bins.map(b => `<th${b.color ? ` class="per" style="--pc:${b.color}"` : ''}><div>${esc(b.label)}</div></th>`).join('')}</tr></thead><tbody>
      ${rows.map(({ code, depth }) => `<tr>${rowHead(code, depth)}${bins.map((b, i) => { const v = (cell.get(code.id + '§' + i) || []).length; return `<td data-tl="${code.id}§${i}"${heatAttr(v, max, code.color)}>${v || ''}</td>`; }).join('')}</tr>`).join('')}
    </tbody></table></div><p class="muted small">${pl(ok.length, 'passage(s) daté(s)')}${undated ? ` · ${undated} sans date (non représentés)` : ''} · les sous-codes sont agrégés dans leur parent.</p>`;
}
function timeCtl(srcs) {
  return `<label>Date des passages <select id="tlDate">${optList(srcs, A.tl.date)}</select></label>
    <label>Découpage <select id="tlGran">${optList([['auto', 'automatique'], ['year', 'année'], ['decade', 'décennie'], ['month', 'mois'], ['period', 'mes périodes']], A.tl.gran)}</select></label>
    ${qColorChk()}<button class="btn sm" data-act="periods">Périodes et événements…</button>${figBtns()}`;
}
function bindTime() {
  bindFig(); bindQColor(); bindCross($('#anabody'));
  bindSel('#tlDate', A.tl, 'date', renderAnalyses); bindSel('#tlGran', A.tl, 'gran', renderAnalyses);
  $$('td[data-tl]').forEach(td => td.onclick = () => { if (td.classList.contains('z')) return; const [cid, bi] = td.dataset.tl.split('§'); const rs = [...new Map((A._tl.cell.get(td.dataset.tl) || []).map(r => [r.id, r])).values()]; showList(`${codeById(cid).name} — ${A._tl.bins[+bi].label}`, rs); });
}
function managePeriods() {
  const html = () => `<p class="muted">Les périodes (législatures, Républiques, phases…) peuvent servir de découpage de la frise. Les événements (crises, réformes…) s’affichent au-dessus.</p>
    <h4>Périodes</h4><div class="attrmgr">${P.periods.map(p => `<div class="prow" data-pid="${p.id}"><input type="color" class="pc" value="${p.color || '#888888'}"><input class="pn2" value="${esc(p.name)}"><input type="date" class="ps" value="${p.start || ''}"><input type="date" class="pe" value="${p.end || ''}"><button class="icon danger" data-pdel="${p.id}">✕</button></div>`).join('') || '<p class="muted small">Aucune période.</p>'}</div>
    <button class="btn sm" id="addPer">＋ Période</button>
    <h4>Événements</h4><div class="attrmgr">${P.events.map(e => `<div class="erow" data-eid="${e.id}"><input type="date" class="ed" value="${e.date || ''}"><input class="el" value="${esc(e.label)}"><button class="icon danger" data-edel="${e.id}">✕</button></div>`).join('') || '<p class="muted small">Aucun événement.</p>'}</div>
    <button class="btn sm" id="addEv">＋ Événement</button>`;
  openModal('Périodes et événements', html(), m => {
    const refresh = () => { $('.mbody', m).innerHTML = html(); bind(); };
    const bind = () => {
      $$('.prow', m).forEach(r => { const p = P.periods.find(x => x.id === r.dataset.pid); r.querySelector('.pc').onchange = e => { p.color = e.target.value; touch(); }; r.querySelector('.pn2').onchange = e => { p.name = e.target.value; touch(); }; r.querySelector('.ps').onchange = e => { p.start = e.target.value; touch(); }; r.querySelector('.pe').onchange = e => { p.end = e.target.value; touch(); }; });
      $$('.erow', m).forEach(r => { const ev = P.events.find(x => x.id === r.dataset.eid); r.querySelector('.ed').onchange = e => { ev.date = e.target.value; touch(); }; r.querySelector('.el').onchange = e => { ev.label = e.target.value; touch(); }; });
      $$('[data-pdel]', m).forEach(b => b.onclick = () => { P.periods = P.periods.filter(x => x.id !== b.dataset.pdel); touch(); refresh(); });
      $$('[data-edel]', m).forEach(b => b.onclick = () => { P.events = P.events.filter(x => x.id !== b.dataset.edel); touch(); refresh(); });
      $('#addPer', m).onclick = () => { P.periods.push({ id: 'p_' + uid(), name: 'Nouvelle période', start: '', end: '', color: PALETTE_ORDER[P.periods.length % PALETTE.length] }); touch(); refresh(); };
      $('#addEv', m).onclick = () => { P.events.push({ id: 'e_' + uid(), date: '', label: 'Événement' }); touch(); refresh(); };
    };
    bind();
  }, () => { if (UI.view === 'ana') renderAnalyses(); });
}

/* ---------- lexique ---------- */
const STOP_FR = new Set(('au aux avec ce ces dans de des du elle en et eux il ils je la le les leur leurs lui ma mais me même mes moi mon ne nos notre nous on ou par pas pour qu que qui sa se ses son sur ta te tes toi ton tu un une vos votre vous c d j l à m n s t y été étée étées étés étant suis es est sommes êtes sont serai seras sera serons serez seront serais serait serions seriez seraient étais était étions étiez étaient fus fut fûmes fûtes furent sois soit soyons soyez soient fusse fusses fût fussions fussiez fussent ayant eu eue eues eus ai as avons avez ont aurai auras aura aurons aurez auront aurais aurait aurions auriez auraient avais avait avions aviez avaient eut eûmes eûtes eurent aie aies ait ayons ayez aient eusse eusses eût eussions eussiez eussent ceci cela celà cet cette ici ils les leurs quel quels quelle quelles sans soi tout tous toute toutes très plus moins aussi bien comme donc alors car ni si où dont quand puis ainsi encore déjà là cela ça oui non fait faire faut peut être avoir sont dit dire chez entre vers sous après avant depuis pendant contre selon parce quoi chaque autre autres même mêmes rien peu trop assez beaucoup toujours jamais aujourd hui ce qu qu’ c’ d’ l’ j’ n’ s’ m’ t’ effectivement voilà enfin bon ben euh hein alors vraiment justement là-dessus etc').split(/\s+/));
/* Lexique : chaque source est découpée en mots une seule fois (tant que son texte ne change pas) ; les mots sont
   numérotés et les comptes se font sur des tableaux d'entiers, ce qui reste instantané sur un très gros corpus. */
const LEXW = { id: new Map(), w: [] };
const LEXC = new WeakMap();
const lexId = w => { let i = LEXW.id.get(w); if (i === undefined) { i = LEXW.w.length; LEXW.w.push(w); LEXW.id.set(w, i); } return i; };
function lexTokenize(t, out) { for (const m of t.toLowerCase().replace(/[’']/g, ' ').matchAll(/[\p{L}][\p{L}\p{N}-]*/gu)) { let w = m[0]; if (w.endsWith('-') || w.startsWith('-')) w = w.replace(/^-+|-+$/g, ''); if (w) out.push(lexId(w)); } }
function lexDoc(d) {
  const c = LEXC.get(d); if (c && c.text === d.text) return c;
  const ps = paras(d), turns = speakerTurns(d); const toks = []; const at = new Int32Array(ps.length + 1);
  ps.forEach((p, i) => { at[i] = toks.length; const tr = turns[i]; lexTokenize(d.text.slice(tr && tr.labelEnd > 0 ? tr.labelEnd : p.start, p.end), toks); });
  at[ps.length] = toks.length;
  const r = { text: d.text, toks: Int32Array.from(toks), at }; LEXC.set(d, r); return r;
}
function lexView() {
  const L = A.lex; const pred = scopePred(A.scope); const dp = scopeDocPred(A.scope);
  const freq = new Map(), dfreq = new Map(); let total = 0;
  const addText = (t, docId) => { const ids = []; lexTokenize(t, ids); addIds(ids, 0, ids.length, docId); };
  let cnt = new Int32Array(0), dlast = new Int32Array(0), dcnt = new Int32Array(0), dn = 0;
  const grow = () => { if (cnt.length < LEXW.w.length) { const n = LEXW.w.length + 1024; const a = new Int32Array(n); a.set(cnt); cnt = a; const b = new Int32Array(n).fill(-1); b.set(dlast); dlast = b; const c = new Int32Array(n); c.set(dcnt); dcnt = c; } };
  const ok = []; const okOf = i => { let v = ok[i]; if (v === undefined) { const w = LEXW.w[i]; v = ok[i] = w.length >= L.min && !(L.stop && STOP_FR.has(w)) ? 1 : 0; } return v; };
  const addIds = (ids, a, b, docId) => { grow(); const dk = docKey(docId); for (let j = a; j < b; j++) { const i = ids[j]; if (!okOf(i)) continue; total++; cnt[i]++; if (dlast[i] !== dk) { dlast[i] = dk; dcnt[i]++; } } };
  const DK = new Map(); const docKey = id => { let k = DK.get(id); if (k === undefined) { k = dn++; DK.set(id, k); } return k; };
  if (L.src === 'code' && L.code) { for (const r of refsFor(descendants(L.code), pred)) addText(refText(r), r.docId); }
  else for (const d of P.documents.filter(dp)) { const lx = lexDoc(d); grow(); const ps = paras(d); for (let i = 0; i < ps.length; i++) { if (pred && !pred({ docId: d.id, start: ps[i].start, end: ps[i].end })) continue; addIds(lx.toks, lx.at[i], lx.at[i + 1], d.id); } }
  for (let i = 0; i < cnt.length; i++) if (cnt[i]) { freq.set(LEXW.w[i], cnt[i]); dfreq.set(LEXW.w[i], { size: dcnt[i] }); }
  const top = [...freq.entries()].sort((a, b) => b[1] - a[1] || collator.compare(a[0], b[0])).slice(0, 150);
  const max = top[0]?.[1] || 1;
  A._lex = top;
  return ctlRow(`<label>Texte <select id="lxSrc">${optList([['all', 'tout le texte des sources'], ['code', 'passages d’un code']], L.src)}</select></label>
      ${L.src === 'code' ? `<select id="lxCode">${codeOptions(L.code, 'choisir…')}</select>` : ''}
      <label class="chk"><input type="checkbox" id="lxStop"${L.stop ? ' checked' : ''}> retirer les mots outils</label>
      <label>Longueur min. <select id="lxMin">${optList([[1, '1'], [3, '3'], [4, '4'], [5, '5'], [6, '6']], L.min)}</select></label>
      <button class="btn sm" id="lxCsv">Exporter (CSV)</button>`) +
    `<p class="muted small">${total.toLocaleString('fr-FR')} occurrences retenues · ${freq.size.toLocaleString('fr-FR')} formes distinctes · cliquez un mot pour afficher ses occurrences dans la recherche.</p>
    <div class="lexgrid">${top.map(([w, n], i) => `<div class="lx" data-word="${esc(w)}"><span class="lr">${i + 1}</span><span class="lw">${esc(w)}</span><span class="lbar"><i style="width:${100 * n / max}%"></i></span><b>${n}</b><span class="muted small">${dfreq.get(w).size} src</span></div>`).join('') || '<p class="muted">Aucun mot.</p>'}</div>`;
}
function bindLex() {
  const L = A.lex;
  bindSel('#lxSrc', L, 'src', renderAnalyses); bindSel('#lxCode', L, 'code', renderAnalyses); bindSel('#lxStop', L, 'stop', renderAnalyses); bindSel('#lxMin', L, 'min', renderAnalyses, Number);
  $$('[data-word]').forEach(x => x.onclick = () => { Object.assign(UI.search, { q: x.dataset.word, word: true, regex: false, scope: { ...A.scope } }); runSearch(); UI.view = 'search'; renderAll(); });
  $('#lxCsv').onclick = enConf(() => downloadBlob(new Blob(['﻿mot;occurrences\n' + A._lex.map(([w, n]) => `${sortieConf(w)};${n}`).join('\n')], { type: 'text/csv;charset=utf-8' }), `lexique-${safeName(P.name)}.csv`));
}

/* ---------- matrice de synthèse (framework) ---------- */
function frameRows() {
  const F = P.framework;
  if (F.rows === 'docs') return P.documents.map(d => ({ id: d.id, label: d.name, match: r => r.docId === d.id }));
  return P.cases.items.filter(k => k.typeId === F.rows).sort((a, b) => collator.compare(a.name, b.name)).map(k => ({ id: k.id, label: k.name, match: r => casesOfRange(r.docId, r.start, r.end).includes(k.id) }));
}
function frameView() {
  const F = P.framework;
  if (!F.codeIds.length) F.codeIds = childrenOf(null).slice(0, 5).map(c => c.id);
  F.codeIds = F.codeIds.filter(codeById);
  const rows = frameRows();
  return `<p class="muted small">Le chiffre de chaque case renvoie aux passages codés : cliquez-le pour les lire.</p>` +
    ctlRow(`<label>Lignes <select id="fwRows">${optList([['docs', 'sources'], ...P.cases.types.map(t => [t.id, 'cas · ' + t.name])], F.rows)}</select></label>
      <label>Colonnes <select id="fwAdd">${codeOptions('', '＋ ajouter un code…')}</select></label>
      <button class="btn sm" id="fwDocx">Exporter (Word)</button>`) +
    `<div class="chips">${F.codeIds.map(id => `<span class="lpill lcode" style="--c:${codeById(id).color}">${esc(codeById(id).name)} <button class="x" data-fwdel="${id}">×</button></span>`).join('')}</div>
    <div class="qwrap fw"><table class="frame"><thead><tr><th class="rh"></th>${F.codeIds.map(id => `<th><i style="background:${codeById(id).color}"></i>${esc(codeById(id).name)}</th>`).join('')}</tr></thead><tbody>
    ${rows.map(r => `<tr><th class="rh">${esc(r.label)}</th>${F.codeIds.map(cid => { const rs = refsFor(descendants(cid), r.match); const k = r.id + '|' + cid; return `<td><div class="fwc"><button class="fwn${rs.length ? '' : ' z'}" data-fwref="${k}">${rs.length}</button><textarea data-fw="${k}" rows="3" placeholder="synthèse…">${esc(F.cells[k] || '')}</textarea></div></td>`; }).join('')}</tr>`).join('') || `<tr><td class="muted pad">Aucune ligne.</td></tr>`}
    </tbody></table></div>`;
}
function bindFrame() {
  const F = P.framework; const rows = frameRows();
  $('#fwRows').onchange = e => { F.rows = e.target.value; touch(); renderAnalyses(); };
  $('#fwAdd').onchange = e => { if (e.target.value && !F.codeIds.includes(e.target.value)) { F.codeIds.push(e.target.value); touch(); } renderAnalyses(); };
  $$('[data-fwdel]').forEach(b => b.onclick = () => { F.codeIds = F.codeIds.filter(x => x !== b.dataset.fwdel); touch(); renderAnalyses(); });
  $$('[data-fw]').forEach(t => t.oninput = debounce(() => { F.cells[t.dataset.fw] = t.value; touch(); }, 400));
  $$('[data-fwref]').forEach(b => b.onclick = () => { const [rid, cid] = b.dataset.fwref.split('|'); const r = rows.find(x => x.id === rid); showList(`${r.label} — ${codeById(cid).name}`, refsFor(descendants(cid), r.match)); });
  $('#fwDocx').onclick = () => exportFrameworkDocx().catch(e => toast('Erreur : ' + e.message, 'err'));
}

/* ---------- figures pour publication (SVG / PNG) ---------- */
function scopeNote() { const s = scopeSummary(A.scope); return s.length ? 'Portée : ' + sortieConf(s.join(' ; ')) + '. ' : ''; }
function heatSvg({ title, rows, cols, vals, fmt = v => v || '', note = '' }) {
  const F = "'Source Serif 4','Source Serif Pro',Georgia,'Times New Roman',serif"; const cw = 62, rh = 24, pad = 20;
  const lw = Math.min(300, Math.max(120, ...rows.map(r => 7 * r.label.length + 14 * (r.depth || 0)))) + 10;
  const rot = cols.some(c => String(c).length > 9);
  const hh = rot ? Math.min(170, 14 + 4.9 * Math.max(...cols.map(c => String(c).length))) : 28;
  const maxc = Math.max(...cols.map(c => String(c).length));
  const W = Math.max(pad * 2 + lw + cw * cols.length + (rot ? Math.round(4.2 * maxc) : 0), 40 + 5.4 * Math.max(note.length, 60 + P.name.length)), top = pad + 30 + hh, H = top + rh * rows.length + 46;
  const max = Math.max(1e-9, ...vals.flat().filter(v => typeof v === 'number'));
  let s = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" font-family="${F}"><rect width="100%" height="100%" fill="#fff"/>`;
  s += `<text x="${pad}" y="${pad + 14}" font-size="16" font-weight="bold">${xe(title)}</text>`;
  cols.forEach((c, j) => { const x = pad + lw + cw * j + cw / 2; s += rot ? `<text transform="translate(${x + 4},${top - 8}) rotate(-50)" font-size="11.5">${xe(c)}</text>` : `<text x="${x}" y="${top - 9}" font-size="11.5" text-anchor="middle">${xe(c)}</text>`; });
  s += `<line x1="${pad}" x2="${W - pad}" y1="${top}" y2="${top}" stroke="#222" stroke-width="1"/>`;
  rows.forEach((r, i) => {
    const y = top + rh * i;
    s += `<text x="${pad + 4 + 14 * (r.depth || 0)}" y="${y + 16}" font-size="12"${r.depth ? '' : ' font-weight="bold"'}>${xe(r.label)}</text>`;
    vals[i].forEach((v, j) => {
      // même lavis d'encre que l'écran (--q-ink sur papier blanc, 6 % à 84 %) : lisible en niveaux de gris ; chiffre en blanc sur les cases les plus foncées
      const x = pad + lw + cw * j; const r = typeof v === 'number' && v ? Math.min(1, v / max) : 0; const a = r ? .06 + .78 * r : 0;
      if (a) s += `<rect x="${x + 1}" y="${y + 1}" width="${cw - 2}" height="${rh - 2}" rx="2" fill="#483222" fill-opacity="${a.toFixed(3)}"/>`;
      if (v) s += `<text x="${x + cw / 2}" y="${y + 16}" font-size="12" text-anchor="middle" fill="${r >= .79 ? '#fff' : '#000'}">${xe(fmt(v))}</text>`;
    });
  });
  const yb = top + rh * rows.length;
  s += `<line x1="${pad}" x2="${W - pad}" y1="${yb}" y2="${yb}" stroke="#222" stroke-width="1"/>`;
  s += `<text x="${pad}" y="${yb + 20}" font-size="10.5" fill="#444">${xe(note)}</text><text x="${pad}" y="${yb + 35}" font-size="10.5" fill="#444">Source : projet « ${xe(P.name)} », Glose, ${fmtDay(Date.now())}.</text></svg>`;
  return s;
}
function netSvg() {
  const svg = $('#net'); if (!svg) return null;
  const c = svg.cloneNode(true); c.setAttribute('xmlns', 'http://www.w3.org/2000/svg'); const vb = svg.viewBox.baseVal;
  c.setAttribute('width', vb.width); c.setAttribute('height', vb.height + 40); c.setAttribute('viewBox', `0 0 ${vb.width} ${vb.height + 40}`);
  c.insertAdjacentHTML('afterbegin', `<style>.edge{stroke:#24221f;stroke-opacity:.2}.node circle{stroke:#fff;stroke-width:2}.node text{font:12px 'Source Serif 4','Source Serif Pro',Georgia,'Times New Roman',serif;text-anchor:middle;fill:#111;paint-order:stroke;stroke:#fff;stroke-width:3px}</style><rect width="100%" height="100%" fill="#fff"/>`);
  c.insertAdjacentHTML('beforeend', `<text x="20" y="${vb.height + 24}" font-family="'Source Serif 4',Georgia,'Times New Roman',serif" font-size="11" fill="#444">${xe(scopeNote())}Taille des nœuds : passages codés ; épaisseur des liens : co-occurrences (${({ overlap: 'chevauchement', para: 'même paragraphe', turn: 'même tour de parole' })[A.coMode]}). Source : Glose.</text>`);
  for (const t of c.querySelectorAll('text, title')) if (!t.children.length) t.textContent = sortieConf(t.textContent);
  return new XMLSerializer().serializeToString(c);
}
exportFigure = enConf(exportFigure);
async function exportFigure(fmt) {
  let svg, name;
  if (A.tab === 'matrix') {
    const { cols, data } = A._m; name = 'matrice';
    svg = heatSvg({ title: `Codes × ${colOptions().find(o => o[0] === A.cols)?.[1] || ''}`, rows: data.map(r => ({ label: codeById(r.code.id).name, depth: r.depth })), cols: cols.map(colNom), vals: data.map(r => r.disp), fmt: v => A.pct ? (v ? (v < 10 ? v.toFixed(1).replace('.', ',') : Math.round(v)) + ' %' : '') : (v || ''), note: scopeNote() + ({ refs: 'Nombre de passages codés', docs: 'Nombre de sources', words: 'Nombre de mots codés' })[A.measure] + (A.pct === 'row' ? ', en % de la ligne' : A.pct === 'col' ? ', en % des passages de la colonne' : '') + (A.agg ? ' ; sous-codes agrégés.' : '.') });
  } else if (A.tab === 'cooc') {
    const cs = A._co; name = 'co-occurrences';
    svg = heatSvg({ title: 'Co-occurrences des codes', rows: cs.map((c, i) => ({ label: `${i + 1}. ${codeById(c.code.id).name}`, depth: c.depth || 0 })), cols: cs.slice(0, -1).map((c, j) => String(j + 1)), vals: A._coM.map((r, i) => r.slice(0, -1).map((v, j) => j >= i ? null : v)), fmt: v => v || '', note: scopeNote() + `Nombre de ${({ overlap: 'passages qui se chevauchent', para: 'paragraphes communs', turn: 'tours de parole communs' })[A.coMode]}.` });
  } else if (A.tab === 'time') {
    const { bins, cell, rows } = A._tl; name = 'frise';
    svg = heatSvg({ title: 'Passages codés dans le temps', rows: rows.map(r => ({ label: codeById(r.code.id).name, depth: r.depth })), cols: bins.map(b => sortieConf(b.label)), vals: rows.map(r => bins.map((b, i) => (cell.get(r.code.id + '§' + i) || []).length)), fmt: v => v || '', note: scopeNote() + 'Nombre de passages codés par période ; sous-codes agrégés.' });
  } else if (A.tab === 'net') { svg = netSvg(); name = 'reseau'; }
  if (!svg) { toast('Pas de figure pour cet onglet'); return; }
  const base = `${safeName(P.name)} — ${name}`;
  if (fmt === 'svg') return saveBlob(new Blob([svg], { type: 'image/svg+xml' }), base + '.svg', 'Image SVG', { 'image/svg+xml': ['.svg'] });
  const img = new Image(); const url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }));
  await new Promise((res, rej) => { img.onload = res; img.onerror = () => rej(new Error('rendu impossible')); img.src = url; });
  const k = 3, cv = document.createElement('canvas'); cv.width = img.width * k; cv.height = img.height * k;
  const g = cv.getContext('2d'); g.scale(k, k); g.drawImage(img, 0, 0); URL.revokeObjectURL(url);
  const blob = await new Promise(r => cv.toBlob(r, 'image/png'));
  return saveBlob(blob, base + '.png', 'Image PNG', { 'image/png': ['.png'] });
}

/* ===== Glose 3.5 — accueil des analyses et sélecteur d’outils (ancienne couche v36) ===== */
/* ---------- 2. Analyses : accueil en cartes, sélecteur d'outils ---------- */
const ANA_INFO = {
  matrix: { t: 'Matrice', d: 'Codes croisés avec les sources, dossiers, attributs ou cas : où chaque thème pèse.', ico: '<rect x="3.5" y="4" width="17" height="16" rx="2"/><path d="M3.5 9h17M3.5 14.5h17M9 4v16M14.5 4v16"/><rect x="9.6" y="9.6" width="4.3" height="4.3" fill="currentColor" stroke="none" opacity=".45"/>' },
  cooc: { t: 'Co-occurrences', d: 'Les codes qui vont ensemble dans un même passage, paragraphe ou tour de parole.', ico: '<path d="M4 4h16v16H4z"/><path d="M4 20L20 4" opacity=".35"/><rect x="11" y="5" width="4" height="4" fill="currentColor" stroke="none" opacity=".5"/><rect x="15.5" y="9.5" width="3.5" height="3.5" fill="currentColor" stroke="none" opacity=".3"/>' },
  net: { t: 'Réseau', d: 'La carte des codes et de leurs liens, à réorganiser à la main.', ico: '<circle cx="6" cy="7" r="2.4"/><circle cx="17.5" cy="6" r="2"/><circle cx="12" cy="17" r="2.8"/><path d="M8 8.3l2.8 6.4M15.9 7.4l-2.7 7.3M8.4 6.7l7.1-.6"/>' },
  query: { t: 'Requête', d: 'Combiner des codes : « Sanction ET Réaction SAUF Humour », par paragraphe ou par source.', ico: '<circle cx="9.5" cy="12" r="5.5"/><circle cx="14.5" cy="12" r="5.5"/><path d="M12 7.3a5.5 5.5 0 0 1 0 9.4a5.5 5.5 0 0 1 0-9.4z" fill="currentColor" stroke="none" opacity=".4"/>' },
  time: { t: 'Frise', d: 'Les thèmes au fil du temps, par période et avec vos événements repères.', ico: '<path d="M3.5 17h17"/><path d="M6 17v-3M10 17V9M14 17v-6M18 17V7" stroke-width="2.6"/><path d="M10 5.5l1.5-1.5 1.5 1.5" opacity=".5"/>' },
  lex: { t: 'Lexique', d: 'Les mots les plus employés, dans tout le corpus ou dans les passages d’un code.', ico: '<path d="M4 6h12M4 10h9M4 14h14M4 18h6" stroke-width="2.2"/>' },
  cmp: { t: 'Comparer', d: 'Correspondances entre passages, tableau par thème, proximité, convergences et silences.', ico: '<rect x="3.5" y="5" width="7" height="14" rx="1.5"/><rect x="13.5" y="5" width="7" height="14" rx="1.5"/><path d="M8.5 12h7M13.5 10l2 2-2 2" opacity=".6"/>' },
  frame: { t: 'Synthèse', d: 'Résumer, pour chaque source, ce qui relève de chaque thème (grille de synthèse).', ico: '<rect x="3.5" y="4" width="17" height="16" rx="2"/><path d="M3.5 9h17M9 4v16"/><path d="M11.5 12.5h6M11.5 15.5h4" opacity=".6"/>' },
};
const ANA_GROUPS = [['Croiser', 'Faire se rencontrer codes, sources et cas', ['matrix', 'cooc', 'net', 'query']], ['Situer', 'Placer dans le temps, mesurer les mots', ['time', 'lex']], ['Comparer et synthétiser', 'Mettre les entretiens face à face', ['cmp', 'frame']]];
const anaIco = k => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ANA_INFO[k].ico}</svg>`;
if (!A.tab || A.tab === 'matrix') A.tab = localStorage.getItem('glose:anaLast') || 'home';
{
  const ra = renderAnalyses;
  renderAnalyses = function () {
    const C = $('#center');
    if (A.tab === 'home' || !ANA_INFO[A.tab]) { A.tab = 'home'; return renderAnaHome(C); }
    try { localStorage.setItem('glose:anaLast', A.tab); } catch { }
    // redessiner le même outil (relier, écarter, « Voir 8 de plus », changer un réglage…) garde l'endroit où l'on lisait :
    // seul un changement d'outil ramène en haut
    // quand une liste du dessus grandit (une correspondance de plus au-dessus des échos) alors qu'on lit les échos, on les garde sous les yeux
    const old = $('.pane', C), same = !!old && old._ana === A.tab, oldEcho = same && $('.echosug', old) && $('.echosug', old).getBoundingClientRect().top < old.getBoundingClientRect().bottom && $('.echosug', old);
    const echoAt = oldEcho ? oldEcho.offsetTop : null, keep = same ? old.scrollTop : null;
    ra.apply(this, arguments);
    const pane = $('.pane', C); if (pane) pane._ana = A.tab;   // propriété, pas attribut : le HTML de la page reste le même
    const back = () => { if (!pane || keep == null) return; const e = echoAt != null && $('.echosug', pane); pane.scrollTop = keep + (e ? e.offsetTop - echoAt : 0); };
    const head = $('.panehead', C); if (!head) return back();
    head.className = 'panehead anahead';
    head.innerHTML = `<button class="crumb" data-atab="home" title="Toutes les analyses">${SV('<rect x="4" y="4" width="7" height="7" rx="1.5"/><rect x="13" y="4" width="7" height="7" rx="1.5"/><rect x="4" y="13" width="7" height="7" rx="1.5"/><rect x="13" y="13" width="7" height="7" rx="1.5"/>')}<span>Analyses</span></button>
      <span class="crsep">›</span><h1>${ANA_INFO[A.tab].t}</h1>
      <div class="toolsw" role="tablist" aria-label="Outils d’analyse">${ANA_GROUPS.map(([, , ks]) => ks.map(k => `<button role="tab" aria-selected="${A.tab === k}" data-atab="${k}" class="${A.tab === k ? 'on' : ''}" title="${esc(ANA_INFO[k].t)} — ${esc(ANA_INFO[k].d)}">${anaIco(k)}<span>${ANA_INFO[k].t}</span></button>`).join('')).join('<i class="tsep"></i>')}</div>`;
    $$('[data-atab]', head).forEach(b => b.onclick = () => { A.tab = b.dataset.atab; A.sel = null; renderAnalyses(); });
    const desc = document.createElement('p'); desc.className = 'anadesc'; desc.textContent = ANA_INFO[A.tab].d; head.after(desc);
    back();
  };
}
/* l'accueil s'ouvre sur une vraie figure : les thèmes (codes de premier niveau, sous-codes compris, comme dans l'arbre) par source.
   Un clic ouvre la matrice complète. */
function anaFigure() {
  const C = new Map(P.codes.map(c => [c.id, c])), haut = c => { const vu = new Set(); while (c?.parentId && C.has(c.parentId) && !vu.has(c.id)) { vu.add(c.id); c = C.get(c.parentId); } return c; };
  const N = new Map(), D = new Map(), T = new Map(), plus = (M, k) => M.set(k, (M.get(k) || 0) + 1);
  for (const r of P.refs) { const c = !r.orphan && haut(C.get(r.codeId)); if (!c) continue; plus(N, c.id + '|' + r.docId); plus(T, c.id); plus(D, r.docId); }
  const tous = P.codes.filter(c => T.get(c.id)), codes = tous.sort((x, y) => T.get(y.id) - T.get(x.id)).slice(0, 7); if (codes.length < 2 || !D.size) return '';
  const docs = P.documents.filter(d => D.get(d.id)).sort((x, y) => D.get(y.id) - D.get(x.id)).slice(0, 16), n = (c, d) => N.get(c.id + '|' + d.id) || 0, max = Math.max(...codes.flatMap(c => docs.map(d => n(c, d))));
  return `<button class="afig" data-atab="matrix" aria-label="Ouvrir la matrice : les thèmes principaux, par source"><span class="afl"><b>Où chaque thème pèse</b><span>${tous.length > codes.length ? `Vos ${codes.length} thèmes principaux` : 'Vos thèmes'}, sous-codes compris${docs.length < D.size ? `, dans les ${docs.length} sources les plus codées` : ''}. Plus la case est foncée, plus il y a de passages.</span></span>
    <span class="afm${docs.length > 5 ? ' droit' : ''}" style="--n:${docs.length}" aria-hidden="true"><span class="afr afh"><em></em>${docs.map(d => `<u title="${esc(d.name)}"><span>${esc(d.name)}</span></u>`).join('')}<s></s></span>${codes.map(c => `<span class="afr" style="--c:${c.color}"><em><i></i>${esc(c.name)}</em>${docs.map(d => { const v = n(c, d); return `<u title="${esc(d.name)} : ${pl(v, 'passage(s)')}"${v ? ` style="--v:${Math.round(22 + 70 * v / max)}%"` : ''}></u>`; }).join('')}<s>${T.get(c.id)}</s></span>`).join('')}</span></button>`;
}
function renderAnaHome(C) {
  const last = localStorage.getItem('glose:anaLast');
  const nref = P.refs.filter(r => !r.orphan).length;
  C.innerHTML = `<div class="pane anahome"><div class="pcenter">
    <div class="panehead"><h1>Analyses</h1></div>
    <p class="anadesc">${pl(P.documents.length, 'source(s)')} · ${pl(P.codes.length, 'code(s)')} · ${pl(nref, 'passage(s) codé(s)')}. Choisissez un outil ; Glose rouvrira le dernier utilisé.</p>
    ${!nref ? '<div class="empty">' + SV('<path d="M4 19V5M4 19h16"/><path d="M8 15l3-4 3 2 4-6"/>') + '<h3>Rien à analyser pour l’instant</h3><p>Codez quelques passages dans l’onglet Codage : les analyses se rempliront d’elles-mêmes.</p></div>' : ''}
    ${anaFigure()}
    <div class="agrid">${ANA_GROUPS.map(([g, sub, ks]) => `<section class="agrp" style="--n:${ks.length}"><h2>${g}<span>${sub}</span></h2><div class="acards">${ks.map(k => `<button class="acard${k === last ? ' last' : ''}" data-atab="${k}"><span class="aico">${anaIco(k)}</span><span class="atx"><b>${ANA_INFO[k].t}${k === last ? '<em>dernier utilisé</em>' : ''}</b><span>${ANA_INFO[k].d}</span></span></button>`).join('')}</div></section>`).join('')}</div></div>
  </div>`;
  $$('[data-atab]', C).forEach(b => b.onclick = () => { A.tab = b.dataset.atab; A.sel = null; renderAnalyses(); });
}

/* ---------- performances : le lexique se prépare pendant les temps morts ---------- */
function lexWarm() {
  const queue = (P?.documents || []).slice(); const pid = P?.id;
  const step = dl => { while (queue.length && (!dl || dl.timeRemaining() > 4)) { if (!P || P.id !== pid) return; const d = queue.shift(); try { lexDoc(d); } catch { } } if (queue.length) idle(step); };
  const idle = f => (window.requestIdleCallback ? requestIdleCallback(f, { timeout: 4000 }) : setTimeout(() => f(null), 200));
  setTimeout(() => idle(step), 2500);
}
on('open', lexWarm);
