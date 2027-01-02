# final.py n of outdir [from to]: one part of the finished film, in 4K and in 1080p at once
import sys, subprocess, time

sys.path.insert(0, 'film/src')
from film import *
import ctypes

ctypes.windll.kernel32.SetPriorityClass(ctypes.windll.kernel32.GetCurrentProcess(), 0x4000)
i, k, d = int(sys.argv[1]), int(sys.argv[2]), sys.argv[3]
total = round(DUR * 60)
cut = [round(total * j / k / 30) * 30 for j in range(k + 1)]
cut[-1] = total
n0, n1 = (int(sys.argv[4]), int(sys.argv[5])) if len(sys.argv) > 5 else (cut[i], cut[i + 1])
s = Stage(3840, 2160)
tg = ['-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-color_range', 'tv']
x = lambda crf, lv: [
    '-c:v',
    'libx264',
    '-preset',
    'medium',
    '-crf',
    str(crf),
    '-profile:v',
    'high',
    '-level',
    lv,
    '-pix_fmt',
    'yuv420p',
    '-x264-params',
    'keyint=120:min-keyint=30:open-gop=0:aq-mode=3:aq-strength=0.9:deblock=-1,-1',
    '-threads',
    '6',
    *tg,
]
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
        '3840x2160',
        '-r',
        '60',
        *tg,
        '-i',
        '-',
        '-filter_complex',
        '[0:v]split[a][b];[b]scale=1920:1080:flags=lanczos+accurate_rnd[c]',
        '-map',
        '[a]',
        *x(17, '5.2'),
        f'{d}/4k_{i}.mp4',
        '-map',
        '[c]',
        *x(15, '4.2'),
        f'{d}/hd_{i}.mp4',
    ],
    stdin=subprocess.PIPE,
    creationflags=0x4000,
)
t0 = time.time()
for n in range(n0, n1):
    p.stdin.write(frame(s, n, sub=16))
    if n % 100 == 0:
        print(i, n, '%.1f/s' % ((n - n0 + 1) / (time.time() - t0)), flush=True)
p.stdin.close()
p.wait()
print('part', i, n1 - n0, 'frames in %.0f s' % (time.time() - t0), flush=True)
sys.exit(p.returncode)
