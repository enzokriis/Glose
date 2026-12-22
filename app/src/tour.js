/* Glose — © Enzo Jadot. Logiciel libre sous licence CeCILL v2.1 (voir LICENCE à la racine du dépôt). */
/* ---------- premiers pas ---------- */
function didStep(k) { try { localStorage.setItem('glose:did:' + k, '1'); } catch { } }
const didS = k => localStorage.getItem('glose:did:' + k) === '1';
function firstStepsHtml() {
  if (!P || FS.mode === 'demo' || localStorage.getItem('glose:steps:hidden')) return '';
  const steps = [
    [P.documents.length > 0, 'Importer des sources', 'Bouton ＋ en face de « Sources », ou déposez vos fichiers n’importe où dans la fenêtre (.docx, .pdf, .txt, .srt, .json…)', 'import'],
    [P.codes.length > 0 && P.refs.length > 0, 'Coder un premier passage', 'Sélectionnez du texte : la fenêtre de codage s’ouvre ; tapez le nom d’un code.', null],
    [P.codes.some(c => c.fav), 'Marquer un code favori', 'Étoile ☆ dans l’arbre : ses passages se codent ensuite d’une touche (1 à 9).', null],
    [didS('cite'), 'Citer un passage', `Sélection puis ⇧${MOD}C : citation et note de bas de page pour Word.`, null],
    [didS('export'), 'Exporter', 'Espace Exports : citations par code, livre de codes, rapport.', 'export'],
  ];
  const n = steps.filter(s => s[0]).length; if (n === steps.length) return '';
  return `<div class="steps1"><div class="s1h"><h4>Premiers pas <span class="muted">${n} / ${steps.length}</span></h4><button class="lnk small" id="s1hide">Masquer</button></div>
    ${steps.map(([ok, t, d, act]) => `<div class="s1${ok ? ' ok' : ''}"><span class="s1c">${ok ? '✓' : ''}</span><div><b>${t}</b><p class="small muted">${d}</p>${!ok && act ? `<button class="btn sm" data-act="${act === 'export' ? 'viewexport' : act}">${act === 'import' ? 'Importer…' : 'Ouvrir les exports'}</button>` : ''}</div></div>`).join('')}
    <p class="small muted">Mode d’emploi complet : menu Aide.</p></div>`;
}
document.addEventListener('click', e => { if (e.target.id === 's1hide') { localStorage.setItem('glose:steps:hidden', '1'); renderInspector(); } }, true);
{ const oc = openCite; openCite = function () { didStep('cite'); return oc.apply(this, arguments); }; }
{ const sb = saveBlob; saveBlob = function () { didStep('export'); return sb.apply(this, arguments); }; }

