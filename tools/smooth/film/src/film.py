# Smooth, the film. Times are in seconds; b(n) is the n-th beat of the music (129 to the minute).
import os
from stage import *

ROOT = os.path.dirname(HERE)
LAY = ROOT + '/layers/'
BT = 60 / 129.0
b = lambda n: n * BT
DUR = 29.7
VIO = (0.545, 0.482, 1.0)
WHITE = (0.975, 0.972, 1.0)
J = {k: json.load(open(LAY + k + '/layers.json', encoding='utf8')) for k in ('violet', 'pill', 'coral', 'mint', 'light')}
TH = {k: {**{n: v for n, v in J[k]['palette'].items()}, 'name': k} for k in J}
for k in TH:
    if k != 'light':
        TH[k]['top'][3], TH[k]['bottom'][3] = 0.50, 0.62  # as thin as the glass goes in the settings
    else:
        TH[k]['top'][3], TH[k]['bottom'][3] = 0.60, 0.68
TH['pill'] = TH['violet']
CURVE = None
try:
    CURVE = np.load(ROOT + '/audio/levels.npy')
except Exception:
    pass


def level(t, i):
    if CURVE is None:
        return 0.35 + 0.3 * math.sin(t * 9 + i * 1.7)
    f = clamp(t * 60, 0, len(CURVE) - 1.001)
    k = int(f)
    return float(lerp(CURVE[k, i], CURVE[k + 1, i], f - k))


def layer(s, mv, th, name, x, y, alpha=1.0, rows=None, cell=None, soft=0.0, clip=None, clipr=0.0, sat=1.0, scale=1.0, dy=0.0):
    """A part of the interface as the program drew it; `cell` cuts a piece out of it."""
    v = J[th][name]
    w, h = v['at'][2:]
    f = LAY + th + '/' + v['file']
    c = cell or (0, 0, w, h)
    m = mv if scale == 1 and dy == 0 else mv @ T(0, dy) @ around(x + c[0] + c[2] / 2, y + c[1] + c[3] / 2, S(scale))
    s.pic(
        m,
        f,
        (x + c[0], y + c[1], c[2], c[3]),
        alpha,
        src=(c[0] / w, c[1] / h, c[2] / w, c[3] / h),
        clip=clip or (0, 0, 0, 0),
        clipr=clipr,
        bias=-0.35 + soft,
        sat=sat,
    )


def phrase(s, words, t, t0, t1, y, size=84, col=WHITE, x=960, gap=0.055, shadow=0.34, weight=600, rise=22, anchor='m', each=None, out=0.16):
    """A line said word by word, coming into focus; gone the same way, quicker."""
    if t < t0 - 0.05 or t > t1 + 0.4:
        return
    if shadow > 0:
        s.shade(
            FLAT,
            x if anchor == 'm' else x + 300,
            y - size * 0.32,
            size * 5.2 + 30 * sum(map(len, words)),
            size * 2.5,
            0.50 * ramp(t, t0, t0 + 0.4) * (1 - ramp(t, t1, t1 + out + 0.1)),
        )
    sp = font(size, weight).getlength(' ')
    ws = [s.word(w, size, weight)[1] for w in words]
    tot = sum(ws) + sp * (len(ws) - 1)
    cx = x - tot / 2 if anchor == 'm' else x if anchor == 'l' else x - tot
    for i, (w, l) in enumerate(zip(words, ws)):
        ti = each[i] if each else t0 + i * gap
        u = clamp((t - ti) / 0.42)
        v = clamp((t - t1 - i * 0.012) / out)
        e = 1 - (1 - u) ** 3.4
        if u > 0 and v < 1:
            s.say(
                FLAT,
                w,
                cx,
                y + rise * (1 - e) - 10 * v * v,
                size,
                col,
                alpha=min(1, u * 3.2) * (1 - v) ** 1.4,
                blur=3.6 * (1 - e) + 2.6 * v,
                weight=weight,
                shadow=shadow,
            )
        cx += l + sp


def pointer(s, mv, x, y, k, press=0.0, alpha=1.0):
    f = 'pointer'
    if f not in s.tx:
        q = 16
        P = [(0, 0), (0, 17.2), (4.2, 13.4), (7.0, 19.9), (10.0, 18.6), (7.3, 12.3), (12.6, 12.0)]
        W = 30 * q
        im = Image.new('L', (W, W))
        d = ImageDraw.Draw(im)
        pts = [((a + 4) * q, (c + 4) * q) for a, c in P]
        d.polygon(pts, fill=255)
        im = im.filter(ImageFilter.GaussianBlur(q * 0.75)).point(lambda v: clamp((v - 108) * 9, 0, 255))
        big = im.filter(ImageFilter.MaxFilter(17)).filter(ImageFilter.GaussianBlur(3))
        sh = im.filter(ImageFilter.GaussianBlur(q * 1.5))
        a = np.zeros((W, W, 4), 'f4')
        sh = np.roll(np.asarray(sh) / 255.0, (int(1.6 * q), int(0.5 * q)), (0, 1))
        B = np.asarray(big) / 255.0
        I = np.asarray(im) / 255.0
        a[..., 3] = 1 - (1 - sh * 0.45) * (1 - B)
        c = np.where(a[..., 3:] > 0, (I[..., None] * 1.0 + (1 - I[..., None]) * 0.10 * np.minimum(B[..., None], 1)), 0)
        a[..., :3] = c
        s.load(f, Image.fromarray((np.clip(a, 0, 1) * 255).astype('u1')).resize((W // 2, W // 2), Image.LANCZOS))
    z = k * (1 - 0.14 * press)
    s.pic(mv, f, (x - 4 * z, y - 4 * z, 30 * z, 30 * z), alpha)


# ---- the bar --------------------------------------------------------------------------------
ORDER = ['cpu', 'status', 'pill', 'apps', 'ai']
WID = dict(cpu=135, status=293, apps=388, ai=40)
PCX = 960.0
CY = 1049.0


def layout(pw):
    x = 960 - (sum(WID.values()) + pw + 32) / 2
    r = {}
    for n in ORDER:
        w = pw if n == 'pill' else WID[n]
        h = 46 if n == 'pill' else 40
        r[n] = [x, CY - h / 2, w, h]
        x += w + 8
    return r


ICONS = J['violet']['bar/apps']['sprites']


class Bar:
    """The islands with everything on them. `born`: when they come out, and from where."""

    def __init__(s, pw, ph, states, born=None, at=PCX, wait=1 / 2600.0, most=0.17, hop=(), pull=1.0, up=22):
        s.pw, s.ph, s.states, s.born, s.at, s.hop = pw, ph, states, born, at, hop
        s.wait, s.most, s.pull, s.up = wait, most, pull, up

    def rects(s, t):
        r = layout(s.pw(t))
        h = s.ph(t)
        r['pill'][1] = CY - 23 - (h - 46)
        r['pill'][3] = h
        al = {}
        for n, q in r.items():
            al[n] = 1.0
            if s.born is None:
                continue
            c = q[0] + q[2] / 2
            far = abs(c - s.at)
            u = t - s.born - min(far * s.wait, s.most)
            near = 1 - min(far / 900, 1)
            sp = (23 + 4 * near - 6, 0.62)
            k, _ = spring(*sp, 0, 0, 1, u)
            kx, _ = spring(17, 0.80, 0, 0, 1, u)
            pull = clamp((s.at - c) * 0.86, -460, 460) * s.pull
            z = max(0.02, lerp(0.42, 1, k))
            cx = c + pull * (1 - kx)
            cy = q[1] + q[3] / 2 + s.up * (1 - k)
            r[n] = [cx - q[2] * z / 2, cy - q[3] * z / 2, q[2] * z, q[3] * z]
            al[n] = clamp(u / 0.09)
        return r, al

    def glass(s, S_, mv, t, th, dx=0, K=0.0, only=None, **k):
        r, al = s.rects(t)
        ns = [n for n in ORDER if al[n] > 0.01 and (only is None or n in only)]
        if ns:
            S_.glass(
                mv @ T(dx), [r[n] for n in ns], [min(24, r[n][3] / 2) for n in ns], th, K=K, alpha=min(1.0, max(al[n] for n in ns)), **k
            )

    def content(s, S_, mv, t, th, dx=0, only=None, sat=1.0, dimmed=1.0):
        r, al = s.rects(t)
        name = th['name']
        mv = mv @ T(dx)
        for n in ORDER:
            if only is not None and n not in only:
                continue
            q = r[n]
            a = al[n]
            if s.born is not None:
                c = layout(s.pw(t))[n]
                u = t - s.born - min(abs(c[0] + c[2] / 2 - s.at) * s.wait, s.most)
                a = ramp(u, 0.10, 0.26)
            if a <= 0:
                continue
            if n == 'pill':
                s.pill(S_, mv, t, q, a, name)
                continue
            z = q[2] / WID[n]
            m = mv @ T(q[0], q[1]) @ S(z)
            a *= dimmed
            layer(S_, m, name, 'bar/' + n, 0, 0, a, sat=sat)
            if n == 'apps':
                for i, sp in enumerate(J[name]['bar/apps']['sprites']):
                    x, y, w, h = sp['at']
                    k = 1.0
                    dy = 0
                    if s.born is not None:
                        k, _ = spring(20, 0.42, 0, 0, 1, u - 0.05 - i * 0.022)
                    for t0, j, p in s.hop:
                        if sp['key'] == ICONS[j]['key'] and t > t0:
                            e = (t - t0) / 0.5
                            dy -= (11 * math.sin(math.pi * min(e, 1)) * (1 - e * 0.25) if e < 1 else 0) * p
                            k *= 1 + 0.10 * p * pulse(t, t0 + 0.1, 0.08, 0.12)
                    S_.pic(
                        m @ around(x + w / 2, y + h / 2 + dy, S(max(k, 0))), LAY + name + '/' + sp['file'], (x, y + dy, w, h), a, sat=sat
                    )

    def pill(s, S_, mv, t, q, a, name):
        st = s.states
        for i, (t0, n) in enumerate(st):
            t1 = st[i + 1][0] if i + 1 < len(st) else 1e9
            if t < t0 or t > t1 + 0.12:
                continue
            i_ = 1.0 if i == 0 else ramp(t, t0 + 0.05, t0 + 0.22)
            o = 1 - ramp(t, t1, t1 + 0.09)
            al = i_ * o * a
            z = lerp(0.90, 1, i_) * lerp(1.05, 1, o)
            n = n(t) if callable(n) else n
            kind = 'pill'
            if name != 'violet' and n in J[name]:
                kind = name
            v = J[kind][n]
            w, h = v['at'][2:]
            m = mv @ T(q[0] + q[2] / 2, q[1] + q[3] / 2) @ S(z * (q[3] / s.ph(t)))
            S_.pic(
                m,
                LAY + kind + '/' + v['file'],
                (-w / 2, -h / 2, w, h),
                al,
                clip=(-q[2] / 2 / z, -q[3] / 2 / z, q[2] / z, q[3] / z),
                clipr=q[3] / 2 / z,
                bias=-0.35 + 2.6 * (1 - i_) + 2 * (1 - o),
            )
            if v['wave']:
                x, y, ww, hh = v['wave']['at']
                c = v['wave']['colour']
                step = ww / 5
                bw = 3.2
                for k in range(5):
                    hgt = max(bw, hh * clamp(level(t, k) * 1.12))
                    S_.line(
                        m,
                        (-w / 2 + x + k * step + (step - bw) / 2, -h / 2 + y + (hh - hgt) / 2, bw, hgt),
                        bw / 2,
                        0,
                        (0, 0, 0, 0),
                        fill=(c[0], c[1], c[2], al),
                    )


def goo(p0, p1, u, v):
    return [lerp(p0[0], p1[0], v), lerp(p0[1], p1[1], u), lerp(p0[2], p1[2], v), lerp(p0[3], p1[3], u)]


def slices(s, mv, th, name, x, y, t, t0, cuts, step=0.016, frm='bottom', clip=None, r=28, out=None, cols=()):
    """The rows of a panel, each arriving on its own."""
    v = J[th][name]
    w, h = v['at'][2:]
    n = len(cuts) - 1
    o = 1.0 if out is None else 1 - ramp(t, out, out + 0.08)
    if o <= 0:
        return
    for i in range(n):
        y0, y1 = cuts[i], cuts[i + 1]
        k = (n - 1 - i) if frm == 'bottom' else i
        grid = next((c for c in cols if c[0] == i), None)
        parts = [(0, y0, w, y1 - y0)] if grid is None else [(grid[1] + j * grid[2], y0, grid[2], y1 - y0) for j in range(grid[3])]
        for j, c in enumerate(parts):
            u = t - t0 - 0.05 - k * step - j * 0.020
            if u <= 0:
                continue
            e, _ = spring(*((20, 0.80) if grid is None else (21, 0.50)), 0, 0, 1, u)
            a = ramp(u, 0, 0.13) * o
            layer(
                s,
                mv,
                th,
                name,
                x,
                y,
                a,
                cell=c,
                soft=2.2 * (1 - ramp(u, 0, 0.16)),
                scale=lerp(0.92 if grid is None else 0.35, 1, e),
                dy=(16 if frm == 'bottom' else 10) * (1 - e),
            )


# ============================================================================================
# 1. An ordinary taskbar. The pointer comes down on it, and it gathers up into one drop.
ORG = (0, 300, 1080, 0)
GRAB = b(1.8)
BURST = b(4)
px1 = Track(1370).tween(0, 0.72, PCX, inout)
py1 = Track(560).tween(0, 0.72, 1046, lambda u: smooth(u) ** 1.15)


def old(s, t):
    z = lerp(1.16, 1.86, ramp(t, -0.12, 0.92, lambda u: 1 - (1 - u) ** 3.2)) + 0.12 * ramp(t, 0.2, BURST, lambda u: u**2.5)
    c = Cam(PCX, lerp(1087 - 540 / z, 818, ramp(t, GRAB, BURST)), z, rz=-0.5 * ramp(t, GRAB, BURST, ease_in))
    s.wall(c.m, (-600, -400, 3200, 2000), 'grey', 3.0, dim=0.80, org=ORG)
    s.frost(18)
    u = clamp((t - GRAB - 0.06) / (BURST - GRAB - 0.12))
    e = u**1.9 / (u**1.9 + 1.25 * (1 - u) ** 1.2 + 1e-9) if u < 1 else 1.0
    sq = ramp(t, GRAB - 0.05, GRAB + 0.06) * (1 - ramp(t, GRAB + 0.06, GRAB + 0.3))
    dip = 30 * ramp(t, BURST - 0.16, BURST, lambda q: q * q)
    x0, x1 = (lerp(PCX - 640, PCX - 15, e), lerp(PCX + 640, PCX + 15, e)) if u > 0 else (-400, 2400)
    y0, y1 = lerp(1032, 1040, e) + 3 * sq, lerp(1088, 1070, e)
    box = [x0, y0 + dip, x1 - x0, y1 - y0]
    r = lerp(0, 15, clamp(e * 3))
    heat = ramp(t, BURST - 0.42, BURST, lambda q: q**2)
    th = dict(top=(0.175, 0.18, 0.20, 0.97), bottom=(0.145, 0.15, 0.168, 0.98), rim=(1, 1, 1, 0.12))
    s.light(c.m, PCX, 1055 + dip, 300, VIO, 0.75 * heat)
    s.glass(
        c.m,
        [box],
        [r],
        th,
        lens=0,
        shade=0.7,
        fill=(0.62 + 0.38 * heat, 0.55 + 0.40 * heat, 1.0, heat),
        lamp=(PCX, 1040, 90),
        lampc=tuple(q * 0.5 * ramp(t, GRAB - 0.03, GRAB + 0.05) * (1 - heat) for q in VIO),
    )
    # what sits on it is carried along
    f = lambda x: PCX + (x - PCX) * lerp(1, 0.012, e)
    a = 1 - ramp(e, 0.45, 0.86)
    m = c.m @ T(0, dip)
    zz = lerp(1, 0.45, e)
    for i, sp in enumerate(ICONS):
        if sp['key'].startswith('dot'):
            continue
        j = [q for q in ICONS if not q['key'].startswith('dot')].index(sp)
        x = f(640 + j * 46)
        s.pic(m @ around(x, 1056, S(zz)), LAY + 'violet/' + sp['file'], (x - 13, 1043, 26, 26), a * 0.82, sat=0.0, clip=tuple(box), clipr=r)
    for n, x, w in (('status', 1140, 293), ('memory', 480, 133)):
        k = f(x + w / 2)
        s.pic(
            m @ around(k, 1056, S(zz)),
            LAY + 'violet/' + J['violet']['bar/' + n]['file'],
            (k - w / 2, 1036, w, 40),
            a * 0.62,
            sat=0.0,
            clip=tuple(box),
            clipr=r,
        )
    pr = ramp(t, GRAB - 0.07, GRAB) * (1 - ramp(t, GRAB + 0.5, GRAB + 0.62))
    s.light(
        c.m,
        PCX,
        1056,
        120,
        (1, 1, 1),
        0.55 * pulse(t, GRAB, 0.03, 0.16),
        ring=0.25 + 0.7 * ramp(t, GRAB, GRAB + 0.35, ease_out),
        width=0.05,
    )
    pointer(s, c.m, px1(t) + 2, py1(t) + 6 + dip, 1.3, pr, 1 - ramp(t, BURST - 0.34, BURST - 0.12))
    phrase(s, ['Your', 'taskbar,'], t, -0.16, b(3.45), 462, 112, rise=14)


# ============================================================================================
# 2-5. The islands; the pill up close; the day; Start; the windows.
PILLT = [
    (BURST, 'pill-music'),
    (b(10), lambda t: 'pill-volume:0.%d' % (30 + 3 * round(clamp((t - b(10) - 0.16) / (BT * 1.35)) * 14))),
    (b(12), 'pill-toast'),
    (b(14), 'pill-code'),
    (b(16) + 0.02, 'pill-music'),
    (b(25), lambda t: 'pill-timer:%s' % ('599.9' if t < b(27) else '598.9' if t < b(27) + 1 else '597.9')),
]
pw = Track(200).to(b(10), 238).to(b(12), 395).to(b(14), 146).to(b(16), 200).to(b(25), 175)
ph = Track(46).to(b(12), 62).to(b(14), 46)
MAIN = Bar(
    pw,
    ph,
    PILLT,
    born=BURST,
    hop=[(b(6), 3, 1.0), (b(6) + 0.11, 4, 0.7), (b(6) + 0.22, 6, 0.6), (b(6) + 0.33, 7, 0.5), (b(6) + 0.44, 9, 0.4)],
)
HOME0, HOME1 = b(16), b(19.75)
START0, TYPE0, ENTER = b(20), b(22), b(25)
SW0, GO, FULL = b(28), b(32.45), b(33.65)
HR = [PCX - 228, 222, 456, 796]
HCUT = [0, 78, 201, 263, 308, 360, 407, 453, 505, 545, 612, 654, 694, 737, 796]
SR = [PCX - 320, 1018 - 604.8, 640, 604.8]
QR = [PCX - 400, 1018 - 428, 800, 428]
SCUT = [0, 74, 108, 196, 236, 286, 318, 402, 496, 604.8]
WR = [PCX - 511, 520 - 254, 1022, 508.5]
cx = Track(PCX)
cy = (
    Track(818)
    .to(BURST, 975, (9, 0.8))
    .tween(b(6.85), b(1.35), 1024, dive)
    .to(b(16), 638, (8.5, 0.86))
    .to(START0, 684, (9, 0.9))
    .to(TYPE0 + 0.1, 752, (6, 1))
    .to(ENTER, 1030, (9.5, 0.88))
    .tween(b(27.1), SW0 - b(27.1), 700, ease_in)
    .to(SW0, 480, (9, 0.86))
)
lz = (
    Track(math.log2(1.98))
    .to(BURST, math.log2(1.62), (10, 0.62))
    .tween(b(6.85), b(1.35), 2.0, dive)
    .to(b(16), math.log2(1.17), (8.5, 0.84))
    .to(START0, math.log2(1.30), (9, 0.9))
    .to(TYPE0, math.log2(1.62), (5, 1))
    .to(ENTER, math.log2(3.1), (10, 0.84))
    .tween(b(27.1), SW0 - b(27.1), 1.0, ease_in)
    .to(SW0, math.log2(1.49), (9, 0.86))
)
ry = (
    Track(0)
    .to(b(8), -13, (12, 0.9))
    .to(b(8) + 0.12, -7, (2, 1))
    .to(b(10), 9, (9, 0.8))
    .to(b(12), -6, (9, 0.8))
    .to(b(14), 8, (9, 0.8))
    .to(b(16), 0, (7, 0.9))
    .to(ENTER, -9, (8, 0.9))
    .to(SW0 - 0.2, 0, (9, 1))
    .set(SW0, -24)
    .to(SW0, 0, (7, 0.8))
)
rx = (
    Track(0)
    .set(BURST, 16)
    .to(BURST, 0, (6, 0.7))
    .to(b(8), 7, (8, 0.8))
    .to(b(16), -14, (14, 1))
    .to(b(16) + 0.1, 0, (6, 0.8))
    .to(START0, -9, (16, 1))
    .to(START0 + 0.09, 0, (6.5, 0.8))
    .to(SW0 - 0.2, 0, (9, 1))
    .set(SW0, 14)
    .to(SW0, 0, (7, 0.8))
)
sel = [(SW0 - 1, 1), (b(29), 2), (b(30), 3), (b(31), 4)]


def tile(i):
    r = J['violet']['switcher:4']['windows'][i]['at']
    return r


gx = Track(350 + 161).to(b(29), 680 + 161, FOLLOW).to(b(30), 20 + 161, FOLLOW).to(b(31), 350 + 161, FOLLOW)
gy = Track(20 + 115).to(b(30), 258.25 + 115, FOLLOW)
PUSH = 0.03


def main_cam(t):
    x, y, z = cx(t), cy(t), lz(t)
    k = 0.016 * sum(pulse(t, q, 0.04, 0.16) for q in (BURST + 0.02, b(10), b(12), b(14)))
    if t > GO:
        r = tile(4)
        u = clamp((t - GO) / (FULL - GO))
        e = inout(u) if u < 1 else 1
        zt = math.log2(1920 / r[2])
        X, Y = WR[0] + r[0] + r[2] / 2, WR[1] + r[1] + r[3] / 2
        z0 = z
        z = lerp(z, zt, e)
        g = (2 ** (-z) - 2 ** (-z0)) / (2 ** (-zt) - 2 ** (-z0)) if zt != z0 else e
        x, y = lerp(x, X, g), lerp(y, Y, g)
        z += PUSH * ramp(t, FULL - 0.35, b(36.2))
    return Cam(x, y, 2 ** (z + k), rx(t), ry(t), 0)


STATEC = [(b(8), (0.62, 0.75, 1.0)), (b(10), VIO), (b(12), (1.0, 0.45, 0.5)), (b(14), (0.75, 0.72, 1.0)), (b(16), VIO)]
WINK = {
    1: lambda t: 1 if t < b(30) else 2 if t < b(32) else 3,
    21: lambda t: int(clamp((t - SW0 - 0.25) / (BT / 2.4), 0, 9)),
    41: lambda t: int(clamp((t - SW0) / 0.105, 0, 15)),
    42: lambda t: 0,
    61: lambda t: int(clamp(2 + (t >= b(34)) + (t >= b(34.5)) + (t >= b(35)) + (t >= b(35.5)), 0, 6)),
    62: lambda t: 1 if t < b(30.5) else 2,
}


def shot(i, t):
    return f'{ROOT}/win/{i}_{WINK[i](t)}.png'


def mainpal(t):
    if t < b(20):
        return palette('violet', 'blue', 0.9 * ramp(t, b(15.8), b(17.5)))
    return palette('blue', 'plum', 0.1 + 0.9 * ramp(t, b(27), b(28.6))) if t > b(26) else palette('violet', 'blue', 0.9)


def main(s, t):
    c = main_cam(t)
    m = c.m
    th = TH['violet']
    v = J['violet']
    close = ramp(t, b(7.4), b(8.2)) * (1 - ramp(t, b(16), b(17))) + ramp(t, ENTER, ENTER + 0.4) * (1 - ramp(t, b(27.2), SW0))
    rip = [
        (PCX, CY, 1500 * (t - q), a * math.exp(-(t - q) * 2.4))
        for q, a in ((b(8), 0.7), (b(10), 0.55), (b(12), 0.8), (b(14), 0.55), (b(16), 0.9), (ENTER, 0.8))
        if 0 <= t - q < 1.3
    ][-4:]
    s.wall(
        m,
        (-3000, -2400, 8000, 6000),
        mainpal(t),
        3 + t * 0.55,
        dim=lerp(1.0, 0.66, close) * lerp(1, 0.70, ramp(t, SW0 - 0.2, SW0 + 0.1)),
        rip=rip,
        ripc=VIO,
        org=ORG,
    )
    if t < b(17):  # the pill throws its colour on what is behind
        i = max(0, sum(t >= q for q, _ in STATEC) - 1)
        col = STATEC[i][1]
        old_ = STATEC[max(i - 1, 0)][1]
        w = ramp(t, STATEC[i][0], STATEC[i][0] + 0.2)
        col = tuple(lerp(a, q, w) for a, q in zip(old_, col))
        s.light(m, PCX, CY, 250, col, close * (0.42 + 0.30 * pulse(t, STATEC[i][0], 0.03, 0.25) + 0.12 * level(t, 0)), 1.9)
    if ENTER < t < SW0:
        s.light(
            m,
            PCX,
            CY,
            300,
            VIO,
            (0.34 + 0.25 * pulse(t, ENTER + 0.05, 0.05, 0.3) + 0.16 * pulse(t, b(27), 0.02, 0.2)) * (1 - ramp(t, b(27.3), SW0)),
            1.8,
        )
    s.light(m, PCX, CY, 560, VIO, 0.60 * pulse(t, BURST, 0.01, 0.20))
    s.frost(21 * c.z)
    K = 26 * (1 - ramp(t, BURST + 0.05, BURST + 0.62))
    only = None
    sweep = lerp(-300, 2300, ramp(t, b(5), b(6.4)))
    lamp = (px2(t), py2(t), 70) if t < b(8) else (0, 0, 0)
    barA = 1 - ramp(t, SW0 - 0.25, SW0 - 0.05)
    pill = layout(pw(t))['pill']
    pill = [pill[0], CY - 23 - (ph(t) - 46), pill[2], ph(t)]
    if barA > 0:
        MAIN.glass(s, m, t, th, K=K, sweep=sweep, lens=15, lamp=lamp, lampc=(0.30, 0.28, 0.40), clear=0.12 * close)
        MAIN.content(s, m, t, th, dimmed=barA)
        hot = ramp(t, BURST, BURST + 0.03) * (1 - ramp(t, BURST + 0.03, BURST + 0.30))
        s.light(m, PCX, CY, 150, (1, 0.95, 1), hot * 0.75, 1.5)
    # -- the day
    if HOME0 <= t < HOME1 + 0.4:
        p, _ = spring(15, 0.76, 0, 0, 1, t - HOME0)
        q, _ = spring(19, 0.80, 0, 0, 1, t - HOME0)
        if t > HOME1:
            d, _ = spring(21, 1, 0, 0, 1, t - HOME1)
            p, q = p * (1 - d), q * (1 - d)
        R = goo(pill, HR, p, q)
        a = ramp(t, HOME0, HOME0 + 0.05) * (1 - ramp(t, HOME1 + 0.12, HOME1 + 0.24))
        s.glass(
            m,
            [pill, R],
            [23, lerp(23, 28, clamp(p))],
            th,
            K=34 * (1 - ramp(t, HOME0 + 0.1, HOME0 + 0.42)) if t < HOME1 else 24,
            alpha=a,
            sweep=lerp(PCX - 700, PCX + 1300, ramp(t, HOME0 + 0.15, HOME0 + 1.0)),
            lens=17,
            clear=0.1,
        )
        slices(s, m, 'violet', 'home', HR[0], HR[1], t, HOME0 + 0.06, HCUT, out=HOME1)
        pill_front = True
        MAIN.content(s, m, t, th, only=['pill'])
    # -- Start and the search in it
    if START0 <= t < ENTER + 0.4:
        p, _ = spring(15, 0.76, 0, 0, 1, t - START0)
        q, _ = spring(18, 0.80, 0, 0, 1, t - START0)
        k, _ = spring(16, 0.80, 0, 0, 1, t - TYPE0) if t > TYPE0 else (0, 0)
        org = layout(pw(t))['apps']
        org = [org[0] + 8, CY - 15, 44, 30]
        tgt = [lerp(a, z_, k) for a, z_ in zip(SR, QR)]
        R = goo(org, tgt, p, q)
        a = ramp(t, START0, START0 + 0.05)
        if t > ENTER:
            d, _ = spring(17, 0.86, 0, 0, 1, t - ENTER)
            d2, _ = spring(24, 1, 0, 0, 1, t - ENTER)
            R = goo(tgt, pill, d, d2)
            a *= 1 - ramp(t, ENTER + 0.16, ENTER + 0.30)
        bx = [R] + ([pill] if t > ENTER else [])
        s.glass(
            m,
            bx,
            [lerp(15, 28, clamp(p)) if t < ENTER else lerp(28, 23, clamp(d)), 23][: len(bx)],
            th,
            K=30 if t > ENTER else 0,
            alpha=a,
            lens=17,
            sweep=lerp(PCX - 800, PCX + 1300, ramp(t, START0 + 0.12, START0 + 0.95)),
            clear=0.1,
        )
        if t < TYPE0 + 0.12:
            slices(
                s,
                m,
                'violet',
                'start',
                SR[0],
                SR[1] + 0,
                t,
                START0 + 0.05,
                SCUT,
                step=0.030,
                frm='top',
                out=TYPE0,
                cols=[(2, 18, 100.67, 5), (6, 18, 100.67, 6), (7, 18, 100.67, 2)],
            )
        if t >= TYPE0:
            txt = 'timer 10'
            n = int(clamp((t - TYPE0) / (BT * 3 / 9) + 1, 1, 8))
            o = 1 - ramp(t, ENTER, ENTER + 0.07)
            i_ = ramp(t, TYPE0, TYPE0 + 0.12)
            name = 'search:' + txt[:n]
            ox, oy = PCX - 400, 1018 - lerp(604.8, 428, k)
            v_ = v[name]
            rr = v_['ring']
            ap = ramp(t, TYPE0 + 0.06, TYPE0 + 0.2) * o
            hit = 1 + 0.8 * pulse(t, ENTER - 0.02, 0.05, 0.1)
            s.line(m, (ox + rr[0], oy + rr[1], rr[2], rr[3]), rr[4], 0, (0, 0, 0, 0), fill=(1, 1, 1, 0.105 * ap * hit))
            tn = TYPE0 + (n - 1) * (BT * 3 / 9)
            ch = ramp(t, tn, tn + 0.09) if n <= 2 else 1.0
            if ch < 1 and n > 1:
                layer(s, m, 'violet', 'search:' + txt[: n - 1], ox, oy, i_ * o * (1 - ch), cell=(0, 74, 800, 300))
            layer(s, m, 'violet', name, ox, oy, i_ * o, cell=(0, 0, 800, 74))
            layer(s, m, 'violet', name, ox, oy, i_ * o * ch, cell=(0, 74, 800, v_['at'][3] - 74))
            car = v_['caret']
            cxx = ox + car[0] + s_type(t)
            s.line(
                m,
                (ox + car[0] - lerp(9, 0, ramp(t, tn, tn + 0.07, ease_out)) if n > 1 else ox + car[0], oy + car[1], 1.8, car[3]),
                0.9,
                0,
                (0, 0, 0, 0),
                fill=(*VIO, o * i_),
            )
            s.light(m, ox + car[0], oy + 42, 46, VIO, 0.26 * o * pulse(t, tn, 0.02, 0.09))
        if t > ENTER:
            MAIN.content(s, m, t, th, only=['pill'])
    # -- the windows
    if t > SW0 - 0.02:
        u = t - SW0
        k, _ = spring(16, 0.74, 0, 0, 1, u)
        a = ramp(u, -0.02, 0.08)
        fade = 1 - ramp(t, GO + 0.05, GO + 0.40)
        m2 = m @ around(PCX, 520, S(lerp(0.80, 1, k)))
        s.glass(
            m2,
            [WR],
            [28],
            th,
            alpha=a * max(fade, 0.0),
            lens=17,
            sweep=lerp(PCX - 900, PCX + 1500, ramp(t, SW0 + 0.1, SW0 + 1.1)),
            clear=0.08,
        )
        n = [i for q, i in sel if t >= q][-1]
        g = (gx(t), gy(t))
        st = 1 + 0.05 * pulse(t, sel[-1][0], 0.02, 0.1)
        s.line(m2, (WR[0] + g[0] - 161, WR[1] + g[1] - 115.1, 322, 230.25), 16, 0, (0, 0, 0, 0), fill=(1, 1, 1, 0.115 * a * fade))
        s.line(m2, (WR[0] + g[0] - 161, WR[1] + g[1] - 115.1, 322, 230.25), 16, 2.0, (*VIO, a * fade))
        layer(s, m2, 'violet', 'switcher:%d' % n, WR[0], WR[1], ramp(u, 0.05, 0.2) * fade)
        vs = v['switcher:4']['windows']
        for i, w in enumerate(vs):
            if i != 4 and fade <= 0:
                continue
            x, y, ww, hh = w['at']
            e, _ = spring(17, 0.66, 0, 0, 1, u - 0.03 - 0.035 * (i % 3 + i // 3))
            q = 1.0 if i == 4 else fade
            mm = (
                m2
                @ T(0, 0, lerp(-160, 0, e))
                @ around(WR[0] + x + ww / 2, WR[1] + y + hh / 2, S(lerp(0.72, 1, e) * (1 + 0.012 * (i == n and t < GO))))
            )
            R = (WR[0] + x, WR[1] + y, ww, hh)
            r = 11 * (1 if i != 4 else 1 - ramp(t, GO + 0.2, FULL))
            s.pic(mm, shot(w['id'], t), R, ramp(u, 0.02 + 0.03 * i, 0.14 + 0.03 * i) * q, clip=R, clipr=max(r, 0.01), bias=-0.5)
    if t < b(8):
        pointer(
            s,
            m,
            px2(t),
            py2(t),
            1.5 * (1.17 / c.z) ** 0.4,
            ramp(t, b(7) - 0.06, b(7)) * (1 - ramp(t, b(7) + 0.1, b(7) + 0.2)),
            ramp(t, b(4.7), b(4.9)) * (1 - ramp(t, b(7.6), b(7.9))),
        )
    if b(15) < t < START0 + 0.7:
        pointer(
            s,
            m,
            px3(t),
            py3(t),
            1.0 * (1.17 / c.z) ** 0.55 * 1.25,
            (
                ramp(t, HOME0 - 0.07, HOME0 - 0.01) * (1 - ramp(t, HOME0 + 0.06, HOME0 + 0.16))
                + ramp(t, START0 - 0.08, START0 - 0.02) * (1 - ramp(t, START0 + 0.05, START0 + 0.15))
            ),
            ramp(t, b(15), b(15.3)) * (1 - ramp(t, START0 + 0.35, START0 + 0.55)),
        )
    phrase(s, ['but', 'Smooth.'], t, b(4) + 0.10, b(7.05), 392, 140, each=[b(4) + 0.08, b(4) + 0.20])
    phrase(
        s,
        ['One', 'pill', 'for', 'whatever', 'matters', 'now.'],
        t,
        b(8) + 0.10,
        b(15.45),
        262,
        84,
        each=[b(8) + 0.10, b(8) + 0.16, b(8) + 0.22, b(8) + 0.28, b(9) + 0.02, b(9) + 0.10],
    )
    phrase(s, ['One', 'click,'], t, b(16) + 0.06, HOME1 - 0.05, 548, 82, x=346)
    phrase(s, ['your', 'whole', 'day.'], t, b(17), HOME1 - 0.05, 548, 82, x=1574, each=[b(17), b(17) + 0.07, b(17) + 0.14])
    phrase(s, ['Type', 'what', 'you', 'mean.'], t, TYPE0 + 0.05, ENTER - 0.02, 170, 88)
    phrase(s, ['Every', 'window,', 'live.'], t, b(28) + 0.12, GO - 0.05, 138, 88, each=[b(28) + 0.1, b(28) + 0.17, b(29)])


def s_type(t):
    return 0


px2 = Track(PCX + 330).tween(b(4.6), b(1.3), 1096, smooth).tween(b(5.9), b(0.75), 1390, smooth).tween(b(6.65), b(0.6), PCX + 20, smooth)
py2 = Track(1190).tween(b(4.6), b(1.0), 1052, ease_out)
px3 = (
    Track(PCX + 150)
    .tween(b(14.9), b(0.95), PCX + 34, lambda u: 1 - (1 - u) ** 3)
    .tween(b(16.4), b(0.9), PCX + 330, smooth)
    .tween(b(18.9), b(1.0), 1096, smooth)
)
py3 = (
    Track(1130)
    .tween(b(14.9), b(0.95), 1058, lambda u: 1 - (1 - u) ** 3)
    .tween(b(16.4), b(1.2), 800, smooth)
    .tween(b(18.9), b(1.0), 1052, smooth)
)

# ============================================================================================
# 6. A window carried to the other screen.
GR, LAND = b(38), b(44)
OFF = 1984
ST = (1064.0, 825.0)
LR = [OFF + 960 - 560, 500 - 351.5, 1120, 703]
HOLD = [2944.0, 500.0]
dxx = Track(1192.0).tween(GR + 0.10, b(43) - GR - 0.10, HOLD[0], lambda u: smooth(u) * 0.6 + 0.4 * inout(u))
dyy = Track(923).to(GR, 905, (20, 0.7)).tween(GR + 0.10, b(1.8), 600, smooth).tween(b(40), b(3), HOLD[1], smooth)
kx = Track(1192.0).to(b(36.05), 1370, (7, 0.95)).tween(GR + 0.05, b(43) - GR + 0.1, 2660, lambda u: smooth(u) * 0.7 + 0.3 * inout(u))
ky = Track(872 + 64).to(b(36.05), 760, (7, 0.95)).tween(b(39), b(4), 552, smooth)
kz = (
    Track(math.log2(1920 / 214) + PUSH)
    .to(b(36) + 0.0, math.log2(1.42), (7.5, 0.95))
    .tween(b(39.2), b(3.6), math.log2(0.86), smooth)
    .tween(b(43), b(1), math.log2(0.90), smooth)
)
kr = Track(0).to(b(36), 7, (5, 0.9)).to(b(39), -9, (3.5, 1)).to(b(42), 0, (3, 1))
kxr = Track(0).to(b(36), -6, (5, 0.9)).to(b(39), 5, (3, 1)).to(b(42.5), 3, (3, 1))
WINBAR = Bar(Track(200), Track(46), [(0, 'pill-music')])
BAR2 = Bar(Track(200), Track(46), [(0, 'pill-music')], born=b(40.4), at=0, wait=1 / 2600.0, most=0.5, pull=0.3, up=64)


def carry(s, t):
    c = Cam(kx(t), ky(t), 2 ** (kz(t) + 0.02 * pulse(t, LAND, 0.03, 0.2)), kxr(t), kr(t))
    m = c.m
    th = TH['violet']
    v = J['violet']
    ph_ = t * 0.55
    s.wall(m, (-9000, -7000, 22000, 16000), 'violet', 3 + ph_, dim=0.10, org=(960, 540, 5200, 0))
    near = ramp(t, b(40), b(42))
    s.light(m, 960, 540, 1700, VIO, 0.20)
    s.light(m, OFF + 960, 540, 1800, VIO, 0.12 + 0.20 * near)
    for i, x in enumerate((0, OFF)):
        rp = [(HOLD[0], HOLD[1], 900 * (t - q), 0.5 * math.exp(-(t - q) * 2)) for q in (b(42), LAND - 0.02) if 0 <= t - q < 1.4]
        s.wall(
            m,
            (x - 6, -6, 1932, 1092),
            (palette('violet', 'plum', 1.0) if i == 0 else 'sea'),
            3 + ph_ + i * 9,
            dim=0.95 if i == 0 else lerp(0.55, 1.0, near),
            org=(x, 0, 1080, 0),
            clip=(x, 0, 1920, 1080),
            clipr=16,
            rip=rp,
            ripc=VIO,
        )
        s.line(m, (x, 0, 1920, 1080), 16, 2.4, (1, 1, 1, 0.16))
    s.frost(21 * c.z)
    WINBAR.glass(s, m, t, th)
    WINBAR.content(s, m, t, th)
    if t > b(40.3):
        BAR2.glass(s, m, t, th, dx=OFF)
        BAR2.content(s, m, t, th, dx=OFF)
    # the strip of previews over the icon
    g = 1 - ramp(t, b(39.6), b(40))
    sx, sy = ST
    mm = m @ T(0, 26 * (1 - g))
    s.glass(mm, [(sx, sy, 728, 196)], [24], th, alpha=g, lens=16)
    if g > 0:
        lift = ramp(t, GR, GR + 0.14)
        hv = ramp(t, b(36.6), b(37.1))
        s.line(mm, (sx + 13, sy + 13, 230, 170), 15, 0, (0, 0, 0, 0), fill=(1, 1, 1, 0.085 * g * hv * (1 - lift)))
        layer(s, mm, 'violet', 'windows', sx, sy, g, cell=(248, 0, 480, 196))
        layer(s, mm, 'violet', 'windows', sx, sy, g * (1 - lift), cell=(0, 0, 248, 196))
        for w in v['windows']['windows'][1:]:
            x, y, ww, hh = w['at']
            R = (sx + x, sy + y, ww, hh)
            s.pic(mm, f'{ROOT}/win/{w["id"]}_1.png', R, g, src=(0, 0, 1, 0.953), clip=R, clipr=10)
        s.line(mm, (sx + 21, sy + 47, 214, 128), 10, 1.5, (1, 1, 1, 0.12 * lift * g), fill=(1, 1, 1, 0.03 * lift * g))
    # where it will land
    o = ramp(t, b(41.7), b(42.1))
    k, _ = spring(16, 0.6, 0, 0, 1, t - b(41.7))
    if o > 0 and t < LAND + 0.3:
        s.line(
            m @ around(LR[0] + 560, LR[1] + 351, S(lerp(0.86, 1, k))),
            LR,
            24,
            3.4,
            (*VIO, o * (1 - ramp(t, LAND, LAND + 0.12))),
            fill=(*VIO, 0.17 * o * (1 - ramp(t, LAND, LAND + 0.12))),
        )
    # the card itself
    X, Y = dxx(t), dyy(t)
    vx = dxx.both(t - 0.03)[1]
    tl = clamp(vx / 1500, -1, 1)
    lift, _ = spring(18, 0.55, 0, 0, 1, t - GR)
    lift = lift if t > GR else 0.0
    fl = 5 * math.sin(t * 3.1) * ramp(t, b(42.6), b(43.4))
    u, _ = spring(19, 0.70, 0, 0, 1, t - LAND + 0.13)
    u = u if t > LAND - 0.13 else 0.0
    sc = 1 + 0.22 * lift
    W0 = [X - 115 * sc, Y + fl - 85 * sc, 230 * sc, 170 * sc]
    R = [lerp(a, z, u) for a, z in zip(W0, LR)]
    mc = m @ around(X, Y, Rz(5.5 * tl * (1 - u)) @ Ry(-16 * tl * (1 - u)))
    if t >= GR:
        s.glass(
            mc,
            [R],
            [lerp(15 * sc, 20, clamp(u))],
            th,
            shade=1.5,
            lens=14,
            alpha=1.0,
            lamp=(X, Y, 170),
            lampc=tuple(q * 0.22 * (1 - clamp(u)) for q in VIO),
        )
        s.light(m, X, Y, 900, (0.55, 0.7, 1.0), 0.55 * pulse(t, LAND, 0.03, 0.16), 1.6)
        layer(s, mc @ T(W0[0], W0[1]) @ S(sc), 'violet', 'carried', 0, 0, 1 - ramp(u, 0.0, 0.25))
    th_ = [8 * sc, 34 * sc, 214 * sc, 128 * sc] if t >= GR else None
    A = [R[0] + th_[0], R[1] + th_[1], th_[2], th_[3]] if t >= GR else [sx + 21, sy + 47, 214, 128]
    if t >= GR:
        A = [lerp(a, z, clamp(u, 0, 1.1)) for a, z in zip(A, [R[0], R[1], R[2], R[3]])]
    im = f'{ROOT}/win/61_6.png'
    asp = A[2] / A[3]
    q = 1.594 / asp
    cr = (0, (1 - q) / 2, 1, q) if q < 1 else ((1 - 1 / q) / 2, 0, 1 / q, 1)
    rr = lerp(0.01 if t < b(36) else lerp(0, 10, ramp(t, b(36), b(36.5))), 20, clamp(u)) if t < GR else lerp(10 * sc, 20, clamp(u))
    s.pic(mc if t >= GR else mm, im, A, 1.0 if t >= GR else 1.0, src=cr, clip=tuple(A), clipr=max(rr, 0.01), bias=-0.5)
    pr = ramp(t, GR - 0.08, GR - 0.01) * (1 - ramp(t, LAND - 0.06, LAND))
    a = ramp(t, b(36.5), b(36.9))
    x_ = lerp(1440, 1228, ramp(t, b(36.4), GR - 0.1, smooth)) if t < GR else X + 36
    y_ = lerp(1010, 940, ramp(t, b(36.4), GR - 0.1, smooth)) if t < GR else Y + fl + 18
    pointer(s, m, x_, y_, 1.5 * (1.42 / c.z) ** 0.6, pr, a)
    phrase(s, ['Drag', 'a', 'window'], t, GR + 0.02, b(41.25), 132, 96)
    phrase(s, ['to', 'any', 'screen.'], t, b(41.5), LAND - 0.02, 132, 96, each=[b(41.5), b(41.5) + 0.07, b(42)])


# ============================================================================================
# 7. The same three panels, dressed by whatever is behind them.
C1, C2, C3, C4 = LAND + 0.12, b(46), b(48), b(50)
oy = Track(-23).to(C1, -9, (5, 0.9)).to(C2, 8, (4.5, 0.9)).to(C3, -5, (4.5, 0.9)).to(C4 - 0.1, 0, (5, 1))
ox = Track(16).to(C1, 6, (5, 0.8)).to(C3, -2, (4, 0.9))
ozm = (
    Track(math.log2(1.35))
    .to(C1, math.log2(0.97), (7, 0.86))
    .to(C2, math.log2(1.0), (4, 1))
    .tween(b(49.4), b(0.62), math.log2(1.9), ease_in)
)
CB = Bar(Track(200), Track(46), [(0, 'pill-music')], born=C1 - 0.02, at=960)
WT = dict(coral=9.0, mint=14.0, light=21.0)


def colours(s, t, name):
    th = TH[name]
    k = 0.02 * sum(pulse(t, q, 0.03, 0.18) for q in (C1, C2, C3))
    c = Cam(960, lerp(600, 556, ramp(t, C1, C1 + 0.6)), 2 ** (ozm(t) + k), ox(t), oy(t))
    m = c.m
    light = name == 'light'
    acc = tuple(th['accent'][:3])
    rip = [(960, 620, 1700 * (t - q), 0.8 * math.exp(-(t - q) * 2.6)) for q in (C1, C2, C3) if 0 <= t - q < 1.2]
    s.wall(
        m,
        (-3000, -2400, 8000, 6000),
        name,
        WT[name] + t * 0.55,
        light=float(light),
        dim=1.0,
        rip=rip,
        ripc=acc if not light else (0.25, 0.2, 0.2),
        org=(-120, -90, 1290, 0),
    )
    s.frost(22 * c.z)
    CB.glass(s, m, t, th, lens=15, K=18 * (1 - ramp(t, C1, C1 + 0.5)), sweep=lerp(-200, 2300, ramp(t, C1, C4)))
    CB.content(s, m, t, th)
    for i, (n, x, w, h, zz, cuts) in enumerate(
        (
            ('home', 196, 456, 796, 26, HCUT),
            ('start', 678, 640, 604.8, 0, SCUT),
            ('quick', 1344, 384, 460, 60, [0, 84, 158, 206, 254, 330, 404, 460]),
        )
    ):
        u = t - C1 - 0.02 - 0.055 * abs(i - 1)
        p, _ = spring(14, 0.72, 0, 0, 1, u)
        y = 1018 - h
        q = lerp(0.55, 1, p)
        mm = m @ T(0, 0, zz * 1.5) @ around(960, 1030, S(q)) @ T(0, 150 * (1 - p))
        a = ramp(u, 0, 0.08)
        s.glass(
            mm,
            [(x, y, w, h)],
            [28],
            th,
            alpha=a,
            lens=17,
            shade=1.0 if not light else 0.6,
            sweep=lerp(-500, 2700, ramp(t, [C1, C2, C3][(t > C2) + (t > C3)] + 0.05, [C1, C2, C3][(t > C2) + (t > C3)] + 0.9)),
            clear=0.05,
        )
        slices(
            s,
            mm,
            name,
            n,
            x,
            y,
            t,
            C1 + 0.03 + 0.05 * abs(i - 1),
            cuts,
            step=0.018,
            frm='bottom',
            cols=[(2, 18, 100.67, 5), (6, 18, 100.67, 6), (7, 18, 100.67, 2)] if n == 'start' else (),
        )
    col = (0.17, 0.03, 0.08) if light else WHITE
    phrase(
        s,
        ['It', 'wears', 'your', 'wallpaper.'],
        t,
        C1 + 0.10,
        b(49.45),
        142,
        84,
        col=col,
        shadow=0.0 if light else 0.34,
        each=[C1 + 0.10, C1 + 0.17, b(45), b(45) + 0.08],
    )


# ============================================================================================
# 8. The pill says the rest, and comes apart into the mark.
F = [(C4, 'Just 3 MB.'), (b(52), 'Written in Rust.'), (b(54), 'Open source.')]
SPLIT = b(56)
NAME = b(57.5)
TAG = b(59)
END = b(60)
FW = [0]
fw = None
MARK = (0.545, 0.51, 1.0)
TILE = [(0.520, 0.545, 1.0), (0.905, 0.885, 1.0), (0.925, 0.862, 1.0), (0.665, 0.490, 1.0)]


def tail(s, t):
    global fw
    if fw is None:
        w = [s.word(x, 122)[1] + 230 for _, x in F]
        fw = Track(w[0]).to(F[1][0], w[1], PANEL).to(F[2][0], w[2], PANEL).to(SPLIT - 0.13, 196, (26, 1))
    th = TH['violet']
    W, H = fw(t), lerp(236, 196, ramp(t, SPLIT - 0.15, SPLIT))
    X = 960
    Y = lerp(540, 540, 0)
    calm = ramp(t, SPLIT, END + 0.2)
    k = 0.014 * sum(pulse(t, q, 0.03, 0.18) for q, _ in F[1:]) + 0.02 * pulse(t, SPLIT, 0.03, 0.2)
    rip = [
        (960, 540, 1500 * (t - q), a * math.exp(-(t - q) * 2.4))
        for q, a in ((F[1][0], 0.6), (F[2][0], 0.6), (SPLIT, 0.8), (END, 0.9))
        if 0 <= t - q < 1.4
    ]
    tt = t if t < END else END + 1.2 * (1 - math.exp(-(t - END) / 1.2))
    z = 1 + k + 0.03 * ramp(t, C4, SPLIT)
    c = Cam(
        960, 540, z, 3 * (1 - calm) * math.sin(t * 1.3), lerp(6 * math.sin((t - C4) * 1.15 + 0.6), 0, ramp(t, SPLIT - 0.2, SPLIT + 0.7))
    )
    m = c.m
    s.wall(
        m,
        (-1500, -1200, 5000, 3600),
        'violet',
        36.5 + tt * 0.55,
        dim=lerp(0.84, 0.55, calm),
        rip=rip,
        ripc=VIO,
        org=(-700, lerp(-420, -150, ramp(t, SPLIT - 0.3, END + 0.3)), 1860, 0),
    )
    if t > NAME:
        s.shade(m, 960, 560, 1000, 330, 0.42 * ramp(t, NAME, TAG))
    s.light(m, 960, 540, 760, VIO, 0.30 + 0.35 * sum(pulse(t, q, 0.03, 0.25) for q in (C4, b(52), b(54), SPLIT)), 1.7)
    s.frost(34)
    if t < SPLIT + 0.02:
        r = H / 2
        tt_ = dict(th, rim=(1, 1, 1, 0.30), top=(0.20, 0.16, 0.46, 0.46), bottom=(0.09, 0.07, 0.24, 0.60))
        s.glass(
            m,
            [(X - W / 2, Y - H / 2, W, H)],
            [r],
            tt_,
            lens=62,
            bez=46,
            shade=1.5,
            lamp=(X - W * 0.30, Y - H / 2, W * 0.42),
            lampc=(0.20, 0.17, 0.34),
            sweep=lerp(
                X - 1100,
                X + 1300,
                ramp(
                    t,
                    F[sum(t >= q for q, _ in F) - 1 if t >= C4 else 0][0] + 0.02,
                    F[sum(t >= q for q, _ in F) - 1 if t >= C4 else 0][0] + 0.85,
                ),
            ),
        )
        for i, (q, x) in enumerate(F):
            t1 = F[i + 1][0] if i + 1 < len(F) else SPLIT - 0.21
            if q - 0.01 <= t < t1 + 0.14:
                u = ramp(t, q + (0.05 if i else -0.2), q + 0.24) if i else 1.0
                v = ramp(t, t1, t1 + 0.10)
                s.say(
                    m,
                    x,
                    X,
                    Y + 42,
                    122,
                    WHITE,
                    alpha=u * (1 - v),
                    blur=2.6 * (1 - u) + 2.2 * v,
                    anchor='m',
                    scale=lerp(0.92, 1, u) * lerp(1, 1.05, v),
                    shadow=0.2,
                )
    # the mark: four tiles that were one
    if t > SPLIT - 0.12:
        k1, _ = spring(15, 0.60, 0, 0, 1, t - SPLIT)
        k1 = k1 if t > SPLIT else 0.0
        nm, _ = spring(11, 0.92, 0, 0, 1, t - NAME)
        nm = nm if t > NAME else 0.0
        w = s.word('Smooth', 168)[1]
        full = 196 + 48 + w
        cx_ = lerp(960, 960 - full / 2 + 98, nm)
        cy_ = lerp(540, 436, nm)
        a = 90.5
        g = 15.0
        bs = []
        rs = []
        q_ = clamp(k1, 0, 1.3)
        for ix, iy in ((0, 0), (1, 0), (0, 1), (1, 1)):
            sz = lerp(196, a, clamp(k1 * 1.15))
            x = cx_ + (ix - 0.5) * (a + g) * q_
            y = cy_ + (iy - 0.5) * (a + g) * q_
            bs.append((x - sz / 2, y - sz / 2, sz, sz))
            rs.append(lerp(98, a * 0.38, clamp(k1 * 1.15)))
        KK = 70 * (1 - ramp(t, SPLIT + 0.03, SPLIT + 0.26))
        full_ = ramp(t, SPLIT + 0.10, SPLIT + 0.24)
        if t >= SPLIT:
            s.light(m, cx_, cy_, 360, VIO, 0.42 * ramp(t, SPLIT, SPLIT + 0.3) + 0.6 * pulse(t, SPLIT, 0.03, 0.18))
            if full_ < 1:
                s.glass(
                    m,
                    bs,
                    rs,
                    dict(th, rim=(1, 1, 1, 0.30)),
                    K=max(KK, 0.02),
                    lens=40,
                    bez=30,
                    shade=1.3 * (1 - full_),
                    fill=(0.62, 0.58, 1.0, 0.25 + 0.6 * ramp(t, SPLIT - 0.02, SPLIT + 0.14)),
                    alpha=1.0,
                )
            for i in range(4):
                e = ramp(t, SPLIT + 0.06 + i * 0.03, SPLIT + 0.20 + i * 0.03)
                h = 1 + 0.09 * pulse(t, NAME - (3 - i) * BT / 4, 0.03, 0.09) * (t < NAME + 0.4)
                q = bs[i]
                mm = m @ around(q[0] + q[2] / 2, q[1] + q[3] / 2, S(h))
                if e > 0:
                    s.glass(
                        mm,
                        [q],
                        [rs[i]],
                        dict(top=(0, 0, 0, 0), bottom=(0, 0, 0, 0), rim=(1, 1, 1, 0.42)),
                        lens=0,
                        bez=16,
                        shade=0.9 * e,
                        fill=(*TILE[i], 1.0),
                        alpha=e,
                        sweep=lerp(cx_ - 500, cx_ + 2100, ramp(t, END - 0.12, END + 0.75)),
                    )
        if t > NAME:
            x = cx_ + 98 + 48
            letters = 'Smooth'
            xx = x
            f = font(168, 600)
            for i, ch in enumerate(letters):
                u = clamp((t - NAME - 0.04 - i * 0.030) / 0.44)
                e = 1 - (1 - u) ** 3.6
                ox_ = f.getlength(letters[: i + 1]) - f.getlength(ch)
                s.say(m, ch, x + ox_ - 46 * (1 - e), cy_ + 58, 168, WHITE, alpha=min(1, u * 3), blur=3.4 * (1 - e))
        tg = 'Windows 11, but smooth.'
        u = clamp((t - TAG) / 0.55)
        e = 1 - (1 - u) ** 3
        s.say(
            m, tg, 960, 662 + 16 * (1 - e), 54, (0.93, 0.92, 0.99), alpha=min(1, u * 2.2) * 0.92, blur=3 * (1 - e), weight=400, anchor='m'
        )
        u = clamp((t - TAG - BT / 2) / 0.55)
        e = 1 - (1 - u) ** 3
        s.say(m, 'github.com/fursonek/smooth', 960, 772 + 16 * (1 - e), 50, (0.76, 0.71, 1.0), alpha=min(1, u * 2.2), blur=3 * (1 - e), anchor='m')


# ---- how one becomes the next --------------------------------------------------------------
def on_main(t):
    c = main_cam(t)
    return c.at(PCX, CY)


def on_drop(t):
    c = Cam(kx(t), ky(t), 2 ** kz(t), kxr(t), kr(t))
    return c.at(*HOLD)


WIPES = [  # start, before, after, from where, colour, length, strength
    (BURST, old, main, lambda t: (960, 1000), (0.62, 0.55, 0.95), 0.62, 1.0),
    (C1, carry, lambda s, t: colours(s, t, 'coral'), on_drop, (1.0, 0.72, 0.55), 0.70, 1.0),
    (C2, lambda s, t: colours(s, t, 'coral'), lambda s, t: colours(s, t, 'mint'), lambda t: (420, 760), (0.6, 1.0, 0.85), 0.74, 1.0),
    (C3, lambda s, t: colours(s, t, 'mint'), lambda s, t: colours(s, t, 'light'), lambda t: (1500, 700), (0.55, 0.42, 0.40), 0.74, 1.0),
    (C4, lambda s, t: colours(s, t, 'light'), tail, lambda t: (960, 540), (0.8, 0.74, 1.0), 0.60, 1.0),
]


def scene(t):
    if t < BURST:
        return old
    if t < FULL + 0.0 or t < b(36):
        return main if t < b(35.98) else carry
    if t < C1:
        return carry
    if t < C2:
        return WIPES[1][2]
    if t < C3:
        return WIPES[2][2]
    if t < C4:
        return WIPES[3][2]
    return tail


def paint(s, t):
    for t0, A, B, at, col, d, k in WIPES:
        if t0 <= t < t0 + d:
            u = (t - t0) / d
            r = 2350 * (1 - (1 - u) ** 2.6)
            s.begin(s.A)
            A(s, t)
            s.begin(s.B)
            B(s, t)
            x, y = at(t0)
            s.wipe(s.A, s.B, s.C, x, y, r, 1.1 * (1 - u) ** 0.7 * k, col, (1 - u) ** 1.2)
            return s.C
    s.begin(s.A)
    scene(t)(s, t)
    return s.A


def frame(s, n, fps=60, sub=8, shutter=0.55, **k):
    for i in range(sub):
        s.expose(paint(s, (n + (i + 0.5) / sub * shutter) / fps), sub, i == 0)
    t = n / fps
    light = clamp(ramp(t, C3 - 0.03, C3 + 0.10) * (1 - ramp(t, C4 + 0.05, C4 + 0.3)))
    fade = ramp(t, DUR - 0.0, DUR) if False else 1.0
    return s.develop(n, bloom=lerp(0.44, 0.06, light), vig=lerp(0.42, 0.12, light), fade=fade, **k)
