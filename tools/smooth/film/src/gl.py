import moderngl, numpy as np, os

HERE = os.path.dirname(os.path.abspath(__file__))


def rgb(h):
    return tuple(int(h[i : i + 2], 16) / 255 for i in (1, 3, 5))


SILK = open(HERE + '/silk.glsl').read()
PAL = {
    'violet': ['#07061a', '#160f45', '#33219a', '#6a48f2', '#b08cff', '#f3dcff'],
    'blue': ['#040a1c', '#0b1d50', '#1c3aa6', '#4468f2', '#97b0ff', '#e6ebff'],
    'plum': ['#0c0518', '#2a0f49', '#571f96', '#944af0', '#d295ff', '#ffdffb'],
    'coral': ['#16050f', '#440c2c', '#a01f45', '#f2503f', '#ff9f5e', '#ffe9bf'],
    'mint': ['#021016', '#03333f', '#066a70', '#17b896', '#8af0bd', '#f0ffe0'],
    'light': ['#e07f9c', '#f0a0a8', '#f8beb0', '#fdd8c2', '#ffecd9', '#fffdf7'],
    'grey': ['#23262b', '#2d3036', '#393d44', '#474b53', '#575c65', '#6e737c'],
    'dusk': ['#0a0a22', '#28145a', '#7a2a8c', '#e0588a', '#ffa27a', '#fff0c8'],
    'rose': ['#1a0616', '#4f0f3c', '#a32468', '#ee5c93', '#ffa9b8', '#fff0ea'],
    'sea': ['#020a1c', '#06265a', '#0d58a8', '#2a9bea', '#8bdcff', '#effcff'],
}
VS = """#version 430
in vec2 in_pos; out vec2 uv; void main(){ uv=in_pos*.5+.5; gl_Position=vec4(in_pos,0,1); }"""


class GL:
    def __init__(s, w, h):
        s.ctx = moderngl.create_standalone_context(require=430)
        s.w, s.h = w, h
        s.tri = s.ctx.buffer(np.array([-1, -1, 3, -1, -1, 3], 'f4').tobytes())
        s.full = lambda p: s.ctx.simple_vertex_array(p, s.tri, 'in_pos')

    def tex(s, w, h, dtype='f2', n=4, mip=False):
        t = s.ctx.texture((w, h), n, dtype=dtype)
        t.repeat_x = t.repeat_y = False
        t.filter = (moderngl.LINEAR_MIPMAP_LINEAR if mip else moderngl.LINEAR, moderngl.LINEAR)
        return t

    def fbo(s, w, h, dtype='f2', n=4, mip=False):
        t = s.tex(w, h, dtype, n, mip)
        f = s.ctx.framebuffer([t])
        f.t = t
        return f


def setu(p, **k):
    for n, v in k.items():
        if n in p:
            u = p[n]
            u.value = v
