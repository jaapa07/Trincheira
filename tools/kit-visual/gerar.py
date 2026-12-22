"""Recorta a prancha conceitual (atlas_conceito.png) e gera src/assets/kit: sprites com
transparência e peças articuladas dos personagens. Uso: pip install numpy scipy pillow; python gerar.py"""
import json, os
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
from scipy import ndimage as nd

HERE = os.path.dirname(os.path.abspath(__file__)); OUT = os.path.join(HERE, '../../src/assets/kit'); os.makedirs(OUT, exist_ok=True)
SRC = Image.open(os.path.join(HERE, 'atlas_conceito.png')).convert('RGB')
A = np.asarray(SRC).astype(np.float32); K = 4  # pixels por unidade lógica
low = (A.max(2) < 62) & (A.max(2) - A.min(2) < 22)
w = nd.gaussian_filter(low.astype(np.float32), 40) + 1e-4
BG = np.stack([nd.gaussian_filter(np.where(low, A[..., c], 0), 40) / w for c in range(3)], 2)
D = np.abs(A - BG).max(2)

def img(rgb, a): return Image.fromarray(np.dstack([np.clip(rgb, 0, 255), np.clip(a, 0, 1) * 255]).astype(np.uint8), 'RGBA')
def cut(box, poly=None, holes=0, tol=13):
    """Tira o fundo ligado à borda (e buracos internos maiores que `holes`)."""
    x0, y0, x1, y1 = box; d = np.pad(D[y0:y1, x0:x1], 1); bg = d < tol
    l, _ = nd.label(bg); a = l != l[0, 0]
    if holes:
        for i, s in enumerate(nd.find_objects(l), 1):
            if i != l[0, 0]:
                m = l[s] == i
                if m.sum() > holes: a[l == i] = False
    a = nd.gaussian_filter(nd.binary_opening(a, iterations=1).astype(np.float32), 0.7)[1:-1, 1:-1]
    if poly:
        m = Image.new('L', ((x1 - x0) * 4, (y1 - y0) * 4)); ImageDraw.Draw(m).polygon([((x - x0) * 4, (y - y0) * 4) for x, y in poly], fill=255)
        a = a * np.asarray(m.resize((x1 - x0, y1 - y0), Image.LANCZOS)) / 255
    return img(A[y0:y1, x0:x1], a)
def glow(box, gain=1.25):
    """Luz: separa a cor do fundo escuro em cor + transparência."""
    x0, y0, x1, y1 = box; c, b = A[y0:y1, x0:x1], BG[y0:y1, x0:x1]
    a = np.clip(((c - b) / (255 - b)).max(2) * gain - 0.04, 0, 1); k = np.maximum(a, 0.02)[..., None]
    return img((c - (1 - k) * b) / k, a)
def soft(box, gain=70):
    """Fumaça: transparência proporcional ao quanto é mais clara que o fundo."""
    x0, y0, x1, y1 = box; c, b = A[y0:y1, x0:x1], BG[y0:y1, x0:x1]; a = np.clip(((c - b).mean(2) - 10) / gain, 0, 1)
    q = np.minimum(np.minimum(np.arange(x1 - x0), np.arange(x1 - x0)[::-1])[None] / 8, np.minimum(np.arange(y1 - y0), np.arange(y1 - y0)[::-1])[:, None] / 5)
    return img(c, a * np.clip(q, 0, 1))
def green(im):
    """Fica só com a folhagem (descarta madeira e fundo atrás da planta)."""
    h, a = hsv(im); H = h[..., 0] * 360 / 255; m = nd.binary_closing((H > 48) & (H < 150) & (h[..., 1] > 90), iterations=2)
    l, n = nd.label(m); m = l == 1 + np.argmax(nd.sum(m, l, range(1, n + 1))); m = nd.gaussian_filter(nd.binary_fill_holes(nd.binary_dilation(m)).astype(np.float32), 0.7)
    r = np.asarray(im).copy(); r[..., 3] = np.minimum(a, m * 255); return tight(Image.fromarray(r, 'RGBA'))
def hsv(im):
    a = np.asarray(im).astype(np.float32); return np.asarray(im.convert('RGB').convert('HSV')).astype(np.float32), a[..., 3]
def recolor(im, rules):
    """rules: (matiz_min, matiz_max, sat_min, val_min, nova_matiz|None, mult_sat, mult_val), matiz em graus."""
    h, a = hsv(im); H = h[..., 0] * 360 / 255; o = h.copy()
    for lo, hi, sm, vm, nh, ks, kv in rules:
        m = ((H >= lo) & (H <= hi) if lo <= hi else (H >= lo) | (H <= hi)) & (h[..., 1] >= sm * 255) & (h[..., 2] >= vm * 255)
        if nh is not None: o[..., 0][m] = nh * 255 / 360
        o[..., 1][m] = np.clip(h[..., 1][m] * ks, 0, 255); o[..., 2][m] = np.clip(h[..., 2][m] * kv, 0, 255)
    r = Image.fromarray(o.astype(np.uint8), 'HSV').convert('RGB'); r.putalpha(Image.fromarray(a.astype(np.uint8))); return r
def tint(im, col, k):
    a = np.asarray(im).astype(np.float32).copy(); lum = a[..., :3] @ [0.35, 0.5, 0.15]
    a[..., :3] = a[..., :3] * (1 - k) + (lum[..., None] / 150 * np.array(col)) * k; return Image.fromarray(np.clip(a, 0, 255).astype(np.uint8), 'RGBA')
def haze(im, col, k):
    a = np.asarray(im).astype(np.float32).copy(); a[..., :3] = a[..., :3] * (1 - k) + np.array(col) * k; return Image.fromarray(a.astype(np.uint8), 'RGBA')
def shade(im, k):
    a = np.asarray(im).astype(np.float32).copy(); a[..., :3] *= k; return Image.fromarray(np.clip(a, 0, 255).astype(np.uint8), 'RGBA')
def alpha(im, k):
    a = np.asarray(im).astype(np.float32).copy(); a[..., 3] *= k; return Image.fromarray(a.astype(np.uint8), 'RGBA')
def size(im, w, h):
    w, h = max(1, round(w)), max(1, round(h)); up = w > im.width
    r = im.convert('RGBa').resize((w, h), Image.LANCZOS).convert('RGBA')
    if up:
        q = r.getchannel('A'); r = r.convert('RGB').filter(ImageFilter.UnsharpMask(1.4, 90, 2)); r.putalpha(q)
    return r
def tight(im):
    b = im.getchannel('A').point(lambda v: 255 if v > 24 else 0).getbbox(); return im.crop(b) if b else im

# ------------------------------------------------------------------ empacotador
sprites, items = {}, []
def add(im): items.append(im); return len(items) - 1
def sheet(key, fw, fh, frames, px=0, py=0): sprites[key] = dict(w=fw, h=fh, px=px, py=py, f={n: add(i) for n, i in frames.items()})
def frame(fw, fh, px=0, py=0): return Image.new('RGBA', ((fw + 2 * px) * K, (fh + 2 * py) * K))
def put(c, im, x, y, w, h=None, px=0, py=0, rot=0):
    """Cola em unidades lógicas (x,y = canto)."""
    h = h or w * im.height / im.width; i = size(im, w * K, h * K)
    if rot: i = i.rotate(rot, Image.BICUBIC, expand=True)
    ox, oy = (x + px + w / 2) * K - i.width / 2, (y + py + h / 2) * K - i.height / 2
    t = Image.new('RGBA', c.size); t.paste(i, (round(ox), round(oy))); c.alpha_composite(t); return c
def one(key, im, fw, fh, w=None, px=0, py=0, base=True):
    w = w or fw; h = w * im.height / im.width
    sheet(key, fw, fh, {'': put(frame(fw, fh, px, py), im, (fw - w) / 2, fh - h if base else (fh - h) / 2, w, h, px, py)}, px, py)

# ------------------------------------------------------------------ personagens: peças + articulações
def part(poly, a, b, holes=0):
    xs, ys = [p[0] for p in poly], [p[1] for p in poly]; box = (min(xs) - 1, min(ys) - 1, max(xs) + 2, max(ys) + 2)
    return dict(im=cut(box, poly, holes), a=(a[0] - box[0], a[1] - box[1]), b=(b[0] - box[0], b[1] - box[1]))
HERO = dict(u=0.193,
    head=part([(44, 40), (47, 26), (62, 18), (93, 18), (93, 48), (85, 62), (81, 71), (73, 75), (66, 74), (60, 67), (55, 60), (48, 56), (42, 60), (26, 66), (16, 54), (22, 40), (38, 37)], (66, 71), (66, 40)),
    torso=part([(46, 66), (56, 61), (62, 68), (72, 75), (76, 66), (80, 76), (78, 90), (76, 100), (79, 114), (42, 114), (43, 92), (50, 86)], (65, 70), (62, 110)),
    pack=part([(258, 68), (276, 69), (272, 78), (262, 88), (258, 102), (241, 98), (247, 78)], (270, 74), (258, 100)),
    arm1=part([(42, 65), (52, 68), (56, 78), (53, 88), (43, 90), (42, 97), (28, 97), (29, 87), (33, 74)], (44, 73), (35, 95)),
    arm2=part([(28, 90), (42, 90), (43, 102), (47, 114), (45, 122), (36, 126), (26, 122), (26, 102)], (35, 94), (36, 115)),
    leg1=part([(59, 108), (77, 106), (83, 120), (85, 134), (72, 137), (65, 122)], (69, 110), (78, 132)),
    leg2=part([(73, 126), (85, 126), (87, 140), (84, 146), (95, 151), (95, 163), (65, 163), (65, 146), (62, 140), (68, 133)], (78, 132), (75, 160)))
WOMAN = dict(u=0.172,
    head=part([(14, 200), (30, 190), (50, 188), (62, 192), (80, 193), (92, 206), (92, 228), (84, 239), (74, 240), (70, 243), (59, 243), (54, 234), (48, 224), (44, 222), (40, 236), (40, 252), (26, 246), (14, 232)], (64, 241), (64, 215)),
    torso=part([(56, 238), (72, 238), (82, 246), (81, 262), (76, 272), (82, 288), (46, 288), (50, 272), (53, 262), (49, 250), (51, 241)], (64, 241), (64, 283)),
    arm1=part([(44, 241), (54, 239), (56, 252), (50, 266), (46, 273), (34, 273), (38, 256)], (49, 246), (42, 269)),
    arm2=part([(34, 263), (49, 263), (47, 280), (45, 290), (41, 299), (32, 299), (28, 286)], (42, 268), (37, 291)),
    leg1=part([(60, 284), (78, 280), (84, 290), (92, 304), (95, 317), (80, 319), (73, 306), (62, 294)], (71, 284), (87, 314)),
    leg2=part([(77, 307), (96, 305), (97, 328), (103, 338), (113, 345), (113, 357), (86, 357), (87, 344), (83, 331), (77, 326)], (87, 313), (98, 353)))
TROOP = dict(u=0.193,
    head=part([(943, 36), (950, 24), (966, 19), (984, 24), (990, 42), (986, 62), (978, 66), (962, 66), (950, 57), (943, 54)], (966, 63), (966, 35)),
    arm1=part([(933, 62), (946, 55), (956, 62), (957, 80), (946, 82), (945, 97), (931, 97), (929, 84)], (945, 66), (938, 91)),
    arm2=part([(937, 83), (964, 82), (977, 87), (975, 99), (937, 99)], (939, 91), (970, 91)),
    leg1=part([(966, 104), (984, 102), (990, 111), (996, 122), (994, 134), (981, 133), (973, 118)], (976, 106), (988, 128)),
    leg2=part([(980, 118), (997, 116), (996, 140), (1000, 148), (1008, 151), (1008, 163), (976, 163), (979, 146), (973, 138), (976, 126)], (988, 126), (988, 160)))
HEAVY = part([(1439, 38), (1446, 24), (1458, 20), (1474, 27), (1479, 44), (1476, 60), (1466, 68), (1450, 65), (1440, 54)], (1458, 65), (1458, 35))
mp = lambda r, f, only=None: {k: (dict(v, im=f(v['im'])) if isinstance(v, dict) and (only is None or k in only) else v) for k, v in r.items()}
TROOP['torso'] = dict(HERO['torso'], im=recolor(HERO['torso']['im'], [(0, 360, 0, 0, 230, 0.35, 0.62), (330, 25, 0.6, 0.45, 45, 1.2, 1.1)]))

def lift(i, k, g):
    """Clareia os meios-tons para o personagem se destacar do cenário, sem lavar o contorno preto."""
    a = np.asarray(i).astype(np.float32).copy(); v = a[..., :3] / 255; m = np.clip((v.max(2, keepdims=True) - 0.12) * 5, 0, 1)
    a[..., :3] = np.clip(v * (1 - m) + (v ** g * k) * m, 0, 1) * 255; return Image.fromarray(a.astype(np.uint8), 'RGBA')
HERO = mp(HERO, lambda i: lift(i, 1.05, 0.85)); WOMAN = mp(WOMAN, lambda i: lift(i, 1.05, 0.78)); TROOP = mp(TROOP, lambda i: lift(i, 1.12, 0.66)); HEAVY = dict(HEAVY, im=lift(HEAVY['im'], 1.1, 0.75))
RED, SKIN, GREEN = (340, 13, 0.62, 0.3), (8, 38, 0.25, 0.55), (48, 100, 0.3, 0.12)
def paint(p, polys):
    im = p['im'].copy(); big = im.resize((im.width * 4, im.height * 4), Image.LANCZOS); d = ImageDraw.Draw(big)
    for col, pts in polys: d.polygon([(x * 4, y * 4) for x, y in pts], fill=col)
    r = big.resize(im.size, Image.LANCZOS); r.putalpha(im.getchannel('A')); return dict(p, im=r)
def beard(p, col, y0=39):
    """Barba feita com fios, sobre o queixo do herói (coordenadas da peça)."""
    im = p['im'].copy(); a = np.asarray(im).astype(np.float32).copy(); r = np.random.default_rng(3)
    m = Image.new('L', im.size); d = ImageDraw.Draw(m); d.polygon([(46, 34), (50, 45), (57, 48), (66, 49), (68, 52), (62, 60), (52, 57), (44, 48)], fill=255)
    m = nd.gaussian_filter(np.asarray(m).astype(np.float32) / 255, 0.7); n = nd.gaussian_filter(r.random(m.shape), (1.6, 0.5)); n = (n - n.min()) / (n.max() - n.min())
    mouth = Image.new('L', im.size); ImageDraw.Draw(mouth).polygon([(59, 46), (66, 46), (65, 49), (60, 49)], fill=255); m = m * (1 - np.asarray(mouth) / 255 * 0.8)
    a[..., :3] = a[..., :3] * (1 - m[..., None]) + (np.array(col) * (0.55 + n[..., None] * 0.9)) * m[..., None]
    return dict(p, im=Image.fromarray(np.clip(a, 0, 255).astype(np.uint8), 'RGBA'))

onix = mp(HERO, lambda i: recolor(i, [(*SKIN, 20, 1.05, 0.8), (*RED, 214, 0.95, 0.95), (*GREEN, 215, 0.45, 0.85)]))
onix['head'] = beard(paint(onix['head'], [((16, 18, 26, 255), [(48, 31), (69, 31), (69, 38), (62, 40), (58, 35), (54, 39), (50, 37)]), ((120, 190, 255, 255), [(62, 33), (67, 33), (65, 35), (61, 35)])]), (74, 54, 50))
pipa = mp(WOMAN, lambda i: recolor(i, [(8, 34, 0.68, 0.12, 40, 0.8, 1.35), (215, 300, 0.05, 0.05, 105, 2.0, 1.1)]))
gren = mp(TROOP, lambda i: tint(recolor(i, [(25, 62, 0.45, 0.3, 105, 1, 1)]), (118, 142, 70), 0.55))
hunt = mp(TROOP, lambda i: tint(recolor(i, [(25, 62, 0.45, 0.3, 2, 1.15, 1)]), (170, 60, 52), 0.35))
hunt['head'] = HEAVY; hunt['pack'] = dict(HERO['pack'], im=tint(HERO['pack']['im'], (190, 60, 50), 0.8))
cravo = mp(TROOP, lambda i: tint(recolor(i, [(170, 215, 0.35, 0.4, 0, 1, 1)]), (158, 84, 170), 0.62))
cravo2 = dict(cravo, u=0.193, head=beard(dict(HERO['head'], im=recolor(HERO['head']['im'], [(*RED, 290, 0.7, 0.7), (14, 40, 0.3, 0.0, 30, 0.9, 0.95)])), (70, 50, 44)))
host = mp(HERO, lambda i: recolor(i, [(*RED, 38, 0.35, 0.95), (*GREEN, 222, 0.8, 0.95)])); host.pop('pack')
host['head'] = beard(dict(host['head'], im=host['head']['im']), (150, 92, 46))
host['torso'] = dict(host['torso'], im=tint(host['torso']['im'], (206, 172, 122), 0.75))
RIGS = dict(p0=HERO, p1=onix, p2=WOMAN, p3=pipa, soldier=TROOP, grenadier=gren, hunter=hunt, cravo=cravo, cravo2=cravo2, hostage=host)
rigs = {k: {n: (dict(i=add(v['im']), a=v['a'], b=v['b']) if isinstance(v, dict) else v) for n, v in r.items()} for k, r in RIGS.items()}

# ------------------------------------------------------------------ armas: (recorte, punho, alcance do cano, ajuste de cor)
hue = lambda h, s=1, v=1: (lambda i: recolor(i, [(0, 360, 0, 0, h, s, v)]))
G = lambda b, g: (cut(b, holes=12), (g[0] - b[0], g[1] - b[1]), b[2] - g[0])
launcher, smg = ((913, 380, 1053, 434), (962, 414)), ((147, 440, 254, 494), (166, 470))
GUNS = {'pistol': ((19, 449, 79, 491), (33, 474), 5.4), 'M': ((636, 376, 756, 436), (652, 408), 11), 'E': ((17, 376, 133, 437), (36, 408), 10), 'F': ((770, 376, 894, 436), (787, 408), 11),
    'R': (*launcher, 9.5), 'S': ((531, 376, 623, 436), (545, 408), 10), 'L': ((148, 376, 266, 437), (165, 408), 11.4), 'FM': ((769, 438, 878, 490), (786, 470), 11.4),
    'RS': (*launcher, 9.8, lambda i: tint(i, (150, 100, 230), 0.6)), 'EL': ((280, 376, 387, 436), (294, 408), 11, lambda i: tint(i, (110, 225, 205), 0.55)),
    'EF': ((770, 376, 894, 436), (787, 408), 11, lambda i: tint(i, (230, 80, 40), 0.65)), 'LM': ((403, 376, 516, 436), (420, 408), 12), 'FR': (*launcher, 9.8, lambda i: tint(i, (215, 60, 45), 0.65))}
held, big = {}, {}
for n, g in GUNS.items():
    im, (gx, gy), l = G(g[0], g[1]); im = g[3](im) if len(g) > 3 else im; s = g[2] / l
    held[n] = put(frame(24, 14, 6, 4), im, 10 - gx * s, 7.4 - gy * s, im.width * s, None, 6, 4)
    if n in ('pistol', 'M', 'E', 'F', 'R', 'S', 'L'):
        t = tight(im); k = min(66 / t.width, 36 / t.height); big[n] = put(frame(96, 56), t, 48 - t.width * k / 2, 28 - t.height * k / 2, t.width * k)
sheet('guns', 24, 14, held, 6, 4); sheet('gunBig', 96, 56, big)
im, (gx, gy), l = G(*smg); rigs['gun'] = dict(i=add(im), a=(gx, gy), b=(im.width, gy)); rigs['glove'] = dict(i=add(cut((26, 105, 47, 125))), a=(10, 9), b=(20, 9))

# ------------------------------------------------------------------ objetos
one('shack', cut((8, 550, 376, 756), holes=60), 90, 50, 90, 2, 2)
one('wreck', cut((888, 698, 1134, 786)), 100, 36, 100, 2, 2)
one('rock', cut((795, 624, 895, 690)), 32, 24, 32, 1, 2)
den = cut((1138, 654, 1327, 786), [(1138, 786), (1139, 702), (1158, 676), (1180, 662), (1200, 654), (1222, 660), (1250, 690), (1290, 706), (1326, 730), (1327, 786)])
def f_den(im): return put(frame(44, 30, 4, 4), im, -1, -2, 46, 32, 4, 4)
sheet('den', 44, 30, {'ok': f_den(den), 'hit': f_den(tint(shade(den, 0.75), (190, 80, 50), 0.4))}, 4, 4)
# torre: guarita da prancha + pernas repetidas até o chão
tw = frame(28, 80, 3, 3); top, leg = cut((267, 551, 347, 606), holes=20), cut((280, 604, 342, 634), holes=20)
for y in range(22, 80, 10): put(tw, leg, 2.4, y, 23.2, 11, 3, 3)
put(tw, top, -1.4, 0, 31, 25, 3, 3); sheet('tower', 28, 80, {'': tw}, 3, 3)
br = cut((179, 704, 228, 758)); f_bar = lambda i: put(frame(12, 16, 2, 2), i, -0.8, -0.4, 13.6, 16.4, 2, 2)
sheet('barrel', 12, 16, {'red': f_bar(tint(br, (225, 62, 48), 0.8)), 'blue': f_bar(tint(br, (70, 150, 235), 0.85)), 'green': f_bar(tint(br, (110, 200, 70), 0.85))}, 2, 2)
one('crateBox', cut((827, 741, 877, 785)), 14, 14, 14.6, 1, 1)
c1, c2 = cut((708, 290, 813, 360), holes=30), cut((936, 282, 1053, 362), holes=30)
def f_crab(im, w=26, dy=0): h = w * im.height / im.width; return put(frame(24, 16, 4, 6), im, 12 - w / 2, 16.4 - h + dy, w, h - dy, 4, 6)
c1, c2 = c1.transpose(Image.FLIP_LEFT_RIGHT) if False else c1, c2
sheet('crab', 24, 16, {'w0': f_crab(c1), 'w1': f_crab(c1, 25, 1), 'spit': f_crab(c2, 27), 'dead': f_crab(shade(c1, 0.5))}, 4, 6)
# o colosso assume o lugar da cabine da draga
rb = cut((1194, 166, 1528, 424), [(1194, 166), (1500, 166), (1528, 260), (1528, 395), (1475, 424), (1380, 424), (1375, 395), (1330, 395), (1330, 424), (1204, 424), (1194, 390)], holes=40, tol=27)
# o robô é quase tão escuro quanto o fundo: fecha os vãos da silhueta para não ficar esburacado
q = np.pad(np.asarray(rb)[..., 3] > 120, 12); l, n = nd.label(q); q = np.isin(l, 1 + np.flatnonzero(nd.sum(q, l, range(1, n + 1)) > 150))
disk = np.hypot(*np.mgrid[-8:9, -8:9]) <= 8; q = nd.binary_fill_holes(nd.binary_closing(q, disk))[12:-12, 12:-12]
rb = img(A[166:424, 1194:1528], nd.gaussian_filter(q.astype(np.float32), 0.8)); rb2 = np.asarray(rb).astype(np.float32).copy()
hot = (rb2[..., 0] > 200) & (rb2[..., 1] > 110); hot = nd.gaussian_filter(nd.binary_dilation(hot, iterations=2).astype(np.float32), 1)[..., None]
off = rb2.copy(); off[..., :3] = rb2[..., :3] * (1 - hot * 0.75)
f_rb = lambda i: put(frame(46, 40, 14, 12), i, -9, -9.6, 64, None, 14, 12)
sheet('cabin', 46, 40, {'open': f_rb(rb), 'blink': f_rb(Image.fromarray(off.astype(np.uint8), 'RGBA'))}, 14, 12)

# itens
it = {'coin': (1234, 443, 1289, 496), 'medal': (1405, 443, 1443, 496), 'crown': (1460, 445, 1511, 495), 'vest': (1075, 441, 1123, 497)}
def fit(im, w, h, fw, fh, px=0, py=0): im = tight(im); k = min(w / im.width, h / im.height); return put(frame(fw, fh, px, py), im, (fw - im.width * k) / 2, (fh - im.height * k) / 2, im.width * k, None, px, py)
sheet('items', 12, 12, {n: fit(cut(b, tol=30), 13, 13, 12, 12, 2, 2) for n, b in it.items()}, 2, 2)
sheet('grenade', 5, 5, {'': fit(cut((908, 441, 956, 496)), 7.5, 8, 5, 5, 3, 3)}, 3, 3)

# ------------------------------------------------------------------ efeitos
ex, cloud, puff = glow((606, 484, 722, 576), 1.5), soft((731, 493, 868, 573)), soft((872, 508, 976, 574))
e_ = np.asarray(ex).astype(np.float32).copy(); e_[..., 3] *= np.clip(np.minimum(np.arange(116), np.arange(116)[::-1]) / 10, 0, 1)[None]; ex = Image.fromarray(e_.astype(np.uint8), 'RGBA')
P = 12; bo = {}
for i in range(12):
    c = frame(48, 48, P, P)
    if i >= 4:
        q = (i - 4) / 7; w = 40 + q * 18; put(c, alpha(shade(cloud, 0.62 + q * 0.3), 1 - q ** 1.6), 24 - w / 2, 22 - w * 0.29 - q * 6, w, None, P, P)
    if i < 9:
        t = min(1, (i + 1) / 4); w = 22 + 48 * t ** 0.6 + max(0, i - 3) * 1.5; f = 1 if i < 5 else 1 - (i - 4) / 5
        put(c, alpha(ex if i % 2 == 0 else ex.transpose(Image.FLIP_LEFT_RIGHT), f), 24 - w / 2, 24 - w * 0.36, w, None, P, P)
    bo['b%d' % i] = c
sheet('boom', 48, 48, bo, P, P)
sheet('smoke', 14, 14, {'s%d' % i: put(frame(14, 14, 3, 3), alpha(shade(puff, 0.8), 0.85 - i * 0.2), 2.5 - i * 1.4, 4 - i * 1.2, 9 + i * 2.8, None, 3, 3) for i in range(4)}, 3, 3)
sheet('dust', 12, 8, {'u%d' % i: put(frame(12, 8, 3, 3), alpha(puff, 0.9 - i * 0.22), 2.5 - i * 1.2, 3 - i, 7 + i * 2.4, None, 3, 3) for i in range(4)}, 3, 3)
fl = glow((79, 450, 131, 488), 1.6); st = glow((418, 497, 466, 546), 1.6)
sheet('muzzle', 16, 10, {'m0': put(frame(16, 10, 3, 3), fl, 0, 0, 17, 10, 3, 3), 'm1': put(put(frame(16, 10, 3, 3), fl, 0, 1, 13, 8, 3, 3), st, -1, 0, 10, 10, 3, 3)}, 3, 3)
sk = glow((980, 508, 1074, 574), 1.7); sheet('spark', 8, 8, {'k0': put(frame(8, 8, 5, 5), st, -2, -2, 12, 12, 5, 5), 'k1': put(frame(8, 8, 5, 5), sk, -4, -2, 16, 12, 5, 5)}, 5, 5)
one('bullet', glow((20, 510, 82, 534), 1.6), 6, 2, 11, 4, 3, False)
one('ebullet', glow((370, 452, 446, 484), 1.6), 5, 5, 12, 5, 3, False)
one('laser', glow((158, 508, 245, 536), 1.6), 14, 2, 17, 3, 3, False)
one('shard', glow((468, 450, 542, 482), 1.6), 3, 3, 9, 4, 3, False)
one('rocket', cut((1072, 382, 1183, 428)), 10, 4, 15, 4, 3, False)
one('shell', st, 6, 6, 9, 3, 3, False)

# ------------------------------------------------------------------ cenário em camadas (repetem na horizontal)
TREE = cut((371, 566, 562, 757), [(371, 640), (380, 600), (415, 566), (490, 566), (512, 596), (536, 604), (545, 632), (556, 640), (556, 668), (500, 672), (486, 690), (486, 735), (500, 757), (385, 757), (430, 712), (438, 676), (376, 662)], holes=40)
PALM = cut((660, 584, 784, 757), [(660, 584), (784, 584), (784, 690), (728, 690), (728, 757), (690, 757), (700, 690), (660, 690)], holes=30)
PALM2 = cut((590, 614, 662, 757), [(590, 614), (656, 614), (657, 654), (640, 660), (630, 700), (628, 748), (612, 748), (614, 690), (610, 662), (590, 662)], holes=30)
BUSH, BUSH2, ROCKS = green(cut((568, 703, 640, 756))), green(cut((26, 704, 106, 754))), cut((486, 734, 538, 758), [(488, 757), (492, 742), (506, 735), (524, 738), (537, 757)])
def layer(w, h): return Image.new('RGBA', (w * K, h * K))
def tput(c, im, x, base, h, flip=False):
    i = size(im, h * K * im.width / im.height, h * K); i = i.transpose(Image.FLIP_LEFT_RIGHT) if flip else i
    for o in (-c.width, 0, c.width):
        X = round(x * K - i.width / 2 + o)
        if X < c.width and X + i.width > 0: t = Image.new('RGBA', c.size); t.paste(i, (X, round(base * K - i.height))); c.alpha_composite(t)
r = np.random.default_rng(12)
mid = layer(512, 128)
for x, im, h in [(40, TREE, 78), (112, PALM, 66), (150, PALM2, 46), (205, PALM, 74), (270, TREE, 70), (335, PALM2, 52), (372, PALM, 60), (440, TREE, 82), (497, PALM2, 44)]: tput(mid, im, x, 118, h, r.random() < .5)
for x in range(0, 512, 23): tput(mid, [BUSH, BUSH2, BUSH, ROCKS][int(r.integers(0, 4))], x + r.random() * 12, 119.5, 9 + r.random() * 7, r.random() < .5)
mid2 = layer(512, 128)
for x in range(0, 512, 32): tput(mid2, [TREE, PALM, PALM2, PALM][int(r.integers(0, 4))], x + r.random() * 14, 106, 34 + r.random() * 22, r.random() < .5)
for x in range(0, 512, 15): tput(mid2, BUSH2, x + r.random() * 8, 107, 9 + r.random() * 6, r.random() < .5)
mid2 = haze(shade(mid2, 0.8), (96, 158, 196), 0.42)
reeds = layer(256, 32)
for x in range(0, 256, 17): tput(reeds, [BUSH, BUSH2][int(r.integers(0, 2))], x + r.random() * 9, 34, 13 + r.random() * 12, r.random() < .5)
reeds = haze(shade(reeds, 0.3), (10, 26, 30), 0.45)
# solo: mureta de pedra com relva em cima, terra escura embaixo
gr = layer(256, 32); a = np.zeros((128, 1024, 4), np.uint8); a[...] = (44, 34, 38, 255); gr = Image.fromarray(a, 'RGBA')
rockw = cut((892, 730, 1132, 784), tol=4); blk = cut((892, 703, 1132, 784), tol=6)
for row, (y, k) in enumerate([(17, 0.45), (0, 0.0)]):
    for i in range(-1, 5):
        im = rockw if row == 0 else blk; q = size(im, 214 * 1.02, (17 if row == 0 else 21) * K); q = q.transpose(Image.FLIP_LEFT_RIGHT) if (i + row) % 2 else q
        for o in (0, 1024): gr.alpha_composite(shade(q, 1 - k), (max(0, x), y * K), (max(0, -x), 0)) if -q.width < (x := round(i * 204.8 + row * 90) + o - 0) < 1024 else None
g = np.asarray(gr).astype(np.float32).copy(); g[..., :3] *= np.linspace(1.05, 0.5, 128)[:, None, None]; g[..., 3] = 255; gr = Image.fromarray(np.clip(g, 0, 255).astype(np.uint8), 'RGBA')
mid = tint(shade(mid, 0.86), (112, 128, 118), 0.2)
LAY = dict(mid=mid, mid2=mid2, reeds=reeds, ground=gr)
pano = SRC.crop((14, 797, 1157, 1001)); pano = pano.resize((2048, 414), Image.LANCZOS).filter(ImageFilter.UnsharpMask(1.6, 80, 2)); 
pano = Image.fromarray((np.asarray(pano).astype(np.float32) * 0.84 + np.array([150, 196, 222]) * 0.16).astype(np.uint8)); pano.save(OUT + '/panorama.webp', quality=88, method=6)
for n, i in LAY.items(): i.save(f'{OUT}/{n}.webp', quality=86, method=6)
# HUD
one('hudFrame', cut((1178, 795, 1267, 877), [(1178, 795), (1267, 795), (1267, 877), (1178, 877)]), 26, 24, 26)
fr = sprites['hudFrame']['f']['']; f = np.asarray(items[fr]).copy(); yy, xx = np.mgrid[0:f.shape[0], 0:f.shape[1]]; f[(abs(xx - 52) < 39) & (abs(yy - 48) < 35)] = (26, 30, 48, 235); f[:9, 22:86] = 0; f[7:12, 14:92] = (44, 50, 66, 255); items[fr] = Image.fromarray(f, 'RGBA')
one('hudBar', cut((1272, 806, 1506, 836)), 122, 13, 122)

# empacota em prateleiras
order = sorted(range(len(items)), key=lambda i: -items[i].height); W = 2048; x = y = sh = 0; pos = {}
for i in order:
    im = items[i]
    if x + im.width + 2 > W: x, y, sh = 0, y + sh + 2, 0
    pos[i] = (x, y, im.width, im.height); x += im.width + 2; sh = max(sh, im.height)
at = Image.new('RGBA', (W, y + sh))
for i, p in pos.items(): at.paste(items[i], p[:2])
at.save(OUT + '/atlas.webp', quality=90, method=6)
for s in sprites.values(): s['f'] = {n: pos[i] for n, i in s['f'].items()}
for r_ in rigs.values():
    for v in ([r_] if 'i' in r_ else [v for v in r_.values() if isinstance(v, dict)]): v['r'] = pos[v.pop('i')]
json.dump(dict(sprites=sprites, rigs=rigs), open(OUT + '/kit.json', 'w'), separators=(',', ':'))
print('atlas', at.size, {f: os.path.getsize(OUT + '/' + f) // 1024 for f in os.listdir(OUT)})
