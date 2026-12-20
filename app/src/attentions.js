/* Glose — © Enzo Jadot. Logiciel libre sous licence CeCILL v2.1 (voir LICENCE à la racine du dépôt). */
/* ===================== Petites attentions : de rares clins d'œil, qui ne touchent jamais aux données ===================== */
/* La tranche du G : au survol du numéro de version (accueil, « À propos »), le G du mot « Glose. » devient un instant
   l'icône 6A. Sa tranche du milieu, le passage codé, prend le rouge du point et sort de la lettre ; elle revient quand
   la souris s'en va. Affichage seulement ; les copies du G sont cachées aux lecteurs d'écran ; sans animation quand
   les animations sont coupées (réglage ou système) ; désactivable dans Réglages › Général › Petites attentions. */

const attentionsOn = () => prefs().attentions !== false;

{
  // coupes de l'icône 6A, en unités de la police (2000 par cadratin) : sous le bec du haut, sous la barre
  const COUPES = [851, 811, 486, 446];
  const DX = 0.039 / 0.60;            // décalage de l'icône (3,9 % du carré, capitale à 60 %), rapporté à la capitale
  const B = ':root .brand-big';       // le point du mot-symbole est un span rouge : les spans du G reprennent la main
  const st = document.createElement('style');
  st.textContent = `${B} .eg-g{position:relative;color:inherit;font-style:inherit}
${B} .eg-s{position:absolute;left:0;top:0;display:block;white-space:pre;pointer-events:none;opacity:0;color:inherit;font-style:inherit;
  transition:clip-path .42s cubic-bezier(.2,.8,.2,1),transform .42s cubic-bezier(.2,.8,.2,1),color .42s ease}
${B}.eg-on .eg-g{color:transparent}
${B}.eg-on .eg-s{opacity:1;color:var(--ink)}
${B}.eg-on .eg-s1{color:var(--marque,var(--rub))}
${B}.eg-sorti .eg-s1{transform:translateX(var(--eg-dx))}
:root.nomotion ${B} .eg-s{transition:none}`;
  document.head.appendChild(st);

  const baseline = el => { const m = document.createElement('span'); m.style.cssText = 'display:inline-block;width:0;height:0;vertical-align:baseline';
    el.appendChild(m); const y = m.getBoundingClientRect().top; m.remove(); return y; };

  // le G n'est isolé dans un span que le temps du survol ; au repos le mot reste un seul texte, comme avant
  function prepare(brand) {
    if (brand.querySelector('.eg-g')) return true;
    const t = brand.firstChild; if (!t || t.nodeType !== 3 || t.data[0] !== 'G') return false;
    t.data = t.data.slice(1);
    const g = document.createElement('span'); g.className = 'eg-g'; g.textContent = 'G';
    for (let i = 0; i < 3; i++) { const s = document.createElement('span'); s.className = 'eg-s eg-s' + i; s.textContent = 'G'; s.setAttribute('aria-hidden', 'true'); g.appendChild(s); }
    brand.insertBefore(g, t); return true;
  }

  // la tranche rentrée, le G redevient une simple lettre du mot (même texte, même rendu qu'avant, sur toutes les plateformes)
  function defaire(brand) {
    const g = brand.querySelector('.eg-g'); if (!g) return;
    g.replaceWith(document.createTextNode('G')); brand.normalize();
  }

  // trois copies du G superposées, découpées aux coupes de l'icône (mesurées à chaque fois : taille, police, zoom)
  function place(brand) {
    const g = brand.querySelector('.eg-g'); const cs = getComputedStyle(brand);
    const u = parseFloat(cs.fontSize) / 2000, by = baseline(g), gr = g.getBoundingClientRect();
    // hauteur de capitale mesurée dans la police du mot (la forme abrégée « font » calculée n'est pas toujours
    // comprise par le canevas : on la recompose) ; à défaut, 0,7 cadratin
    const fs = parseFloat(cs.fontSize), cx = document.createElement('canvas').getContext('2d');
    cx.font = `${cs.fontStyle} ${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
    let cap = cx.measureText('H').actualBoundingBoxAscent; if (!(cap > fs * 0.4 && cap < fs)) cap = fs * 0.7;
    brand.style.setProperty('--eg-dx', (DX * cap).toFixed(2) + 'px');
    $$('.eg-s', g).forEach((s, i) => {
      s.style.top = s.style.left = '0px';
      const sr = s.getBoundingClientRect(), sb = baseline(s), H = sr.height, b = sb - sr.top;
      s.style.top = (by - sb) + 'px'; s.style.left = (gr.left - sr.left) + 'px';
      const y = v => b - v * u, m1 = (y(COUPES[0]) + y(COUPES[1])) / 2, m2 = (y(COUPES[2]) + y(COUPES[3])) / 2;
      const repos = [[-50, H - m1], [m1, H - m2], [m2, -50]][i];                                   // tranches jointives
      const sorti = [[-50, H - y(COUPES[0])], [y(COUPES[1]), H - y(COUPES[2])], [y(COUPES[3]), -50]][i]; // jours de l'icône
      s.dataset.repos = `inset(${repos[0]}px -40px ${repos[1]}px -40px)`;
      s.dataset.sorti = `inset(${sorti[0]}px -40px ${sorti[1]}px -40px)`;
      s.style.clipPath = s.dataset.repos;
    });
  }

  const timers = new WeakMap();
  function sortir(brand) {
    if (!prepare(brand)) return;
    clearTimeout(timers.get(brand));
    timers.set(brand, setTimeout(() => {            // un passage rapide de la souris ne déclenche rien
      place(brand); brand.classList.add('eg-on');
      requestAnimationFrame(() => requestAnimationFrame(() => {
        brand.classList.add('eg-sorti');
        $$('.eg-s', brand).forEach(s => s.style.clipPath = s.dataset.sorti);
      }));
    }, 250));
  }
  function rentrer(brand) {
    clearTimeout(timers.get(brand));
    if (!brand.classList.contains('eg-on')) return;
    brand.classList.remove('eg-sorti');
    $$('.eg-s', brand).forEach(s => s.style.clipPath = s.dataset.repos);
    const vite = document.documentElement.classList.contains('nomotion');
    timers.set(brand, setTimeout(() => { brand.classList.remove('eg-on'); defaire(brand); }, vite ? 0 : 440));
  }

  const cible = el => el instanceof Element ? el.closest('.ver, .about > p:first-of-type') : null;
  const marque = v => (v.closest('.about, .sbox') || document).querySelector('.brand-big');
  document.addEventListener('mouseover', e => { const v = cible(e.target); if (!v || v.contains(e.relatedTarget) || !attentionsOn()) return;
    const b = marque(v); if (b) sortir(b); });
  document.addEventListener('mouseout', e => { const v = cible(e.target); if (!v || v.contains(e.relatedTarget)) return;
    const b = marque(v); if (b) rentrer(b); });
}
