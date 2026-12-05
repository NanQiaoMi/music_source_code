"""Generate Canto desktop app icon (public/app-icon.ico) from G2-A Astrolabe Sanctum geometry."""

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


def sample_sculpted_crescent(cx, cy, r_inner, max_thick, deg_start, deg_end, steps=128):
    outer_pts = []
    inner_pts = []
    for i in range(steps + 1):
        t = i / steps
        ang = math.radians(deg_start + (deg_end - deg_start) * t)
        thick = max_thick * (math.sin(math.pi * t) ** 0.80)
        ro = r_inner + thick
        outer_pts.append((cx + math.cos(ang) * ro, cy + math.sin(ang) * ro))
        inner_pts.append((cx + math.cos(ang) * r_inner, cy + math.sin(ang) * r_inner))
    return outer_pts + list(reversed(inner_pts[:-1]))


def sample_sacred_spear(cx, cy, angle_deg, r_in, r_out, w_in, concavity=0.22):
    a = math.radians(angle_deg)
    ux, uy = math.cos(a), math.sin(a)
    px, py = -uy, ux
    ix, iy = cx + ux * r_in, cy + uy * r_in
    tip = (cx + ux * r_out, cy + uy * r_out)
    i_l = (ix + px * w_in, iy + py * w_in)
    i_r = (ix - px * w_in, iy - py * w_in)
    r_ctrl = r_in + (r_out - r_in) * 0.30
    w_ctrl = w_in * concavity
    c_l = (cx + ux * r_ctrl + px * w_ctrl, cy + uy * r_ctrl + py * w_ctrl)
    c_r = (cx + ux * r_ctrl - px * w_ctrl, cy + uy * r_ctrl - py * w_ctrl)
    pts = [i_l]
    pts += sample_quad(i_l, c_l, tip, 22)
    pts += sample_quad(tip, c_r, i_r, 22)
    return pts


def sample_hairline_arc(cx, cy, r_mid, half_w, deg_start, deg_end, steps=120):
    outer_pts = []
    inner_pts = []
    for i in range(steps + 1):
        t = i / steps
        ang = math.radians(deg_start + (deg_end - deg_start) * t)
        taper = min(1.0, (math.sin(math.pi * t) * 4.2) ** 1.15)
        hw = half_w * taper
        outer_pts.append((cx + math.cos(ang) * (r_mid + hw), cy + math.sin(ang) * (r_mid + hw)))
        inner_pts.append((cx + math.cos(ang) * (r_mid - hw), cy + math.sin(ang) * (r_mid - hw)))
    return outer_pts + list(reversed(inner_pts[:-1]))


def sample_concave_star(cx, cy, rx, ry, waist_ratio=0.19, steps=16):
    wx, wy = rx * waist_ratio, ry * waist_ratio
    top = (cx, cy - ry)
    right = (cx + rx, cy)
    bottom = (cx, cy + ry)
    left = (cx - rx, cy)
    pts = [top]
    pts += sample_quad(top, (cx + wx, cy - wy), right, steps)
    pts += sample_quad(right, (cx + wx, cy + wy), bottom, steps)
    pts += sample_quad(bottom, (cx - wx, cy + wy), left, steps)
    pts += sample_quad(left, (cx - wx, cy - wy), top, steps)
    return pts[:-1]


def astrolabe_sanctum_polygons():
    cx, cy = 56.0, 50.0
    polys = [
        sample_sculpted_crescent(cx, cy, r_inner=16.8, max_thick=7.2, deg_start=42.0, deg_end=318.0),
        sample_hairline_arc(cx, cy, r_mid=33.0, half_w=1.05, deg_start=59.0, deg_end=301.0),
        sample_hairline_arc(cx, cy, r_mid=27.2, half_w=0.60, deg_start=72.0, deg_end=288.0),
    ]
    specs = [
        (90, 19.5, 47.5, 3.2, 0.20),
        (112, 19.8, 37.5, 1.55, 0.24),
        (135, 19.4, 44.8, 3.1, 0.22),
        (158, 19.8, 38.5, 1.55, 0.24),
        (180, 19.2, 51.0, 4.1, 0.19),
        (202, 19.8, 38.5, 1.55, 0.24),
        (225, 19.4, 44.8, 3.1, 0.22),
        (248, 19.8, 37.5, 1.55, 0.24),
        (270, 19.5, 47.5, 3.2, 0.20),
    ]
    for spec in specs:
        polys.append(sample_sacred_spear(cx, cy, *spec))
    for ang in (54.0, 306.0):
        rad = math.radians(ang)
        nx, ny = cx + math.cos(rad) * 33.0, cy + math.sin(rad) * 33.0
        polys.append(sample_concave_star(nx, ny, 2.95, 2.95, 0.19))
    return polys


def render_canto_icon(size_px: int, supersample: int = 4) -> Image.Image:
    s = size_px * supersample
    img = Image.new("RGBA", (s, s), (0, 0, 0, 0))
    draw = ImageDraw.Draw(img)

    radius = round(s * 0.22)
    draw.rounded_rectangle([0, 0, s - 1, s - 1], radius=radius, fill=TERRACOTTA)

    for poly in astrolabe_sanctum_polygons():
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
