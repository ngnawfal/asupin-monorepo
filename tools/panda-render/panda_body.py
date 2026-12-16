"""Procedural giant-panda body: pose rigs -> metaball skin mesh -> per-vertex fur fields.

Everything is built in a "rig frame" (Z up, panda faces -Y, metres) and mapped to the world
through rig.R / rig.t so the same build works for sitting and lying poses.
"""
import math
import numpy as np
import bpy
from mathutils import Vector, Matrix, Quaternion
from mathutils.bvhtree import BVHTree

INFL = 0.955          # metaball blending inflates shapes slightly; compensate
INFL_CAP = 0.90
BALL_K = 0.575        # visible radius of an isolated metaball = BALL_K * radius * size


# --------------------------------------------------------------------------- math helpers
def rx(a):
    c, s = math.cos(a), math.sin(a)
    return np.array([[1, 0, 0], [0, c, -s], [0, s, c]], float)


def ry(a):
    c, s = math.cos(a), math.sin(a)
    return np.array([[c, 0, s], [0, 1, 0], [-s, 0, c]], float)


def rz(a):
    c, s = math.cos(a), math.sin(a)
    return np.array([[c, -s, 0], [s, c, 0], [0, 0, 1]], float)


def d2r(*a):
    return [math.radians(x) for x in a]


def smoothstep(e0, e1, x):
    t = np.clip((x - e0) / (e1 - e0), 0.0, 1.0)
    return t * t * (3.0 - 2.0 * t)


def unit(v):
    v = np.asarray(v, float)
    return v / (np.linalg.norm(v, axis=-1, keepdims=True) + 1e-12)


# --------------------------------------------------------------------------- rig
class Rig:
    def __init__(self, R=None, t=None):
        self.parts = []
        self.R = np.eye(3) if R is None else np.asarray(R, float)
        self.t = np.zeros(3) if t is None else np.asarray(t, float)
        self.head_c = np.zeros(3)
        self.head_R = np.eye(3)
        self.paws = []          # rig-frame paw centres (short fur)
        self.limbs = []         # (p0, p1) axes for flow
        self.band_z = 0.60
        self.pose_name = ''

    # head-local -> rig frame
    def H(self, p):
        return self.head_c + self.head_R @ np.asarray(p, float)

    def to_world(self, p):
        return np.asarray(p, float) @ self.R.T + self.t

    def to_rig(self, p):
        return (np.asarray(p, float) - self.t) @ self.R

    def ell(self, c, radii, rot=None, black=False, geom=True, name=''):
        self.parts.append(dict(kind='ell', c=np.asarray(c, float), r=np.asarray(radii, float),
                               R=np.eye(3) if rot is None else np.asarray(rot, float),
                               black=black, geom=geom, name=name))

    def cap(self, p0, p1, r0, r1, black=False, name=''):
        self.parts.append(dict(kind='cap', p0=np.asarray(p0, float), p1=np.asarray(p1, float),
                               r0=r0, r1=r1, black=black, geom=True, name=name))
        self.limbs.append((np.asarray(p0, float), np.asarray(p1, float)))


def make_rig(pose, cfg):
    """cfg: dict with head=(pitch,yaw,roll deg), arms={'L':(S,E,P),'R':(S,E,P)}, feet, R, t, bellyup"""
    rig = Rig(cfg.get('R'), cfg.get('t'))
    rig.pose_name = pose
    pitch, yaw, roll = d2r(*cfg.get('head_world', cfg.get('head', (0, 0, 0))))
    if 'head_c_world' in cfg:
        hc = rig.to_rig(cfg['head_c_world'])
    else:
        hc = np.array(cfg.get('head_c', (0.0, -0.06, 0.93)))
    rig.head_c = hc
    if 'head_world' in cfg:           # head orientation given in world space
        rig.head_R = rig.R.T @ (rz(yaw) @ rx(pitch) @ ry(roll))
    else:
        rig.head_R = rz(yaw) @ rx(pitch) @ ry(roll)
    rig.hide_z = cfg.get('hide_below')

    # ---- torso (white)
    fl = cfg.get('flatten', 1.0)        # lying pose: thinner torso (rig x = vertical thickness)
    rig.ell((0, 0.03, 0.21), (0.345 * fl, 0.31, 0.215), name='pelvis')
    rig.ell((0, 0.01, 0.44), (0.315 * fl, 0.285, 0.29), name='belly')
    rig.ell((0, -0.005, 0.63), (0.30 * fl, 0.235, 0.20), name='chest')
    rig.ell((0, -0.03, 0.78), (0.20, 0.17, 0.12), name='neck')
    rig.ell((0, 0.19, 0.17), (0.11, 0.10, 0.10), name='tail')

    # ---- hind legs (black), stretched forward
    for sx in (-1, 1):
        hip = (sx * 0.255 * fl, 0.00, 0.215)
        ank = (sx * 0.265 * fl, -0.31, 0.105)
        rig.cap(hip, ank, 0.125, 0.092, black=True, name='thigh')
        rig.ell((sx * 0.27 * fl, -0.39, 0.09), (0.085, 0.105, 0.075),
                rot=rz(sx * -0.18), black=True, name='foot')

    # ---- arms (black)
    for side, sx in (('L', -1), ('R', 1)):
        S, E, P = cfg['arms'][side]
        S, E, P = np.array(S, float), np.array(E, float), np.array(P, float)
        if side == 'R' and 'paw_to_head' in cfg:       # reach up and hold something on the head
            P = rig.H(cfg['paw_to_head'])
            E = (S + P) / 2 + np.array(cfg.get('elbow_lift', (0.14, 0.0, 0.0)))
        rig.cap(S, E, 0.108, 0.092, black=True, name='upperarm')
        rig.cap(E, P, 0.092, 0.082, black=True, name='forearm')
        rig.ell(P, (0.088, 0.088, 0.078), black=True, name='paw')
        rig.paws.append(P)
        rig.arm_pts = getattr(rig, 'arm_pts', []) + [(S, E, P)]

    # ---- head
    hs = cfg.get('head_scale', 1.0)
    rig.ell(hc, np.array((0.275, 0.255, 0.235)) * hs, rot=rig.head_R, name='head')
    rig.ell(rig.H((0.0, -0.225, -0.07)), np.array((0.13, 0.115, 0.09)) * hs, rot=rig.head_R,
            name='muzzle')
    for sx in (-1, 1):
        rig.ell(rig.H((sx * 0.175, -0.07, -0.075)), np.array((0.115, 0.13, 0.10)) * hs,
                rot=rig.head_R, name='cheek')
        # ears (black) tilted outwards
        er = rig.head_R @ ry(sx * 0.42)
        rig.ell(rig.H((sx * 0.205, 0.015, 0.205)), (0.092, 0.055, 0.092), rot=er,
                black=True, name='ear')
        # eye patch (zone only): teardrop slanted outwards/down
        pr = rig.head_R @ ry(-sx * 0.52)
        rig.ell(rig.H((sx * 0.112, -0.185, 0.035)), (0.072, 0.095, 0.106), rot=pr,
                black=True, geom=False, name='eyepatch')
        rig.ell(rig.H((sx * 0.138, -0.2, -0.035)), (0.05, 0.07, 0.06), rot=pr,
                black=True, geom=False, name='eyepatch_tail')
    # nose zone (black)
    rig.ell(rig.H((0.0, -0.318, -0.045)), (0.045, 0.035, 0.035), rot=rig.head_R,
            black=True, geom=False, name='nosezone')
    return rig


# --------------------------------------------------------------------------- metaball skin
def _quat(R):
    return Matrix(R.tolist()).to_quaternion()


def build_skin(rig, resolution=0.011, name='PandaSkin'):
    mb = bpy.data.metaballs.new('MB_' + name)
    mb.resolution = resolution
    mb.render_resolution = resolution
    mb.threshold = 0.6
    mb.update_method = 'UPDATE_ALWAYS'
    ob = bpy.data.objects.new('MB_' + name, mb)
    bpy.context.collection.objects.link(ob)

    def add(kind, co, R, size, radius=1.0):
        el = mb.elements.new(type=kind)
        el.co = Vector(rig.to_world(co))
        el.radius = radius
        el.stiffness = 2.0
        el.size_x, el.size_y, el.size_z = size
        el.rotation = _quat(rig.R @ R)

    for p in rig.parts:
        if not p['geom']:
            continue
        if p['kind'] == 'ell':
            s = p['r'] * INFL / BALL_K
            add('ELLIPSOID', p['c'], p['R'], s)
        else:
            p0, p1 = p['p0'], p['p1']
            L = np.linalg.norm(p1 - p0)
            n = max(2, int(L / 0.08))
            ax = unit(p1 - p0)
            # build local frame with x along the limb
            tmp = np.array([0, 0, 1.0]) if abs(ax[2]) < 0.9 else np.array([1.0, 0, 0])
            yv = unit(np.cross(tmp, ax))
            zv = np.cross(ax, yv)
            R = np.stack([ax, yv, zv], axis=1)
            for i in range(n):
                a, b = i / n, (i + 1) / n
                q0, q1 = p0 + (p1 - p0) * a, p0 + (p1 - p0) * b
                r = (p['r0'] + (p['r1'] - p['r0']) * (a + b) / 2) * INFL_CAP
                half = np.linalg.norm(q1 - q0) / 2
                add('CAPSULE', (q0 + q1) / 2, R, (half / (1.0), 1.0, 1.0), radius=r / BALL_K)

    bpy.context.view_layer.update()
    dg = bpy.context.evaluated_depsgraph_get()
    me = bpy.data.meshes.new_from_object(ob.evaluated_get(dg))
    me.name = name
    bpy.data.objects.remove(ob)
    bpy.data.metaballs.remove(mb)
    skin = bpy.data.objects.new(name, me)
    bpy.context.collection.objects.link(skin)
    _smooth_mesh(me)
    for p in me.polygons:
        p.use_smooth = True
    return skin


def _smooth_mesh(me, iters=6):
    n = len(me.vertices)
    co = np.empty(n * 3, np.float32)
    me.vertices.foreach_get('co', co)
    V = co.reshape(-1, 3).astype(np.float64)
    ed = np.empty(len(me.edges) * 2, np.int32)
    me.edges.foreach_get('vertices', ed)
    e0, e1 = ed[0::2], ed[1::2]
    deg = np.bincount(e0, minlength=n) + np.bincount(e1, minlength=n)
    deg = np.maximum(deg, 1)[:, None]

    def lap(V):
        s = np.zeros_like(V)
        for k in range(3):
            s[:, k] = np.bincount(e0, V[e1, k], n) + np.bincount(e1, V[e0, k], n)
        return s / deg - V

    for _ in range(iters):           # Taubin smoothing: keeps volume
        V = V + 0.5 * lap(V)
        V = V - 0.53 * lap(V)
    me.vertices.foreach_set('co', V.astype(np.float32).ravel())
    me.update()


def mesh_arrays(skin):
    me = skin.data
    n = len(me.vertices)
    co = np.empty(n * 3, np.float32)
    me.vertices.foreach_get('co', co)
    nr = np.empty(n * 3, np.float32)
    me.vertex_normals.foreach_get('vector', nr)
    me.calc_loop_triangles()
    tri = np.empty(len(me.loop_triangles) * 3, np.int32)
    me.loop_triangles.foreach_get('vertices', tri)
    return co.reshape(-1, 3).astype(np.float64), nr.reshape(-1, 3).astype(np.float64), tri.reshape(-1, 3)


# --------------------------------------------------------------------------- feature anchors
def surface_hit(skin, origin, direction, dist=3.0):
    ok, loc, nrm, idx = skin.ray_cast(Vector(origin), Vector(direction), distance=dist)
    if not ok:
        return None, None
    return np.array(loc), np.array(nrm)


def head_ray(rig, skin, local_xz, y0=-0.8):
    """cast along head-local +Y from in front of the face at head-local (x, y0, z)."""
    o = rig.to_world(rig.H((local_xz[0], y0, local_xz[1])))
    d = rig.R @ rig.head_R @ np.array([0, 1.0, 0])
    return surface_hit(skin, o, d)


def face_features(rig, skin):
    """world-space anchors: eyes, nose, mouth path, from raycasts onto the skin."""
    f = {}
    for sx, nm in ((-1, 'eyeL'), (1, 'eyeR')):
        p, n = head_ray(rig, skin, (sx * 0.112, 0.028))
        f[nm] = (p, n)
    p, n = head_ray(rig, skin, (0.0, -0.037), y0=-0.8)
    f['nose'] = (p, n)
    mouth = []
    for (x, z) in [(0.0, -0.058), (0.0, -0.092), (0.016, -0.107), (0.036, -0.108), (0.054, -0.098),
                   (0.066, -0.084)]:
        pp, nn = head_ray(rig, skin, (x, z))
        mouth.append((pp, nn, x, z))
    f['mouth'] = mouth
    f['mouth_left'] = []
    for (x, z) in [(-0.016, -0.107), (-0.036, -0.108), (-0.054, -0.098), (-0.066, -0.084)]:
        pp, nn = head_ray(rig, skin, (x, z))
        f['mouth_left'].append((pp, nn, x, z))
    return f


# --------------------------------------------------------------------------- per-vertex fields
def _ell_weight(Vr, p, lo=1.22, hi=0.9):
    q = (Vr - p['c']) @ p['R'] / p['r']      # rows: R^T (v-c)
    n = np.linalg.norm(q, axis=1)
    return smoothstep(lo, hi, n), n


def _cap_weight(Vr, p, lo=1.75, hi=1.30):
    a, b = p['p0'], p['p1']
    ab = b - a
    t = np.clip(((Vr - a) @ ab) / (ab @ ab), 0, 1)
    d = np.linalg.norm(Vr - (a + t[:, None] * ab), axis=1)
    r = p['r0'] + (p['r1'] - p['r0']) * t
    return smoothstep(lo, hi, d / r)


def compute_fields(rig, V, Nrm, feat, seed=3):
    """returns dict with black (0..1), length (m), density (0..1), flow (world, unit)."""
    from mathutils import noise
    Vr = rig.to_rig(V)
    n = len(V)
    black = np.zeros(n)
    named = {}
    for p in rig.parts:
        if p['kind'] == 'ell':
            w, nn = _ell_weight(Vr, p, *((1.45, 1.15) if p['name'] in ('paw', 'foot') else (1.55, 1.15) if p['name'] == 'ear' else (1.22, 0.9)))
        else:
            w = _cap_weight(Vr, p)
        named.setdefault(p['name'], []).append(w)
        if p['black']:
            black = np.maximum(black, w)

    head_w = np.maximum.reduce([w for k in ('head', 'muzzle', 'cheek') for w in named[k]])
    ear_w = np.maximum.reduce(named['ear'])
    # shoulder band across chest and back
    z = Vr[:, 2]
    band = smoothstep(0.155, 0.085, np.abs(z - rig.band_z - 0.05 * (-Vr[:, 1])))
    legzone = np.maximum.reduce(named['upperarm'] + named['forearm'] + named['paw'])
    band *= (1.0 - smoothstep(0.35, 0.8, head_w)) * smoothstep(0.38, 0.5, z)
    black = np.maximum(black, band)

    # organic noisy edge on the black/white boundary (fractal 3D noise)
    nz = np.array([noise.fractal(Vector(v * 14.0 + 7.3), 0.5, 2.0, 4) for v in V[::1]])
    black = np.clip(black + 0.28 * (black > 0.02) * (black < 0.98) * nz, 0, 1)

    # ---- fur length
    L = np.full(n, 0.034)
    belly = smoothstep(0.55, 0.30, Vr[:, 2]) * smoothstep(-0.02, -0.2, Vr[:, 1])
    L = L + 0.012 * belly
    limb = legzone
    foot = np.maximum.reduce(named['foot'] + named['thigh'])
    L = L * (1 - 0.35 * np.maximum(limb, foot))
    for P in rig.paws:
        d = np.linalg.norm(Vr - P, axis=1)
        L = np.where(d < 0.11, L * (0.45 + 0.55 * smoothstep(0.05, 0.11, d)), L)
    # head
    hc = rig.head_c
    Hl = (Vr - hc) @ rig.head_R                       # head-local coords
    cheek = smoothstep(0.08, 0.15, np.abs(Hl[:, 0])) * smoothstep(0.06, -0.05, Hl[:, 2]) * \
        smoothstep(0.05, -0.1, Hl[:, 1])
    Lh = 0.022 + 0.028 * cheek
    L = L * (1 - head_w) + Lh * head_w
    musz = np.maximum.reduce(named['muzzle'])
    mz = musz * smoothstep(-0.12, -0.18, Hl[:, 1])
    L = np.where(head_w > 0.01, L * (1 - mz) + 0.010 * mz, L)
    density = np.ones(n)
    # eye / nose clearing
    for nm in ('eyeL', 'eyeR'):
        pe = rig.to_rig(feat[nm][0])
        d = np.linalg.norm(Vr - pe, axis=1)
        k = smoothstep(0.075, 0.02, d)
        L = L * (1 - 0.85 * k)
        density = density * (1 - 0.0 * k)
    pn = rig.to_rig(feat['nose'][0])
    d = np.linalg.norm(Vr - pn, axis=1)
    k = smoothstep(0.075, 0.02, d)
    L = L * (1 - 0.9 * k)
    density = density * (1 - smoothstep(0.045, 0.02, d))
    # ears: shorter, dense
    L = np.where(ear_w > 0.1, L * (1 - ear_w) + 0.018 * ear_w, L)

    if rig.hide_z is not None:       # parts buried under a blanket get no fur
        density = density * smoothstep(rig.hide_z - 0.06, rig.hide_z, Vr[:, 2])

    # ---- flow field (rig frame)
    down = np.array([0, 0, -1.0])
    flow = np.tile(down, (n, 1))
    # limbs follow their axis
    for (p0, p1) in rig.limbs:
        ab = p1 - p0
        t = np.clip(((Vr - p0) @ ab) / (ab @ ab), 0, 1)
        d = np.linalg.norm(Vr - (p0 + t[:, None] * ab), axis=1)
        w = smoothstep(0.22, 0.1, d)[:, None]
        flow = flow * (1 - w) + unit(ab) * w
    nose_r = rig.to_rig(feat['nose'][0])
    away = unit(Vr - (nose_r + np.array([0, 0.05, 0.0])))
    away[:, 2] -= 0.35
    hw = smoothstep(0.1, 0.7, head_w)[:, None]
    flow = flow * (1 - hw) + unit(away) * hw
    ew = smoothstep(0.1, 0.6, ear_w)[:, None]
    ear_dir = unit((Vr - rig.H((0, 0.02, 0.1))) * np.array([1, 0.3, 1.0]))
    flow = flow * (1 - ew) + ear_dir * ew
    flow_world = unit(flow) @ rig.R.T

    return dict(black=black, length=L, density=density, flow=flow_world, head_w=head_w,
                ear_w=ear_w, belly=belly)


def set_attr(me, name, arr, domain='POINT', typ='FLOAT'):
    if name in me.attributes:
        me.attributes.remove(me.attributes[name])
    a = me.attributes.new(name, typ, domain)
    a.data.foreach_set('value', np.asarray(arr, np.float32))
