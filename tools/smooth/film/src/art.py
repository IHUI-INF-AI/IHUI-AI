# Pictures used inside the interface: a record cover, a face and a notes icon. All drawn here.
import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont
from scipy.ndimage import gaussian_filter as G


def mix(a, b, t):
    return a + (b - a) * t[..., None]


def ss(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


n = 640
y, x = np.mgrid[0:n, 0:n] / n
c = lambda h: np.array([int(h[i : i + 2], 16) for i in (1, 3, 5)]) / 255.0
rng = np.random.default_rng(4)
# cover: northern lights over a lake
sky = mix(np.ones((n, n, 3)) * c('#0b1033'), np.ones((n, n, 3)) * c('#2b2a72'), ss(0.0, 0.62, y))


def curtain(cx, amp, ph, col, top, bot, w):
    p = cx + amp * np.sin(y * 5 + ph) + 0.05 * np.sin(y * 13 + ph * 2)
    d = x - p
    side = np.where(d > 0, np.exp(-(d / w)), np.exp(-((d / (w * 0.18)) ** 2)))
    v = ss(top, top + 0.25, y) * (1 - ss(bot - 0.05, bot, y))
    r = 0.75 + 0.25 * np.sin(x * 90 + 6 * np.sin(y * 3))
    return (side * v * r)[..., None] * c(col)


im = (
    sky
    + 1.15 * curtain(0.22, 0.08, 0.4, '#3dffc0', 0.02, 0.62, 0.20)
    + 0.95 * curtain(0.52, 0.10, 2.1, '#5ad1ff', 0.0, 0.60, 0.17)
    + 1.0 * curtain(0.76, 0.06, 3.7, '#c07bff', 0.04, 0.62, 0.22)
)
stars = np.zeros((n, n))
for _ in range(120):
    stars[int(rng.random() * n * 0.5), int(rng.random() * n)] = rng.random()
im += G(stars, 1.0)[..., None] * 4
hz = int(n * 0.64)
refl = G(im[max(0, 2 * hz - n) : hz][::-1], (7, 2, 0)) * 0.62
im[hz : hz + refl.shape[0]] = refl[: n - hz]


def ridge(b, a, s):
    r = np.cumsum(rng.normal(size=n))
    r = G(r - np.linspace(r[0], r[-1], n), s)
    return b - a * (r - r.min()) / (np.ptp(r))


for b, a, s, col in [(0.655, 0.13, 16, '#161c4a'), (0.665, 0.07, 9, '#0a0e28')]:
    r = ridge(b, a, s)
    m = ((y > r) & (y < 0.648))[..., None]
    im = np.where(m, c(col), im)
Image.fromarray((np.clip(im, 0, 1) ** 0.92 * 255).astype('u1')).save('film/art/cover.png')
# face: a plain portrait-free monogram
im = mix(np.ones((n, n, 3)) * c('#ffb27a'), np.ones((n, n, 3)) * c('#ff4f8b'), ss(0, 1, (x + y) / 2))
im += 0.18 * np.exp(-(((x - 0.3) ** 2 + (y - 0.22) ** 2) / 0.06))[..., None]
i = Image.fromarray((np.clip(im, 0, 1) * 255).astype('u1'))
d = ImageDraw.Draw(i)
f = ImageFont.truetype('C:/Windows/Fonts/SegUIVar.ttf', 330)
f.set_variation_by_axes([600, 36])
d.text((n / 2, n / 2 + 4), 'O', font=f, fill='white', anchor='mm')
i.save('film/art/face.png')
# notes icon
k = 4
N = 256 * k
i = Image.new('RGBA', (N, N))
d = ImageDraw.Draw(i)
g = np.zeros((N, N, 4))
yy = np.mgrid[0:N, 0:N][0] / N
g[..., :3] = mix(np.ones((N, N, 3)) * c('#ffd86b'), np.ones((N, N, 3)) * c('#ff9f3d'), yy)
g[..., 3] = 1
m = Image.new('L', (N, N))
ImageDraw.Draw(m).rounded_rectangle((26 * k, 18 * k, 230 * k, 238 * k), 46 * k, fill=255)
i.paste(Image.fromarray((g * 255).astype('u1')), (0, 0), m)
d = ImageDraw.Draw(i)
for q, w in ((86, 112), (124, 112), (162, 70)):
    d.rounded_rectangle((72 * k, (q - 8) * k, (72 + w) * k, (q + 8) * k), 8 * k, fill=(120, 62, 8, 235))
i.resize((256, 256), Image.LANCZOS).save('film/art/notes.png')
Image.open('film/art/cover.png').transpose(Image.FLIP_LEFT_RIGHT).save('film/art/cover2.png')
