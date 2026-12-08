/* Glose — © Enzo Jadot. Logiciel libre sous licence CeCILL v2.1 (voir LICENCE à la racine du dépôt). */
/* ===================== Recherche plein texte ===================== */

const APOS = /[’‘ʼ`´]/, SPACES = /[\u00a0\u202f\u2009]/;
function foldChar(c, accents, caseS) {
  let x = c;
  if (APOS.test(c)) return "'";
  if (SPACES.test(c)) return ' ';
  if (accents) { const n = c.normalize('NFD').replace(/[̀-ͯ]/g, ''); if (n.length === 1) x = n; }
  if (!caseS) { const l = x.toLowerCase(); if (l.length === 1) x = l; }
  return x;
}
function foldStr(s, accents, caseS) { let o = ''; for (const c of s) o += foldChar(c, accents, caseS); return o; }
const FOLD_MAPS = {};
function foldedText(doc, accents, caseS) {
  const k = `_f${+accents}${+caseS}`;
  if (doc[k] && doc[k].len === doc.text.length) return doc[k].s;
  // repli caractère par caractère sur les unités UTF-16 pour garder des décalages identiques
  const map = FOLD_MAPS[`${+accents}${+caseS}`] || (FOLD_MAPS[`${+accents}${+caseS}`] = new Map());
  const s = doc.text.replace(caseS ? /[^a-zA-Z0-9 \n.,;:!?()\-]/g : /[^a-z0-9 \n.,;:!?()\-]/g, c => { let f = map.get(c); if (f === undefined) { f = foldChar(c, accents, caseS); if (f.length !== 1) f = c; map.set(c, f); } return f; });
  Object.defineProperty(doc, k, { value: { s, len: doc.text.length }, configurable: true, writable: true, enumerable: false });
  return s;
}
function runSearch() {
  const S = UI.search; S.results = []; S.error = '';
  const q = S.q.trim(); if (!q) return;
  let re;
  try {
    if (S.regex) re = new RegExp(S.accents ? foldStr(S.q, true, true) : S.q, 'g' + (S.caseS ? '' : 'i') + 'u');
    else {
      const fq = foldStr(q, S.accents, S.caseS).replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/\s+/g, '\\s+');
      re = new RegExp(S.word ? `(?<![\\p{L}\\p{N}])${fq}(?![\\p{L}\\p{N}])` : fq, 'gu');
    }
  } catch (e) { S.error = 'Expression invalide : ' + e.message; return; }
  const pred = scopePred(S.scope); const dp = scopeDocPred(S.scope);
  for (const d of P.documents) {
    if (!dp(d)) continue;
    const hay = S.regex ? (S.accents ? foldedText(d, true, true) : d.text) : foldedText(d, S.accents, S.caseS);
    re.lastIndex = 0; let m;
    while ((m = re.exec(hay))) {
      if (!m[0].length) { re.lastIndex++; continue; }
      const hit = { docId: d.id, start: m.index, end: m.index + m[0].length, on: true };
      if (!pred || pred(hit)) S.results.push(hit);
      if (S.results.length > 3000) break;
    }
  }
}
function renderSearch() {
  const S = UI.search; const C = $('#center');
  const byDoc = new Map(); for (const r of S.results) { if (!byDoc.has(r.docId)) byDoc.set(r.docId, []); byDoc.get(r.docId).push(r); }
  const idxOf = new Map(S.results.map((r, i) => [r, i]));
  const refsBy = new Map(); if (S.results.length) for (const x of P.refs) { if (x.orphan || !byDoc.has(x.docId)) continue; if (!refsBy.has(x.docId)) refsBy.set(x.docId, []); refsBy.get(x.docId).push(x); }
  const nOn = S.results.filter(r => r.on).length;
  const codeOpts = codeOptions(UI.codeId);
  C.innerHTML = `<div class="pane">
    <div class="panehead"><h1>Recherche dans le corpus</h1></div>
    <form id="sform" class="sform">
      <input id="sq" value="${esc(S.q)}" placeholder="Mot, expression… ex. « rappel à l’ordre », censure, déontolog" autofocus>
      <button class="btn primary">Rechercher</button>
      <div class="sopts">
        <label class="chk"><input type="checkbox" id="sacc"${S.accents ? ' checked' : ''}> ignorer les accents</label>
        <label class="chk"><input type="checkbox" id="scase"${S.caseS ? ' checked' : ''}> respecter la casse</label>
        <label class="chk"><input type="checkbox" id="sword"${S.word ? ' checked' : ''}> mot entier</label>
        <label class="chk"><input type="checkbox" id="sre"${S.regex ? ' checked' : ''}> expression régulière</label>
      </div>
    </form>
    ${scopeHtml(S.scope)}
    ${S.error ? `<p class="err">${esc(S.error)}</p>` : ''}
    ${S.results.length ? `
    <div class="codebar">
      <span><b>${S.results.length}</b> ${pl(S.results.length, 'occurrence(s)').replace(/^\S+ /, '')} dans <b>${byDoc.size}</b> ${pl(byDoc.size, 'source(s)').replace(/^\S+ /, '')} · <span id="sOnCount">${nOn}</span> ${pl(nOn, 'cochée(s)').replace(/^\S+ /, '')}
        <button class="lnk txt" id="sall">tout</button> / <button class="lnk txt" id="snone">rien</button></span>
      <span class="cb-r">Coder les occurrences cochées
        <select id="scode"><option value="__new">＋ nouveau code…</option>${codeOpts}</select>
        par <select id="sunit"><option value="hit">occurrence</option><option value="sent" selected>phrase</option><option value="para">paragraphe</option><option value="turn">tour de parole</option></select>
        <button class="btn primary sm" id="sgo">Coder</button></span>
    </div>
    <div class="sres">${[...byDoc.entries()].map(([id, rs]) => {
      const d = docById(id);
      return `<div class="sdoc"><h3><span class="kind ${d.kind}">${d.kind}</span>${esc(d.name)} <span class="muted">${rs.length}</span></h3>` +
        rs.slice(0, 400).map(r => {
          const i = idxOf.get(r);
          const a = Math.max(0, r.start - 90), b = Math.min(d.text.length, r.end + 90);
          const coded = (refsBy.get(d.id) || []).filter(x => x.start <= r.start && x.end > r.start).map(x => codeById(x.codeId)).filter(Boolean);
          return `<div class="hit"><input type="checkbox" data-hit="${i}"${r.on ? ' checked' : ''}>
            <div class="kwic" data-goto="${i}"><span class="pn">§ ${paraIndexAt(d, r.start) + 1}</span>${a > 0 ? '…' : ''}${esc(d.text.slice(a, r.start)).replace(/\n/g, '<span class="pbrk">/</span>')}<mark>${esc(d.text.slice(r.start, r.end))}</mark>${esc(d.text.slice(r.end, b)).replace(/\n/g, '<span class="pbrk">/</span>')}${b < d.text.length ? '…' : ''}
            ${coded.length ? `<span class="already">${coded.map(c => `<i style="background:${c.color}" title="${esc(c.name)}"></i>`).join('')}</span>` : ''}</div></div>`;
        }).join('') + (rs.length > 400 ? `<p class="muted">… ${rs.length - 400} autres</p>` : '') + '</div>';
    }).join('')}</div>` : (S.q && !S.error ? '<p class="muted pad">Aucune occurrence.</p>' : '<div class="tips"><h4>Astuces</h4><ul><li>« ignorer les accents » trouve <i>deontologie</i> comme <i>déontologie</i>.</li><li>Sans « mot entier », <i>sanction</i> trouve aussi <i>sanctions</i>, <i>sanctionner</i>.</li><li>Expression régulière : <code>censure (simple|avec exclusion)</code>, <code>rappels? à l.ordre</code>.</li><li>Cochez les résultats pertinents puis codez-les d’un coup, à l’échelle de l’occurrence, de la phrase ou du paragraphe.</li></ul></div>')}
  </div>`;
  $('#sform').onsubmit = e => {
    e.preventDefault();
    Object.assign(S, { q: $('#sq').value, accents: $('#sacc').checked, caseS: $('#scase').checked, word: $('#sword').checked, regex: $('#sre').checked });
    runSearch(); renderSearch();
  };
  bindScope($('#center'), S.scope, () => { if (S.q.trim()) runSearch(); renderSearch(); });
  if (!S.results.length) return;
  $$('[data-hit]').forEach(cb => cb.onchange = () => { S.results[+cb.dataset.hit].on = cb.checked; renderSearchCount(); });
  $('#sall').onclick = () => { S.results.forEach(r => r.on = true); renderSearch(); };
  $('#snone').onclick = () => { S.results.forEach(r => r.on = false); renderSearch(); };
  $$('[data-goto]').forEach(k => k.onclick = () => { const r = S.results[+k.dataset.goto]; openDoc(r.docId, r); });
  $('#sgo').onclick = async () => {
    let codeId = $('#scode').value;
    if (codeId === '__new') { const n = await askText('Nouveau code', S.q.trim(), 'Les occurrences cochées seront codées sous ce nouveau code.'); if (!n) return; codeId = createCode(n, null).id; }
    const unit = $('#sunit').value; const sel = S.results.filter(r => r.on); if (!sel.length) return;
    pushUndo(); let n = 0;
    for (const r of sel) {
      const d = docById(r.docId); let s = r.start, e = r.end;
      if (unit === 'sent') [s, e] = sentenceAround(d, s, e);
      if (unit === 'para') { const p = paras(d)[paraIndexAt(d, s)]; s = p.start; e = p.end; }
      if (unit === 'turn') [s, e] = turnRange(d, s);
      if (addRef(d.id, codeId, s, e, { noUndo: true })) n++;
    }
    log(`Recherche « ${S.q} » : ${pl(n, 'passage(s) codé(s)')} sous « ${codePath(codeId)} » (unité : ${unit})`);
    toast(`${pl(n, 'passage(s) codé(s)')} sous « ${codeById(codeId).name} »`); renderLeft(); renderSearch();
  };
}
function renderSearchCount() {
  const n = UI.search.results.filter(r => r.on).length; const el = $('#sOnCount'); if (el) el.textContent = n;
}
