/* Glose — © Enzo Jadot. Logiciel libre sous licence CeCILL v2.1 (voir LICENCE à la racine du dépôt). */
/* ===================== Glose 3.2 : préférences personnelles, animations, accessibilité, premiers pas, signalement, mises à jour ===================== */

const REPO = 'enzokriis/glose';
const CONTACT = 'enzokriis@gmail.com';

/* ---------- préférences personnelles (valent pour tous les projets, sur ce Mac) ---------- */
const PREF_KEYS = ['readSize', 'readWidth', 'justify', 'margin', 'snapWords'];
function prefs() { try { return JSON.parse(localStorage.getItem('glose:prefs') || '{}'); } catch { return {}; } }
function savePref(k, v) { const p = prefs(); p[k] = v; try { localStorage.setItem('glose:prefs', JSON.stringify(p)); } catch { } }
on('open', () => { const p = prefs(); for (const k of PREF_KEYS) if (k in p) P.settings[k] = p[k]; });

/* ---------- animations : sobres, et coupées si macOS demande de « réduire les animations » ---------- */
const MQ_REDUCE = window.matchMedia ? matchMedia('(prefers-reduced-motion: reduce)') : null;
function applyMotion() { const a = prefs().anim || 'auto'; document.documentElement.classList.toggle('nomotion', a === 'off' || (a === 'auto' && !!MQ_REDUCE?.matches)); }
MQ_REDUCE?.addEventListener?.('change', applyMotion); applyMotion();

/* ---------- contraste augmenté : désactivé par défaut ; « Comme le système » suit « Augmenter le contraste » (macOS, Windows) seulement si on le choisit ---------- */
const MQ_MORE = window.matchMedia ? matchMedia('(prefers-contrast: more)') : null;
function applyContrast() { const c = prefs().contrast || 'normal'; document.documentElement.classList.toggle('hc', c === 'high' || (c === 'auto' && !!MQ_MORE?.matches)); }
MQ_MORE?.addEventListener?.('change', applyContrast); applyContrast();
/* retour visuel : le passage qui vient d'être codé s'illumine brièvement */
function flashRange(docId, s, e, color) {
  const art = $(`article.docview[data-doc="${docId}"]`); if (!art || document.documentElement.classList.contains('nomotion')) return;
  const d = docById(docId); const pa = d ? paraIndexAt(d, s) : -1, pb = d ? paraIndexAt(d, Math.max(s, e - 1)) : -1;
  const spans = pa >= 0 && pb - pa < 300 ? Array.from({ length: pb - pa + 1 }, (_, k) => $(`.para[data-i="${pa + k}"]`, art)).filter(Boolean).flatMap(p => [...p.querySelectorAll('.ptext span[data-s]')]) : art.querySelectorAll('.ptext span[data-s]');
  const hit = [];
  for (const sp of spans) { const a = +sp.dataset.s, b = a + sp.textContent.length; if (b > s && a < e) hit.push(sp); }
  for (const sp of hit) sp.classList.remove('justcoded');
  if (hit.length) void art.offsetWidth;
  for (const sp of hit) { if (color) sp.style.setProperty('--fl', color); sp.classList.add('justcoded'); }
}

/* ---------- accessibilité : chaque bouton-icône reçoit un nom lisible par VoiceOver ---------- */
function a11yLabels(root) {
  for (const b of root.querySelectorAll('button[title]:not([aria-label]), .icon[title]:not([aria-label]), [data-act][title]:not([aria-label])')) {
    const txt = b.textContent.replace(/[^\p{L}\p{N}]/gu, ''); if (txt.length < 3) b.setAttribute('aria-label', b.title);
  }
}
{ let pend = false; new MutationObserver(() => { if (pend) return; pend = true; requestAnimationFrame(() => { pend = false; a11yLabels(document.body); }); }).observe(document.body, { childList: true, subtree: true }); }

/* ---------- l'en-tête : dans l'application, Aide et Fermer sont dans les menus du Mac ---------- */
if (NATIVE) document.body.classList.add('native');

