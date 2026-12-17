#!/usr/bin/env python3
"""Fabrique toutes les icônes de Glose à partir d'un seul dessin vectoriel.

Le dessin (piste « 6A », choisie le 15 décembre 2026) : un G noir en Fraunces italique (OFL), découpé en trois
passages ; celui du milieu est codé (rouge) et sort légèrement du texte vers la droite. Plaque crème. Ce script produit :
  - design/icone/glose-icone.svg         le dessin de référence, avec le relief « sorti » (1024 px)
  - design/icone/glose-icone-plate.svg   la version plate, pour 16, 32 et 64 px
  - desktop/icons/Glose.icns             l'icône Mac (macOS 11 à 15, et repli sur 26 et suivants)
  - desktop/icons/Glose.ico              l'icône Windows (plaque plus grande, sans les marges propres au Mac)
  - desktop/icons/Glose.icon/            l'icône en calques pour Icon Composer (macOS 26 Tahoe, 27 Golden Gate) :
                                         le système y dessine lui-même le verre, les reflets et les variantes
                                         sombre, transparente et teintée
  - claude-extension/icon.png et icons/glose-16…512.png (extension pour Claude, sans marges du Dock), docs/manual/img/icon.png

Utilisation (depuis la racine du dépôt) : python3 design/icone/fabriquer.py
Il faut Python 3 avec Pillow, et Node avec Playwright (Chromium) pour passer du SVG aux images.
"""
import json, os, subprocess, sys, tempfile
from PIL import Image

ICI = os.path.dirname(os.path.abspath(__file__))
RACINE = os.path.dirname(os.path.dirname(ICI))
G = json.load(open(os.path.join(ICI, 'glyphe-G-fraunces.json')))

ENCRE, ROUGE, OCRE, BLEU = '#1E1C19', '#C8553D', '#E0A100', '#2F6690'
CREME_HAUT, CREME_BAS, LISERE = '#F4EADA', '#E6D8C1', '#C4B393'   # « papier » (Enzo, 17 déc. 2026) : le crème précédent se lisait comme du blanc dans le Dock


def plaque(x0, y0, s):
    """Carré à coins arrondis continus, proche du gabarit d'Apple (rayon 22,45 % du côté)."""
    r = s * 0.2245; k = r * 0.45
    return (f'M{x0+r:.1f},{y0} H{x0+s-r:.1f} C{x0+s-k:.1f},{y0} {x0+s},{y0+k:.1f} {x0+s},{y0+r:.1f} '
            f'V{y0+s-r:.1f} C{x0+s},{y0+s-k:.1f} {x0+s-k:.1f},{y0+s} {x0+s-r:.1f},{y0+s} '
            f'H{x0+r:.1f} C{x0+k:.1f},{y0+s} {x0},{y0+s-k:.1f} {x0},{y0+s-r:.1f} '
            f'V{y0+r:.1f} C{x0},{y0+k:.1f} {x0+k:.1f},{y0} {x0+r:.1f},{y0}Z')


def motifs(x0, y0, S, petit=False, filets=False, grille=None):
    """Place le G et la bande dans un carré (x0, y0, S). Renvoie (chemin du G, transformation, segments de bande).

    - hauteur de capitale du G : 58 % du carré (l'ancien logo : environ 46 %)
    - centrage optique : moyenne du centre de la boîte et du centre de masse (le G italique penche)
    - la bande : trois segments rouge, ocre, bleu, de la hauteur du G, bouts arrondis
    """
    H = S * 0.58
    s = H / G['cap']
    b0, _, b2, _ = G['b']
    gw = (b2 - b0) * s
    sw = S * (0.075 if petit else 0.062)
    gap = S * (0.07 if petit else 0.06)
    total = gw + gap + sw
    aire_g, aire_b = gw * H * 0.42, sw * H
    masse = ((G['cx'] - b0) * s * aire_g + (gw + gap + sw / 2) * aire_b) / (aire_g + aire_b)
    cx = 0.5 * (total / 2) + 0.5 * masse
    gauche = x0 + S / 2 - cx
    base = y0 + S / 2 + H / 2 - S * 0.012
    transfo = f'translate({gauche - b0*s:.2f},{base:.2f}) scale({s:.5f},{-s:.5f})'
    bx, haut, seg = gauche + gw + gap, base - H, H / 3
    if grille:
        # petites tailles : la bande tombe pile sur les pixels (largeur entière, bords et changements de couleur
        # alignés), sinon elle devient une traînée floue ; grille = taille finale en pixels
        u = 1024 / grille; cale = lambda v: round(v / u) * u
        sw = max(1, round(sw / u)) * u; bx = cale(bx); haut = cale(haut); base_b = cale(base); seg = (base_b - haut) / 3
    else:
        base_b = base
    r = sw / 2
    k = r * 0.5523
    # segment du haut (bout arrondi en haut), du milieu (droit), du bas (bout arrondi en bas). Option filets : un filet
    # couleur de plaque entre les segments ; essayé et écarté (avec le relief, la bande devenait un thermomètre)
    e = S * 0.007 if filets and not petit else -0.5
    y1, y2, y3 = haut + seg, haut + 2 * seg, base_b
    if grille: y1, y2 = cale(y1), cale(y2)
    haut_d = (f'M{bx:.2f},{y1-e:.2f} V{haut+r:.2f} C{bx:.2f},{haut+r-k:.2f} {bx+r-k:.2f},{haut:.2f} {bx+r:.2f},{haut:.2f} '
              f'C{bx+r+k:.2f},{haut:.2f} {bx+sw:.2f},{haut+r-k:.2f} {bx+sw:.2f},{haut+r:.2f} V{y1-e:.2f}Z')
    milieu_d = f'M{bx:.2f},{y1+e:.2f} H{bx+sw:.2f} V{y2-e:.2f} H{bx:.2f}Z'
    bas_d = (f'M{bx:.2f},{y2+e:.2f} H{bx+sw:.2f} V{y3-r:.2f} C{bx+sw:.2f},{y3-r+k:.2f} {bx+r+k:.2f},{y3:.2f} {bx+r:.2f},{y3:.2f} '
             f'C{bx+r-k:.2f},{y3:.2f} {bx:.2f},{y3-r+k:.2f} {bx:.2f},{y3-r:.2f}Z')
    return transfo, [(haut_d, ROUGE), (milieu_d, OCRE), (bas_d, BLEU)]


# Coupes du G, en unités de la police (2000/em) : elles passent aux endroits naturels de la lettre, sous le bec du haut
# (qui reste entier) et sous la barre (qui reste entière dans le passage codé).
COUPES = ((851, 811), (486, 446))   # (bas de la tranche du dessus, haut de la tranche du dessous) pour chaque coupe
DECALAGE = 0.039                    # le passage codé sort de 3,9 % du côté de la plaque


def passages(x0, y0, S, grille=None):
    """Place le G dans un carré (x0, y0, S). Renvoie (transformation du G, tranches), une tranche étant
    (haut, bas, décalage horizontal, couleur) en coordonnées du carré.

    - hauteur de capitale du G : 60 % du carré ; centrage optique entre la boîte et le centre de masse (le G penche)
    - petites tailles (grille = taille finale en pixels) : coupes calées sur les pixels, sans jour en dessous de 48 px
      (un jour de moins d'un pixel ne ferait qu'une bavure), décalage arrondi au pixel
    """
    H = S * 0.60
    s = H / G['cap']
    b0, _, b2, _ = G['b']
    gw = (b2 - b0) * s
    cx = 0.5 * (gw / 2) + 0.5 * (G['cx'] - b0) * s
    gauche = x0 + S / 2 - cx
    base = y0 + S / 2 + H / 2 - S * 0.012
    transfo = f'translate({gauche - b0*s:.2f},{base:.2f}) scale({s:.5f},{-s:.5f})'
    (a1, a2), (b1, b2_) = COUPES
    y = [base - v * s for v in (a1, a2, b1, b2_)]
    dx = S * DECALAGE
    if grille:
        u = 1024 / grille; cale = lambda v: round(v / u) * u
        if grille < 48:
            m1, m2 = cale((y[0] + y[1]) / 2), cale((y[2] + y[3]) / 2); y = [m1, m1, m2, m2]
        else:
            y = [cale(v) for v in y]; y[1] = max(y[1], y[0] + u); y[3] = max(y[3], y[2] + u)
        dx = max(1, round(dx / u)) * u
    return transfo, [(-1e4, y[0], 0, ENCRE), (y[1], y[2], dx, ROUGE), (y[3], 1e4, 0, ENCRE)]


def tranches_svg(transfo, tranches, prefixe='t', seules=None):
    """Le G découpé : chaque tranche est une découpe horizontale du G (clipPath), décalée de son dx."""
    defs, corps = '', ''
    for i, (h, b, dx, c) in enumerate(tranches):
        if seules is not None and i not in seules:
            continue
        defs += f'<clipPath id="{prefixe}{i}"><rect x="-2000" y="{max(h, -2000):.2f}" width="6000" height="{min(b, 4000) - max(h, -2000):.2f}"/></clipPath>'
        corps += (f'<g transform="translate({dx:.2f},0)"><g clip-path="url(#{prefixe}{i})">'
                  f'<path d="{G["d"]}" fill="{c}" transform="{transfo}"/></g></g>')
    return defs, corps


def svg(contenu, defs=''):
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024" width="1024" height="1024">'
            f'<defs>{defs}</defs>{contenu}</svg>\n')


def icone(relief=True, petit=False, boite=(100, 100, 824), ombre_plaque=True, grille=None):
    x0, y0, S = boite
    if grille:   # plaque aussi calée sur les pixels : bords nets
        u = 1024 / grille; x0, y0, S = round(x0 / u) * u, round(y0 / u) * u, round(S / u) * u
    transfo, tranches = passages(x0, y0, S, grille=grille)
    P = plaque(x0, y0, S)
    defs = (f'<linearGradient id="fond" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="{CREME_HAUT}"/>'
            f'<stop offset="1" stop-color="{CREME_BAS}"/></linearGradient>')
    d_t, m = tranches_svg(transfo, tranches)
    defs += d_t
    corps = ''
    if ombre_plaque:
        defs += ('<filter id="ombre" x="-10%" y="-10%" width="120%" height="125%"><feGaussianBlur in="SourceAlpha" stdDeviation="10"/>'
                 '<feOffset dy="10"/><feComponentTransfer><feFuncA type="linear" slope=".28"/></feComponentTransfer>'
                 '<feMerge><feMergeNode/><feMergeNode in="SourceGraphic"/></feMerge></filter>')
        corps += f'<g filter="url(#ombre)"><path d="{P}" fill="url(#fond)"/></g>'
    else:
        corps += f'<path d="{P}" fill="url(#fond)"/>'
    if not relief:
        # version plate : un liseré net, pour que la plaque crème reste visible sur fond blanc
        return svg(corps + m + f'<path d="{P}" fill="none" stroke="{LISERE}" stroke-width="{S*0.012:.1f}"/>', defs)
    # relief « sorti » : ombre portée douce et ombre de contact sous le G et la bande, reflet sur leurs bords hauts,
    # bord bas un peu plus sombre ; plaque : halo clair en haut et liseré de verre (clair en haut, plus discret en bas)
    defs += (f'<filter id="sorti" x="-20%" y="-20%" width="140%" height="150%" color-interpolation-filters="sRGB">'
             f'<feGaussianBlur in="SourceAlpha" stdDeviation="{S*0.017:.1f}"/><feOffset dy="{S*0.0194:.1f}" result="o1"/>'
             '<feFlood flood-color="#5a4630" flood-opacity=".30"/><feComposite in2="o1" operator="in" result="sh1"/>'
             f'<feGaussianBlur in="SourceAlpha" stdDeviation="{S*0.003:.1f}"/><feOffset dy="{S*0.0036:.1f}" result="o2"/>'
             '<feFlood flood-color="#3a2a18" flood-opacity=".35"/><feComposite in2="o2" operator="in" result="sh2"/>'
             f'<feOffset in="SourceAlpha" dy="{S*0.0073:.1f}" result="dn"/><feComposite in="SourceAlpha" in2="dn" operator="out"/>'
             f'<feGaussianBlur stdDeviation="{S*0.0027:.1f}" result="tb"/><feFlood flood-color="#fff" flood-opacity=".55"/>'
             '<feComposite in2="tb" operator="in"/><feComposite in2="SourceAlpha" operator="in" result="hi"/>'
             f'<feOffset in="SourceAlpha" dy="{-S*0.0085:.1f}" result="up"/><feComposite in="SourceAlpha" in2="up" operator="out"/>'
             f'<feGaussianBlur stdDeviation="{S*0.0036:.1f}" result="bb"/><feFlood flood-color="#000" flood-opacity=".35"/>'
             '<feComposite in2="bb" operator="in"/><feComposite in2="SourceAlpha" operator="in" result="lo"/>'
             '<feMerge><feMergeNode in="sh1"/><feMergeNode in="sh2"/><feMergeNode in="SourceGraphic"/><feMergeNode in="hi"/><feMergeNode in="lo"/></feMerge></filter>'
             '<linearGradient id="verre" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".95"/>'
             '<stop offset=".25" stop-color="#fff" stop-opacity=".15"/><stop offset=".8" stop-color="#fff" stop-opacity="0"/>'
             '<stop offset="1" stop-color="#fff" stop-opacity=".5"/></linearGradient>'
             '<radialGradient id="halo" cx=".5" cy=".08" r=".75"><stop offset="0" stop-color="#fff" stop-opacity=".6"/>'
             '<stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>'
             f'<clipPath id="masque"><path d="{P}"/></clipPath>')
    corps += f'<g clip-path="url(#masque)"><rect x="{x0}" y="{y0}" width="{S}" height="{S}" fill="url(#halo)"/></g>'
    corps += f'<g filter="url(#sorti)">{m}</g>'
    corps += f'<path d="{P}" fill="none" stroke="{LISERE}" stroke-opacity=".55" stroke-width="{S*0.006:.1f}"/>'
    corps += f'<path d="{P}" fill="none" stroke="url(#verre)" stroke-width="{S*0.006:.1f}"/>'
    return svg(corps, defs)


def calques_icon_composer(dossier):
    """Glose.icon (Icon Composer, macOS 26 Tahoe et 27 Golden Gate) : fond crème en dégradé, et deux groupes à deux
    profondeurs : le texte (tranches noires du G) et, au-dessus, le passage codé (tranche rouge, décalée). Le système
    pose lui-même le verre, les reflets et les ombres, et sépare les deux profondeurs : le passage « sort » du texte.
    Coordonnées pleine page (1024 points, sans marge : le système découpe la forme). Calques en PNG 1024 : les
    découpes (clipPath) ne sont pas garanties dans les SVG qu'accepte Icon Composer."""
    transfo, tranches = passages(0, 0, 1024)
    assets = os.path.join(dossier, 'Assets'); os.makedirs(assets, exist_ok=True)
    for vieux in ('G.svg', 'bande.svg'):
        if os.path.exists(os.path.join(assets, vieux)): os.remove(os.path.join(assets, vieux))
    tmp = tempfile.mkdtemp(); travaux = []
    for nom, seules in (('texte', (0, 2)), ('passage', (1,))):
        d, c = tranches_svg(transfo, tranches, seules=seules)
        f = os.path.join(tmp, nom + '.svg'); open(f, 'w').write(svg(c, d))
        travaux.append([f, 1024, os.path.join(assets, nom + '.png')])
    rasteriser(travaux)
    srgb = lambda h: 'srgb:' + ','.join(f'{int(h[i:i+2], 16)/255:.5f}' for i in (1, 3, 5)) + ',1.00000'
    groupe = lambda nom, ombre, sombre=None: {
        'name': nom, 'layers': [dict({'name': nom, 'image-name': nom + '.png', 'glass': True, 'hidden': False, 'opacity': 1},
                                     **({'fill-specializations': [{'appearance': 'dark', 'value': {'solid': srgb(sombre)}}]} if sombre else {}))],
        'shadow': {'kind': ombre, 'opacity': 0.5}, 'specular': True, 'lighting': 'individual',
        'translucency': {'enabled': False, 'value': 0.5}}
    doc = {
        'fill-specializations': [
            {'value': {'linear-gradient': [srgb(CREME_HAUT), srgb(CREME_BAS)]}},
            {'appearance': 'dark', 'value': {'solid': srgb('#24211E')}},
        ],
        # le premier groupe est au premier plan : le passage codé au-dessus du texte
        'groups': [groupe('passage', 'layer-color'), groupe('texte', 'neutral', '#F3ECE0')],
        'supported-platforms': {'squares': ['macOS']},
    }
    json.dump(doc, open(os.path.join(dossier, 'icon.json'), 'w'), indent=2)


def rasteriser(travaux):
    """travaux : liste de (fichier svg, taille en px, png de sortie) ; rendu par Chromium (Playwright)."""
    script = r"""
const {chromium}=require('playwright');const fs=require('fs');
(async()=>{const b=await chromium.launch();const p=await b.newPage();const T=JSON.parse(fs.readFileSync(process.argv[2]));
for(const [src,n,out] of T){await p.setViewportSize({width:n,height:n});const h=out+'.html';
fs.writeFileSync(h,`<html><body style="margin:0;background:transparent"><img src="file://${src}" width=${n} height=${n} style="display:block"></body></html>`);
await p.goto('file://'+h);await p.waitForFunction(()=>document.images[0].complete);await p.screenshot({path:out,omitBackground:true});fs.unlinkSync(h);}
await b.close();})();"""
    with tempfile.NamedTemporaryFile('w', suffix='.json', delete=False) as f:
        json.dump(travaux, f)
    js = os.path.join(tempfile.gettempdir(), 'glose-rasteriser.js'); open(js, 'w').write(script)
    subprocess.run(['node', js, f.name], check=True)


def ecrire_icns(chemin, images):
    """Écrit un .icns complet (PNG dans chaque entrée), 1x et 2x de 16 à 512 points : Pillow omet 16, 32 et 64 en 1x."""
    import io, struct
    types = [('icp4', 16), ('icp5', 32), ('icp6', 64), ('ic07', 128), ('ic08', 256), ('ic09', 512), ('ic10', 1024),
             ('ic11', 32), ('ic12', 64), ('ic13', 256), ('ic14', 512)]
    corps = b''
    for code, n in types:
        b = io.BytesIO(); images[n].save(b, 'PNG', optimize=True); d = b.getvalue()
        corps += code.encode() + struct.pack('>I', len(d) + 8) + d
    open(chemin, 'wb').write(b'icns' + struct.pack('>I', len(corps) + 8) + corps)


def main():
    E = lambda *p: os.path.join(RACINE, *p)
    open(E('design/icone/glose-icone.svg'), 'w').write(icone(relief=True))
    open(E('design/icone/glose-icone-plate.svg'), 'w').write(icone(relief=False, petit=True))
    # Windows : pas de marge réservée à l'ombre du Dock, la plaque occupe 88 % du carré
    open(E('design/icone/glose-icone-windows.svg'), 'w').write(icone(relief=True, boite=(60, 52, 904), ombre_plaque=False))
    open(E('design/icone/glose-icone-windows-plate.svg'), 'w').write(icone(relief=False, petit=True, boite=(60, 60, 904), ombre_plaque=False))
    calques_icon_composer(E('desktop/icons/Glose.icon'))

    tmp = tempfile.mkdtemp()
    t = lambda nom, n: os.path.join(tmp, f'{nom}-{n}.png')
    def calee(nom, n, **kw):   # version plate calée sur la grille de pixels de la taille n
        f = os.path.join(tmp, f'{nom}-{n}.svg'); open(f, 'w').write(icone(relief=False, petit=True, grille=n, **kw)); return f
    travaux = [[E('design/icone/glose-icone.svg'), n, t('mac', n)] for n in (128, 256, 512, 1024)]
    travaux += [[calee('mac', n), n, t('mac', n)] for n in (16, 32, 64)]
    travaux += [[E('design/icone/glose-icone-windows.svg'), n, t('win', n)] for n in (64, 128, 256)]
    travaux += [[calee('win', n, boite=(60, 60, 904), ombre_plaque=False), n, t('win', n)] for n in (16, 24, 32, 48)]
    # extension pour Claude : Claude Desktop pose l'image telle quelle dans sa liste (≈ 40 px) et son menu d'outils (≈ 16 px),
    # sans les marges du Dock : plaque à 88 % comme sous Windows, relief à partir de 64 px, plate et calée au pixel en dessous
    EXT = (16, 32, 48, 64, 128, 256, 512)
    travaux += [[E('design/icone/glose-icone-windows.svg'), n, t('ext', n)] for n in EXT if n >= 64]
    travaux += [[calee('ext', n, boite=(60, 60, 904), ombre_plaque=False), n, t('ext', n)] for n in EXT if n < 64]
    rasteriser(travaux)

    mac = {n: Image.open(t('mac', n)).convert('RGBA') for n in (16, 32, 64, 128, 256, 512, 1024)}
    ecrire_icns(E('desktop/icons/Glose.icns'), mac)
    win = {n: Image.open(t('win', n)).convert('RGBA') for n in (16, 24, 32, 48, 64, 128, 256)}
    win[256].save(E('desktop/icons/Glose.ico'), sizes=[(n, n) for n in win], append_images=[win[n] for n in (16, 24, 32, 48, 64, 128)])
    os.makedirs(E('claude-extension/icons'), exist_ok=True)
    for n in EXT:
        Image.open(t('ext', n)).convert('RGBA').save(E(f'claude-extension/icons/glose-{n}.png'), optimize=True)
    Image.open(t('ext', 512)).convert('RGBA').save(E('claude-extension/icon.png'), optimize=True)
    mac[256].save(E('docs/manual/img/icon.png'))
    print('icônes fabriquées :', ', '.join(['Glose.icns', 'Glose.ico', 'Glose.icon', 'claude-extension/icon.png + icons/', 'docs/manual/img/icon.png']))


if __name__ == '__main__':
    main()
