"""Procedural giant panda (Blender 4.2, Cycles GPU).  Usage (see README):

  blender.exe -b -P build_panda.py -- --pose happy --height 2000 --samples 256 --out out.png
"""
import os
import sys
import time
import argparse

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)

import numpy as np
import bpy

import panda_body as pb
import panda_fur as pf
import panda_stage as ps
import panda_props as pp
import panda_poses as poses


def parse():
    argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
    ap = argparse.ArgumentParser()
    ap.add_argument('--pose', default='happy', choices=list(poses.POSES))
    ap.add_argument('--height', type=int, default=700)
    ap.add_argument('--samples', type=int, default=64)
    ap.add_argument('--strands', type=int, default=700000)
    ap.add_argument('--out', default='C:/c/tmp/panda-render/preview.png')
    ap.add_argument('--no-fur', action='store_true')
    ap.add_argument('--no-props', action='store_true')
    ap.add_argument('--seed', type=int, default=7)
    ap.add_argument('--save-blend', default='')
    return ap.parse_args(argv)


def main():
    a = parse()
    t0 = time.time()
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    used = ps.setup_render(scene, a.height, a.samples)
    print(f'[panda] device backend: {used}')

    cfg = poses.POSES[a.pose]
    rig = pb.make_rig(a.pose, cfg['rig'])
    skin = pb.build_skin(rig)
    V, N, tris = pb.mesh_arrays(skin)
    feat = pb.face_features(rig, skin)
    fields = pb.compute_fields(rig, V, N, feat)
    pb.set_attr(skin.data, 'zone', fields['black'])
    skin.data.materials.append(pf.skin_material())
    print(f'[panda] skin: {len(V)} verts  ({time.time() - t0:.1f}s)')

    face = ps.add_face(rig, skin, feat)
    visible = [skin] + face
    if not a.no_fur:
        mats = pf.fur_materials()
        fur = pf.build_fur(skin, V, N, tris, fields, a.strands, mats, seed=a.seed,
                           fur_scale=cfg.get('fur_scale', 1.0))
        visible += fur
        print(f'[panda] fur built ({time.time() - t0:.1f}s)')

    props = [] if a.no_props else pp.build_props(a.pose, rig, skin, cfg)
    visible += props

    ps.setup_world(scene)
    floor = ps.make_floor(cfg.get('floor_z', 0.0)) if not os.environ.get('NOFLOOR') else None
    pts = ps._scene_points(visible)
    pts = np.concatenate([pts, pts[:: max(1, len(pts) // 2000)] + 0.0])
    # fur adds ~4 cm around the skin
    ctr = 0.5 * (pts.min(0) + pts.max(0))
    ps.setup_lights(ctr, scale=1.0)
    cam_ob = bpy.data.objects.new('Cam', bpy.data.cameras.new('Cam'))
    bpy.context.collection.objects.link(cam_ob)
    scene.camera = cam_ob
    pad = 0.03
    lo, hi, dist = ps.frame_camera(scene, cam_ob, _pad(pts, pad), cfg.get('cam_az', 12),
                                   cfg.get('cam_el', 7))
    print(f'[panda] camera dist {dist:.2f}m, frame {lo.round(3)} {hi.round(3)}')

    if a.save_blend:
        bpy.ops.wm.save_as_mainfile(filepath=a.save_blend)
    scene.render.filepath = a.out
    t1 = time.time()
    bpy.ops.render.render(write_still=True)
    print(f'[panda] render {time.time() - t1:.1f}s  total {time.time() - t0:.1f}s -> {a.out}')


def _pad(pts, pad):
    mn, mx = pts.min(0) - pad, pts.max(0) + pad
    corners = np.array([[x, y, z] for x in (mn[0], mx[0]) for y in (mn[1], mx[1]) for z in (mn[2], mx[2])])
    return np.concatenate([pts, corners])


main()
