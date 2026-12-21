/* Glose — © Enzo Jadot. Logiciel libre sous licence CeCILL v2.1 (voir LICENCE à la racine du dépôt). */
/* ---------- texte justifié ---------- */
function toggleJustify() { if (!P) return; P.settings.justify = !P.settings.justify; savePref('justify', P.settings.justify); touch(); if (UI.view === 'code') rerenderViewerKeep(); toast(P.settings.justify ? 'Texte justifié' : 'Texte aligné à gauche'); }

/* import : si une même transcription existe en plusieurs formats (Whisper), on ne coche que la meilleure */
const TX_RANK = { json: 0, srt: 1, vtt: 2, txt: 3 };
function dupOf(f, list) {
  const ext = f.path.split('.').pop().toLowerCase(); if (!(ext in TX_RANK)) return false;
  const stem = f.path.replace(/\.[^.]+$/, '');
  return list.some(g => g !== f && g.path.replace(/\.[^.]+$/, '') === stem && TX_RANK[g.path.split('.').pop().toLowerCase()] < TX_RANK[ext]);
}
/* les paragraphes hors écran ne sont pas mis en page (content-visibility) : on reporte leur hauteur connue pour que la vue ne saute pas */
function paraHeights(art) { const m = new Map(); if (art) for (const p of art.querySelectorAll('.para')) m.set(p.dataset.i, p.offsetHeight); return m; }
function applyParaHeights(art, m) { if (art) for (const p of art.querySelectorAll('.para')) { const h = m.get(p.dataset.i); if (h) p.style.containIntrinsicSize = `auto ${h}px`; } }
