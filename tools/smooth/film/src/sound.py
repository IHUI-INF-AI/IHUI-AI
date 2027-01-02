# Everything that is heard besides the music, made here and set to the same clock as the picture.
import numpy as np, soundfile as sf, subprocess, sys, json
from scipy.signal import butter, sosfilt, sosfiltfilt, fftconvolve

sys.path.insert(0, 'film/src')
SR = 48000
BT = 60 / 129.0
b = lambda n: n * BT
DUR = 29.7
rng = np.random.default_rng(11)
N = int(31.2 * SR)
dry = np.zeros((N, 2))
wet = np.zeros((N, 2))
log = []
A4, Cs5, D5, E5, Fs5, A5, Cs6, E6, Fs6, A6 = 440, 554.37, 587.33, 659.26, 739.99, 880, 1108.73, 1318.51, 1479.98, 1760


def tt(d):
    return np.arange(int(d * SR)) / SR


def bp(x, lo, hi, o=2):
    return sosfilt(butter(o, [lo, hi], 'band', fs=SR, output='sos'), x)


def lp(x, f, o=2):
    return sosfilt(butter(o, f, fs=SR, output='sos'), x)


def hp(x, f, o=2):
    return sosfilt(butter(o, f, 'high', fs=SR, output='sos'), x)


def put(x, t, g=1.0, pan=0.0, rev=0.2, name=''):
    """`pan` -1..1, or a line of it over the sound."""
    if x.ndim == 1:
        a = (np.clip(pan, -1, 1) * 0.75 + 1) * np.pi / 4
        x = np.stack([x * np.cos(a), x * np.sin(a)], 1) * 1.2
    g *= dict(pill=1.6, volume=2.3, tab=1.6, tick=1.7, hop=1.35, key=1.45, code=1.4, done=1.25, second=1.8, split=1.3, tile=1.25).get(
        name, 1.0
    )
    i = int(round(t * SR))
    if i < 0:
        x = x[-i:]
        i = 0
    n = min(len(x), N - i)
    dry[i : i + n] += x[:n] * g
    wet[i : i + n] += x[:n] * g * rev
    log.append((round(t, 3), name, g))


def click(f=2300, d=0.05, low=170):
    t = tt(d)
    n = rng.normal(size=len(t))
    return (
        hp(n, 1500) * np.exp(-t / 0.0016) * 0.30
        + np.sin(2 * np.pi * f * t) * np.exp(-t / 0.0045) * 0.35
        + np.sin(2 * np.pi * low * t) * np.exp(-t / 0.013) * 0.75
    )


def pop(f0, f1, d=0.16, rise=0.03, k=1.0):
    t = tt(d)
    f = f0 + (f1 - f0) * (1 - np.exp(-t / rise))
    p = 2 * np.pi * np.cumsum(f) / SR
    e = np.minimum(t / 0.0025, 1) * np.exp(-t / (d * 0.24))
    return (np.sin(p) + 0.22 * np.sin(2 * p) * np.exp(-t / 0.02)) * e * k


def glass(f, d=1.1, bright=0.5):
    t = tt(d)
    x = 0
    for r, a, dd in (
        (1, 1, 0.30),
        (2.003, 0.42 * bright * 1.6, 0.20),
        (3.01, 0.20 * bright, 0.12),
        (5.43, 0.13 * bright, 0.06),
        (8.9, 0.07 * bright, 0.03),
    ):
        if f * r < 16000:
            x = x + a * np.sin(2 * np.pi * f * r * t + rng.random() * 0.6) * np.exp(-t / (dd * d))
    return x * np.minimum(t / 0.002, 1) * np.minimum((d - t) / 0.08, 1) * 0.5


def pluck(f, d=0.35):
    t = tt(d)
    return (
        (np.sin(2 * np.pi * f * t) + 0.35 * np.sin(2 * np.pi * f * 3.93 * t) * np.exp(-t / 0.018) + 0.12 * np.sin(2 * np.pi * f * 2 * t))
        * np.exp(-t / (d * 0.22))
        * np.minimum(t / 0.0015, 1)
        * 0.6
    )


def air(d, peak, lo, hi, back=False, sharp=2.2, q=1.6):
    """Moving air: noise in a band that slides from `lo` to `hi`, loudest at `peak`."""
    n = int(d * SR)
    m = 512
    out = np.zeros((n + 4 * m, 2))
    w = np.hanning(2 * m)
    u = np.arange(0, n, m) / n
    src = rng.normal(size=(n + 4 * m, 2))
    fr = np.fft.rfftfreq(2 * m, 1 / SR)
    for i, x in enumerate(u):
        c = lo * (hi / lo) ** (x if not back else x)
        s = np.exp(-0.5 * (np.log(np.maximum(fr, 20) / c) / (0.33 * q)) ** 2)[:, None]
        a = i * m
        seg = src[a : a + 2 * m] * w[:, None]
        out[a : a + 2 * m] += np.fft.irfft(np.fft.rfft(seg, axis=0) * s, axis=0)
    out = out[:n]
    t = np.arange(n) / n
    p = peak
    e = np.where(t < p, (t / p) ** sharp, ((1 - t) / (1 - p)) ** (sharp * 0.9))
    out *= e[:, None]
    return out / np.abs(out).max() * 0.8


def boom(f0=95, f1=41, d=1.0):
    t = tt(d)
    f = f1 + (f0 - f1) * np.exp(-t / 0.05)
    x = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t / (d * 0.30)) * np.minimum(t / 0.004, 1)
    n = lp(rng.normal(size=len(t)), 900) * np.exp(-t / 0.05) * 0.5
    return np.tanh((x + n) * 1.2) * 0.8


def key(deep=0):
    t = tt(0.09)
    n = rng.normal(size=len(t))
    f = rng.uniform(0.92, 1.08)
    return (
        bp(n, 1700 * f, 5200 * f) * np.exp(-t / 0.006) * 1.0
        + np.sin(2 * np.pi * (210 - 60 * deep) * f * t) * np.exp(-t / 0.016) * 0.55
        + bp(np.roll(n, int(0.034 * SR)), 2600 * f, 6200 * f) * np.exp(-np.abs(t - 0.034) / 0.004) * 0.30
    )


def tilt(x, p0, p1):
    n = len(x)
    a = (np.linspace(p0, p1, n) * 0.75 + 1) * np.pi / 4
    m = x if x.ndim == 2 else np.stack([x, x], 1)
    return m * np.stack([np.cos(a), np.sin(a)], 1) * 1.3


W = lambda x: (x - 960) / 960.0

# 1. the old bar gathers
G = b(1.8)
B = b(4)
put(click(1900, 0.05, 130), G, 0.50, 0, 0.12, 'press')
s = air(B - G - 0.02, 0.93, 260, 5200, sharp=2.6)
put(s, G + 0.0, 0.34, 0, 0.15, 'gather')
t = tt(B - G - 0.05)
f = 110 * (6.0 ** ((t / t[-1]) ** 2.4))
put(np.sin(2 * np.pi * np.cumsum(f) / SR) * (t / t[-1]) ** 3 * 0.5 * np.minimum((t[-1] - t) / 0.02, 1), G, 0.20, 0, 0.2, 'gather tone')
# 2. the drop
put(boom(), B, 0.62, 0, 0.08, 'drop')
put(tilt(air(0.75, 0.10, 5200, 420, sharp=1.4), 0, 0), B - 0.03, 0.42, 0, 0.3, 'burst')
for f, p in ((A5, -0.5), (Cs6, 0.4), (E6, -0.1), (A6, 0.6)):
    put(glass(f, 1.6), B + 0.012, 0.075, p, 0.7, 'glass')
for i, (d, x) in enumerate(((0.02, 960), (0.10, 560), (0.11, 1300), (0.17, 200), (0.18, 1750))):
    put(pop(240 + 40 * i, 620 + 70 * i), B + d + 0.03, 0.17, W(x), 0.25, 'island')
for i in range(9):
    put(
        pluck([A5, Cs6, E6, Fs6, A6, Cs6 * 2, E6 * 2, Fs6 * 2, A6 * 2][i], 0.14),
        B + 0.27 + i * 0.024,
        0.035 + 0.003 * i,
        0.15 + i * 0.07,
        0.4,
        'icon',
    )
for i, (d, f) in enumerate(((0, E5), (0.11, A5), (0.22, Cs6), (0.33, E6), (0.44, A6))):
    put(pluck(f, 0.4), b(6) + d, 0.13, 0.2 + 0.14 * i, 0.45, 'hop')
put(air(b(1.7), 0.74, 300, 2600, sharp=2.3), b(6.75), 0.34, 0, 0.2, 'dive')
# 3. the pill
put(boom(80, 46, 0.5), b(8), 0.26, 0, 0.05, 'land')
put(pop(210, 520, 0.2), b(8) + 0.01, 0.22, 0, 0.2, 'pill')
put(pop(230, 640, 0.2), b(10), 0.26, 0, 0.25, 'pill')
for i in range(14):
    put(
        pluck(520 * 2 ** (i / 14 * 0.9), 0.07),
        b(10) + 0.16 + (i + 0.5) / 14 * BT * 1.35,
        0.055 + 0.002 * i,
        -0.25 + 0.4 * i / 14,
        0.12,
        'volume',
    )
put(pop(200, 560, 0.2), b(12), 0.25, 0, 0.25, 'pill')
put(glass(E6, 1.2), b(12) + 0.05, 0.17, -0.15, 0.55, 'note')
put(glass(A6, 1.4), b(12) + 0.05 + BT / 4, 0.15, 0.15, 0.55, 'note')
put(pop(250, 700, 0.18), b(14), 0.25, 0, 0.25, 'pill')
put(click(2600, 0.05, 220), b(14) + 0.10, 0.16, 0, 0.2, 'code')
# 4. the day
put(click(), b(16) - 0.01, 0.34, 0.05, 0.12, 'press')
put(pop(120, 430, 0.3, 0.07), b(16) + 0.02, 0.40, 0, 0.2, 'open')
put(air(0.62, 0.30, 380, 1900, sharp=1.7), b(16), 0.30, 0, 0.25, 'open air')
for i in range(12):
    put(pluck([A4, Cs5, E5, Fs5, A5, Cs6][i % 6] * (1 + i // 6), 0.09), b(16) + 0.13 + i * 0.017, 0.026, -0.3 + 0.05 * i, 0.35, 'rows')
put(air(0.40, 0.45, 1500, 420, sharp=1.8), b(19.75) - 0.06, 0.17, 0, 0.2, 'close')
# 5. start
put(click(), b(20) - 0.01, 0.34, 0.13, 0.12, 'press')
put(pop(130, 470, 0.28, 0.06), b(20) + 0.02, 0.36, 0.05, 0.2, 'open')
put(air(0.58, 0.30, 420, 2300, sharp=1.7), b(20), 0.26, 0.05, 0.25, 'open air')
for i in range(5):
    put(pluck([A5, Cs6, E6, Fs6, A6][i], 0.16), b(20) + 0.17 + i * 0.022, 0.050, -0.35 + 0.12 * i, 0.35, 'icons')
for i in range(6):
    put(pluck([Cs6, E6, Fs6, A6, Cs6 * 2, E6 * 2][i], 0.14), b(20) + 0.29 + i * 0.022, 0.036, -0.35 + 0.12 * i, 0.35, 'icons')
put(air(0.34, 0.4, 900, 1700, sharp=1.6), b(22) - 0.03, 0.13, 0, 0.2, 'search')
for i in range(8):
    put(key(), b(22) + i * BT * 3 / 9, 0.30 * (1 - 0.12 * (i % 2)), -0.32 + 0.035 * i, 0.10, 'key')
put(key(1), b(25) - 0.012, 0.55, 0.12, 0.12, 'enter')
put(pop(700, 190, 0.26, 0.06), b(25) + 0.02, 0.26, 0, 0.2, 'into the pill')
put(air(0.62, 0.32, 2400, 420, sharp=1.7), b(25) - 0.02, 0.28, 0, 0.2, 'fall')
put(glass(A5, 1.0), b(25) + 0.20, 0.14, -0.1, 0.5, 'done')
put(glass(E6, 1.2), b(25) + 0.20 + BT / 4, 0.13, 0.1, 0.5, 'done')
put(click(3100, 0.03, 420), b(27), 0.10, 0, 0.25, 'second')
# 6. the windows
put(air(b(1.5), 0.66, 360, 3000, sharp=2.3), b(27), 0.34, 0, 0.2, 'up')
put(boom(80, 48, 0.45), b(28) + 0.02, 0.22, 0, 0.05, 'land')
put(pop(170, 480, 0.24, 0.05), b(28) + 0.03, 0.26, 0, 0.2, 'panel')
for i in range(6):
    put(pop(420 + 50 * i, 900 + 80 * i, 0.09), b(28) + 0.09 + 0.035 * (i % 3 + i // 3), 0.07, (-0.5, 0, 0.5)[i % 3], 0.3, 'tile')
for n, f, x in ((29, E5, 0.5), (30, A5, -0.5), (31, Cs6, 0)):
    put(pluck(f, 0.28), b(n), 0.22, x, 0.35, 'tab')
    put(click(1500, 0.03, 260), b(n), 0.12, x, 0.1, 'tab')
put(air(b(1.75), 0.58, 280, 2100, sharp=2.0), b(32.45) - 0.05, 0.36, 0, 0.2, 'into the window')
put(boom(72, 44, 0.5), b(33.6), 0.22, 0, 0.05, 'land')
for i, n in enumerate((34, 34.5, 35, 35.5)):
    put(pop(560 + 70 * i, 1040 + 120 * i, 0.08), b(n), 0.16, (0.35, 0.35, -0.35, -0.35)[i], 0.2, 'tick')
# 7. the other screen
put(air(b(1.5), 0.36, 2100, 300, sharp=1.7), b(35.85), 0.28, 0, 0.25, 'back')
put(click(), b(38) - 0.01, 0.36, -0.1, 0.12, 'take')
put(pop(230, 760, 0.2, 0.05), b(38) + 0.04, 0.24, -0.1, 0.3, 'lift')
s = air(b(4.4), 0.55, 340, 900, sharp=1.3, q=1.2)
put(tilt(s[:, 0], -0.45, 0.75), b(38.6), 0.20, 0, 0.35, 'carried')
put(pop(300, 520, 0.3, 0.09), b(41.7), 0.15, 0.35, 0.5, 'outline')
put(glass(Fs5, 1.6, 0.3), b(41.7) + 0.02, 0.07, 0.35, 0.8, 'outline')
s = air(b(0.72), 0.95, 240, 4200, sharp=3)
put(s, b(43.28) - 0.02, 0.34, 0.1, 0.1, 'breath')
L = b(44)
put(boom(105, 39, 1.25), L, 0.78, 0, 0.08, 'drop')
put(click(1700, 0.06, 120), L - 0.004, 0.45, 0.1, 0.15, 'let go')
put(tilt(air(0.85, 0.13, 5600, 380, sharp=1.4), 0.1, 0), L + 0.06, 0.44, 0, 0.35, 'colour')
for f, p in ((A5, -0.5), (Cs6, 0.4), (Fs6, -0.1), (A6, 0.6)):
    put(glass(f, 1.7), L + 0.03, 0.075, p, 0.75, 'glass')
# 8. the colours
for n, x0, x1, fs in ((46, -0.7, 0.6, (Fs5, Cs6, Fs6)), (48, 0.6, -0.6, (A5, E6, A6))):
    put(tilt(air(0.70, 0.16, 3800, 500, sharp=1.5)[:, 0], x0, x1), b(n) - 0.03, 0.36, 0, 0.35, 'colour')
    for i, f in enumerate(fs):
        put(glass(f, 1.3), b(n) + 0.02 + i * 0.035, 0.085, x0 * (1 - i * 0.6), 0.7, 'glass')
put(air(b(1.3), 0.60, 420, 3400, sharp=2.4), b(49.2), 0.34, 0, 0.2, 'into the light')
# 9. the facts, the mark
put(boom(85, 43, 0.7), b(50), 0.40, 0, 0.06, 'land')
put(pop(170, 520, 0.24, 0.05), b(50) + 0.02, 0.30, 0, 0.25, 'pill')
for n, f in ((52, 190), (54, 215)):
    put(pop(f, f * 2.8, 0.22, 0.045), b(n), 0.32, 0, 0.25, 'pill')
    put(boom(75, 46, 0.4), b(n), 0.18, 0, 0.05, 'pill')
put(pop(640, 200, 0.18, 0.05), b(56) - 0.14, 0.18, 0, 0.2, 'gather')
put(boom(85, 45, 0.5), b(56), 0.26, 0, 0.05, 'split')
for i, (f, p) in enumerate(((A5, -0.4), (Cs6, 0.4), (E6, -0.4), (A6, 0.4))):
    put(pop(f * 0.42, f * 0.95, 0.12, 0.02), b(56) + 0.07 + i * 0.034, 0.17, p, 0.35, 'tile')
for i, (f, p) in enumerate(((A5, -0.3), (Cs6, 0.3), (E6, -0.3), (Fs6, 0.3))):
    put(pluck(f, 0.4), b(57.5) - (3 - i) * BT / 4, 0.16, p, 0.5, 'tile')
put(air(0.6, 0.35, 700, 2400, sharp=1.8), b(57.5) - 0.03, 0.18, 0.2, 0.35, 'name')
put(air(0.5, 0.4, 1600, 4200, sharp=2), b(59) - 0.02, 0.08, 0, 0.4, 'line')
for f, p in ((D5 / 2, 0), (A4, -0.3), (Fs5, 0.3), (A5, -0.5), (Cs6, 0.5), (Fs6, 0)):
    put(glass(f, 2.2, 0.45), b(60), 0.085, p, 0.8, 'end')
put(tilt(air(0.9, 0.28, 2600, 6500, sharp=2.0)[:, 0], -0.5, 0.6), b(60) - 0.05, 0.09, 0, 0.5, 'gleam')
# a small bright room
t = tt(1.5)
ir = (
    np.stack([hp(lp(rng.normal(size=len(t)), 7500), 320) for _ in range(2)], 1)
    * np.exp(-t / 0.26)[:, None]
    * np.minimum(t / 0.004, 1)[:, None]
)
ir /= np.sqrt((ir**2).sum(0))
r = np.stack([fftconvolve(wet[:, i], ir[:, i])[:N] for i in range(2)], 1)
fx = dry + r * 0.9
fx = np.stack([hp(fx[:, i], 28) for i in range(2)], 1)
m, _ = sf.read('film/audio/music.wav')
m = m[:N]
m = np.vstack([m, np.zeros((N - len(m), 2))]) if len(m) < N else m
# the music steps back a little where the big things happen
duck = np.ones(N)
T = np.arange(N) / SR
for q, d in ((B, 1.2), (L, 1.5), (b(12), 0.8), (b(60), 1.0)):
    u = T - q
    duck -= np.where(u > 0, (1 - 10 ** (-d / 20)) * np.exp(-np.maximum(u, 0) / 0.28), 0)
FX = float(sys.argv[1]) if len(sys.argv) > 1 else 1.5
mix = m * 0.5 * duck[:, None] + fx * FX * 0.5
n = int(DUR * SR)
mix = mix[:n]
fx = fx[:n]
e = int(0.35 * SR)
mix[-e:] *= (np.cos(np.linspace(0, np.pi / 2, e)) ** 2)[:, None]
sf.write('film/audio/pre.wav', mix, SR, subtype='FLOAT')
sf.write('film/audio/fx.wav', fx * FX * 0.5, SR, subtype='FLOAT')


def lufs(f):
    o = subprocess.run(
        ['ffmpeg', '-hide_banner', '-i', f, '-af', 'ebur128=peak=true', '-f', 'null', '-'], capture_output=True, text=True
    ).stderr.split('Summary')[-1]
    g = lambda k: float(o.split(k)[1].split()[0])
    return g('I:'), g('Peak:'), g('LRA:')


I, P, _ = lufs('film/audio/pre.wav')
g = -14.3 - I
subprocess.run(
    [
        'ffmpeg',
        '-y',
        '-v',
        'error',
        '-i',
        'film/audio/pre.wav',
        '-af',
        f'volume={g}dB,aresample=192000,alimiter=limit=0.80:attack=3:release=60:level=false,aresample=48000',
        '-c:a',
        'pcm_s24le',
        'film/audio/master.wav',
    ],
    check=True,
)
print('before', I, P, 'gain %.1f' % g, 'master', lufs('film/audio/master.wav'), 'effects', lufs('film/audio/fx.wav'))
json.dump(log, open('film/audio/events.json', 'w'))
