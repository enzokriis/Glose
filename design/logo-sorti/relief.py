import numpy as np
from PIL import Image, ImageFilter
src = Image.open('logo-actuel-1024.png').convert('RGBA'); A = np.asarray(src).astype(np.float32)/255
rgb, al = A[..., :3], A[..., 3]
H, W = al.shape
# fond estimé ligne par ligne (bande sans motif, côté gauche de la plaque)
ys = np.r_[120:250, 740:900]; samp = rgb[ys, 470:560, :].mean(1)          # bandes sans motif
coef = [np.polyfit(ys, samp[:, k], 1) for k in range(3)]
yv = np.arange(H); bg_row = np.stack([np.polyval(c, yv) for c in coef], 1)
bg = np.repeat(bg_row[:, None, :], W, axis=1)
dist = np.sqrt(((rgb - bg) ** 2).sum(-1)) * 255
inside = np.asarray(Image.fromarray(((al > 0.99)*255).astype(np.uint8)).filter(ImageFilter.MinFilter(17))) > 0
M = np.clip((dist - 30) / 40, 0, 1) * inside                 # masque des motifs (G, point, barres)
Image.fromarray((M*255).astype(np.uint8)).save('mask.png')
def blur(a, r): return np.asarray(Image.fromarray((np.clip(a,0,1)*255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(r))).astype(np.float32)/255
def shift(a, dy, dx=0): return np.roll(np.roll(a, dy, 0), dx, 1)
def comp(rgb, layer, color, opacity):
    c = np.array(color, np.float32)/255; a = (layer*opacity)[..., None]; return rgb*(1-a) + c*a
def save(rgb, name):
    out = np.dstack([np.clip(rgb,0,1), al]); Image.fromarray((out*255).astype(np.uint8)).save(name)
s = 1024/1024
# --- CREUSÉ : ombre intérieure en haut, liseré clair en bas, et lèvre claire sous la gravure
inv = 1 - M
ish = M * blur(shift(inv, int(9*s)), 7*s)                    # ombre portée à l'intérieur, depuis le bord haut
ihl = M * blur(shift(inv, -int(4*s)), 3*s)                    # reflet intérieur au bord bas
lip = inv * inside * blur(shift(M, -int(3*s)), 2.5*s) * (1 - blur(M, 1))  # bord du papier, sous la gravure : léger éclat
cr = rgb.copy()
cr = comp(cr, M, (0,0,0), 0.06)                               # fond de gravure un peu plus sombre
cr = comp(cr, ish, (0,0,0), 0.5)
cr = comp(cr, ihl, (255,255,255), 0.22)
cr = comp(cr, inv*inside*blur(shift(M, int(2*s)), 2*s)*(1-M), (90,70,40), 0.18)   # léger ombré du papier au-dessus
cr = comp(cr, lip, (255,255,255), 0.8)
save(cr, 'creuse.png')
# --- SORTI : ombre portée douce sous les motifs, reflet en haut, léger dégradé
drop = inv * inside * blur(shift(M, int(10*s)), 11*s)
cont = inv * inside * blur(shift(M, int(2*s)), 2*s)
top = M * blur(shift(inv, int(5*s)), 3.5*s)                   # reflet sur le bord haut
bot = M * blur(shift(inv, -int(6*s)), 5*s)                    # bord bas un peu plus sombre
yy = np.linspace(0, 1, H)[:, None] * np.ones((1, W))
so = rgb.copy()
so = comp(so, drop, (60,40,20), 0.30)
so = comp(so, cont, (40,30,20), 0.22)
so = comp(so, M*np.clip((0.5-yy)*0.22+0.04,0,0.12), (255,255,255), 1.0)   # dégradé : plus clair en haut
so = comp(so, top, (255,255,255), 0.35)
so = comp(so, bot, (0,0,0), 0.22)
save(so, 'sorti.png')
src.save('actuel.png')
