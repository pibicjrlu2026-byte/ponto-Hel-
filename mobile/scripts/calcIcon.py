# Ícone: calculadora escura com sinais rosa (o app abre disfarçado de calculadora).
# Uso: python3 mobile/scripts/calcIcon.py <pasta de saída> (precisa do Pillow).
import sys
from PIL import Image, ImageDraw

BG = (31, 26, 30, 255)        # fundo do app (#1F1A1E)
BODY = (46, 39, 45, 255)
DISPLAY = (24, 20, 23, 255)
KEY = (70, 61, 68, 255)
OPKEY = (60, 42, 54, 255)
PINK = (234, 132, 190, 255)
PINK_SOFT = (234, 180, 211, 255)
SS = 4

def draw(size, bg=True, body_frac=0.62, mono=False):
    S = size * SS
    img = Image.new("RGBA", (S, S), BG if bg else (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    W = S * body_frac; H = W * 1.3
    x0 = (S - W) / 2; y0 = (S - H) / 2
    white = (255, 255, 255, 255); clear = (0, 0, 0, 0)
    body = white if mono else BODY
    d.rounded_rectangle([x0, y0, x0 + W, y0 + H], radius=W * 0.14, fill=body)
    pad = W * 0.09
    dh = H * 0.22
    d.rounded_rectangle([x0 + pad, y0 + pad, x0 + W - pad, y0 + pad + dh], radius=W * 0.05, fill=clear if mono else DISPLAY)
    # traço rosa no visor, como um número
    ly = y0 + pad + dh * 0.62
    if not mono:
        d.rounded_rectangle([x0 + W * 0.52, ly - W * 0.022, x0 + W - pad * 1.8, ly + W * 0.022], radius=W * 0.02, fill=PINK_SOFT)
    gx0 = x0 + pad; gy0 = y0 + pad * 2 + dh
    gw = W - 2 * pad; gh = (y0 + H - pad) - gy0
    gap = gw * 0.06
    kw = (gw - 3 * gap) / 4; kh = (gh - 3 * gap) / 4
    ops = ["div", "mul", "minus", "plus"]
    for r in range(4):
        for c in range(4):
            kx = gx0 + c * (kw + gap); ky = gy0 + r * (kh + gap)
            box = [kx, ky, kx + kw, ky + kh]
            if c < 3:
                eq = (r == 3 and c == 2)
                d.rounded_rectangle(box, radius=min(kw, kh) * 0.3, fill=clear if mono else (OPKEY if eq else KEY))
                if eq: sign(d, "eq", box, clear if mono else PINK, kw)
            else:
                d.rounded_rectangle(box, radius=min(kw, kh) * 0.3, fill=clear if mono else OPKEY)
                sign(d, ops[r], box, white if mono else PINK, kw)
    return img.resize((size, size), Image.LANCZOS)

def sign(d, kind, box, color, kw):
    cx = (box[0] + box[2]) / 2; cy = (box[1] + box[3]) / 2
    L = kw * 0.27; t = kw * 0.075
    def h(y=cy): d.rounded_rectangle([cx - L, y - t, cx + L, y + t], radius=t, fill=color)
    def v(): d.rounded_rectangle([cx - t, cy - L, cx + t, cy + L], radius=t, fill=color)
    if kind == "plus": h(); v()
    elif kind == "minus": h()
    elif kind == "eq": h(cy - L * 0.45); h(cy + L * 0.45)
    elif kind == "div":
        h(); r = t * 1.15
        for y in (cy - L * 0.7, cy + L * 0.7): d.ellipse([cx - r, y - r, cx + r, y + r], fill=color)
    elif kind == "mul":
        # X com dois traços diagonais
        import math
        for a in (45, -45):
            dx = math.cos(math.radians(a)) * L * 0.95; dy = math.sin(math.radians(a)) * L * 0.95
            d.line([cx - dx, cy - dy, cx + dx, cy + dy], fill=color, width=int(t * 2))
            for px, py in ((cx - dx, cy - dy), (cx + dx, cy + dy)):
                d.ellipse([px - t, py - t, px + t, py + t], fill=color)

out = sys.argv[1]
draw(1024).convert("RGB").save(f"{out}/icon.png", optimize=True)
draw(512, bg=False, body_frac=0.46).save(f"{out}/android-icon-foreground.png", optimize=True)
Image.new("RGB", (512, 512), BG[:3]).save(f"{out}/android-icon-background.png", optimize=True)
draw(432, bg=False, body_frac=0.46, mono=True).save(f"{out}/android-icon-monochrome.png", optimize=True)
draw(48, body_frac=0.8).save(f"{out}/favicon.png", optimize=True)
draw(180).convert("RGB").save(f"{out}/apple-touch-icon.png", optimize=True)
draw(512).convert("RGB").save(f"{out}/icon-512.png", optimize=True)
draw(192).convert("RGB").save(f"{out}/icon-192.png", optimize=True)
