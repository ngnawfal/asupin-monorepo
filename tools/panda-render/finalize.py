"""Post-process Blender PNG renders -> transparent WebP + manifest.json.

  python finalize.py --src C:/c/tmp/panda-render/final --dst ../../public/panda-render

Needs Pillow + numpy (system Python).  The Cycles shadow-catcher shadow lives in the alpha
channel; it is faded out with distance from the subject so it never gets cut at the canvas edge.
"""
import argparse
import datetime
import json
import os

import numpy as np
from PIL import Image, ImageFilter

POSES = ('happy', 'hungry', 'broke', 'sick')


def fade_shadow(im: Image.Image, sigma_frac=0.06) -> Image.Image:
    a = np.asarray(im)[..., 3].astype(np.float32) / 255.0
    h, w = a.shape
    # "subject" = opaque-ish pixels (fur, props); the shadow is always translucent (<~0.55)
    subj = Image.fromarray(((a > 0.6) * 255).astype(np.uint8))
    near = subj.filter(ImageFilter.GaussianBlur(radius=w * sigma_frac))
    near = np.asarray(near).astype(np.float32) / 255.0
    f = np.clip((near - 0.015) / 0.20, 0, 1)
    f = f * f * (3 - 2 * f)
    hard = np.asarray(subj).astype(np.float32) / 255.0
    keep = np.maximum(f, np.asarray(subj.filter(ImageFilter.MaxFilter(15))).astype(np.float32) / 255.0)
    # canvas border fade (3% of the short side) as a safety net
    yy, xx = np.mgrid[0:h, 0:w]
    m = int(0.035 * min(h, w))
    edge = np.minimum.reduce([xx, w - 1 - xx, yy, h - 1 - yy]).astype(np.float32)
    border = np.clip(edge / m, 0, 1)
    border = border * border * (3 - 2 * border)
    out = np.asarray(im).copy()
    # fur edge pixels (a<0.6 but adjacent to subject) are kept by `keep`; shadow tails fade out
    out[..., 3] = np.clip(a * keep * border * 255.0 + 0.5, 0, 255).astype(np.uint8)
    return Image.fromarray(out, 'RGBA')


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--src', default='C:/c/tmp/panda-render/final')
    ap.add_argument('--dst', default=os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..',
                                                  'public', 'panda-render'))
    ap.add_argument('--quality', type=int, default=88)
    ap.add_argument('--poses', nargs='*', default=list(POSES))
    a = ap.parse_args()
    os.makedirs(a.dst, exist_ok=True)
    man_path = os.path.join(a.dst, 'manifest.json')
    poses = {}
    if os.path.exists(man_path):
        poses = json.load(open(man_path)).get('poses', {})
    for p in a.poses:
        src = os.path.join(a.src, f'panda-{p}.png')
        if not os.path.exists(src):
            print('skip (missing)', src)
            continue
        im = Image.open(src).convert('RGBA')
        im = fade_shadow(im)
        out = os.path.join(a.dst, f'panda-{p}.webp')
        im.save(out, 'WEBP', quality=a.quality, method=6, alpha_quality=100)
        poses[p] = dict(src=f'/panda-render/panda-{p}.webp', width=im.width, height=im.height)
        print(p, im.size, os.path.getsize(out) // 1024, 'KB')
    ordered = {k: poses[k] for k in POSES if k in poses}
    json.dump(dict(poses=ordered, source='Blender 4.2 Cycles, procedural',
                   generated=datetime.date.today().isoformat()), open(man_path, 'w'), indent=2)
    print('wrote', man_path)


if __name__ == '__main__':
    main()
