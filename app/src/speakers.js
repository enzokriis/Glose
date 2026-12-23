/* Glose — © Enzo Jadot. Logiciel libre sous licence CeCILL v2.1 (voir LICENCE à la racine du dépôt). */
/* ---------- attribution des tours de parole (transcriptions Whisper) ---------- */
function assignSpeakers(d, startAt = 0) {
  if (trBloque(d)) return;
  const ps = paras(d); const known = new Set(Object.keys(d.speakers || {}));
  const labels = Object.keys(d.speakers || {}).length ? Object.entries(d.speakers).map(([l, s]) => ({ from: l, name: l, role: s.role || '' }))
    : [{ from: null, name: 'Enquêteur', role: 'enqueteur' }, { from: null, name: 'Enquêté', role: 'enquete' }];
  const explicit = ps.map(p => { const sl = speakerLabelOf(d.text.slice(p.start, p.end)); return sl && known.has(sl.label) ? sl : null; });
  const A = explicit.map(sl => sl ? labels.findIndex(x => x.from === sl.label) : -1);
  let cur = Math.min(startAt, ps.length - 1);
  const preview = i => { let t = d.text.slice(ps[i].start, ps[i].end); if (explicit[i]) t = t.slice(explicit[i].len); return esc(t.slice(0, 260)) + (t.length > 260 ? '…' : ''); };
  const inherited = i => { for (let k = i; k >= 0; k--) if (A[k] >= 0) return k === i ? null : A[k]; return null; };
  const rowHtml = i => { const inh = A[i] < 0 ? inherited(i) : null; return `<div class="asrow${i === cur ? ' cur' : ''}" data-as="${i}"><span class="asn">${i + 1}</span><span class="aslab">${A[i] >= 0 ? `<b class="spkc c${A[i] % 6}">${esc(labels[A[i]].name)}</b>` : inh != null ? `<i class="muted">${esc(labels[inh].name)} (suite)</i>` : '<i class="muted">—</i>'}</span><span class="astx">${preview(i)}</span></div>`; };
  const labHtml = () => labels.map((l, k) => `<div class="aslabel"><kbd>${k + 1}</kbd><input data-lname="${k}" value="${esc(l.name)}"><select data-lrole="${k}">${optList(Object.entries(ROLES).filter(([x]) => x), l.role)}</select></div>`).join('');
  openModal(`Tours de parole — ${d.name}`, `<div class="asgrid">
      <div class="asside"><h4>Locuteurs</h4><div id="asLabels">${labHtml()}</div><button class="btn sm" id="asAdd">＋ locuteur</button>
        <p class="muted small">Cliquez un paragraphe puis tapez <kbd>1</kbd>, <kbd>2</kbd>… pour l’attribuer (le suivant est sélectionné), <kbd>0</kbd> pour « suite du tour précédent », <kbd>↑</kbd> <kbd>↓</kbd> pour naviguer.</p>
        <button class="btn sm" id="asAlt" title="Attribue alternativement les locuteurs 1 et 2 aux paragraphes suivants, à partir du paragraphe sélectionné">Alterner 1 / 2 à partir d’ici</button>
        <p class="muted small">Renommer un locuteur (par exemple « Locuteur 1 » → « Enquêteur ») met à jour tout le texte. Un paragraphe qui mélange deux personnes peut être coupé : clic droit › Modifier ce paragraphe.</p></div>
      <div class="aslist" id="asList" tabindex="0">${ps.map((_, i) => rowHtml(i)).join('')}</div></div>
    <div class="btnrow"><button class="btn primary" id="asApply">Appliquer</button><button class="btn ghost" data-mclose>Annuler</button></div>`, m => {
    const list = $('#asList', m);
    const redraw = i => { const el = $(`[data-as="${i}"]`, list); if (el) el.outerHTML = rowHtml(i); };
    const redrawFrom = i => { for (let k = i; k < ps.length; k++) { redraw(k); if (k > i && A[k] >= 0) break; } };
    const select = i => { const old = cur; cur = Math.max(0, Math.min(ps.length - 1, i)); $(`[data-as="${old}"]`, list)?.classList.remove('cur'); const el = $(`[data-as="${cur}"]`, list); el?.classList.add('cur'); el?.scrollIntoView({ block: 'nearest' }); };
    const bindLabels = () => {
      $$('[data-lname]', m).forEach(inp => inp.oninput = () => { let v = inp.value.trim(); labels[+inp.dataset.lname].name = v; $$('.spkc.c' + (+inp.dataset.lname % 6), list).forEach(b => b.textContent = v); });
      $$('[data-lrole]', m).forEach(s => s.onchange = () => { labels[+s.dataset.lrole].role = s.value; });
    };
    bindLabels();
    $('#asAdd', m).onclick = () => { if (labels.length >= 9) return; labels.push({ from: null, name: 'Locuteur ' + (labels.length + 1), role: 'autre' }); $('#asLabels', m).innerHTML = labHtml(); bindLabels(); };
    list.onclick = e => { const r = e.target.closest('[data-as]'); if (r) { select(+r.dataset.as); list.focus({ preventScroll: true }); } };
    list.onkeydown = e => {
      if (/^[0-9]$/.test(e.key)) { const k = +e.key - 1; if (k >= labels.length) return; e.preventDefault(); A[cur] = k; redrawFrom(cur); select(cur + 1); }
      else if (e.key === 'ArrowDown') { e.preventDefault(); select(cur + 1); } else if (e.key === 'ArrowUp') { e.preventDefault(); select(cur - 1); }
    };
    $('#asAlt', m).onclick = () => { if (labels.length < 2) return; let k = A[cur] >= 0 ? A[cur] : 0; for (let i = cur; i < ps.length; i++) { A[i] = k; k = k === 0 ? 1 : 0; } list.innerHTML = ps.map((_, i) => rowHtml(i)).join(''); };
    $('#asApply', m).onclick = () => {
      for (const l of labels) { l.name = l.name.replace(/[:\n]/g, '').trim(); if (l.name) l.name = l.name[0].toUpperCase() + l.name.slice(1); }
      if (labels.some(l => !l.name)) { toast('Chaque locuteur doit avoir un nom', 'err'); return; }
      if (new Set(labels.map(l => l.name)).size !== labels.length) { toast('Deux locuteurs portent le même nom', 'err'); return; }
      pushUndo([d.id]); backup('avant-tours-de-parole');
      let n = 0; const cps = paras(d);
      motsEnLot(d, () => { for (let i = cps.length - 1; i >= 0; i--) {
        const p = cps[i]; const ex = explicit[i]; const want = A[i] >= 0 ? labels[A[i]].name + ' : ' : '';
        const curLab = ex ? d.text.slice(p.start, p.start + ex.len) : '';
        if (curLab === want || (ex && A[i] >= 0 && labels[A[i]].from === ex.label && labels[A[i]].name === ex.label)) continue;
        applyTextEdit(d, p.start, p.start + (ex ? ex.len : 0), want, false); n++;
      } });
      if (d.spkIgnore?.length) d.spkIgnore = d.spkIgnore.filter(x => !labels.some(l => l.name === x));
      const prev = d.speakers || {}; const map = {};
      for (const l of labels) map[l.name] = { ...(l.from && prev[l.from] ? prev[l.from] : {}), role: l.role };
      d.noSpeakers = false; d.speakers = detectSpeakers(d, map);
      for (const l of labels) if (d.speakers[l.name]) d.speakers[l.name].role = l.role;
      if (n) { d.edited = { n: (d.edited?.n || 0) + 1, last: Date.now() }; log(`Tours de parole attribués dans « ${d.name} » : ${pl(n, 'paragraphe(s)')} (${labels.map(l => l.name).join(', ')})`); }
      if (d.rolesDevines) trRolesVus(d); touch(); closeModal(); if (UI.view === 'code') rerenderViewerKeep(); renderInspector(); toast(n ? `${pl(n, 'tour(s)')} de parole mis à jour` : 'Aucun changement');
    };
    select(cur); list.focus({ preventScroll: true });
  }, null, true);
}

