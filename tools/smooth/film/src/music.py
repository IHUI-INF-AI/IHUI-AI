# The edit of the music, and how loud it is from frame to frame for the little bars in the pill.
import numpy as np, soundfile as sf, subprocess
from scipy.signal import butter, sosfiltfilt

SR = 48000
BAR = 60 / 129 * 4
O = 0.066
raw = subprocess.run(
    ['ffmpeg', '-v', 'error', '-i', 'film/audio/kv-pool.mp3', '-ar', str(SR), '-ac', '2', '-f', 'f32le', '-'], capture_output=True
).stdout
x = np.frombuffer(raw, 'f4').reshape(-1, 2).astype('f8')
N = int(31.5 * SR)
y = np.zeros((N, 2))
X = int(0.010 * SR)
PRE = int(0.012 * SR)


def put(src0, src1, dst, head=True, tail=True):
    a = int(round((O + src0 * BAR) * SR)) - PRE
    b = int(round((O + src1 * BAR) * SR)) - PRE if src1 else len(x)
    d = int(round(dst * BAR * SR)) - PRE
    s = x[max(a - X // 2, 0) : min(b + X // 2, len(x))].copy()
    d -= X // 2
    if head:
        s[:X] *= np.sin(np.linspace(0, np.pi / 2, X))[:, None]
    if tail:
        s[-X:] *= np.cos(np.linspace(0, np.pi / 2, X))[:, None]
    if d < 0:
        s = s[-d:]
        d = 0
    n = min(len(s), N - d)
    y[d : d + n] += s[:n]


put(7, 16, 0, head=False)
put(30, 34, 9)
put(70, None, 13, tail=False)
f = int(0.02 * SR)
y[:f] *= np.linspace(0, 1, f)[:, None]
sf.write('film/audio/music.wav', y, SR, subtype='FLOAT')
m = y.mean(1)
hop = SR // 60
L = []
for lo, hi in ((40, 120), (160, 420), (500, 1300), (1800, 4200), (5200, 11000)):
    e = np.abs(sosfiltfilt(butter(3, [lo, hi], 'band', fs=SR, output='sos'), m))
    e = e[: len(e) // hop * hop].reshape(-1, hop).max(1)
    o = np.zeros_like(e)
    v = 0
    for i, q in enumerate(e):
        v = max(q, v * 0.86)
        o[i] = v
    L.append(np.clip(o / np.percentile(o[112:], 93), 0, 1) ** 0.8)
np.save('film/audio/levels.npy', np.stack(L, 1).astype('f4'))
print(len(L[0]), np.stack(L, 1)[112:900:97].round(2))
on = lambda t: np.abs(m[int((t - 0.03) * SR) : int((t + 0.06) * SR)])
for n in (4, 8, 36, 44, 52, 56, 60):
    seg = on(n * 60 / 129)
    k = np.argmax(seg > 0.5 * seg.max())
    print('beat', n, 'onset at %+.1f ms' % ((k / SR - 0.03) * 1000), 'peak %.2f' % seg.max())
