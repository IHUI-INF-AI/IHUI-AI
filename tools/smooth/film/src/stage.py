# Glass, silk, pictures, words and light, on the graphics card.
import json, math, bisect
from gl import *
from PIL import Image, ImageDraw, ImageFont, ImageFilter
import moderngl as M


# ---- movement: the springs of the program itself -------------------------------------------
def spring(w, z, x0, v0, x1, t):
    d = x0 - x1
    if t <= 0:
        return x0, v0
    if abs(z - 1) < 1e-3:
        c = v0 + w * d
        e = math.exp(-w * t)
        return x1 + (d + c * t) * e, (c - w * (d + c * t)) * e
    if z < 1:
        wd = w * math.sqrt(1 - z * z)
        e = math.exp(-z * w * t)
        b = (v0 + z * w * d) / wd
        s, c = math.sin(wd * t), math.cos(wd * t)
        x = e * (d * c + b * s)
        return x1 + x, -z * w * x + e * wd * (b * c - d * s)
    q = w * math.sqrt(z * z - 1)
    r1, r2 = -z * w + q, -z * w - q
    c2 = (v0 - r1 * d) / (r2 - r1)
    c1 = d - c2
    a, b = c1 * math.exp(r1 * t), c2 * math.exp(r2 * t)
    return x1 + a + b, a * r1 + b * r2


PANEL, RETREAT, FOLLOW, SINK, BOUNCE, EMERGE = (15, 0.78), (19, 1), (22, 0.82), (24, 1), (25, 0.42), (25, 0.62)


class Track:
    """A value over time. Every change starts with the speed the last one left."""

    def __init__(s, x0):
        s.k = [(-1e9, 's', float(x0), (10, 1), float(x0), 0.0)]

    def to(s, t, x, sp=PANEL):
        a, v = s.both(t)
        s.k.append((t, 's', float(x), sp, a, v))
        return s

    def set(s, t, x):
        s.k.append((t, 's', float(x), (10, 1), float(x), 0.0))
        return s

    def tween(s, t, d, x, e=None):
        a, v = s.both(t)
        s.k.append((t, 't', float(x), (d, e or smooth), a, v))
        return s

    def both(s, t):
        i = len(s.k) - 1
        while s.k[i][0] > t:
            i -= 1
        t0, k, x1, p, x0, v0 = s.k[i]
        if k == 's':
            return spring(p[0], p[1], x0, v0, x1, t - t0)
        d, e = p
        f = lambda u: x0 + (x1 - x0) * e(min(max(u, 0), 1))
        u = (t - t0) / d
        h = 1e-3
        return f(u), ((f(u) - f(u - h)) / (h * d) if u <= 1 else 0.0)

    def __call__(s, t):
        return s.both(t)[0]


def clamp(x, a=0.0, b=1.0):
    return a if x < a else b if x > b else x


def smooth(u):
    return u * u * (3 - 2 * u)


def dive(u):
    return 0.0 if u <= 0 else 1.0 if u >= 1 else u**2.7 / (u**2.7 + 1.15 * (1 - u) ** 1.75)


def palette(a, b, k):
    return [tuple(p + (q - p) * k for p, q in zip(rgb(x), rgb(y))) for x, y in zip(PAL[a], PAL[b])]


def ease_in(u):
    return u**3.2


def ease_out(u):
    return 1 - (1 - u) ** 4


def expo_out(u):
    return 1 if u >= 1 else 1 - 2 ** (-10 * u)


def inout(u):
    return 8 * u**4 if u < 0.5 else 1 - 8 * (1 - u) ** 4


def swift(u):
    return 0 if u <= 0 else 1 if u >= 1 else 1 / (1 + math.exp(-10.5 * (u - 0.42))) * 1.0


def lerp(a, b, u):
    return a + (b - a) * u


def ramp(t, a, b, e=smooth):
    return e(clamp((t - a) / (b - a)))


def pulse(t, t0, rise, fall):
    u = t - t0
    return 0.0 if u < -rise else (1 + u / rise) ** 2 if u < 0 else math.exp(-u / fall)


# ---- space ----------------------------------------------------------------------------------
def mat(*r):
    return np.array(r, 'f8')


ID = np.eye(4)


def T(x=0, y=0, z=0):
    m = np.eye(4)
    m[0, 3], m[1, 3], m[2, 3] = x, y, z
    return m


def S(x, y=None):
    m = np.eye(4)
    m[0, 0] = x
    m[1, 1] = x if y is None else y
    return m


def Rx(a):
    a = math.radians(a)
    m = np.eye(4)
    m[1, 1] = m[2, 2] = math.cos(a)
    m[1, 2] = -math.sin(a)
    m[2, 1] = math.sin(a)
    return m


def Ry(a):
    a = math.radians(a)
    m = np.eye(4)
    m[0, 0] = m[2, 2] = math.cos(a)
    m[0, 2] = math.sin(a)
    m[2, 0] = -math.sin(a)
    return m


def Rz(a):
    a = math.radians(a)
    m = np.eye(4)
    m[0, 0] = m[1, 1] = math.cos(a)
    m[0, 1] = -math.sin(a)
    m[1, 0] = math.sin(a)
    return m


def around(x, y, m):
    return T(x, y) @ m @ T(-x, -y)


FOC = 2600.0
LENS = np.array([[1 / 960, 0, 0, 0], [0, -1 / 540, 0, 0], [0, 0, 0, 0], [0, 0, -1 / FOC, 1]])
FLAT = LENS @ T(-960, -540)


class Cam:
    def __init__(s, cx, cy, z, rx=0, ry=0, rz=0, ox=0, oy=0):
        s.z = z
        s.cx, s.cy = cx, cy
        s.m = LENS @ T(ox, oy) @ Rz(rz) @ Rx(rx) @ Ry(ry) @ np.diag([z, z, z, 1.0]) @ T(-cx, -cy)

    def at(s, x, y, zz=0):
        p = s.m @ np.array([x, y, zz, 1.0])
        return 960 + 960 * p[0] / p[3], 540 - 540 * p[1] / p[3]


QVS = """#version 430
in vec2 in_pos; uniform mat4 mvp; uniform vec4 R; out vec2 p; out vec2 q;
void main(){ q=in_pos*.5+.5; p=R.xy+q*R.zw; gl_Position=mvp*vec4(p,0.,1.); }"""
SDF = """
float box(vec2 p, vec4 b, float r){ vec2 h=b.zw*.5; r=min(r,min(h.x,h.y)); vec2 k=abs(p-b.xy-h)-h+r; return length(max(k,0.))+min(max(k.x,k.y),0.)-r; }
"""
PIC = (
    """#version 430
in vec2 p; in vec2 q; out vec4 o; uniform sampler2D tx; uniform vec4 src; uniform float alpha, sat, bias; uniform vec4 clip; uniform float clipr; uniform vec4 tint; uniform float glow;
"""
    + SDF
    + """void main(){
  vec4 c=texture(tx,src.xy+q*src.zw,bias);
  if(sat<1.) c.rgb=mix(vec3(dot(c.rgb,vec3(.3,.59,.11))),c.rgb,sat);
  c.rgb=mix(c.rgb,tint.rgb*c.a,tint.a);
  float a=alpha; if(clip.z>0.){ float d=box(p,clip,clipr); a*=clamp(.5-d/max(fwidth(d),1e-5),0.,1.); }
  o=c*a; o.a*=1.-glow;
}"""
)
GLASS = (
    """#version 430
in vec2 p; out vec4 o;
uniform vec4 B[9]; uniform float Q[9]; uniform int N; uniform float K; uniform sampler2D sharp, soft; uniform vec2 res;
uniform vec4 top, bottom, rim; uniform float lens, alpha, shade, bez; uniform vec3 lamp; uniform vec3 lampc; uniform vec4 fill; uniform float sweep;
"""
    + SDF
    + """
float sd(vec2 p){ float d=1e4; for(int i=0;i<N;i++){ float e=box(p,B[i],Q[i]); if(K>.01){ float h=max(K-abs(d-e),0.)/K; d=min(d,e)-h*h*K*.25; } else d=min(d,e);} return d; }
void main(){
  float d=sd(p), w=max(fwidth(d),1e-5); float cov=clamp(.5-d/w,0.,1.);
  float s1=sd(p-vec2(0.,9.)), s2=sd(p-vec2(0.,2.));
  float sh=shade*(.40*exp(-max(s1,0.)/17.)+.22*exp(-max(s2,0.)/4.));
  sh*=1.-cov;
  if(cov<=0. && sh<.002) discard;
  vec2 e=vec2(.35,0.); vec2 g=vec2(sd(p+e.xy)-sd(p-e.xy),sd(p+e.yx)-sd(p-e.yx)); g/=max(length(g),1e-5);
  vec2 ns=vec2(dot(g,dFdx(p)),dot(g,dFdy(p))); float px=1./max(length(dFdx(p)),1e-6); ns/=max(length(ns),1e-6);
  float h=max(-d,0.), t=clamp(h/bez,0.,1.), ed=pow(1.-t,2.4);
  vec2 uv=gl_FragCoord.xy/res, off=ns*ed*lens*px/res;
  vec3 a=texture(soft,uv+off*.6).rgb;
  vec3 b=vec3(texture(sharp,uv+off*.86,1.5).r,texture(sharp,uv+off,1.5).g,texture(sharp,uv+off*1.14,1.5).b);
  vec3 c=mix(a,b,pow(1.-t,1.3)*.85);
  float lum=dot(a,vec3(.3,.59,.11)); 
  // like the program's own glass: the colours behind come through a little stronger than they are
  c=mix(vec3(dot(c,vec3(.3,.59,.11))),c,1.35);
  float yy=clamp((p.y-B[0].y)/max(B[0].w,1.),0.,1.); vec4 tn=mix(top,bottom,yy);
  c=mix(c,tn.rgb,tn.a*(1.-.42*ed));
  c=mix(c,fill.rgb*(1.12-.24*yy),fill.a);
  vec2 L=normalize(vec2(-.42,-.9)); float nl=dot(g,L);
  float line=smoothstep(1.5+w,.35,h)*smoothstep(-.4,.5,h);
  float hi=rim.a*(.75+2.6*pow(max(nl,0.),2.)+1.5*pow(max(-nl,0.),4.));
  float near=lamp.z>0.?exp(-pow(length(p-lamp.xy)/lamp.z,2.)):0.;
  c+=rim.rgb*line*hi; c+=lampc*near*(line*1.5+.16+ed*.35);
  float sw=exp(-pow((p.x+.45*p.y-sweep)/26.,2.)); c+=rim.rgb*sw*(line*.9+.075+ed*.12);
  o=vec4(c*cov*alpha, 0.); float al=cov*alpha; o.a=al+sh*alpha*(1.-al);
}"""
)
WALL = (
    """#version 430
in vec2 p; out vec4 o; uniform vec4 clip; uniform float clipr; uniform float dim; uniform vec4 rip[4]; uniform vec3 ripc; uniform vec4 org; uniform float alpha;
"""
    + SILK
    + SDF
    + """void main(){
  vec2 z=p; float li=0.;
  for(int i=0;i<4;i++) if(rip[i].w!=0.){ vec2 v=p-rip[i].xy; float l=length(v), k=(l-rip[i].z)/90.; float g=exp(-k*k); z-=v/max(l,1.)*g*rip[i].w*46.*(k); li+=g*abs(rip[i].w); }
  vec3 c=silk((z-org.xy)/org.z); c=c*dim+ripc*li*.22;
  float a=alpha; if(clip.z>0.){ float d=box(p,clip,clipr); a*=clamp(.5-d/max(fwidth(d),1e-5),0.,1.); }
  o=vec4(c*a,a);
}"""
)
LIGHT = """#version 430
in vec2 q; out vec4 o; uniform vec3 col; uniform float ringr, ringw, power, dark;
void main(){ float d=length(q*2.-1.); float a= ringw>0. ? exp(-pow((d-ringr)/ringw,2.))*smoothstep(1.,.92,d) : pow(max(1.-d,0.),power); o=vec4(col*a,a*dark); }"""
LINE = (
    """#version 430
in vec2 p; out vec4 o; uniform vec4 b; uniform float r,w; uniform vec4 col; uniform vec4 fillc;
"""
    + SDF
    + """void main(){ float d=box(p,b,r), f=max(fwidth(d),1e-5); float l=clamp(.5+(w*.5-abs(d+w*.5))/f,0.,1.), i=clamp(.5-d/f,0.,1.); vec4 c=fillc*i; vec4 k=col*l; o=k+c*(1.-k.a); }"""
)
COPY = '#version 430\nin vec2 uv; out vec4 o; uniform sampler2D tx; uniform float lod; void main(){ o=textureLod(tx,uv,lod); }'
BLUR = """#version 430
in vec2 uv; out vec4 o; uniform sampler2D tx; uniform vec2 dir; uniform float sg;
void main(){ vec4 c=texture(tx,uv); float n=1.; int R=int(min(ceil(sg*2.6),60.)); for(int i=1;i<=R;i+=2){ float a=float(i),b=a+1.,wa=exp(-a*a/(2.*sg*sg)),wb=exp(-b*b/(2.*sg*sg)),w=wa+wb,k=(a*wa+b*wb)/w; c+=(texture(tx,uv+dir*k)+texture(tx,uv-dir*k))*w; n+=2.*w; } o=c/n; }"""
# two pictures, one inside a circle that grows from where something happened
WIPE = """#version 430
in vec2 uv; out vec4 o; uniform sampler2D A,Bt; uniform vec3 C; uniform float amp; uniform vec2 res; uniform vec3 col; uniform float add;
vec3 at(sampler2D s, vec2 u, vec2 d, float e){ return vec3(texture(s,u+d*(1.-e)).r,texture(s,u+d).g,texture(s,u+d*(1.+e)).b); }
void main(){ vec2 px=vec2(uv.x*1920.,(1.-uv.y)*1080.), v=px-C.xy; float l=length(v), k=l-C.z; vec2 n=v/max(l,1.); n.y=-n.y;
  float band=exp(-pow(k/70.,2.)); vec2 d=n*band*amp*(-k/70.)*vec2(1./1920.,1./1080.)*60.;
  vec3 a=at(A,uv,d,.18), b=at(Bt,uv,d,.18); float m=smoothstep(.8,-.8,k/max(fwidth(k),1e-4)); vec3 c=mix(a,b,m);
  float rimm=exp(-pow(k/5.,2.)), hal=exp(-max(k,0.)/60.)*step(0.,k)+exp(min(k,0.)/130.)*step(k,0.);
  c+=col*(rimm*.95+hal*.32)*add; o=vec4(c,1.); }"""
ADD = '#version 430\nin vec2 uv; out vec4 o; uniform sampler2D tx; uniform float k; void main(){ vec3 c=max(texture(tx,uv).rgb,0.); o=vec4(pow(c,vec3(2.2))*k,1.); }'
BRIGHT = '#version 430\nin vec2 uv; out vec4 o; uniform sampler2D tx; uniform float th; void main(){ vec3 c=textureLod(tx,uv,2.).rgb; float l=max(c.r,max(c.g,c.b)); o=vec4(c*smoothstep(th,th+.7,l),1.); }'
POST = """#version 430
in vec2 uv; uniform sampler2D tx,b1,b2; uniform float bloom,vig,seed,grain,fade; uniform vec2 res; 
layout(location=0) out vec4 o;
float hash(vec3 p){ p=fract(p*.1031); p+=dot(p,p.zyx+31.32); return fract((p.x+p.y)*p.z); }
vec3 rgb(vec2 u){ vec3 c=texture(tx,u).rgb+bloom*(texture(b1,u).rgb*.55+texture(b2,u).rgb*.6); vec2 k=(u-.5)*vec2(1.,.82); c*=1.-vig*smoothstep(.12,.62,dot(k,k)*2.2);
  c=max(c,0.); vec3 hi=1.-exp(-(c-.86)/.14*1.)*.14; c=mix(c,hi,step(.86,c)); return pow(c,vec3(1./2.2))*fade; }
void main(){
#ifdef Y
  vec3 c=rgb(uv); vec2 g=floor(gl_FragCoord.xy); float n=hash(vec3(g,seed))+hash(vec3(g+7.,seed+3.))-1.; float l=dot(c,vec3(.2126,.7152,.0722));
  l+=n*(grain*(1.-.6*l)); o=vec4((16.+219.*clamp(l,0.,1.)+ (hash(vec3(g,seed+9.))-.5))/255.);
#elif defined(UV)
  vec3 c=rgb(uv); vec2 g=floor(gl_FragCoord.xy); float l=dot(c,vec3(.2126,.7152,.0722)); float d=hash(vec3(g,seed+5.))-.5;
  o=vec4((128.+224.*(c.b-l)/1.8556+d)/255.,(128.+224.*(c.r-l)/1.5748-d)/255.,0.,1.);
#else
  vec3 c=rgb(uv); vec2 g=floor(gl_FragCoord.xy); float n=hash(vec3(g,seed))+hash(vec3(g+7.,seed+3.))-1.; o=vec4(c+n*grain*(1.-.6*dot(c,vec3(.33))),1.);
#endif
}"""


def hexa(h, a=1.0):
    return (*rgb(h), a)


FONT = 'C:/Windows/Fonts/SegUIVar.ttf'


def font(size, weight=600, opt=36):
    f = ImageFont.truetype(FONT, size)
    f.set_variation_by_axes([weight, opt])
    return f


class Stage(GL):
    def __init__(s, w, h):
        super().__init__(w, h)
        c = s.ctx
        c.enable(M.BLEND)
        s.k = w / 1920
        q = c.buffer(np.array([-1, -1, 1, -1, -1, 1, 1, 1], 'f4').tobytes())

        def prog(fs, vs=QVS):
            p = c.program(vertex_shader=vs, fragment_shader=fs)
            return p, (c.simple_vertex_array(p, q if vs is QVS else s.tri, 'in_pos'))

        s.P = {k: prog(v) for k, v in dict(pic=PIC, glass=GLASS, wall=WALL, light=LIGHT, line=LINE).items()}
        s.F = {
            k: prog(v, VS)
            for k, v in dict(
                copy=COPY,
                blur=BLUR,
                wipe=WIPE,
                add=ADD,
                bright=BRIGHT,
                post=POST,
                y=POST.replace('#version 430', '#version 430\n#define Y'),
                uv=POST.replace('#version 430', '#version 430\n#define UV'),
            ).items()
        }
        s.A = s.fbo(w, h, mip=True)
        s.B = s.fbo(w, h, mip=True)
        s.C = s.fbo(w, h)
        s.b = [s.fbo(w // 8, h // 8) for _ in range(2)]
        s.sharp = s.fbo(w, h, mip=True)
        s.acc = s.fbo(w, h, 'f4', mip=True)
        s.bl = [s.fbo(w // 4, h // 4) for _ in range(2)]
        s.bl2 = [s.fbo(w // 16, h // 16) for _ in range(2)]
        s.outy = s.fbo(w, h, 'f1', 1)
        s.outuv = s.fbo(w // 2, h // 2, 'f1', 2)
        s.out = s.fbo(w, h, 'f1', 3)
        s.tx = {}
        s.words = {}
        s.cur = s.A

    # -- pictures
    def load(s, path, im=None):
        if path not in s.tx:
            im = (im or Image.open(path)).convert('RGBA')
            a = np.asarray(im).astype('f4')
            a[..., :3] *= a[..., 3:] / 255
            t = s.ctx.texture(im.size, 4, (a + 0.5).astype('u1').tobytes())
            t.repeat_x = t.repeat_y = False
            t.build_mipmaps()
            t.filter = (M.LINEAR_MIPMAP_LINEAR, M.LINEAR)
            t.anisotropy = 8.0
            s.tx[path] = t
        return s.tx[path]

    def begin(s, target, bg=(0, 0, 0)):
        s.cur = target
        target.use()
        s.ctx.clear(*bg, 1.0)

    def go(s, name, mvp, R, add=False, **u):
        p, v = s.P[name]
        p['mvp'].write(mvp.T.astype('f4').tobytes())
        p['R'].value = tuple(R)
        setu(p, **u)
        s.ctx.blend_func = (M.ONE, M.ONE_MINUS_SRC_ALPHA)
        v.render(M.TRIANGLE_STRIP)

    def wall(
        s, mvp, R, pal, time, light=0.0, dim=1.0, rip=(), ripc=(1, 1, 1), org=(0, 0, 1080, 0), clip=(0, 0, 0, 0), clipr=0.0, alpha=1.0
    ):
        rip = [tuple(r) for r in rip][:4] + [(0, 0, 0, 0)] * (4 - min(len(rip), 4))
        s.go(
            'wall',
            mvp,
            R,
            pal=[rgb(c) for c in PAL[pal]] if isinstance(pal, str) else pal,
            time=time,
            light=light,
            dim=dim,
            rip=rip,
            ripc=ripc,
            org=org,
            clip=clip,
            clipr=clipr,
            alpha=alpha,
        )

    def frost(s, sigma):
        """What is behind the glass from now on: a sharp copy and a soft one."""
        s.cur.t.build_mipmaps()
        s.cur.t.use(0)
        s.ctx.blend_func = (M.ONE, M.ZERO)
        s.sharp.use()
        p, v = s.F['copy']
        setu(p, tx=0, lod=0.0)
        v.render()
        s.sharp.t.build_mipmaps()
        s.b[0].use()
        setu(p, lod=max(0.0, math.log2(8)))
        v.render()
        p, v = s.F['blur']
        sg = max(0.6, sigma * s.k / 8)
        for i in range(2):
            s.b[i].t.use(0)
            s.b[1 - i].use()
            setu(p, tx=0, dir=((1 / s.b[0].width, 0) if i == 0 else (0, 1 / s.b[0].height)), sg=sg)
            v.render()
        s.cur.use()

    def glass(
        s,
        mvp,
        boxes,
        radii,
        th,
        K=0.0,
        lens=15.0,
        alpha=1.0,
        shade=1.0,
        bez=11.0,
        lamp=(0, 0, 0),
        lampc=(0, 0, 0),
        fill=(0, 0, 0, 0),
        sweep=-1e5,
        clear=0.0,
    ):
        n = len(boxes)
        x0 = min(b[0] for b in boxes) - 70
        y0 = min(b[1] for b in boxes) - 60
        x1 = max(b[0] + b[2] for b in boxes) + 70
        y1 = max(b[1] + b[3] for b in boxes) + 90
        s.sharp.t.use(0)
        s.b[0].t.use(1)
        f = lambda c: (c[0], c[1], c[2], c[3] * (1 - clear))
        s.go(
            'glass',
            mvp,
            (x0, y0, x1 - x0, y1 - y0),
            B=[tuple(b) for b in boxes] + [(0, 0, 0, 0)] * (9 - n),
            Q=list(radii) + [0.0] * (9 - n),
            N=n,
            K=float(K),
            sharp=0,
            soft=1,
            res=(s.w, s.h),
            top=f(th['top']),
            bottom=f(th['bottom']),
            rim=tuple(th['rim']),
            lens=lens,
            alpha=alpha,
            shade=shade,
            bez=bez,
            lamp=lamp,
            lampc=lampc,
            fill=fill,
            sweep=sweep,
        )

    def pic(s, mvp, tex, R, alpha=1.0, src=(0, 0, 1, 1), clip=(0, 0, 0, 0), clipr=0.0, sat=1.0, tint=(0, 0, 0, 0), bias=-0.35, glow=0.0):
        if alpha <= 0.002:
            return
        t = s.load(tex) if isinstance(tex, str) else tex
        t.use(0)
        s.go('pic', mvp, R, tx=0, src=src, alpha=alpha, clip=clip, clipr=clipr, sat=sat, tint=tint, bias=bias, glow=glow)

    def light(s, mvp, x, y, r, col, k=1.0, power=2.2, ring=0.0, width=0.0):
        if k <= 0.002:
            return
        s.go('light', mvp, (x - r, y - r, 2 * r, 2 * r), col=tuple(c * k for c in col), ringr=ring, ringw=width, power=power, dark=0.0)

    def shade(s, mvp, x, y, w, h, k):
        """A soft shadow without an edge, for words to stand on."""
        if k > 0.002:
            s.go('light', mvp @ T(x, y) @ S(w, h), (-1, -1, 2, 2), col=(0, 0, 0), ringr=0.0, ringw=0.0, power=1.35, dark=k)

    def line(s, mvp, b, r, w, col, fill=(0, 0, 0, 0)):
        pm = lambda c: (c[0] * c[3], c[1] * c[3], c[2] * c[3], c[3])
        s.go('line', mvp, (b[0] - 4, b[1] - 4, b[2] + 8, b[3] + 8), b=tuple(b), r=r, w=w, col=pm(col), fillc=pm(fill))

    # -- words: drawn once, sharp and out of focus
    def word(s, text, size, weight=600, opt=36):
        k = (text, size, weight, opt)
        if k not in s.words:
            q = 2
            f = font(size * q, weight, opt)
            w = f.getlength(text)
            m = int(size * 0.9) * q
            H = int(size * 1.5) * q
            lv = []
            im = Image.new('L', (int(w) + 2 * m, H + 2 * m))
            ImageDraw.Draw(im).text((m, m + int(size * 1.12) * q), text, font=f, fill=255, anchor='ls')
            for sg in (0, 3, 8, 18, 36):
                a = im if sg == 0 else im.filter(ImageFilter.GaussianBlur(sg * q * size / 96))
                a = np.asarray(a)
                b = np.repeat(a[..., None], 4, 2)
                t = s.ctx.texture((im.width, im.height), 4, b.tobytes())
                t.repeat_x = t.repeat_y = False
                t.build_mipmaps()
                t.filter = (M.LINEAR_MIPMAP_LINEAR, M.LINEAR)
                lv.append(t)
            s.words[k] = (lv, w / q, im.width / q, im.height / q, m / q)
        return s.words[k]

    def say(s, mvp, text, x, y, size, col, alpha=1.0, blur=0.0, weight=600, opt=36, shadow=0.0, anchor='l', scale=1.0):
        """One word (or line) with its baseline at y; blur 0..4 steps out of focus."""
        lv, w, W, H, m = s.word(text, size, weight, opt)
        if alpha <= 0.002:
            return w
        if anchor == 'm':
            x -= w / 2
        R = (x - m, y - m - int(size * 1.12), W, H)
        mv = mvp if scale == 1 else mvp @ around(x + w / 2, y - size * 0.34, S(scale))
        if shadow > 0:
            s.pic(mv, lv[3], (R[0], R[1] + 3, R[2], R[3]), alpha * shadow, tint=(0, 0, 0, 1), bias=0)
        b = clamp(blur, 0, 3.999)
        i = int(b)
        f = b - i
        a = lambda k: tuple(col) + (1.0,)
        s.pic(mv, lv[i], R, alpha * (1 - f), tint=a(0), bias=-0.3 if i == 0 else 0)
        s.pic(mv, lv[i + 1], R, alpha * f, tint=a(0), bias=0)
        return w

    # -- putting it together
    def wipe(s, A, B, C, cx, cy, r, amp, col, add):
        s.ctx.blend_func = (M.ONE, M.ZERO)
        C.use()
        A.t.use(0)
        B.t.use(1)
        p, v = s.F['wipe']
        setu(p, A=0, Bt=1, C=(cx, cy, r), amp=amp, res=(s.w, s.h), col=col, add=add)
        v.render()

    def expose(s, f, n, first):
        s.acc.use()
        if first:
            s.ctx.clear(0, 0, 0, 1)
        s.ctx.blend_func = (M.ONE, M.ONE)
        f.t.use(0)
        p, v = s.F['add']
        setu(p, tx=0, k=1.0 / n)
        v.render()

    def develop(s, seed, bloom=0.5, vig=0.5, grain=0.012, fade=1.0, th=0.42, nv12=True):
        s.ctx.blend_func = (M.ONE, M.ZERO)
        s.acc.t.build_mipmaps()
        s.acc.t.use(0)
        s.bl[0].use()
        p, v = s.F['bright']
        setu(p, tx=0, th=th)
        v.render()

        def bl(fb, sg):
            p, v = s.F['blur']
            for i in range(2):
                fb[i].t.use(0)
                fb[1 - i].use()
                setu(p, tx=0, dir=((1 / fb[0].width, 0) if i == 0 else (0, 1 / fb[0].height)), sg=sg)
                v.render()

        bl(s.bl, 11 * s.k * 0.5)
        s.bl[0].t.use(0)
        s.bl2[0].use()
        p, v = s.F['copy']
        setu(p, tx=0, lod=0.0)
        v.render()
        bl(s.bl2, 14 * s.k * 0.5)
        s.acc.t.use(0)
        s.bl[0].t.use(1)
        s.bl2[0].t.use(2)
        for n, f in (('y', s.outy), ('uv', s.outuv)) if nv12 else (('post', s.out),):
            f.use()
            p, v = s.F[n]
            setu(p, tx=0, b1=1, b2=2, bloom=bloom, vig=vig, seed=float(seed % 977), grain=grain, fade=fade, res=(s.w, s.h))
            v.render()
        if nv12:
            y = np.frombuffer(s.outy.read(components=1, alignment=1), 'u1').reshape(s.h, s.w)[::-1]
            u = np.frombuffer(s.outuv.read(components=2, alignment=1), 'u1').reshape(s.h // 2, s.w)[::-1]
            return y.tobytes() + u.tobytes()
        return np.frombuffer(s.out.read(components=3, alignment=1), 'u1').reshape(s.h, s.w, 3)[::-1]
