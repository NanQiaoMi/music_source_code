"""Generate Canto desktop app icon (public/app-icon.ico) from Dawn Chorus C vector geometry."""

import math
from pathlib import Path
from PIL import Image, ImageDraw

TERRACOTTA = "#D97757"
ALABASTER = "#FAF9F5"


def sample_quad(p0, p1, p2, steps=24):
    pts = []
    for i in range(1, steps + 1):
        t = i / steps
        mt = 1.0 - t
        x = mt**2 * p0[0] + 2 * mt * t * p1[0] + t**2 * p2[0]
        y = mt**2 * p0[1] + 2 * mt * t * p1[1] + t**2 * p2[1]
        pts.append((x, y))
    return pts


def sample_ring_arc(cx, cy, r_inner, r_outer, deg_start, deg_end, steps=96):
    r_mid = (r_inner + r_outer) * 0.5
    half_w = (r_outer - r_inner) * 0.5
    pts = []
    for i in range(steps + 1):
        a = math.radians(deg_start + (deg_end - deg_start) * (i / steps))
        pts.append((cx + math.cos(a) * r_outer, cy + math.sin(a) * r_outer))
    ae = math.radians(deg_end)
    ecx, ecy = cx + math.cos(ae) * r_mid, cy + math.sin(ae) * r_mid
    for k in range(1, 17):
        th = ae + math.pi * (k / 16)
        pts.append((ecx + math.cos(th) * half_w, ecy + math.sin(th) * half_w))
    for i in range(steps, -1, -1):
        a = math.radians(deg_start + (deg_end - deg_start) * (i / steps))
        pts.append((cx + math.cos(a) * r_inner, cy + math.sin(a) * r_inner))
    as_ = math.radians(deg_start)
    scx, scy = cx + math.cos(as_) * r_mid, cy + math.sin(as_) * r_mid
    for k in range(1, 17):
        th = as_ + math.pi + math.pi * (k / 16)
        pts.append((scx + math.cos(th) * half_w, scy + math.sin(th) * half_w))
    return pts


def sample_flared_ray(cx, cy, angle_deg, r_in, r_out, w_in, w_out, curve_bend=0.0):
    a = math.radians(angle_deg)
    ux, uy = math.cos(a), math.sin(a)
    px, py = -uy, ux

    ix, iy = cx + ux * r_in, cy + uy * r_in
    ox, oy = cx + ux * r_out, cy + uy * r_out
    r_mid = r_in + (r_out - r_in) * 0.36
    mx, my = cx + ux * r_mid + px * curve_bend, cy + uy * r_mid + py * curve_bend
    w_mid = w_in * 0.44 + w_out * 0.56

    i_l = (ix + px * w_in, iy + py * w_in)
    i_r = (ix - px * w_in, iy - py * w_in)
    o_l = (ox + px * w_out, oy + py * w_out)
    o_r = (ox - px * w_out, oy - py * w_out)
    m_l = (mx + px * w_mid, my + py * w_mid)
    m_r = (mx - px * w_mid, my - py * w_mid)

    pts = [i_l]
    pts += sample_quad(i_l, m_l, o_l, 18)
    for k in range(1, 15):
        th = (a + math.pi / 2) - math.pi * (k / 14)
        pts.append((ox + math.cos(th) * w_out, oy + math.sin(th) * w_out))
    pts += sample_quad(o_r, m_r, i_r, 18)
    pts.append(i_l)
    return pts


def dawn_chorus_c_polygons():
    cx, cy = 55.5, 50.0
    polys = [sample_ring_arc(cx, cy, 16.8, 22.8, 46.0, 314.0)]
    ray_specs = [
        (62, 19.8, 37.5, 2.9, 1.40, -0.45),
        (85, 19.8, 43.2, 3.2, 1.50, -0.35),
        (108, 19.8, 38.2, 2.9, 1.38, -0.20),
        (132, 19.8, 45.2, 3.4, 1.60, -0.22),
        (156, 19.8, 39.6, 3.0, 1.42, 0.00),
        (180, 19.8, 46.8, 3.7, 1.72, 0.00),
        (204, 19.8, 39.6, 3.0, 1.42, 0.00),
        (228, 19.8, 45.2, 3.4, 1.60, 0.22),
        (252, 19.8, 38.2, 2.9, 1.38, 0.20),
        (275, 19.8, 43.2, 3.2, 1.50, 0.35),
        (298, 19.8, 37.5, 2.9, 1.40, 0.45),
    ]
    for spec in ray_specs:
        polys.append(sample_flared_ray(cx, cy, *spec))
    return polys


def render_canto_icon(size_px: int, supersample: int = 4) -> Image.Image:
    s = size_px * supersample
    img = Image.new("RGBA", (s, s), (0, 0, 0, 0))
    draw = ImageDraw.Draw(img)

    radius = round(s * 0.22)
    draw.rounded_rectangle([0, 0, s - 1, s - 1], radius=radius, fill=TERRACOTTA)

    for poly in dawn_chorus_c_polygons():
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
