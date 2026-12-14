#!/usr/bin/env python3
"""Fabrique toutes les icônes de Glose à partir d'un seul dessin vectoriel.

Le dessin : un G en Fraunces italique (OFL) et, dans sa marge, une bande de codage tricolore,
sur une plaque crème. Ce script produit :
  - design/icone/glose-icone.svg         le dessin de référence, avec le relief « sorti » (1024 px)
  - design/icone/glose-icone-plate.svg   la version plate, pour 16, 32 et 64 px
  - desktop/icons/Glose.icns             l'icône Mac (macOS 11 à 15, et repli sur 26 et suivants)
  - desktop/icons/Glose.ico              l'icône Windows (plaque plus grande, sans les marges propres au Mac)
  - desktop/icons/Glose.icon/            l'icône en calques pour Icon Composer (macOS 26 Tahoe, 27 Golden Gate) :
                                         le système y dessine lui-même le verre, les reflets et les variantes
                                         sombre, transparente et teintée
  - claude-extension/icon.png, docs/manual/img/icon.png

Utilisation (depuis la racine du dépôt) : python3 design/icone/fabriquer.py
Il faut Python 3 avec Pillow, et Node avec Playwright (Chromium) pour passer du SVG aux images.
"""
import json, os, subprocess, sys, tempfile
from PIL import Image

ICI = os.path.dirname(os.path.abspath(__file__))
RACINE = os.path.dirname(os.path.dirname(ICI))
G = json.load(open(os.path.join(ICI, 'glyphe-G-fraunces.json')))

ENCRE, ROUGE, OCRE, BLEU = '#1E1C19', '#C8553D', '#E0A100', '#2F6690'
CREME_HAUT, CREME_BAS, LISERE = '#FCF8F1', '#EFE6D7', '#CDBFAA'


def plaque(x0, y0, s, rayon=0.2237, lissage=0.6):
    """Carré à coins continus, comme le gabarit d'Apple (rayon 22,37 % du côté, lissage 60 %) : la courbure
    s'installe progressivement au lieu de casser net comme un arrondi au compas."""
    import math
    R = s * rayon; p = min((1 + lissage) * R, s / 2)
    alpha, beta = math.radians(45 * lissage), math.radians(90 * (1 - lissage))
    arc = math.sin(beta / 2) * R * math.sqrt(2)
    theta = (math.pi / 2 - beta) / 2
    c = R * math.tan(theta / 2) * math.cos(alpha); d = c * math.tan(alpha)
    b = (p - arc - c - d) / 3; a = 2 * b
    f = lambda *v: ' '.join(f'{x:.2f}' for x in v)
    return (f'M{x0+s-p:.2f},{y0:.2f} c{f(a,0,a+b,0,a+b+c,d)} a{f(R,R)} 0 0 1 {f(arc,arc)} c{f(d,c,d,b+c,d,a+b+c)} '
            f'L{x0+s:.2f},{y0+s-p:.2f} c{f(0,a,0,a+b,-d,a+b+c)} a{f(R,R)} 0 0 1 {f(-arc,arc)} c{f(-c,d,-(b+c),d,-(a+b+c),d)} '
            f'L{x0+p:.2f},{y0+s:.2f} c{f(-a,0,-(a+b),0,-(a+b+c),-d)} a{f(R,R)} 0 0 1 {f(-arc,-arc)} c{f(-d,-c,-d,-(b+c),-d,-(a+b+c))} '
            f'L{x0:.2f},{y0+p:.2f} c{f(0,-a,0,-(a+b),d,-(a+b+c))} a{f(R,R)} 0 0 1 {f(arc,-arc)} c{f(c,-d,b+c,-d,a+b+c,-d)} Z')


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
    gauche = x0 + S / 2 - cx + S * 0.008   # le G pèse à gauche : on rééquilibre d'un cheveu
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


def svg(contenu, defs=''):
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024" width="1024" height="1024">'
            f'<defs>{defs}</defs>{contenu}</svg>\n')


RELIEF = 1.3   # intensité du relief « sorti »


def icone(relief=True, petit=False, boite=(100, 100, 824), ombre_plaque=True, grille=None):
    x0, y0, S = boite
    if grille:   # plaque aussi calée sur les pixels : bords nets
        u = 1024 / grille; x0, y0, S = round(x0 / u) * u, round(y0 / u) * u, round(S / u) * u
    transfo, bande = motifs(x0, y0, S, petit, grille=grille)
    P = plaque(x0, y0, S)
    defs = (f'<linearGradient id="fond" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="{CREME_HAUT}"/>'
            f'<stop offset="1" stop-color="{CREME_BAS}"/></linearGradient>')
    encre = 'url(#encre)' if relief else ENCRE
    # le G est dessiné en unités de police (axe vertical inversé) : le dégradé va donc de bas (1) en haut (0)
    defs += ('<linearGradient id="encre" x1="0" y1="1" x2="0" y2="0">'
             '<stop offset="0" stop-color="#2E2A25"/><stop offset="1" stop-color="#171512"/></linearGradient>')
    m = f'<path d="{G["d"]}" fill="{encre}" transform="{transfo}"/>' + ''.join(f'<path d="{d}" fill="{c}"/>' for d, c in bande)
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
    # relief « sorti » (fini macOS Tahoe) : le G et la bande sont modelés comme des objets bombés posés sur la plaque.
    # - élévation : ombre portée ample et décalée vers le bas (l'objet est soulevé) + ombre de contact serrée ;
    # - modelé : carte de hauteur = alpha flouté ; éclairage diffus venu du haut (bords bas assombris, haut éclairci)
    #   et reflet spéculaire sur les bords hauts, le tout limité à l'intérieur des formes.
    k = RELIEF
    defs += (f'<filter id="sorti" x="-20%" y="-20%" width="140%" height="150%" color-interpolation-filters="sRGB">'
             f'<feGaussianBlur in="SourceAlpha" stdDeviation="{S*0.022:.1f}"/><feOffset dy="{S*0.03*k:.1f}" result="o1"/>'
             f'<feFlood flood-color="#4a3a28" flood-opacity="{min(.42, .26*k):.2f}"/><feComposite in2="o1" operator="in" result="sh1"/>'
             f'<feGaussianBlur in="SourceAlpha" stdDeviation="{S*0.004:.1f}"/><feOffset dy="{S*0.006*k:.1f}" result="o2"/>'
             '<feFlood flood-color="#2a1e10" flood-opacity=".38"/><feComposite in2="o2" operator="in" result="sh2"/>'
             f'<feGaussianBlur in="SourceAlpha" stdDeviation="{S*0.009:.1f}" result="h"/>'
             f'<feDiffuseLighting in="h" surfaceScale="{S*0.006*k:.2f}" diffuseConstant="1.25" lighting-color="#fff" result="dif">'
             '<feDistantLight azimuth="270" elevation="53"/></feDiffuseLighting>'
             '<feBlend in="SourceGraphic" in2="dif" mode="multiply" result="mod"/>'
             '<feComposite in="mod" in2="SourceAlpha" operator="in" result="mod2"/>'
             f'<feSpecularLighting in="h" surfaceScale="{S*0.006*k:.2f}" specularConstant="1.1" specularExponent="40" lighting-color="#fff" result="spe">'
             '<feDistantLight azimuth="270" elevation="34"/></feSpecularLighting>'
             '<feComposite in="spe" in2="SourceAlpha" operator="in" result="spe2"/>'
             f'<feComponentTransfer in="spe2" result="hi"><feFuncA type="linear" slope="{min(.85, .5*k):.2f}"/></feComponentTransfer>'
             '<feMerge><feMergeNode in="sh1"/><feMergeNode in="sh2"/><feMergeNode in="mod2"/><feMergeNode in="hi"/></feMerge></filter>'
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
    """Glose.icon : fond crème en dégradé, un calque pour le G, un groupe pour la bande. Coordonnées pleine page
    (1024 points, sans marge : le système découpe lui-même la forme et ajoute verre, reflets et ombres)."""
    transfo, bande = motifs(0, 0, 1024)
    os.makedirs(os.path.join(dossier, 'Assets'), exist_ok=True)
    open(os.path.join(dossier, 'Assets', 'G.svg'), 'w').write(svg(f'<path d="{G["d"]}" fill="{ENCRE}" transform="{transfo}"/>'))
    open(os.path.join(dossier, 'Assets', 'bande.svg'), 'w').write(svg(''.join(f'<path d="{d}" fill="{c}"/>' for d, c in bande)))
    srgb = lambda h: 'srgb:' + ','.join(f'{int(h[i:i+2], 16)/255:.5f}' for i in (1, 3, 5)) + ',1.00000'
    doc = {
        'fill-specializations': [
            {'value': {'linear-gradient': [srgb(CREME_HAUT), srgb(CREME_BAS)]}},
            {'appearance': 'dark', 'value': {'solid': srgb('#24211E')}},
        ],
        'groups': [
            {'name': 'G', 'layers': [{
                'name': 'G', 'image-name': 'G.svg', 'glass': True, 'hidden': False, 'opacity': 1,
                'fill-specializations': [{'appearance': 'dark', 'value': {'solid': srgb('#F3ECE0')}}]}],
             'shadow': {'kind': 'neutral', 'opacity': 0.5}, 'specular': True, 'lighting': 'individual',
             'translucency': {'enabled': False, 'value': 0.5}},
            {'name': 'bande', 'layers': [{'name': 'bande', 'image-name': 'bande.svg', 'glass': True, 'hidden': False, 'opacity': 1}],
             'shadow': {'kind': 'layer-color', 'opacity': 0.5}, 'specular': True, 'lighting': 'individual',
             'translucency': {'enabled': False, 'value': 0.5}},
        ],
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
    rasteriser(travaux)

    mac = {n: Image.open(t('mac', n)).convert('RGBA') for n in (16, 32, 64, 128, 256, 512, 1024)}
    ecrire_icns(E('desktop/icons/Glose.icns'), mac)
    win = {n: Image.open(t('win', n)).convert('RGBA') for n in (16, 24, 32, 48, 64, 128, 256)}
    win[256].save(E('desktop/icons/Glose.ico'), sizes=[(n, n) for n in win], append_images=[win[n] for n in (16, 24, 32, 48, 64, 128)])
    mac[512].save(E('claude-extension/icon.png'))
    mac[256].save(E('docs/manual/img/icon.png'))
    print('icônes fabriquées :', ', '.join(['Glose.icns', 'Glose.ico', 'Glose.icon', 'claude-extension/icon.png', 'docs/manual/img/icon.png']))


if __name__ == '__main__':
    main()
