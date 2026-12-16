"""Pose configurations (rig frame: Z up, panda faces -Y, metres)."""
import math
import numpy as np
from panda_body import rx, ry, rz

SX = 0.29   # shoulder half-width


def arm(sx, shoulder_z, elbow, paw):
    return ((sx * SX, -0.01, shoulder_z), (sx * elbow[0], elbow[1], elbow[2]), (sx * paw[0], paw[1], paw[2]))


def lying(axis_deg, head_world_xyz):
    """Rig transform for a panda lying on its left side: spine along the horizontal axis that
    points to the camera-left by `axis_deg`; rig +x (right flank) faces up."""
    r = math.radians(axis_deg)
    a = np.array([-math.sin(r), -math.cos(r), 0.0])
    ex, ez = np.array([0, 0, 1.0]), a
    ey = np.cross(ez, ex)
    R = np.stack([ex, ey, ez], 1)
    hc = np.array((0.13, -0.02, 0.90))
    t = np.asarray(head_world_xyz, float) - R @ hc
    return R, t, hc


_R, _t, _hc = lying(14, (0.0, 0.0, 0.40))

POSES = {
    # sitting, holding bamboo, head tilted, content
    'happy': dict(
        rig=dict(head=(-3, -9, 10), head_c=(0.0, -0.075, 0.93),
                 arms={'L': arm(-1, 0.65, (0.30, -0.14, 0.50), (0.06, -0.335, 0.58)),
                       'R': arm(1, 0.65, (0.35, -0.13, 0.45), (0.12, -0.335, 0.38))}),
        props=dict(bamboo_a=(0.31, -0.385, 0.10), bamboo_b=(-0.43, -0.385, 1.10)),
        cam_az=12, cam_el=6),
    # sitting, looking down at an empty bowl, one paw on belly
    'hungry': dict(
        rig=dict(head=(26, 8, -5), head_c=(0.0, -0.11, 0.89),
                 arms={'L': arm(-1, 0.65, (0.34, -0.13, 0.45), (0.075, -0.30, 0.39)),
                       'R': arm(1, 0.64, (0.36, -0.14, 0.42), (0.31, -0.33, 0.14))}),
        props=dict(bowl=(0.04, -0.69, 0.0), bowl_scale=1.45),
        cam_az=12, cam_el=11),
    # sitting, holding an empty wallet
    'broke': dict(
        rig=dict(head=(16, -6, -9), head_c=(0.0, -0.095, 0.90),
                 arms={'L': arm(-1, 0.65, (0.31, -0.15, 0.47), (0.13, -0.335, 0.42)),
                       'R': arm(1, 0.65, (0.31, -0.15, 0.47), (0.12, -0.335, 0.40))}),
        props=dict(wallet=(0.0, -0.47, 0.50), wallet_normal=(0, -0.74, 0.67), wallet_scale=1.3),
        cam_az=12, cam_el=8),
    # lying on its side on a pillow under a green blanket, ice pack on the forehead
    'sick': dict(
        rig=dict(R=_R, t=_t, head_c=tuple(_hc), head_world=(-6, 6, -24), hide_below=0.58, flatten=0.72,
                 arms={'L': arm(-1, 0.65, (0.30, -0.12, 0.52), (0.10, -0.30, 0.62)),
                       'R': arm(1, 0.66, (0.16, -0.30, 0.80), (-0.10, -0.46, 0.93))}),
        props=dict(blanket_cut=0.68, pillow_h=0.22, icepack_xz=(0.0, 0.165)),
        cam_az=8, cam_el=25, fur_scale=1.0),
}
