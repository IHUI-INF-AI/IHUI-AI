# proxy.py out.mp4 width sub from to [audio.wav]: part of the film, quickly
import sys, subprocess, time

sys.path.insert(0, 'film/src')
from film import *

out, w, sub = sys.argv[1], int(sys.argv[2]), int(sys.argv[3])
a, z = [float(q[1:]) * BT if q[0] == 'b' else float(q) for q in sys.argv[4:6]]
au = sys.argv[6:7]
s = Stage(w, w * 9 // 16)
n0, n1 = round(a * 60), round(z * 60)
tg = ['-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-color_range', 'tv']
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
        f'{s.w}x{s.h}',
        '-r',
        '60',
        *tg,
        '-i',
        '-',
        *(['-ss', str(n0 / 60), '-i', au[0], '-map', '0:v', '-map', '1:a', '-c:a', 'aac', '-b:a', '192k'] if au else []),
        '-c:v',
        'libx264',
        '-preset',
        'veryfast',
        '-crf',
        '17',
        '-pix_fmt',
        'yuv420p',
        *tg,
        '-t',
        str((n1 - n0) / 60),
        out,
    ],
    stdin=subprocess.PIPE,
)
t0 = time.time()
for n in range(n0, n1):
    p.stdin.write(frame(s, n, sub=sub))
p.stdin.close()
if p.wait():
    sys.exit(p.returncode)
print('%d frames, %.1f per second' % (n1 - n0, (n1 - n0) / (time.time() - t0)))
