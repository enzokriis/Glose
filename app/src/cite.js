/* Glose — © Enzo Jadot. Logiciel libre sous licence CeCILL v2.1 (voir LICENCE à la racine du dépôt). */
/* ---------- citer un passage (citation + note de bas de page) ---------- */
const NOTE_PRESETS = [
  'Entretien avec {Enquêté / auteur}, {Fonction}, {Date:long}.',
  'Entretien avec {Enquêté / auteur} ({Fonction}), {Lieu}, {Date:long}.',
  'Entretien avec {Enquêté / auteur}, {Date}.',
  '{document}, § {§}.',
  '[@{citekey}, § {§}]',
];
async function copyRich({ text, html }) {
  if (NATIVE?.clipWrite) return NATIVE.clipWrite({ text, html });
  try { if (html && window.ClipboardItem) { await navigator.clipboard.write([new ClipboardItem({ 'text/plain': new Blob([text], { type: 'text/plain' }), 'text/html': new Blob([html], { type: 'text/html' }) })]); return; } } catch { }
  try { await navigator.clipboard.writeText(text); } catch { const ta = document.createElement('textarea'); ta.value = text; document.body.appendChild(ta); ta.select(); document.execCommand('copy'); ta.remove(); }
}
function citeSegs(rng, pseudo) {
  const d = docById(rng.docId); let s = rng.start, e = rng.end;
  const tr = speakerTurns(d)[paraIndexAt(d, s)]; if (tr && tr.labelEnd > s && tr.labelEnd < e) s = tr.labelEnd;
  const ms = (d.marks || []).filter(m => m.s < e && m.e > s && (m.t === 'i' || m.t === 'b'));
  const b = new Set([s, e]); for (const m of ms) { b.add(Math.max(m.s, s)); b.add(Math.min(m.e, e)); }
  const pts = coupesNoms(d, s, e, b, pseudo); const out = [];
  for (let k = 0; k < pts.length - 1; k++) {
    let t = d.text.slice(pts[k], pts[k + 1]);
    t = t.replace(/\[\d{1,2}:\d{2}(?::\d{2})?(?:[.,]\d+)?\]\s*/g, '').replace(/\s*\n\s*/g, ' ').replace(/«\s*/g, '“').replace(/\s*»/g, '”');
    if (pseudo) t = pseudonymize(t, d);
    const on = ms.filter(m => m.s < pts[k + 1] && m.e > pts[k]);
    out.push({ t, i: on.some(m => m.t === 'i'), b: on.some(m => m.t === 'b') });
  }
  if (out.length) { out[0].t = out[0].t.replace(/^\s+/, ''); out[out.length - 1].t = out[out.length - 1].t.replace(/\s+$/, ''); }
  return out;
}
function citeBuild(rng, pseudo) {
  const segs = citeSegs(rng, pseudo); const NB = ' ';
  const plain = '«' + NB + segs.map(x => x.t).join('') + NB + '»';
  const html = '«' + NB + segs.map(x => { let h = esc(x.t); if (x.b) h = `<b>${h}</b>`; if (x.i) h = `<i>${h}</i>`; return h; }).join('') + NB + '»';
  return { plain, html };
}
/* si aucun des champs du modèle n'est renseigné pour cette source, on se rabat sur « source, § n » */
noteFor = enConf(noteFor, (rng, tpl, pseudo) => pseudo);
function noteFor(rng, tpl, pseudo) {
  const keys = [...tpl.matchAll(/\{([^}]+)\}/g)].map(m => m[1]);
  if (keys.length && !keys.some(k => { const v = citeRef(rng, '{' + k + '}', pseudo).trim(); return v && v !== '{' + k + '}'; })) return citeRef(rng, '{document}, § {§}.', pseudo);
  return citeRef(rng, tpl, pseudo);
}
function openCite(rng) {
  if (!rng) { const s = currentSelectionOffsets(UI._altSel); if (!s) { toast('Sélectionnez d’abord le passage à citer'); return; } rng = s; }
  rng = { docId: rng.docId, start: rng.start, end: rng.end };
  const d = docById(rng.docId); if (!d) return;
  const blocked = d.privacy === 'nocite' ? 'Cette source est marquée « ne jamais citer ».' : isRestricted(d.id, rng.start, rng.end) ? 'Ce passage est marqué non citable.' : '';
  let pseudo = d.privacy === 'pseudo';
  const tpl0 = P.settings.noteTpl;
  openModal('Citer', `
    ${blocked ? `<div class="warnbox"><b>${blocked}</b> <button class="lnk" id="ctForce">Citer malgré tout</button></div>` : ''}
    <div class="ctbox"><div class="cth"><h4>Citation</h4><button class="btn primary sm" id="ctQ"${blocked ? ' disabled' : ''}>Copier la citation <kbd>↵</kbd></button></div><div class="ctq" id="ctQuote"></div>${nonRelue(d) ? '<p class="ctnr"><i></i>Transcription non relue : réécoutez ce passage avant de le citer.</p>' : ''}</div>
    <div class="ctbox"><div class="cth"><h4>Note de bas de page</h4><button class="btn sm" id="ctN"${blocked ? ' disabled' : ''}>Copier la note</button></div><div class="ctn" id="ctNote"></div>
      <details class="cttpl"><summary>Modèle de la note</summary>
        <select id="ctPre">${optList(NOTE_PRESETS.map(p => [p, p]), NOTE_PRESETS.includes(tpl0) ? tpl0 : '', 'personnalisé')}</select>
        <input id="ctTpl" value="${esc(tpl0)}" spellcheck="false">
        <p class="muted small">Champs : ${P.attributes.map(a => `<code>{${esc(a.name)}}</code>`).join(' ')} <code>{document}</code> <code>{§}</code> <code>{page}</code> <code>{locuteur}</code> <code>{citekey}</code> — <code>{Date:long}</code> écrit la date en toutes lettres. Les champs vides disparaissent.</p></details></div>
    <label class="chk"><input type="checkbox" id="ctPs"${pseudo ? ' checked' : ''}> pseudonymiser (table de pseudonymisation et pseudonymes des locuteurs)</label>
    <p class="muted small">Collez la citation dans Word (<kbd>${MOD}V</kbd>) : l’italique est conservé. Insérez ensuite la note (<kbd>${MOD}⌥F</kbd> dans Word) et collez la référence.</p>`, m => {
    const draw = () => {
      const c = citeBuild(rng, pseudo); $('#ctQuote', m).innerHTML = c.html;
      $('#ctNote', m).textContent = noteFor(rng, $('#ctTpl', m).value, pseudo) || '—';
    };
    draw();
    $('#ctPs', m).onchange = e => { pseudo = e.target.checked; draw(); };
    $('#ctTpl', m).oninput = () => { draw(); };
    $('#ctTpl', m).onchange = e => { P.settings.noteTpl = e.target.value; touch(); };
    $('#ctPre', m).onchange = e => { if (!e.target.value) return; $('#ctTpl', m).value = e.target.value; P.settings.noteTpl = e.target.value; touch(); draw(); };
    const copyQ = async () => { const c = citeBuild(rng, pseudo); await copyRich({ text: c.plain, html: c.html }); copiedSwap($('#ctQ', m), 'Citation copiée'); toast('Citation copiée — collez-la dans votre texte'); $('#ctN', m).focus(); };
    const copyN = async () => { const t = noteFor(rng, $('#ctTpl', m).value, pseudo); await copyRich({ text: t, html: esc(t) }); copiedSwap($('#ctN', m), 'Note copiée'); toast('Note copiée'); };
    $('#ctQ', m).onclick = copyQ; $('#ctN', m).onclick = copyN;
    const f = $('#ctForce', m); if (f) f.onclick = () => { $('#ctQ', m).disabled = false; $('#ctN', m).disabled = false; f.parentElement.classList.add('dim'); $('#ctQ', m).focus(); };
    if (!blocked) setTimeout(() => $('#ctQ', m)?.focus(), 30);
  });
}

