/* Glose — © Enzo Jadot. Logiciel libre sous licence CeCILL v2.1 (voir LICENCE à la racine du dépôt). */
/* ---------- clic dans le texte : retour à la fiche de la source ---------- */
function backToDoc(docId) {
  if (!docId || !docById(docId)) return;
  if (UI.insp?.type === 'doc' && UI.insp.id === docId && !UI.activeRef) return;
  UI.insp = { type: 'doc', id: docId }; renderInspector();
}
/* Échap : on quitte l'ajustement des bornes d'un passage */
document.addEventListener('keydown', e => {
  if (e.key !== 'Escape' || !P || !UI.activeRef || UI.view !== 'code') return;
  if ($('#pop')?.style.display === 'block' || $('#modal')?.style.display === 'flex' || MEMO_POP || e.target.closest('input, textarea, select')) return;
  const r = P.refs.find(x => x.id === UI.activeRef); backToDoc(r?.docId || UI.docId);
});

/* ---------- liste « Passages » : recoder sans quitter l'analyse ---------- */
const PL = { sel: new Set(), from: new Map(), key: null };
function plLive(x) { return x.codeId ? P.refs.find(r => r.id === x.id) || null : null; }
function plCardHtml(x, i) {
  const sel = PL.sel.has(i);
  if (x.codeId && !plLive(x)) {
    const c = codeById(x.codeId), d = docById(x.docId);
    return `<div class="plitem gone" data-pli="${i}"><span></span><div class="plgone">Passage retiré de « ${esc(c?.name || 'code supprimé')} »${d ? ' · ' + esc(d.name) : ''}<button class="lnk" data-plre="${i}">Rétablir</button></div></div>`;
  }
  const live = plLive(x); const card = live ? refCard(live) : passageCard(x, x.extra || '');
  if (!card) return '';
  const from = live && PL.from.get(live.id);
  const acts = live
    ? `<button data-pla="move" data-i="${i}" title="Déplacer vers un autre code">${ICO.swap}<span>Déplacer</span></button><button data-pla="add" data-i="${i}" title="Coder aussi sous un autre code">${ICO.plus}<span>Code</span></button><button data-pla="del" data-i="${i}" title="Retirer ce code du passage" aria-label="Retirer ce code du passage">${ICO.trash}</button>`
    : `<button data-pla="add" data-i="${i}" title="Coder ce passage">${ICO.plus}<span>Coder</span></button>`;
  // la barre de recodage rejoint la ligne « ± contexte · citer » au lieu de la recouvrir (elle masquait « citer » au survol)
  const k = card.lastIndexOf('</div>'), f = card.indexOf('<button class="ctxb"'); const a = f >= 0 && f < k ? f : k;
  const card2 = card.slice(0, a) + `<div class="plfoot">${card.slice(a, k)}<span class="placts">${acts}</span></div>` + card.slice(k);
  return `<div class="plitem${sel ? ' sel' : ''}" data-pli="${i}"><label class="plchk" title="Sélectionner"><input type="checkbox" data-plc="${i}"${sel ? ' checked' : ''} aria-label="Sélectionner ce passage"></label><div class="plbody">${from ? `<div class="plfrom">${ICO.swap} déplacé depuis « ${esc(from)} »</div>` : ''}${card2}</div></div>`;
}
function renderPassageList(R, I) {
  const key = I.title + '|' + I.items.length; if (PL.key !== key) { PL.key = key; PL.sel.clear(); }
  const shown = I.items.slice(0, 400); const n = PL.sel.size; const anyRef = [...PL.sel].some(i => plLive(I.items[i]));
  R.innerHTML = `<div class="ihead"><span class="eyebrow">Passages</span><h2>${esc(I.title)}</h2><p class="muted">${pl(I.items.length, 'passage(s)')} · clic : ouvrir dans la source (${MOD === '⌘' ? '⌘[' : 'Ctrl+['} pour revenir) · survol : recoder</p></div>
    <div class="plbar${n ? ' on' : ''}">
      <label class="plall"><input type="checkbox" id="plAll"${n && n === shown.length ? ' checked' : ''}> <span>${n ? `${n} sélectionné${n > 1 ? 's' : ''}` : 'Tout sélectionner'}</span></label>
      ${n ? `<div class="plbtns">${anyRef ? `<button class="btn sm" data-plb="move" title="Déplacer vers un autre code">${ICO.swap}Déplacer</button>` : ''}<button class="btn sm" data-plb="add" title="${anyRef ? 'Coder aussi sous un autre code' : 'Coder ces passages'}">${ICO.plus}${anyRef ? 'Code' : 'Coder'}</button>${anyRef ? `<button class="btn sm danger" data-plb="del" title="Retirer le code de ces passages" aria-label="Retirer le code de ces passages">${ICO.trash}<span>Retirer</span></button>` : ''}</div>` : ''}
    </div>
    <div class="isec"><div class="reflist pl${n ? ' selmode' : ''}">${shown.map(plCardHtml).join('')}${I.items.length > 400 ? '<p class="muted">… passages suivants non affichés</p>' : ''}</div></div>`;
  const all = $('#plAll', R); if (all) { all.indeterminate = n > 0 && n < shown.length; all.onchange = () => { if (all.checked) shown.forEach((x, i) => { if (!x.codeId || plLive(x)) PL.sel.add(i); }); else PL.sel.clear(); renderInspector(); }; }
  $$('[data-plc]', R).forEach(cb => cb.onchange = () => { const i = +cb.dataset.plc; cb.checked ? PL.sel.add(i) : PL.sel.delete(i); renderInspector(); });
  $$('[data-pla]', R).forEach(b => b.onclick = e => { e.stopPropagation(); plAction(b.dataset.pla, [+b.dataset.i], b); });
  $$('[data-plb]', R).forEach(b => b.onclick = () => plAction(b.dataset.plb, [...PL.sel], b));
  $$('[data-plre]', R).forEach(b => b.onclick = () => { const x = I.items[+b.dataset.plre]; const r = addRef(x.docId, x.codeId, x.start, x.end); if (r) { if (x.comment) r.comment = x.comment; I.items[+b.dataset.plre] = r; } afterRecode('Passage rétabli'); });
}
async function plAction(kind, idx, anchor) {
  const I = UI.insp; if (I?.type !== 'list') return;
  const items = idx.map(i => [i, I.items[i]]).filter(([, x]) => x && (!x.codeId || plLive(x)));
  const refs = items.filter(([, x]) => plLive(x));
  if (!items.length) return;
  if (kind === 'del') {
    if (!refs.length) return;
    pushUndo(); const ids = new Set(refs.map(([, x]) => x.id)); const names = new Set(refs.map(([, x]) => codeById(x.codeId)?.name));
    P.refs = P.refs.filter(r => !ids.has(r.id));
    log(`${pl(ids.size, 'passage(s) retiré(s)')} de « ${[...names].join(', ')} » depuis une liste d’analyse`);
    return afterRecode(`${ids.size} passage${ids.size > 1 ? 's' : ''} retiré${ids.size > 1 ? 's' : ''}`, true);
  }
  const cur = refs.length === 1 ? plLive(refs[0][1]).codeId : null;
  const codeId = await pickCode(anchor, { title: kind === 'move' ? 'Déplacer vers…' : 'Coder aussi sous…', exclude: kind === 'move' ? cur : null });
  if (!codeId) return; const c = codeById(codeId);
  if (kind === 'move') {
    pushUndo(); let n = 0;
    for (const [i, x] of refs) {
      const r = plLive(x); if (!r || r.codeId === codeId) continue;
      const from = codeById(r.codeId)?.name; n++;
      const clash = P.refs.some(o => o !== r && o.docId === r.docId && o.codeId === codeId && !o.orphan && o.start <= r.end && o.end >= r.start);
      if (clash) { P.refs = P.refs.filter(o => o !== r); const m = addRef(r.docId, codeId, r.start, r.end, { noUndo: true }); if (m) { if (r.comment && !(m.comment || '').includes(r.comment)) m.comment = (m.comment ? m.comment + '\n' : '') + r.comment; I.items[i] = m; PL.from.set(m.id, from); } }
      else { r.codeId = codeId; I.items[i] = r; PL.from.set(r.id, from); }
    }
    log(`${pl(n, 'passage(s) déplacé(s)')} vers « ${c.name} » depuis une liste d’analyse`);
    return afterRecode(`${n} passage${n > 1 ? 's' : ''} déplacé${n > 1 ? 's' : ''} vers « ${c.name} »`, true);
  }
  pushUndo(); let n = 0;
  for (const [, x] of items) { const r = plLive(x) || x; if (addRef(r.docId, codeId, r.start, r.end, { noUndo: true })) n++; }
  log(`${pl(n, 'passage(s) codé(s)')} sous « ${c.name} » depuis une liste d’analyse`);
  afterRecode(`${n} passage${n > 1 ? 's' : ''} codé${n > 1 ? 's' : ''} sous « ${c.name} »`, true);
}
function afterRecode(msg, undoable) {
  PL.sel.clear(); touch(); renderLeft(); renderInspector();
  if (UI.view === 'ana') renderAnalyses(); else if (UI.view === 'code') rerenderViewerKeep();
  if (undoable) toastUndo(msg); else toast(msg);
}
/* sélecteur de code compact (recherche, arbre, création) */
let CPK = null;
function pickCode(anchor, { title = 'Choisir un code', exclude = null } = {}) {
  CPK?.done(null);
  return new Promise(resolve => {
    const el = document.createElement('div'); el.className = 'cpk'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', title);
    el.innerHTML = `<div class="cpk-h">${esc(title)}</div><input class="cpk-q" placeholder="Chercher ou créer un code…" autocomplete="off" aria-label="Chercher un code"><div class="cpk-l" role="listbox"></div>`;
    document.body.appendChild(el);
    const q = $('.cpk-q', el), L = $('.cpk-l', el); let hi = 0, rows = [];
    const draw = () => {
      const s = norm(q.value.trim());
      rows = s ? P.codes.filter(c => norm(c.name).includes(s)).sort((a, b) => norm(a.name).indexOf(s) - norm(b.name).indexOf(s) || collator.compare(a.name, b.name)).slice(0, 40).map(code => ({ code, depth: 0, path: true }))
        : codesInTreeOrder().map(x => ({ ...x, path: false }));
      rows = rows.filter(x => x.code.id !== exclude);
      if (s && !P.codes.some(c => norm(c.name) === s)) rows.push({ create: q.value.trim() });
      hi = Math.min(hi, Math.max(0, rows.length - 1));
      L.innerHTML = rows.map((x, i) => x.create ? `<div class="pi new${i === hi ? ' hi' : ''}" data-k="${i}" role="option">＋ Créer « ${esc(x.create)} »</div>`
        : `<div class="pi${i === hi ? ' hi' : ''}" data-k="${i}" role="option" style="padding-left:${8 + x.depth * 14}px"><i style="background:${x.code.color}"></i>${x.path && x.code.parentId ? `<span class="pp">${esc(codePath(x.code.parentId))}</span>` : ''}<span class="pn2">${esc(x.code.name)}</span></div>`).join('') || '<div class="pi muted">Aucun code</div>';
      L.querySelector('.hi')?.scrollIntoView({ block: 'nearest' });
    };
    const pick = i => { const x = rows[i]; if (!x) return; if (x.create) { const c = createCode(x.create, null, true); done(c?.id || null); } else done(x.code.id); };
    const done = v => { if (!CPK) return; CPK = null; el.remove(); document.removeEventListener('mousedown', out, true); resolve(v); };
    const out = e => { if (!el.contains(e.target)) done(null); };
    q.oninput = () => { hi = 0; draw(); };
    q.onkeydown = e => { if (e.key === 'ArrowDown') { hi = Math.min(rows.length - 1, hi + 1); draw(); e.preventDefault(); } else if (e.key === 'ArrowUp') { hi = Math.max(0, hi - 1); draw(); e.preventDefault(); } else if (e.key === 'Enter') { e.preventDefault(); pick(hi); } else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); done(null); } };
    L.onmousedown = e => { const k = e.target.closest('[data-k]'); if (k) { e.preventDefault(); pick(+k.dataset.k); } };
    CPK = { done };
    draw();
    const r = anchor.getBoundingClientRect(); const W = 300; const H = Math.min(360, el.offsetHeight);
    let x = Math.min(innerWidth - W - 12, Math.max(12, r.right - W)); let y = r.bottom + 6; if (y + H > innerHeight - 12) y = Math.max(12, r.top - H - 6);
    el.style.left = x + 'px'; el.style.top = y + 'px'; q.focus();
    setTimeout(() => document.addEventListener('mousedown', out, true), 0);
  });
}
