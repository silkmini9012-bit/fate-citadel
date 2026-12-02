#!/usr/bin/env python3
"""Chroma-key magenta sprite sheets into clean transparent WebP assets."""
import os, sys
from PIL import Image, ImageFilter
import numpy as np

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
RAW = os.path.join(ROOT, 'src/assets/raw')
OUT = os.path.join(ROOT, 'src/assets')

TARGETS = {
    'hero_apprentice': 150, 'hero_shield': 150, 'hero_flame': 150,
    'hero_frost': 150, 'hero_storm': 150, 'hero_shadow': 150,
    'hero_angel': 160, 'hero_dragon': 160, 'hero_abyss': 175,
    'mon_goblin': 120, 'mon_skeleton': 140, 'mon_wraith': 135,
    'mon_golem': 175, 'mon_boss': 230, 'prop_gate': 260,
    'icon_soul': 96, 'icon_rune': 96, 'tex_floor': 256, 'tex_road': 256,
}


def key(path, target_h, crop_w=None, name=''):
    im = Image.open(path).convert('RGBA')
    if crop_w:
        cw = int(im.width * crop_w)
        x0 = (im.width - cw) // 2
        im = im.crop((x0, 0, x0 + cw, im.height))
    # trim uniform border first to speed up
    a = np.asarray(im).astype(np.float32)
    r, g, b = a[..., 0], a[..., 1], a[..., 2]
    m = np.minimum(r - g, b - g)
    alpha = np.clip((78.0 - m) / 26.0, 0.0, 1.0) * 255.0
    # stay opaque inside the subject: only strongly magenta-dominant pixels vanish
    out = a.copy()
    out[..., 3] = alpha
    # despill: pull magenta fringe toward neutral
    fringe = (alpha < 250)
    out[..., 0] = np.where(fringe, np.minimum(out[..., 0], out[..., 1] + 46), out[..., 0])
    out[..., 2] = np.where(fringe, np.minimum(out[..., 2], out[..., 1] + 46), out[..., 2])
    res = Image.fromarray(np.clip(out, 0, 255).astype(np.uint8), 'RGBA')
    bbox = res.getchannel('A').point(lambda v: 255 if v > 24 else 0).getbbox()
    if bbox:
        pad = 4
        bbox = (max(0, bbox[0] - pad), max(0, bbox[1] - pad),
                min(res.width, bbox[2] + pad), min(res.height, bbox[3] + pad))
        res = res.crop(bbox)
    scale = target_h / res.height
    w = max(1, int(round(res.width * scale)))
    # premultiply for clean downscale
    arr = np.asarray(res).astype(np.float32)
    al = arr[..., 3:4] / 255.0
    arr[..., :3] *= al
    pm = Image.fromarray(np.clip(arr, 0, 255).astype(np.uint8), 'RGBA')
    pm = pm.resize((w, target_h), Image.LANCZOS)
    arr = np.asarray(pm).astype(np.float32)
    al = np.maximum(arr[..., 3:4] / 255.0, 1e-4)
    arr[..., :3] = np.clip(arr[..., :3] / al, 0, 255)
    res = Image.fromarray(np.clip(arr * (1.10 if name.startswith('hero') else 1.02), 0, 255).astype(np.uint8), 'RGBA')
    return res


def main():
    os.makedirs(OUT, exist_ok=True)
    made = []
    for name, h in TARGETS.items():
        p = os.path.join(RAW, name + '.png')
        if not os.path.exists(p):
            print('skip', name)
            continue
        res = key(p, h, 0.58 if name == 'prop_gate' else None, name)
        dst = os.path.join(OUT, name + '.webp')
        res.save(dst, 'WEBP', quality=92, method=6)
        made.append((name, res.size, os.path.getsize(dst)))
        print(name, res.size, os.path.getsize(dst))
    # tinted mythic variants from the abyss sprite
    src_p = os.path.join(OUT, 'hero_abyss.webp')
    if os.path.exists(src_p):
        base = Image.open(src_p).convert('RGBA')
        rgb = base.convert('RGB')
        hsv = rgb.convert('HSV')
        hh, ss, vv = hsv.split()
        harr = np.asarray(hh).astype(np.float32)
        sarr = np.asarray(ss).astype(np.float32)
        mask = sarr > 40
        dom = float(np.median(harr[mask])) if mask.any() else 200.0
        for name, hue in (('hero_abyss_cyan', 132.0), ('hero_abyss_gold', 30.0)):
            off = hue - dom
            nh = Image.fromarray(((harr + off) % 256).astype(np.uint8), 'L')
            merged = Image.merge('HSV', (nh, ss, vv)).convert('RGB')
            out = merged.convert('RGBA')
            out.putalpha(base.getchannel('A'))
            dst = os.path.join(OUT, name + '.webp')
            out.save(dst, 'WEBP', quality=92, method=6)
            print(name, out.size, os.path.getsize(dst))

    # title art: crop to 390x844 aspect and downscale
    t = Image.open(os.path.join(RAW, 'title_art.png')).convert('RGB')
    tw, th = t.size
    want = 390 / 844
    cw = int(th * want)
    if cw < tw:
        x0 = (tw - cw) // 2
        t = t.crop((x0, 0, x0 + cw, th))
    t = t.resize((780, 1688), Image.LANCZOS)
    dst = os.path.join(OUT, 'title_art.webp')
    t.save(dst, 'WEBP', quality=84, method=6)
    print('title_art', t.size, os.path.getsize(dst))

    # dark contact sheet for visual QA
    names = [n for n in TARGETS if os.path.exists(os.path.join(OUT, n + '.webp'))]
    cell = 220
    cols = 5
    rows = (len(names) + cols - 1) // cols
    sheet = Image.new('RGBA', (cols * cell, rows * cell), (18, 16, 24, 255))
    for i, n in enumerate(names):
        s = Image.open(os.path.join(OUT, n + '.webp')).convert('RGBA')
        s.thumbnail((cell - 14, cell - 14), Image.LANCZOS)
        x = (i % cols) * cell + (cell - s.width) // 2
        y = (i // cols) * cell + (cell - s.height) // 2
        sheet.alpha_composite(s, (x, y))
    sheet.convert('RGB').save(os.path.join(OUT, '_qa_sheet.png'))


if __name__ == '__main__':
    main()
