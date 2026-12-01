"""Generate Canto desktop app icon (public/app-icon.ico) from Halo of Light vector geometry."""

import math
from pathlib import Path
from PIL import Image, ImageDraw

TERRACOTTA = "#D97757"
ALABASTER = "#FAF9F5"


def sample_cubic(p0, p1, p2, p3, steps=32):
    pts = []
    for i in range(1, steps + 1):
        t = i / steps
        mt = 1.0 - t
        x = mt**3 * p0[0] + 3 * mt**2 * t * p1[0] + 3 * mt * t**2 * p2[0] + t**3 * p3[0]
        y = mt**3 * p0[1] + 3 * mt**2 * t * p1[1] + 3 * mt * t**2 * p2[1] + t**3 * p3[1]
        pts.append((x, y))
    return pts


def sample_ring_arc(cx, cy, r_mid, half_w, deg_start, deg_end, steps=48):
    ro = r_mid + half_w
    ri = r_mid - half_w
    pts = []
    for i in range(steps + 1):
        a = math.radians(deg_start + (deg_end - deg_start) * (i / steps))
        pts.append((cx + math.cos(a) * ro, cy + math.sin(a) * ro))
    ae = math.radians(deg_end)
    ecx, ecy = cx + math.cos(ae) * r_mid, cy + math.sin(ae) * r_mid
    for k in range(1, 13):
        th = ae + math.pi * (k / 12)
        pts.append((ecx + math.cos(th) * half_w, ecy + math.sin(th) * half_w))
    for i in range(steps, -1, -1):
        a = math.radians(deg_start + (deg_end - deg_start) * (i / steps))
        pts.append((cx + math.cos(a) * ri, cy + math.sin(a) * ri))
    as_ = math.radians(deg_start)
    scx, scy = cx + math.cos(as_) * r_mid, cy + math.sin(as_) * r_mid
    for k in range(1, 13):
        th = as_ + math.pi + math.pi * (k / 12)
        pts.append((scx + math.cos(th) * half_w, scy + math.sin(th) * half_w))
    return pts


def sample_sacred_star(cx, cy, rx, ry, waist):
    top = (cx, cy - ry)
    right = (cx + rx, cy)
    bot = (cx, cy + ry)
    left = (cx - rx, cy)
    pts = [top]
    pts += sample_cubic(top, (cx + waist * 0.25, cy - waist), (cx + waist, cy - waist * 0.25), right)
    pts += sample_cubic(right, (cx + waist, cy + waist * 0.25), (cx + waist * 0.25, cy + waist), bot)
    pts += sample_cubic(bot, (cx - waist * 0.25, cy + waist), (cx - waist, cy + waist * 0.25), left)
    pts += sample_cubic(left, (cx - waist, cy - waist * 0.25), (cx - waist * 0.25, cy - waist), top)
    return pts


def halo_of_light_polygons():
    cx, cy = 50.0, 50.0
    arcs = [
        (39.0, 4.1, 108, 252),
        (39.0, 3.8, 288, 336),
        (39.0, 3.8, 24, 72),
        (26.5, 2.7, 118, 242),
    ]
    polys = [sample_ring_arc(cx, cy, r, hw, s, e) for r, hw, s, e in arcs]
    polys.append(sample_sacred_star(51.5, 50.0, rx=22.0, ry=35.5, waist=5.2))
    return polys


def render_canto_icon(size_px: int, supersample: int = 4) -> Image.Image:
    s = size_px * supersample
    img = Image.new("RGBA", (s, s), (0, 0, 0, 0))
    draw = ImageDraw.Draw(img)

    # Rounded square terracotta tile matching public/logo.svg (rx = 22/100)
    radius = round(s * 0.22)
    draw.rounded_rectangle([0, 0, s - 1, s - 1], radius=radius, fill=TERRACOTTA)

    # Transform mark to match translate(14 14) scale(0.72) in 0..100 space
    for poly in halo_of_light_polygons():
        scaled = [((14.0 + x * 0.72) / 100.0 * s, (14.0 + y * 0.72) / 100.0 * s) for x, y in poly]
        draw.polygon(scaled, fill=ALABASTER)

    return img.resize((size_px, size_px), Image.Resampling.LANCZOS)


def main():
    target = Path("public/app-icon.ico")
    master = render_canto_icon(512, supersample=4)
    master.save(
        target,
        format="ICO",
        sizes=[(16, 16), (32, 32), (48, 48), (64, 64), (128, 128), (256, 256)],
    )
    print(f"Generated {target} ({target.stat().st_size} bytes)")


if __name__ == "__main__":
    main()
