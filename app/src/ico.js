/* Glose — © Enzo Jadot. Logiciel libre sous licence CeCILL v2.1 (voir LICENCE à la racine du dépôt). */
/* =====================================================================
   Glose 3.4 — lecteur média en bas de page, légende des codes, mémos en
   marge (bulle modifiable), retour à la source au clic, recodage des
   passages depuis les listes d'analyse.
   ===================================================================== */

const SVG = (d, extra = '') => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"${extra}>${d}</svg>`;
const ICO = {
  play: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8.5 5.8v12.4a.8.8 0 0 0 1.2.7l10-6.2a.8.8 0 0 0 0-1.4l-10-6.2a.8.8 0 0 0-1.2.7z" fill="currentColor"/></svg>',
  pause: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="6.5" y="5" width="4" height="14" rx="1.3" fill="currentColor"/><rect x="13.5" y="5" width="4" height="14" rx="1.3" fill="currentColor"/></svg>',
  back: SVG('<path d="M4.6 12.2a7.4 7.4 0 1 0 2.3-5.5"/><path d="M4.4 3.8v3.6H8"/><text x="12.3" y="15.4" font-size="7.4" font-weight="700" text-anchor="middle" fill="currentColor" stroke="none" font-family="Inter, system-ui, sans-serif">5</text>'),
  fwd: SVG('<path d="M19.4 12.2a7.4 7.4 0 1 1-2.3-5.5"/><path d="M19.6 3.8v3.6H16"/><text x="11.7" y="15.4" font-size="7.4" font-weight="700" text-anchor="middle" fill="currentColor" stroke="none" font-family="Inter, system-ui, sans-serif">5</text>'),
  follow: SVG('<path d="M4 6.5h10M4 11h16M4 15.5h10"/><path d="M17.5 14.5l3 2.2-3 2.3z" fill="currentColor" stroke="none"/>'),
  video: SVG('<rect x="3" y="6" width="12.5" height="12" rx="2.4"/><path d="M15.5 10.3l5-2.8v9l-5-2.8z"/>'),
  down: SVG('<path d="M6.5 9.5l5.5 5.5 5.5-5.5"/>'),
  note: SVG('<path d="M9 17.5V6.2l10-2.2v11.3"/><circle cx="6.6" cy="17.6" r="2.4"/><circle cx="16.6" cy="15.4" r="2.4"/>'),
  close: SVG('<path d="M6.5 6.5l11 11M17.5 6.5l-11 11"/>'),
  size: SVG('<path d="M14 4.5h5.5V10M10 19.5H4.5V14M19.5 4.5l-6 6M4.5 19.5l6-6"/>'),
  memo: SVG('<path d="M6 3.8h8.6l4.4 4.4v12H6z"/><path d="M14.4 3.8v4.6H19"/><path d="M8.8 12.6h7.4M8.8 16h5"/>'),
  swap: SVG('<path d="M5 8.5h13l-3.5-3.5M19 15.5H6l3.5 3.5"/>'),
  plus: SVG('<path d="M12 5.5v13M5.5 12h13"/>'),
  gauche: SVG('<path d="M14.5 6.5L9 12l5.5 5.5"/>'),
  droite: SVG('<path d="M9.5 6.5L15 12l-5.5 5.5"/>'),
  ecoute: SVG('<path d="M11 5.5L6.8 9H3.5v6h3.3l4.2 3.5z"/><path d="M15 9.2a4 4 0 0 1 0 5.6M17.8 6.4a8 8 0 0 1 0 11.2"/>'),
  trash: SVG('<path d="M5 7h14M10 7V5h4v2M7 7l.8 12h8.4L17 7"/>'),
};
const PLAY_KEY = IS_MAC ? '⌥ Espace' : 'Ctrl+Espace';
const ALT_KEY = IS_MAC ? '⌥' : 'Alt+';

