import sys

sys.path.insert(0, 'film/src')
from gl import *
from PIL import Image

W, H = 1920, 1080
g = GL(W, H)
p = g.ctx.program(
    vertex_shader=VS,
    fragment_shader='#version 430\nin vec2 uv; out vec4 o;' + SILK + 'void main(){ vec2 q=vec2(uv.x*1.7778,1.-uv.y); o=vec4(silk(q),1.); }',
)
v = g.full(p)
f = g.fbo(W * 2, H * 2, 'f2')
for name, t in [
    ('violet', 3),
    ('coral', 9),
    ('mint', 14),
    ('light', 21),
    ('dusk', 30),
    ('rose', 37),
    ('sea', 44),
    ('mint2', 44),
    ('grey', 3),
]:
    p['pal'].value = [rgb(c) for c in PAL['sea' if name == 'mint2' else name]]
    setu(p, time=t * 1.0, light=float(name == 'light'))
    f.use()
    v.render()
    a = np.frombuffer(f.read(components=3, dtype='f4'), 'f4').reshape(H * 2, W * 2, 3)[::-1]
    Image.fromarray((np.clip(a, 0, 1) * 255 + 0.5).astype('u1')).resize((W, H), Image.LANCZOS).save(f'film/art/w_{name}.png')
