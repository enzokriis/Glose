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
const SR = { order: (() => { try { return localStorage.getItem('glose:sordre') || 'pert'; } catch { return 'pert'; } })(), morePert: 0, more: new Map(), fold: new Set(), hist: (() => { try { return JSON.parse(localStorage.getItem('glose:shist') || '[]'); } catch { return []; } })() };
const SEARCH_PAGE = 30;
function renderSearch() {
  const S = UI.search; const C = $('#center');
  const exactR = S.results.filter(r => !r.sem), semR = S.results.filter(r => r.sem);
  const byDoc = new Map(); for (const r of exactR) { if (!byDoc.has(r.docId)) byDoc.set(r.docId, []); byDoc.get(r.docId).push(r); }
  const idxOf = new Map(S.results.map((r, i) => [r, i]));
  const refsBy = new Map(); if (S.results.length) for (const x of P.refs) { if (x.orphan || !byDoc.has(x.docId)) continue; if (!refsBy.has(x.docId)) refsBy.set(x.docId, []); refsBy.get(x.docId).push(x); }
  const nOn = S.results.filter(r => r.on).length;
  const opt = (id, on, label, title) => `<button type="button" class="tgl${on ? ' on' : ''}" data-sopt="${id}" aria-pressed="${on}" title="${esc(title)}">${label}</button>`;
  const kw = (d, r) => {
    const a = Math.max(0, r.start - 110), b = Math.min(d.text.length, r.end + 110);
    const L = esc(d.text.slice(a, r.start)).replace(/\n/g, '<span class="pbrk">/</span>'), M = esc(d.text.slice(r.start, r.end)), R2 = esc(d.text.slice(r.end, b)).replace(/\n/g, '<span class="pbrk">/</span>');
    return `<span class="kwl">${a > 0 ? '…' : ''}${L}</span><mark>${M}</mark><span class="kwr">${R2}${b < d.text.length ? '…' : ''}</span>`;
  };
  const pert = SR.order === 'pert' && S.results.some(r => r.rel != null);
  const already = r => P.refs.filter(x => x.docId === r.docId && !x.orphan && x.start < Math.max(r.end, r.start + 1) && x.end > r.start).map(x => codeById(x.codeId)).filter(Boolean);
  const pertRow = r => {
    const i = idxOf.get(r); const d = docById(r.docId); let body;
    if (r.sem) { const t = d.text.slice(r.start, r.end); body = `${esc(t.length > 320 ? t.slice(0, 320) + '…' : t).replace(/\n/g, '<span class="pbrk">/</span>')}`; } else body = kw(d, r);
    return `<div class="hit2${r.on ? ' on' : ''}${r.sem ? ' semhit' : ''}" data-hitrow="${i}" tabindex="-1"><input type="checkbox" data-hit="${i}"${r.on ? ' checked' : ''} aria-label="Cocher">
      <span class="pn">§ ${paraIndexAt(d, r.start) + 1}</span><div class="kwic2" data-goto="${i}" title="Ouvrir dans la source"><span class="semsrc">${esc(d.name)}</span>${r.sem ? `<span class="semtag">${typeof SPARK !== 'undefined' ? SPARK : ''}par le sens</span>` : ''} ${body}</div>
      <span class="already">${already(r).map(c => `<i style="background:${c.color}" title="déjà codé : ${esc(c.name)}"></i>`).join('')}</span></div>`;
  };
  const pertList = () => { const all = S.results.map((r, k) => ({ r, k })).sort((a, b) => (b.r.rel || 0) - (a.r.rel || 0) || a.k - b.k).map(x => x.r); const shown = SR.morePert || 50;
    return `<section class="sdoc2 spert"><div class="shits">${all.slice(0, shown).map(pertRow).join('')}${all.length > shown ? `<button class="lnk smore" data-smorep="1">Afficher ${Math.min(150, all.length - shown)} de plus · ${all.length - shown} restants</button>` : ''}</div></section>`; };
  const docBlock = ([id, rs]) => {
    const d = docById(id); const shown = SR.more.get(id) || SEARCH_PAGE; const folded = SR.fold.has(id);
    const allOn = rs.every(r => r.on);
    return `<section class="sdoc2${folded ? ' folded' : ''}" data-sdoc="${id}">
      <div class="sdh"><button class="sfold" data-sfold="${id}" aria-expanded="${!folded}" title="${folded ? 'Déplier' : 'Replier'}">${SV('<path d="M6 9.5l6 6 6-6"/>')}</button>
        <input type="checkbox" data-sdocall="${id}"${allOn ? ' checked' : ''} title="Cocher toutes les occurrences de cette source">
        <span class="kind ${d.kind}">${d.kind}</span><b>${esc(d.name)}</b><span class="cnt">${rs.length}</span></div>
      ${folded ? '' : `<div class="shits">${rs.slice(0, shown).map(r => {
        const i = idxOf.get(r);
        const coded = (refsBy.get(d.id) || []).filter(x => x.start <= r.start && x.end > r.start).map(x => codeById(x.codeId)).filter(Boolean);
        return `<div class="hit2${r.on ? ' on' : ''}" data-hitrow="${i}" tabindex="-1"><input type="checkbox" data-hit="${i}"${r.on ? ' checked' : ''} aria-label="Cocher cette occurrence">
          <span class="pn">§ ${paraIndexAt(d, r.start) + 1}</span><div class="kwic2" data-goto="${i}" title="Ouvrir dans la source">${kw(d, r)}</div>
          <span class="already">${coded.map(c => `<i style="background:${c.color}" title="déjà codé : ${esc(c.name)}"></i>`).join('')}</span></div>`;
      }).join('')}${rs.length > shown ? `<button class="lnk smore" data-smore="${id}">Afficher ${Math.min(SEARCH_PAGE * 3, rs.length - shown)} de plus · ${rs.length - shown} restantes</button>` : ''}</div>`}
    </section>`;
  };
  C.innerHTML = `<div class="pane search2">
    <div class="panehead"><h1>Recherche</h1></div>
    <form id="sform" class="sbar" autocomplete="off">
      <span class="sico">${SV('<circle cx="10.8" cy="10.8" r="6.3"/><path d="M15.4 15.4l4.6 4.6"/>')}</span>
      <input id="sq" value="${esc(S.q)}" placeholder="Un mot, une expression… « rappel à l’ordre », censure, déontolog" aria-label="Rechercher dans le corpus">
      <button class="btn primary">Rechercher</button>
    </form>
    <div class="sopts2">${opt('accents', S.accents, 'Sans accents', 'Trouve « deontologie » comme « déontologie »')}${opt('caseS', S.caseS, 'Aa Casse', 'Respecter majuscules et minuscules')}${opt('word', S.word, 'Mot entier', 'Ne pas trouver « sanctions » en cherchant « sanction »')}${opt('regex', S.regex, '.* Expression régulière', 'Pour les recherches avancées')}
      ${SR.hist.length && !S.results.length ? `<span class="shist">Récentes : ${SR.hist.slice(0, 6).map(h => `<button type="button" class="chipq" data-shist="${esc(h)}">${esc(h)}</button>`).join('')}</span>` : ''}</div>
    ${scopeHtml(S.scope)}
    ${S.error ? `<p class="err">${esc(S.error)}</p>` : ''}
    ${S.results.length ? `
    <div class="sres-bar">
      <span>${exactR.length ? `<b>${exactR.length.toLocaleString('fr-FR')}</b> occurrence${exactR.length > 1 ? 's' : ''} dans <b>${byDoc.size}</b> source${byDoc.size > 1 ? 's' : ''}${exactR.length > 3000 ? ' (limitée aux 3 000 premières)' : ''}` : 'Aucune occurrence exacte'}${semR.length ? ` · <b>${semR.length}</b> proche${semR.length > 1 ? 's' : ''} par le sens` : ''}</span>
      <span class="sel"><span id="sOnCount">${nOn}</span> cochée${nOn > 1 ? 's' : ''} · <button class="lnk txt" id="sall">tout</button> / <button class="lnk txt" id="snone">rien</button></span>
      <span class="sact">Coder <select id="scode" aria-label="Code"><option value="__new">＋ nouveau code…</option>${codeOptions(UI.codeId)}</select>
        par <select id="sunit" aria-label="Unité"><option value="hit">occurrence</option><option value="sent" selected>phrase</option><option value="para">paragraphe</option><option value="turn">tour de parole</option></select>
        <button class="btn primary sm" id="sgo"${nOn ? '' : ' disabled'}>Coder ${nOn}</button></span>
    </div>
    <div class="sorderbar"><span class="sordr" role="group" aria-label="Classer les résultats"><span class="muted small">Classer par</span><button type="button" class="${SR.order === 'pert' ? 'on' : ''}" data-sorder="pert" title="Les passages qui répondent le mieux à la recherche d’abord">pertinence</button><button type="button" class="${SR.order !== 'pert' ? 'on' : ''}" data-sorder="texte" title="Source par source, dans l’ordre du texte">ordre du texte</button></span>
      <span class="skeys muted small">↑ ↓ pour parcourir · Espace pour cocher · Entrée pour ouvrir</span></div>
    <div class="sres2">${pert ? pertList() : [...byDoc.entries()].map(docBlock).join('') + (semR.length ? `<section class="sdoc2 ssem"><div class="sdh">${typeof SPARK !== 'undefined' ? SPARK : ''}<b>Proches par le sens</b><span class="muted small">ne contiennent pas « ${esc(S.q)} », mais en parlent</span></div><div class="shits">${semR.map(r => { const i = idxOf.get(r); const d = docById(r.docId); const t = d.text.slice(r.start, r.end); const coded = P.refs.filter(x => x.docId === r.docId && !x.orphan && x.start < r.end && x.end > r.start).map(x => codeById(x.codeId)).filter(Boolean);
      return `<div class="hit2${r.on ? ' on' : ''}" data-hitrow="${i}" tabindex="-1"><input type="checkbox" data-hit="${i}"${r.on ? ' checked' : ''} aria-label="Cocher ce passage"><span class="pn">§ ${paraIndexAt(d, r.start) + 1}</span><div class="kwic2" data-goto="${i}" title="Ouvrir dans la source"><span class="semsrc">${esc(d.name)}</span> ${esc(t.length > 320 ? t.slice(0, 320) + '…' : t).replace(/\n/g, '<span class="pbrk">/</span>')}</div><span class="already">${coded.map(c => `<i style="background:${c.color}" title="déjà codé : ${esc(c.name)}"></i>`).join('')}</span></div>`; }).join('')}</div></section>` : '')}</div>` : (S.q && !S.error ? `<div class="empty">${SV('<circle cx="10.8" cy="10.8" r="6.3"/><path d="M15.4 15.4l4.6 4.6M8.5 10.8h4.6"/>')}<h3>Aucune occurrence de « ${esc(S.q)} »</h3><p>Essayez sans « mot entier », avec « sans accents », ou élargissez la portée.</p></div>` : `<div class="stips">
      <div><b>Sans accents</b><span>« deontologie » trouve « déontologie ».</span></div>
      <div><b>Sans « mot entier »</b><span>« sanction » trouve aussi « sanctions », « sanctionner ».</span></div>
      <div><b>Expression régulière</b><span><code>censure (simple|avec exclusion)</code>, <code>rappels? à l.ordre</code></span></div>
      <div><b>Coder d’un coup</b><span>Cochez les occurrences pertinentes, puis codez-les à la phrase, au paragraphe ou au tour de parole.</span></div></div>`)}
  </div>`;
  const run = () => { Object.assign(S, { q: $('#sq').value }); SR.morePert = 0; if (S.q.trim()) { SR.hist = [S.q.trim(), ...SR.hist.filter(h => h !== S.q.trim())].slice(0, 12); try { localStorage.setItem('glose:shist', JSON.stringify(SR.hist)); } catch { } } SR.more.clear(); SR.fold.clear(); runSearch(); renderSearch(); };
  $('#sform').onsubmit = e => { e.preventDefault(); run(); };
  $$('[data-sopt]').forEach(b => b.onclick = () => { S[b.dataset.sopt] = !S[b.dataset.sopt]; if (S.q.trim()) runSearch(); renderSearch(); });
  $$('[data-shist]').forEach(b => b.onclick = () => { $('#sq').value = b.dataset.shist; run(); });
  bindScope(C, S.scope, () => { if (S.q.trim()) runSearch(); renderSearch(); });
  const q = $('#sq'); if (!S.results.length) { q.focus(); q.setSelectionRange(q.value.length, q.value.length); }
  if (!S.results.length) return;
  const recount = () => { const n = S.results.filter(r => r.on).length; $('#sOnCount').textContent = n; const g = $('#sgo'); g.textContent = 'Coder ' + n; g.disabled = !n; };
  $$('[data-hit]').forEach(cb => cb.onchange = () => { const r = S.results[+cb.dataset.hit]; r.on = cb.checked; cb.closest('.hit2').classList.toggle('on', r.on); recount(); });
  $$('[data-sdocall]').forEach(cb => cb.onchange = () => { for (const r of S.results) if (r.docId === cb.dataset.sdocall) r.on = cb.checked; renderSearch(); });
  $('#sall').onclick = () => { S.results.forEach(r => r.on = true); renderSearch(); };
  $('#snone').onclick = () => { S.results.forEach(r => r.on = false); renderSearch(); };
  $$('[data-goto]').forEach(k => k.onclick = () => { const r = S.results[+k.dataset.goto]; openDoc(r.docId, r); });
  $$('[data-sfold]').forEach(b => b.onclick = () => { const id = b.dataset.sfold; SR.fold.has(id) ? SR.fold.delete(id) : SR.fold.add(id); renderSearch(); });
  $$('[data-sorder]').forEach(b => b.onclick = () => { SR.order = b.dataset.sorder; try { localStorage.setItem('glose:sordre', SR.order); } catch { } renderSearch(); });
  $$('[data-smorep]').forEach(b => b.onclick = () => { SR.morePert = (SR.morePert || 50) + 150; renderSearch(); });
  $$('[data-smore]').forEach(b => b.onclick = () => { const id = b.dataset.smore; SR.more.set(id, (SR.more.get(id) || SEARCH_PAGE) + SEARCH_PAGE * 3); renderSearch(); });
  // clavier : parcourir, cocher, ouvrir
  const rows = () => $$('.hit2'); const res = $('.sres2');
  res.onkeydown = e => {
    const list = rows(); const cur = document.activeElement?.closest?.('.hit2'); const i = list.indexOf(cur);
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); const n = list[Math.max(0, Math.min(list.length - 1, i + (e.key === 'ArrowDown' ? 1 : -1)))] || list[0]; n?.focus(); n?.scrollIntoView({ block: 'nearest' }); }
    else if (e.key === ' ' && cur) { e.preventDefault(); const cb = $('[data-hit]', cur); cb.checked = !cb.checked; cb.dispatchEvent(new Event('change')); }
    else if (e.key === 'Enter' && cur) { e.preventDefault(); $('[data-goto]', cur).click(); }
  };
  rows()[0]?.setAttribute('tabindex', '0');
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
    toastUndo(`${pl(n, 'passage(s) codé(s)')} sous « ${codeById(codeId).name} »`); renderLeft(); renderSearch();
  };
}
