# The invitation to the Discord server in the readme: card.py out.webp
import sys

sys.path.insert(0, 'film/src')
from stage import *

W, H = 1920, 424
TOP = 540 - H // 2  # the card is cut out of the middle of a picture of 1920 x 1080
WHITE = (0.975, 0.972, 1.0)
SOFT = (0.80, 0.79, 0.90)
VIOLET = (0.545, 0.482, 1.0)
GLASS_ = dict(top=(0.130, 0.110, 0.230, 0.50), bottom=(0.075, 0.062, 0.150, 0.62), rim=(1, 1, 1, 0.20))
# What there is, with signs from the font the program uses too.
ISLANDS = [('\ue897', 'help'), ('\ue790', 'showcase'), ('\ue943', 'development'), ('\ue789', 'announcements')]


def sign(s, ch, size):
    """One sign of the icon font as a picture."""
    f = ImageFont.truetype('C:/Windows/Fonts/SegoeIcons.ttf', size * 4)
    im = Image.new('L', (size * 6, size * 6))
    ImageDraw.Draw(im).text((size * 3, size * 3), ch, font=f, fill=255, anchor='mm')
    return s.load('sign' + ch, Image.merge('RGBA', [im.point(lambda v: 255)] * 3 + [im]))


def draw(s):
    s.wall(FLAT, (0, 0, 1920, 1080), 'violet', 3.4, dim=0.92, org=(-160, 180, 1300, 0))
    s.light(FLAT, 960, 500, 760, VIOLET, 0.34, 1.7)
    s.frost(22)

    # The pill, grown to say something
    x, y, w, h = 150, TOP + 55, 1620, 200
    s.glass(FLAT, [(x, y, w, h)], [64], GLASS_, lens=20, bez=18, lamp=(x + w - 190, y + h / 2, 420), lampc=tuple(c * 0.30 for c in VIOLET), sweep=1010)
    q = 124
    a, b = x + 38, y + (h - q) / 2
    s.glass(FLAT, [(a, b, q, q)], [36], dict(top=(0, 0, 0, 0), bottom=(0, 0, 0, 0), rim=(1, 1, 1, 0.34)), lens=0, bez=10, shade=0.9, fill=(0.345, 0.396, 0.949, 1.0))
    s.pic(FLAT, 'film/src/discord.png', (a + 21, b + 21, q - 42, q - 42), bias=-0.6)
    s.say(FLAT, 'Join us on Discord', a + q + 40, y + 96, 70, WHITE, shadow=0.25)
    s.say(FLAT, 'Get help, show your desktop, talk to the people who build it', a + q + 42, y + 150, 35, SOFT, weight=500, opt=24)

    # Its button
    f = font(42, 650).getlength('Join')
    bw, bh = f + 128, 96
    bx, by = x + w - bw - 44, y + (h - bh) / 2
    s.light(FLAT, bx + bw / 2, by + bh / 2, 230, VIOLET, 0.30, 1.8)
    s.glass(FLAT, [(bx, by, bw, bh)], [bh / 2], dict(top=(0, 0, 0, 0), bottom=(0, 0, 0, 0), rim=(1, 1, 1, 0.5)), lens=0, bez=12, shade=0.8, fill=(0.93, 0.92, 1.0, 1.0))
    ink = (0.05, 0.03, 0.14)
    s.say(FLAT, 'Join', bx + 38, by + 63, 42, ink, weight=650)
    s.pic(FLAT, sign(s, '\ue72a', 32), (bx + 38 + f + 10, by + bh / 2 - 24, 48, 48), tint=ink + (1.0,), bias=-0.6)

    # The bar: one island for each place
    ih, gap = 82, 20
    size = [font(33, 600, 24).getlength(n) + 112 for _, n in ISLANDS]
    ix, iy = 960 - (sum(size) + gap * 3) / 2, y + h + 32
    for (ch, name), iw in zip(ISLANDS, size):
        s.glass(FLAT, [(ix, iy, iw, ih)], [ih / 2], GLASS_, lens=15, bez=13)
        s.pic(FLAT, sign(s, ch, 34), (ix + 26, iy + ih / 2 - 25.5, 51, 51), alpha=0.95, bias=-0.6)
        s.say(FLAT, name, ix + 80, iy + 53, 33, WHITE, opt=24)
        ix += iw + gap


def card(s):
    s.begin(s.A)
    draw(s)
    s.expose(s.A, 1, True)
    im = Image.fromarray(s.develop(1, bloom=0.16, vig=0.0, nv12=False, grain=0.0)).resize((1920, 1080), Image.LANCZOS).crop((0, TOP, W, TOP + H))
    mask = Image.new('L', (W * 4, H * 4))
    ImageDraw.Draw(mask).rounded_rectangle((0, 0, W * 4 - 1, H * 4 - 1), 44 * 4, fill=255)
    im.putalpha(mask.resize((W, H), Image.LANCZOS))
    return im


if __name__ == '__main__':
    card(Stage(3840, 2160)).save(sys.argv[1], quality=92, method=6)
