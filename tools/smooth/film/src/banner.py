# A short loop without sound for the top of a page: banner.py out.mp4 [sub]
import sys, subprocess

sys.path.insert(0, 'film/src')
import film
from film import *
import ctypes

ctypes.windll.kernel32.SetPriorityClass(ctypes.windll.kernel32.GetCurrentProcess(), 0x4000)
STEP = 2.5
L = 3 * STEP
H0 = 270  # the picture is cut to 1920 x 540 around the middle
NM = ['violet', 'coral', 'mint']
for n in NM:
    k = 'banner-' + n
    J[k] = json.load(open(LAY + k + '/layers.json', encoding='utf8'))
    TH[k] = dict(J[k]['palette'], name=k)
    TH[k]['top'][3], TH[k]['bottom'][3] = 0.50, 0.62


def lv(t, i):
    p = 2 * math.pi * t / L
    return clamp(0.50 + 0.26 * math.sin(p * (9 + 2 * i) + i * 1.9) + 0.20 * math.sin(p * (17 - 3 * i) + i))


film.level = lv
ST_ = []
pw_, ph_ = Track(200), Track(46)
for q in range(4):
    a = q * L
    ST_ += [
        (a, 'pill-music'),
        (a + STEP, 'pill-toast'),
        (a + 2 * STEP, (lambda a: lambda t: 'pill-volume:0.%d' % (30 + 3 * round(smooth(clamp((t - a - 2 * STEP - 0.35) / 1.3)) * 14)))(a)),
    ]
    pw_.to(a, 200).to(a + STEP, 395).to(a + 2 * STEP, 238)
    ph_.to(a, 46).to(a + STEP, 62).to(a + 2 * STEP, 46)
B_ = Bar(pw_, ph_, ST_)
Z = 1.46


def draw(s, t, k):
    th = TH['banner-' + NM[k]]
    u = t % STEP
    c = Cam(960, CY - 88 / Z, Z * (1 + 0.012 * pulse(u, 0.02, 0.02, 0.2)))
    m = c.m
    acc = tuple(th['accent'][:3])
    w = [3.4, 9.4, 14.0][k] + 0.9 * math.sin(2 * math.pi * t / L + k)
    s.wall(
        m,
        (-2000, -1500, 6000, 4500),
        ['violet', 'coral', 'mint'][k],
        w,
        dim=0.80,
        org=[(-160, 560, 1300, 0), (-160, 390, 1300, 0), (-160, 420, 1300, 0)][k],
        rip=[(960, CY, 1300 * u, 0.8 * math.exp(-u * 2.2))] if u < 1.4 else [],
        ripc=acc,
    )
    s.light(m, 960, CY, 300, acc, 0.26 + 0.35 * pulse(u, 0.02, 0.02, 0.3), 1.8)
    s.frost(20 * c.z)
    sw = lerp(100, 1900, clamp(u / 1.3))
    B_.glass(s, m, t, th, lens=15, sweep=sw, clear=0.05)
    B_.content(s, m, t, th)
    s.shade(FLAT, 960, 425, 760, 230, 0.42)
    f = font(118, 600)
    w_ = f.getlength('Smooth')
    q = 132.0
    x = 960 - (q + 34 + w_) / 2
    g = 10.0
    a = (q - g) / 2
    y = 430 - q / 2
    for i, (ix, iy) in enumerate(((0, 0), (1, 0), (0, 1), (1, 1))):
        b_ = (x + ix * (a + g), y + iy * (a + g), a, a)
        s.glass(
            FLAT @ around(b_[0] + a / 2, b_[1] + a / 2, S(1 + 0.05 * pulse(u, 0.05 + i * 0.06, 0.05, 0.12))),
            [b_],
            [a * 0.38],
            dict(top=(0, 0, 0, 0), bottom=(0, 0, 0, 0), rim=(1, 1, 1, 0.42)),
            lens=0,
            bez=12,
            shade=0.8,
            fill=(*TILE[i], 1.0),
        )
    s.say(FLAT, 'Smooth', x + q + 34, 430 + 41, 118, WHITE, shadow=0.3)


def both(s, t):
    k = int(t / STEP) % 3
    u = t % STEP
    d = 0.80
    if u < d:
        s.begin(s.A)
        draw(s, t, (k + 2) % 3)
        s.begin(s.B)
        draw(s, t, k)
        v = u / d
        s.wipe(
            s.A,
            s.B,
            s.C,
            960,
            540 + 88,
            2100 * (1 - (1 - v) ** 2.4),
            1.0 * (1 - v) ** 0.7,
            TH['banner-' + NM[k]]['accent'][:3],
            0.8 * (1 - v) ** 1.2,
        )
        return s.C
    s.begin(s.A)
    draw(s, t, k)
    return s.A


def fr(s, n, sub, nv12):
    for i in range(sub):
        s.expose(both(s, L + (n + (i + 0.5) / sub * 0.55) / 60), sub, i == 0)
    return s.develop(n % int(L * 60), bloom=0.40, vig=0.25, nv12=nv12, grain=0.008)


s = Stage(1920, 1080)
tg = ['-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-color_range', 'tv']
sub = int(sys.argv[2]) if len(sys.argv) > 2 else 14
p = subprocess.Popen(
    [
        'ffmpeg',
        '-y',
        '-v',
        'error',
        '-f',
        'rawvideo',
        '-pix_fmt',
        'nv12',
        '-s',
        '1920x1080',
        '-r',
        '60',
        *tg,
        '-i',
        '-',
        '-vf',
        'crop=1920:540:0:270',
        '-c:v',
        'libx264',
        '-preset',
        'slow',
        '-crf',
        '14',
        '-pix_fmt',
        'yuv420p',
        *tg,
        '-movflags',
        '+faststart',
        sys.argv[1],
    ],
    stdin=subprocess.PIPE,
)
for n in range(int(L * 60)):
    p.stdin.write(fr(s, n, sub, True))
p.stdin.close()
sys.exit(p.wait())
