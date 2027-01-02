# still.py out.png width columns t t t ... : frames next to each other
import sys

sys.path.insert(0, 'film/src')
import film
from film import *

out, w, cols = sys.argv[1], int(sys.argv[2]), int(sys.argv[3])
ts = [float(a[1:]) * BT if a[0] == 'b' else float(a) for a in sys.argv[4:]]
s = Stage(w, w * 9 // 16)
ims = [Image.fromarray(frame(s, round(t * 60), sub=4, nv12=False)) for t in ts]
rows = (len(ims) + cols - 1) // cols
S_ = Image.new('RGB', (cols * (w + 6) - 6, rows * (w * 9 // 16 + 6) - 6), (70, 70, 75))
for i, im in enumerate(ims):
    S_.paste(im, (i % cols * (w + 6), i // cols * (w * 9 // 16 + 6)))
S_.save(out)
