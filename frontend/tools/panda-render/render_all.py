"""Render all poses with Blender (headless, Cycles GPU), then convert to WebP.

  python render_all.py                       # final quality (1500x2000, 192 spp, 1.4M strands)
  python render_all.py --preview             # 600x800 quick look
  python render_all.py --poses happy sick --blender C:/c/tools/blender-4.2.9-windows-x64/blender.exe
"""
import argparse
import os
import subprocess
import sys
import time

HERE = os.path.dirname(os.path.abspath(__file__))


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--blender', default='C:/c/tools/blender-4.2.9-windows-x64/blender.exe')
    ap.add_argument('--out', default='C:/c/tmp/panda-render/final')
    ap.add_argument('--poses', nargs='*', default=['happy', 'hungry', 'broke', 'sick'])
    ap.add_argument('--height', type=int, default=2000)
    ap.add_argument('--samples', type=int, default=192)
    ap.add_argument('--strands', type=int, default=1400000)
    ap.add_argument('--preview', action='store_true')
    ap.add_argument('--no-webp', action='store_true')
    a = ap.parse_args()
    if a.preview:
        a.height, a.samples, a.strands = 800, 48, 600000
    os.makedirs(a.out, exist_ok=True)
    for p in a.poses:
        t = time.time()
        cmd = [a.blender, '-b', '-P', os.path.join(HERE, 'build_panda.py'), '--', '--pose', p,
               '--height', str(a.height), '--samples', str(a.samples), '--strands', str(a.strands),
               '--out', os.path.join(a.out, f'panda-{p}.png')]
        subprocess.run(cmd, check=True)
        print(f'== {p}: {time.time() - t:.0f}s', flush=True)
    if not a.no_webp and not a.preview:
        subprocess.run([sys.executable, os.path.join(HERE, 'finalize.py'), '--src', a.out,
                        '--poses', *a.poses], check=True)


if __name__ == '__main__':
    main()
