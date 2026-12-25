"""Original tileable PBR surfaces for the village. Run: python tools/textures.py
Each surface gives albedo, normal and ORM (occlusion, roughness, metalness)."""
import numpy as np
from pathlib import Path
from PIL import Image, ImageDraw, ImageFilter, ImageFont
from scipy.ndimage import gaussian_filter
from scipy.spatial import cKDTree

OUT = Path(__file__).parent.parent / 'game/textures'
OUT.mkdir(parents=True, exist_ok=True)
rng = np.random.default_rng(24)

def noise(n, scale, stretch=(1, 1), seed=0):
    r = np.random.default_rng(seed).standard_normal((n, n))
    r = gaussian_filter(r, (scale * stretch[0], scale * stretch[1]), mode='wrap')
    r -= r.min(); return r / r.max()

def fbm(n, scale, seed=0, stretch=(1, 1)):
    v = sum(noise(n, scale / 2 ** i, stretch, seed + i) * .55 ** i for i in range(4))
    v -= v.min(); return v / v.max()

def smooth(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)

def mix(a, b, t):
    return np.asarray(a) * (1 - t[..., None]) + np.asarray(b) * t[..., None]

def save(name, albedo, height, rough, ao, depth, quality=84):
    dx = (np.roll(height, -1, 1) - np.roll(height, 1, 1)) * depth
    dy = (np.roll(height, -1, 0) - np.roll(height, 1, 0)) * depth
    n = np.dstack([-dx, dy, np.ones_like(dx)]); n /= np.linalg.norm(n, axis=2, keepdims=True)
    img = lambda a: Image.fromarray((np.clip(a, 0, 1) * 255).astype('uint8'))
    img(albedo).save(OUT / f'{name}_albedo.webp', quality=quality)
    img(n * .5 + .5).save(OUT / f'{name}_normal.webp', quality=88)
    img(np.dstack([ao, rough, np.zeros_like(ao)])).save(OUT / f'{name}_orm.webp', quality=82)
    print(name)

def cells(n, rows, cols, jitter, seed):
    """Periodic irregular stones: distance to edge and stone id."""
    r = np.random.default_rng(seed); pts = []
    for y in range(rows):
        for x in range(cols):
            pts.append(((x + .5 * (y % 2) + .5 + r.uniform(-jitter, jitter)) / cols % 1, (y + .5 + r.uniform(-jitter, jitter)) / rows % 1))
    pts = np.array(pts); g = (np.arange(n) + .5) / n; X, Y = np.meshgrid(g, g)
    wob = (fbm(n, 22, seed + 9) - .5) * .02, (fbm(n, 22, seed + 19) - .5) * .02
    # scale so rectangular cells keep square distances
    k = cols / rows; tree = cKDTree(np.c_[pts[:, 0], pts[:, 1] / k], boxsize=[1, 1 / k])
    q = np.c_[((X + wob[0]) % 1).ravel(), ((Y + wob[1]) % 1).ravel() / k]
    q[:, 1] %= 1 / k
    d, i = tree.query(q, k=2)
    return ((d[:, 1] - d[:, 0]) * cols).reshape(n, n), i[:, 0].reshape(n, n), len(pts)

def stones(name, n, rows, cols, base, jitter, seed, wet=False, snow=0):
    e, i, count = cells(n, rows, cols, jitter, seed); r = np.random.default_rng(seed)
    face = smooth(.05, .36, e); chips = fbm(n, 9, seed + 40); grit = fbm(n, 2.2, seed + 50)
    lift = r.uniform(.72, 1, count)[i]; height = face * lift + chips * .16 * face + grit * .05
    tone = r.uniform(.72, 1.2, count)[i][..., None]; hue = r.uniform(-.013, .013, (count, 3))[i]
    stone = np.asarray(base) * tone + hue + (chips[..., None] - .5) * .13 + (grit[..., None] - .5) * .1
    a = mix(np.asarray(base) * .3, stone, face); rough = .86 - .16 * face
    if wet:
        damp = smooth(.42, .68, fbm(n, 60, seed + 70)); rough = rough - damp * .46 - (1 - face) * damp * .1; a = a * (1 - .3 * damp[..., None])
    if snow:
        s = smooth(.5, .82, (1 - face) * .75 + fbm(n, 34, seed + 80) * .62) * snow; a = mix(a, [.77, .83, .93], s); rough = rough * (1 - s) + .9 * s; height = height * (1 - s * .5) + .55 * s
    save(name, a, height, rough, .42 + .58 * smooth(0, .3, e), n / 110)

stones('cobble', 1024, 15, 12, [.36, .355, .39], .2, 3, wet=True, snow=.8)
stones('stone', 512, 7, 5, [.42, .4, .4], .24, 11, snow=.25)

n = 512
f, g = fbm(n, 34, 100), fbm(n, 3, 110)
save('snow', mix([.80, .86, .96], [.95, .97, 1.], f * .6 + g * .4), f * .8 + g * .22, .72 + .2 * g, .86 + .14 * f, 3.2)

f, g, st = fbm(n, 40, 120), fbm(n, 5, 130, (1, 2.4)), fbm(n, 26, 140, (3.4, 1))
crack = 1 - smooth(0, .012, np.abs(fbm(n, 30, 150) - .5)); crack *= smooth(.55, .7, fbm(n, 50, 160))
a = mix([.80, .71, .57], [.93, .87, .76], f * .5 + g * .5); a = mix(a, [.52, .43, .34], smooth(.6, .95, st) * .42); a = mix(a, [.35, .28, .22], crack * .7)
save('plaster', a, g * .7 + f * .4 - crack * .5, .84 + .1 * g, 1 - crack * .5, 3.4)

def wood(name, dark, light, planks, seed):
    n = 512; y, x = np.mgrid[0:n, 0:n] / n
    p = np.floor(x * planks).astype(int) if planks else np.zeros((n, n), int); r = np.random.default_rng(seed)
    grain = fbm(n, 5, seed, (22, .5)); fine = fbm(n, 2, seed + 10, (24, .5))
    if planks:
        for k in range(planks): m = p == k; s = int(r.integers(0, n)); grain[m] = np.roll(grain, s, 0)[m]
    rings = .5 + .5 * np.sin(grain * 38); crack = smooth(.72, .86, fine)
    v = grain * .45 + rings * .25 + fine * .3; a = mix(dark, light, v)
    if planks: a = a * r.uniform(.78, 1.15, planks)[p][..., None]
    a = mix(a, np.asarray(dark) * .4, crack * .7); h = v * .5 - crack * .7; ao = 1 - crack * .5
    if planks:
        e = np.abs((x * planks) % 1 - .5) * 2; gap = smooth(.9, .97, e); a = a * (1 - gap[..., None] * .85); h = h - gap * 1.6; ao = ao * (1 - gap * .6)
    save(name, a, h, .72 + .16 * fine, ao, 3)

wood('timber', [.13, .085, .06], [.33, .22, .15], 0, 200)
wood('plank', [.26, .15, .09], [.54, .34, .2], 5, 230)

# Hand-cut slate shingles
y, x = np.mgrid[0:n, 0:n] / n; rows, cols = 8, 7; r = np.random.default_rng(300)
row = np.floor(y * rows).astype(int); xs = (x * cols + (row % 2) * .5) % cols; col = np.floor(xs).astype(int); fx, fy = xs % 1, (y * rows) % 1
tone = r.uniform(.7, 1.25, (rows, cols))[row, col]; gap = np.maximum(smooth(.93, .985, np.abs(fx - .5) * 2), 0); lip = smooth(.93, 1, fy); c = fbm(n, 8, 310)
save('slate', np.asarray([.2, .215, .27]) * (tone * (.78 + .4 * c) * (1 - .75 * np.maximum(gap, lip)))[..., None], fy * .9 + c * .25 - gap, .66 + .2 * c, 1 - .55 * np.maximum(gap, lip), 4)

# Knitted ribbon and gift wrap, one row per design
S = 256
wrap = Image.new('RGB', (S * 4, S)); d = ImageDraw.Draw(wrap)
for k, (bg, fg) in enumerate([('#7d1524', '#e9c98a'), ('#16423a', '#efe3c8'), ('#efe0c2', '#a32632'), ('#26315c', '#d9b25e')]):
    d.rectangle([k * S, 0, k * S + S, S], fill=bg)
    for a in range(4):
        for b in range(4):
            cx, cy = k * S + a * 64 + 32 + (b % 2) * 32 - 16, b * 64 + 32
            if k == 0: d.line([cx, cy - 12, cx, cy + 12], fill=fg, width=3); d.line([cx - 11, cy - 6, cx + 11, cy + 6], fill=fg, width=3); d.line([cx - 11, cy + 6, cx + 11, cy - 6], fill=fg, width=3)
            elif k == 1: d.polygon([(cx, cy - 16), (cx - 12, cy + 10), (cx + 12, cy + 10)], fill=fg)
            elif k == 3: d.polygon([(cx, cy - 12), (cx + 4, cy - 3), (cx + 12, cy), (cx + 4, cy + 3), (cx, cy + 12), (cx - 4, cy + 3), (cx - 12, cy), (cx - 4, cy - 3)], fill=fg)
        if k == 2: d.rectangle([k * S + a * 64 + 12, 0, k * S + a * 64 + 30, S], fill=fg)
arr = np.asarray(wrap) / 255.; arr = arr * (.88 + .2 * np.tile(fbm(S, 7, 400), (1, 4)))[..., None]
Image.fromarray((np.clip(arr, 0, 1) * 255).astype('uint8')).save(OUT / 'wrap.webp', quality=88)

# What you glimpse through the windows: four lit rooms
C = 512; rooms = Image.new('RGB', (C * 4, C)); r = np.random.default_rng(8)
yy, xx = np.mgrid[0:C, 0:C] / C
for k in range(4):
    lx, ly = [.3, .62, .5, .7][k], [.42, .38, .3, .46][k]
    glow = np.exp(-(((xx - lx) * 1.3) ** 2 + (yy - ly) ** 2) * 5)
    base = mix([.36, .13, .04], [1., .69, .29], glow); base *= (.88 + .12 * np.sin(xx * 60 + k) ** 2)[..., None]
    im = Image.fromarray((np.clip(base, 0, 1) * 255).astype('uint8')); d = ImageDraw.Draw(im); dark, midc = (58, 24, 10), (104, 50, 20)
    for sh in ([250, 372] if k != 2 else [392]):
        d.rectangle([40, sh, 472, sh + 10], fill=dark); x0 = 52
        while x0 < 440:
            w, h = int(r.integers(14, 44)), int(r.integers(26, 76)); t = int(r.integers(0, 3)); col_ = tuple(int(v * r.uniform(.6, 1.5)) for v in midc)
            if t == 0: d.rounded_rectangle([x0, sh - h, x0 + w, sh], 5, fill=col_)
            elif t == 1: d.ellipse([x0, sh - w, x0 + w, sh], fill=col_)
            else: d.rectangle([x0, sh - h, x0 + w // 2, sh], fill=col_)
            x0 += w + int(r.integers(5, 22))
    if k == 2:
        d.polygon([(256, 120), (150, 392), (362, 392)], fill=(44, 40, 14))
        for _ in range(46): t = r.uniform(.1, 1); px, py = 256 + r.uniform(-1, 1) * 98 * t, 126 + 258 * t; d.ellipse([px - 5, py - 5, px + 5, py + 5], fill=(255, 226, 130))
    im = im.filter(ImageFilter.GaussianBlur(3.2)); d = ImageDraw.Draw(im)
    for cx in [int(lx * C)]:
        d.rounded_rectangle([cx - 10, 430, cx + 10, 500], 4, fill=(255, 226, 170)); d.ellipse([cx - 8, 396, cx + 8, 432], fill=(255, 250, 214))
    a = np.asarray(im) / 255.
    curtain = smooth(.27, .2, xx + .05 * np.sin(yy * 5)) + smooth(.73, .8, xx - .05 * np.sin(yy * 5)); fold = .62 + .38 * np.sin(xx * 150)
    a = mix(a, np.asarray([[.62, .13, .07], [.72, .45, .2], [.3, .28, .1], [.6, .2, .12]][k]) , np.clip(curtain, 0, 1) * .85) * (1 - np.clip(curtain, 0, 1) * (1 - fold) * .7)[..., None]
    rooms.paste(Image.fromarray((np.clip(a, 0, 1) * 255).astype('uint8')), (k * C, 0))
rooms.save(OUT / 'rooms.webp', quality=84)

# Painted shop boards
def font(size):
    for name in ['georgiab.ttf', 'DejaVuSerif-Bold.ttf']:
        try: return ImageFont.truetype(name, size)
        except OSError: pass
    return ImageFont.load_default()
signs = Image.new('RGB', (1024, 512)); wear = fbm(512, 6, 500)
for k, (text, bg) in enumerate([('BAKERY', '#5a1f22'), ('TOYS', '#1f4639'), ('CLOCKS', '#22305a'), ('COCOA', '#4d2d1c')]):
    im = Image.new('RGB', (512, 256), bg); d = ImageDraw.Draw(im); d.rounded_rectangle([16, 16, 496, 240], 22, outline='#d8ae62', width=7)
    ft = font(92); b = d.textbbox((0, 0), text, font=ft); d.text((256 - (b[0] + b[2]) / 2, 128 - (b[1] + b[3]) / 2), text, font=ft, fill='#f0d49a')
    a = np.asarray(im) / 255. * (.74 + .4 * wear[:256])[..., None]; signs.paste(Image.fromarray((np.clip(a, 0, 1) * 255).astype('uint8')), (k % 2 * 512, k // 2 * 256))
signs.save(OUT / 'signs.webp', quality=86)
