"""Disegna le icone dell'app (labirinto circolare con una stella al centro).

Uso: python tools/icone.py   (serve Pillow: pip install pillow)
Scrive icons/icon.svg e i PNG 192, 512, maskable 512 e apple-touch 180.
"""
import math
from pathlib import Path
from PIL import Image, ImageDraw

OUT = Path(__file__).resolve().parent.parent / 'icons'
BG_TOP, BG_BOT = (44, 22, 92), (11, 8, 20)
RING = (177, 140, 255)
STAR = (255, 209, 102)
# anelli: raggio (su 512) e varchi in gradi (inizio, fine), 0° = destra, senso orario
RINGS = [
    (196, [(250, 290)]),
    (152, [(60, 100), (200, 215)]),
    (108, [(150, 195), (330, 345)]),
    (64, [(275, 320)]),
]
# raggi di collegamento tra anelli: (angolo, r_da, r_a)
SPOKES = [(20, 152, 196), (240, 108, 152), (100, 64, 108)]
WIDTH = 22


def arcs(gaps):
    """Archi pieni (inizio, fine) dati i varchi."""
    gaps = sorted(gaps)
    out = []
    for i, (a, b) in enumerate(gaps):
        nxt = gaps[(i + 1) % len(gaps)][0] + (360 if i + 1 == len(gaps) else 0)
        out.append((b, nxt))
    return out


def star_points(cx, cy, r_out, r_in, n=5, rot=-90):
    pts = []
    for i in range(n * 2):
        r = r_out if i % 2 == 0 else r_in
        a = math.radians(rot + i * 180 / n)
        pts.append((cx + r * math.cos(a), cy + r * math.sin(a)))
    return pts


def png(size, scale=1.0, rounded=True):
    k = 4  # sovracampionamento per bordi morbidi
    S = size * k
    img = Image.new('RGBA', (S, S), (0, 0, 0, 0))
    grad = Image.new('RGBA', (S, S))
    gd = ImageDraw.Draw(grad)
    for y in range(S):
        t = y / (S - 1)
        gd.line([(0, y), (S, y)], fill=tuple(int(BG_TOP[i] + (BG_BOT[i] - BG_TOP[i]) * t) for i in range(3)) + (255,))
    mask = Image.new('L', (S, S), 0)
    ImageDraw.Draw(mask).rounded_rectangle([0, 0, S - 1, S - 1], radius=int(S * 0.19) if rounded else 0, fill=255)
    img.paste(grad, (0, 0), mask)
    d = ImageDraw.Draw(img)
    f = S / 512 * scale
    c = S / 2
    w = max(1, int(WIDTH * f))
    for r, gaps in RINGS:
        rr = r * f
        for a, b in arcs(gaps):
            d.arc([c - rr, c - rr, c + rr, c + rr], a, b, fill=RING, width=w)
            for ang in (a, b):  # estremità arrotondate
                x, y = c + (rr - w / 2) * math.cos(math.radians(ang)), c + (rr - w / 2) * math.sin(math.radians(ang))
                d.ellipse([x - w / 2, y - w / 2, x + w / 2, y + w / 2], fill=RING)
    for ang, r1, r2 in SPOKES:
        a = math.radians(ang)
        p1 = (c + (r1 - WIDTH / 2) * f * math.cos(a), c + (r1 - WIDTH / 2) * f * math.sin(a))
        p2 = (c + (r2 - WIDTH / 2) * f * math.cos(a), c + (r2 - WIDTH / 2) * f * math.sin(a))
        d.line([p1, p2], fill=RING, width=w)
    d.polygon(star_points(c, c, 34 * f, 14 * f), fill=STAR)
    return img.resize((size, size), Image.LANCZOS)


def svg():
    parts = ['<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">',
             '<defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1">'
             '<stop offset="0" stop-color="#2c165c"/><stop offset="1" stop-color="#0b0814"/></linearGradient></defs>',
             '<rect width="512" height="512" rx="97" fill="url(#g)"/>',
             '<g fill="none" stroke="#b18cff" stroke-width="%d" stroke-linecap="round">' % WIDTH]
    c = 256
    for r, gaps in RINGS:
        rr = r - WIDTH / 2
        for a, b in arcs(gaps):
            x1, y1 = c + rr * math.cos(math.radians(a)), c + rr * math.sin(math.radians(a))
            x2, y2 = c + rr * math.cos(math.radians(b)), c + rr * math.sin(math.radians(b))
            large = 1 if (b - a) % 360 > 180 else 0
            parts.append('<path d="M%.1f %.1fA%.1f %.1f 0 %d 1 %.1f %.1f"/>' % (x1, y1, rr, rr, large, x2, y2))
    for ang, r1, r2 in SPOKES:
        a = math.radians(ang)
        parts.append('<path d="M%.1f %.1fL%.1f %.1f"/>' % (
            c + (r1 - WIDTH / 2) * math.cos(a), c + (r1 - WIDTH / 2) * math.sin(a),
            c + (r2 - WIDTH / 2) * math.cos(a), c + (r2 - WIDTH / 2) * math.sin(a)))
    parts.append('</g>')
    parts.append('<path fill="#ffd166" d="M%s Z"/>' % ' L'.join('%.1f %.1f' % p for p in star_points(c, c, 34, 14)))
    parts.append('</svg>')
    return ''.join(parts)


def main():
    OUT.mkdir(exist_ok=True)
    (OUT / 'icon.svg').write_text(svg(), encoding='utf-8')
    png(192).save(OUT / 'icon-192.png')
    png(512).save(OUT / 'icon-512.png')
    png(512, scale=0.78, rounded=False).save(OUT / 'icon-maskable-512.png')
    png(180, rounded=False).save(OUT / 'apple-touch-icon.png')
    print('Icone scritte in', OUT)


if __name__ == '__main__':
    main()
