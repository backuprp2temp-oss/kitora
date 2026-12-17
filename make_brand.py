"""Create Kitora brand assets: SVG marks, PNG icons, favicon and social cards."""
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont, ImageFilter

BASE = Path(__file__).resolve().parent
MIRROR = BASE / "mirror"
OG = MIRROR / "og"
FONTS = Path("C:/Windows/Fonts")

BG = (7, 8, 10)
TILE = (13, 16, 20)
TILE_EDGE = (43, 48, 56)
INK = (243, 245, 247)
INK_2 = (167, 174, 185)
MUTED = (126, 134, 147)
ACCENT = (255, 107, 61)


def mark_svg(tile_stroke="#2b3038", stroke=2.6, rounded=8, size=32):
    return (
        f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {size} {size}">'
        f'<rect x="1" y="1" width="{size - 2}" height="{size - 2}" rx="{rounded}" fill="#0d1014" stroke="{tile_stroke}" stroke-width="1.2"/>'
        f'<path d="M10.5 8.5v15M21.5 8.5 11.4 16l10.1 7.5" fill="none" stroke="#f3f5f7" stroke-width="{stroke}" stroke-linecap="round" stroke-linejoin="round"/>'
        f'<circle cx="23.7" cy="22.9" r="2.3" fill="#ff6b3d"/>'
        f'</svg>'
    )


(BASE / "favicon.svg").write_text(mark_svg(stroke=3.0), encoding="utf-8")
(MIRROR / "icon.svg").write_text(mark_svg(), encoding="utf-8")


def render_icon(size, pad_ratio=0.0, rounded_ratio=0.22, bg=None):
    """Draw the Kitora mark at 4x for crisp anti-aliasing."""
    S = size * 4
    img = Image.new("RGBA", (S, S), (0, 0, 0, 0) if bg is None else bg + (255,))
    d = ImageDraw.Draw(img)
    pad = int(S * pad_ratio)
    x0, y0, x1, y1 = pad, pad, S - pad - 1, S - pad - 1
    d.rounded_rectangle((x0, y0, x1, y1), radius=int((x1 - x0) * rounded_ratio), fill=TILE + (255,), outline=TILE_EDGE + (255,), width=max(2, int(S * 0.012)))
    # Map SVG 32-unit coordinates onto the tile.
    span = (x1 - x0)

    def p(x, y):
        return (x0 + (x - 1) / 30 * span, y0 + (y - 1) / 30 * span)

    w = max(2, int(span / 30 * 2.9))
    r = w / 2
    # Stem
    (ax, ay), (bx, by) = p(10.5, 8.5), p(10.5, 23.5)
    d.line((ax, ay, bx, by), fill=INK + (255,), width=w)
    d.ellipse((ax - r, ay - r, ax + r, ay + r), fill=INK + (255,))
    d.ellipse((bx - r, by - r, bx + r, by + r), fill=INK + (255,))
    # Chevron
    for (u, v) in [((21.5, 8.5), (11.4, 16)), ((11.4, 16), (21.5, 23.5))]:
        (ux, uy), (vx, vy) = p(*u), p(*v)
        d.line((ux, uy, vx, vy), fill=INK + (255,), width=w)
        d.ellipse((ux - r, uy - r, ux + r, uy + r), fill=INK + (255,))
    # Join of chevron
    jx, jy = p(11.4, 16)
    d.ellipse((jx - r, jy - r, jx + r, jy + r), fill=INK + (255,))
    # Ember dot
    (dx, dy) = p(23.7, 22.9)
    dr = span / 30 * 2.5
    d.ellipse((dx - dr, dy - dr, dx + dr, dy + dr), fill=ACCENT + (255,))
    return img.resize((size, size), Image.LANCZOS)


# App icons (opaque dark ground so they sit cleanly on any OS dock).
for name, size in [("icon-192.png", 192), ("icon-512.png", 512), ("apple-touch-icon.png", 180), ("logo.png", 512)]:
    bg = (7, 8, 10) if name != "apple-touch-icon.png" else (7, 8, 10)
    icon = render_icon(size, pad_ratio=0.12, rounded_ratio=0.22, bg=bg)
    icon.save(MIRROR / name, optimize=True)

ico = render_icon(256, pad_ratio=0.06, rounded_ratio=0.22, bg=None)
ico.save(MIRROR / "favicon.ico", sizes=[(16, 16), (32, 32), (48, 48), (64, 64)])


def font(name, size):
    return ImageFont.truetype(str(FONTS / name), size)


# ---------- Social card ----------
W, H = 1200, 630
og = Image.new("RGB", (W, H), BG)
d = ImageDraw.Draw(og)

# Faint grid
for x in range(0, W, 60):
    d.line((x, 0, x, H), fill=(13, 15, 19), width=1)
for y in range(0, H, 60):
    d.line((0, y, W, y), fill=(13, 15, 19), width=1)

# Ember + white glow, blended softly
glow = Image.new("RGB", (W, H), (0, 0, 0))
gd = ImageDraw.Draw(glow)
gd.ellipse((700, -260, 1500, 420), fill=(46, 20, 12))
gd.ellipse((150, -320, 1050, 320), fill=(16, 17, 21))
glow = glow.filter(ImageFilter.GaussianBlur(120))
og = Image.blend(og, Image.blend(og, glow, 0.55), 0.75)
d = ImageDraw.Draw(og)

# Mark + wordmark
tile = 56
tx, ty = 76, 62
k = tile / 32.0
d.rounded_rectangle((tx, ty, tx + tile, ty + tile), radius=int(8 * k), fill=TILE, outline=TILE_EDGE, width=1)
sw = 3
d.line((tx + 10.5 * k, ty + 8.5 * k, tx + 10.5 * k, ty + 23.5 * k), fill=INK, width=sw)
d.line((tx + 21.5 * k, ty + 8.5 * k, tx + 11.4 * k, ty + 16 * k), fill=INK, width=sw)
d.line((tx + 11.4 * k, ty + 16 * k, tx + 21.5 * k, ty + 23.5 * k), fill=INK, width=sw)
for (u, v) in [(10.5, 8.5), (10.5, 23.5), (21.5, 8.5), (11.4, 16), (21.5, 23.5)]:
    d.ellipse((tx + u * k - sw / 2, ty + v * k - sw / 2, tx + u * k + sw / 2, ty + v * k + sw / 2), fill=INK)
d.ellipse((tx + 23.7 * k - 4, ty + 22.9 * k - 4, tx + 23.7 * k + 4, ty + 22.9 * k + 4), fill=ACCENT)
d.text((tx + tile + 20, ty + 8), "Kitora", font=font("segoeuib.ttf", 34), fill=INK)

# Headline
d.text((72, 186), "Every file job.", font=font("segoeuib.ttf", 86), fill=INK)
d.text((72, 288), "Done on your device.", font=font("segoeuib.ttf", 86), fill=(138, 146, 160))
d.text((76, 418), "551 browser tools for PDFs, images, data and code.", font=font("segoeui.ttf", 29), fill=INK_2)

# Hairline + stats
d.line((76, 510, W - 76, 510), fill=(28, 31, 37), width=1)
stats = [("551", "TOOLS"), ("12", "CATEGORIES"), ("0", "UPLOADS"), ("100%", "FREE")]
x = 76
mono = font("consolab.ttf", 19)
big = font("segoeuib.ttf", 34)
for i, (num, label) in enumerate(stats):
    d.text((x, 540), num, font=big, fill=INK)
    d.text((x + 78, 553), label, font=mono, fill=MUTED)
    x += 272

og_path = OG / "site.png"
og.save(og_path, optimize=True)
og.save(BASE / "share.jpg", quality=90, optimize=True)
count = 0
for p in OG.glob("*.png"):
    if p != og_path:
        p.write_bytes(og_path.read_bytes())
        count += 1

# Landing-level favicon fallback (ico) alongside index.html
ico.save(BASE / "favicon.ico", sizes=[(16, 16), (32, 32), (48, 48)])
print(f"OG card written, applied to {count} pages; icons + share.jpg saved.")
