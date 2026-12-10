/* Glose — © Enzo Jadot. Logiciel libre sous licence CeCILL v2.1 (voir LICENCE à la racine du dépôt). */
/* ===================== Glose 3.3 : dossiers, fiche d'entretien, renommer, comparer et relier les entretiens, table des pseudonymes ===================== */

/* ---------- renommer une source ---------- */
async function renameDoc(d) {
  if (!d) return;
  const n = await askText('Renommer la source', d.name, 'Le nom change dans Glose seulement : le fichier sur le disque garde le sien.');
  if (!n || !n.trim() || n.trim() === d.name) return;
  log(`Source renommée : « ${d.name} » → « ${n.trim()} »`); d.name = n.trim(); touch(); renderAll();
}
/* double-clic robuste : la liste est redessinée entre les deux clics, l'événement dblclick natif se perd */
{ let last = { id: null, t: 0 }; document.addEventListener('click', e => { const di = e.target.closest('#left .ditem'); if (!di || !P || e.button !== 0 || e.target.closest('.dst')) { last.id = null; return; } const now = performance.now(); if (last.id === di.dataset.doc && now - last.t < 450) { last.id = null; const d = docById(di.dataset.doc); if (d) setTimeout(() => renameDoc(d), 0); return; } last = { id: di.dataset.doc, t: now }; }, true); }
document.addEventListener('keydown', e => {
  if (e.key !== 'F2' || !P || e.target.closest('input, textarea, select')) return;
  if (document.activeElement?.closest('.cnode')) return;   // F2 sur un code : renommer le code
  const d = docById(UI.docId); if (d && (UI.view === 'code' || document.activeElement?.closest('#left'))) { e.preventDefault(); renameDoc(d); }
});

/* ---------- fiche de l'entretien (discrète : section repliée de l'inspecteur) ---------- */
const FICHE = [
  ['duree', 'Durée', 'text', '1 h 15'], ['mode', 'Mode', 'choice', ['', 'présentiel', 'visioconférence', 'téléphone', 'écrit']],
  ['enreg', 'Enregistrement', 'choice', ['', 'oui', 'partiel', 'non (notes)']], ['consent', 'Consentement, citation', 'text', 'accord oral, citer sous pseudonyme…'],
  ['presents', 'Personnes présentes', 'text', 'collaborateur, attaché de presse…'], ['contact', 'Prise de contact', 'text', 'par courriel, via…'],
];
function tsDuration(d) { let max = 0, m; TS_RE.lastIndex = 0; while ((m = TS_RE.exec(d.text))) max = Math.max(max, tsToSec(m[1])); if (!max) return ''; const h = Math.floor(max / 3600), mn = Math.round(max % 3600 / 60); return h ? `${h} h ${String(mn).padStart(2, '0')}` : `${mn} min`; }
function ficheHtml(d) {
  const f = d.fiche || {}; const guess = tsDuration(d);
  return `<div class="isec fiche"><h4>Fiche de l’entretien${Object.values(f).some(Boolean) ? '' : ' <span class="muted small">vide</span>'}</h4>
    <p class="muted small">Date, enquêté, fonction et lieu sont dans les attributs ci-dessus. Ici : les conditions de réalisation.</p>
    <div class="attrs">${FICHE.map(([k, l, t, o]) => `<label><span>${l}</span>${t === 'choice' ? `<select data-fiche="${k}">${o.map(v => `<option value="${esc(v)}"${(f[k] || '') === v ? ' selected' : ''}>${esc(v || '—')}</option>`).join('')}</select>` : `<input data-fiche="${k}" value="${esc(f[k] || '')}" placeholder="${esc(k === 'duree' && guess ? '≈ ' + guess + ' (transcription)' : o)}">`}</label>`).join('')}</div>
    <textarea data-fiche="notes" rows="3" placeholder="Notes : ambiance, incidents, relances, impressions à chaud…">${esc(f.notes || '')}</textarea></div>`;
}
function bindFiche(d, R) {
  $$('[data-fiche]', R).forEach(el => el.onchange = () => { d.fiche = { ...(d.fiche || {}), [el.dataset.fiche]: el.value.trim() }; if (!d.fiche[el.dataset.fiche]) delete d.fiche[el.dataset.fiche]; touch(); });
}
if (!localStorage.getItem('glose:fold:fiche')) { const f = foldState(); f.add('doc:Fiche de l’entretien'); localStorage.setItem('glose:fold', JSON.stringify([...f])); localStorage.setItem('glose:fold:fiche', '1'); }

