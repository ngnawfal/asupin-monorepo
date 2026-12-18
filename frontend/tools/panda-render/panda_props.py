"""Procedural props: bamboo, ceramic bowl, wallet, pillow, blanket, ice pack, scarf."""
import math
import numpy as np
import bpy
import bmesh
from mathutils import Vector, Matrix
from panda_body import unit, smoothstep, rx, ry, rz


# ------------------------------------------------------------------ helpers
def mesh_obj(name, verts, faces, mat=None, smooth=True, loc=(0, 0, 0)):
    me = bpy.data.meshes.new(name)
    me.from_pydata([tuple(v) for v in verts], [], [tuple(f) for f in faces])
    me.update()
    for p in me.polygons:
        p.use_smooth = smooth
    if mat is not None:
        me.materials.append(mat)
    ob = bpy.data.objects.new(name, me)
    ob.location = loc
    bpy.context.collection.objects.link(ob)
    return ob


def tube(name, pts, radii, mat, seg=14, cap=True):
    pts = [np.asarray(p, float) for p in pts]
    verts, faces = [], []
    n = len(pts)
    for i, p in enumerate(pts):
        t = unit(pts[min(i + 1, n - 1)] - pts[max(i - 1, 0)])
        ref = np.array([0, 0, 1.0]) if abs(t[2]) < 0.9 else np.array([1.0, 0, 0])
        u = unit(np.cross(t, ref))
        v = np.cross(t, u)
        for k in range(seg):
            a = 2 * math.pi * k / seg
            verts.append(p + (u * math.cos(a) + v * math.sin(a)) * radii[i])
    for i in range(n - 1):
        for k in range(seg):
            a, b = i * seg + k, i * seg + (k + 1) % seg
            faces.append((a, b, b + seg, a + seg))
    if cap:
        for idx, ring in ((len(verts), 0), (len(verts) + 1, n - 1)):
            verts.append(pts[ring])
        c0, c1 = len(verts) - 2, len(verts) - 1
        for k in range(seg):
            faces.append((c0, (k + 1) % seg, k))
            b = (n - 1) * seg
            faces.append((c1, b + k, b + (k + 1) % seg))
    return mesh_obj(name, verts, faces, mat)


def lathe(name, profile, mat, seg=96, loc=(0, 0, 0)):
    verts, faces = [], []
    m = len(profile)
    for (r, z) in profile:
        for k in range(seg):
            a = 2 * math.pi * k / seg
            verts.append((r * math.cos(a), r * math.sin(a), z))
    for i in range(m - 1):
        for k in range(seg):
            a, b = i * seg + k, i * seg + (k + 1) % seg
            faces.append((a, b, b + seg, a + seg))
    return mesh_obj(name, verts, faces, mat, loc=loc)


def principled(name, color, rough=0.5, metallic=0.0, **kw):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*color, 1)
    b.inputs['Roughness'].default_value = rough
    b.inputs['Metallic'].default_value = metallic
    for k, v in kw.items():
        b.inputs[k.replace('_', ' ')].default_value = v
    return m


def add_bump(mat, scale=300, strength=0.3, dist=0.001, kind='noise'):
    nt = mat.node_tree
    b = nt.nodes['Principled BSDF']
    if kind == 'noise':
        tex = nt.nodes.new('ShaderNodeTexNoise')
        tex.inputs['Scale'].default_value = scale
        tex.inputs['Detail'].default_value = 6
        out = tex.outputs['Fac']
    else:
        tex = nt.nodes.new('ShaderNodeTexMagic')
        out = tex.outputs['Fac']
    bump = nt.nodes.new('ShaderNodeBump')
    bump.inputs['Strength'].default_value = strength
    bump.inputs['Distance'].default_value = dist
    nt.links.new(out, bump.inputs['Height'])
    nt.links.new(bump.outputs['Normal'], b.inputs['Normal'])


def subsurf(ob, level=2, bevel=None):
    if bevel:
        m = ob.modifiers.new('Bevel', 'BEVEL')
        m.width = bevel
        m.segments = 3
        m.limit_method = 'ANGLE'
    m = ob.modifiers.new('Sub', 'SUBSURF')
    m.levels = level
    m.render_levels = level


# ------------------------------------------------------------------ bamboo
def leaf(base, direction, length, width, droop, mat, seg=8):
    base, direction = np.asarray(base, float), unit(direction)
    side = unit(np.cross(direction, [0, 0, 1.0]))
    verts, faces = [], []
    for i in range(seg + 1):
        t = i / seg
        c = base + direction * length * t + np.array([0, 0, -1.0]) * droop * t * t
        w = width * (math.sin(math.pi * min(0.97, t * 0.92 + 0.04)) ** 0.7) * (1 - 0.15 * t)
        fold = 0.18 * w
        verts.append(c - side * w + np.array([0, 0, fold]))
        verts.append(c)
        verts.append(c + side * w + np.array([0, 0, fold]))
    for i in range(seg):
        a = i * 3
        faces.append((a, a + 1, a + 4, a + 3))
        faces.append((a + 1, a + 2, a + 5, a + 4))
    return verts, faces


def bamboo(A, B, rng, cfg=None):
    """stalk from A (bottom) to B (top) with node rings, side twigs and leaves near the top."""
    A, B = np.asarray(A, float), np.asarray(B, float)
    stalk_m = principled('BambooMat', (0.34, 0.50, 0.17), 0.38)
    # subtle culm striping + node colour via vertical noise
    nt = stalk_m.node_tree
    bs = nt.nodes['Principled BSDF']
    tex = nt.nodes.new('ShaderNodeTexNoise')
    tex.inputs['Scale'].default_value = 40
    tex.inputs['Detail'].default_value = 3
    ramp = nt.nodes.new('ShaderNodeValToRGB')
    ramp.color_ramp.elements[0].color = (0.022, 0.06, 0.010, 1)
    ramp.color_ramp.elements[1].color = (0.065, 0.13, 0.026, 1)
    nt.links.new(tex.outputs['Fac'], ramp.inputs['Fac'])
    nt.links.new(ramp.outputs['Color'], bs.inputs['Base Color'])
    nt.links.new(ramp.outputs['Color'], bs.inputs['Base Color'])
    leaf_m = principled('LeafMat', (0.22, 0.42, 0.09), 0.45)
    ln = leaf_m.node_tree
    lt = ln.nodes.new('ShaderNodeTexNoise')
    lt.inputs['Scale'].default_value = 20
    lr = ln.nodes.new('ShaderNodeValToRGB')
    lr.color_ramp.elements[0].color = (0.012, 0.055, 0.008, 1)
    lr.color_ramp.elements[1].color = (0.05, 0.12, 0.02, 1)
    ln.links.new(lt.outputs['Fac'], lr.inputs['Fac'])
    ln.links.new(lr.outputs['Color'], ln.nodes['Principled BSDF'].inputs['Base Color'])
    objs = []
    axis = B - A
    L = np.linalg.norm(axis)
    n = 40
    pts = [A + axis * (i / n) for i in range(n + 1)]
    rad = [0.0185 - 0.004 * (i / n) for i in range(n + 1)]
    # node rings every ~0.22 m: bump the radius a little
    for i in range(n + 1):
        s = (i / n) * L / 0.22
        near = abs(s - round(s))
        if near < 0.035 and 0 < i < n:
            rad[i] += 0.0035
    objs.append(tube('Bamboo', pts, rad, stalk_m, seg=14))
    ax = unit(axis)
    # twigs + leaves
    for k, (t, side_ang, ln_len) in enumerate([(0.80, 70, 0.15), (0.88, -75, 0.16), (0.95, 25, 0.17),
                                               (1.0, -20, 0.18), (0.70, -70, 0.14), (0.62, 65, 0.13)]):
        base = A + axis * t
        sideways = unit(np.cross(ax, [0, 1.0, 0]))
        tw_dir = unit(ax * 0.55 + (sideways * math.cos(math.radians(side_ang)) +
                                   np.array([0, -1.0, 0]) * 0.25 * math.sin(math.radians(side_ang))) * 0.8)
        tw_end = base + tw_dir * 0.06
        objs.append(tube('Twig', [base, tw_end], [0.0055, 0.0035], stalk_m, seg=8))
        nl = 5 if k < 4 else 3
        for j in range(nl):
            a = (j - (nl - 1) / 2) * 0.42 + rng.normal() * 0.08
            d = unit(tw_dir * 0.35 + sideways * a * 0.8 + np.array([0, 0, 0.75]) + rng.normal(size=3) * 0.05)
            v, f = leaf(tw_end, d, ln_len * (0.85 + 0.3 * rng.random()), 0.0235, 0.06 + 0.05 * rng.random(),
                        leaf_m)
            objs.append(mesh_obj('Leaf', v, f, leaf_m))
    return objs


# ------------------------------------------------------------------ bowl
def bowl(centre, scale=1.0):
    ceramic = principled('CeramicMat', (0.93, 0.91, 0.86), 0.12, Coat_Weight=0.8, Coat_Roughness=0.05,
                         Specular_IOR_Level=0.7)
    nt = ceramic.node_tree
    b = nt.nodes['Principled BSDF']
    tc = nt.nodes.new('ShaderNodeTexCoord')
    sep = nt.nodes.new('ShaderNodeSeparateXYZ')
    ramp = nt.nodes.new('ShaderNodeValToRGB')
    ramp.color_ramp.interpolation = 'CONSTANT'
    ramp.color_ramp.elements[0].color = (0.93, 0.91, 0.86, 1)
    ramp.color_ramp.elements[0].position = 0.0
    e = ramp.color_ramp.elements.new(0.089 * scale)
    e.color = (0.106, 0.478, 0.337, 1)
    e2 = ramp.color_ramp.elements.new(0.1005 * scale)
    e2.color = (0.93, 0.91, 0.86, 1)
    nt.links.new(tc.outputs['Object'], sep.inputs['Vector'])
    nt.links.new(sep.outputs['Z'], ramp.inputs['Fac'])
    nt.links.new(ramp.outputs['Color'], b.inputs['Base Color'])
    prof = [(0.0, 0.0), (0.04, 0.0), (0.062, 0.003), (0.085, 0.016), (0.11, 0.045), (0.128, 0.078),
            (0.137, 0.1), (0.1385, 0.106), (0.135, 0.109), (0.131, 0.106), (0.1295, 0.1), (0.12, 0.078),
            (0.099, 0.046), (0.075, 0.022), (0.05, 0.011), (0.0, 0.0095)]
    prof = [(r * scale, z * scale) for r, z in prof]
    ob = lathe('Bowl', prof, ceramic, loc=tuple(centre))
    # slight inner shading: bump-free; subsurf for smooth silhouette
    return [ob]


# ------------------------------------------------------------------ wallet
def wallet(centre, normal_up, width_dir, scale=1.0):
    """open bi-fold brown leather wallet, empty.  Local frame: x=width, y=up (face normal = +z)."""
    leather = principled('LeatherMat', (0.05, 0.019, 0.007), 0.52, Specular_IOR_Level=0.3)
    add_bump(leather, scale=400, strength=0.5, dist=0.0006)
    lining = principled('LiningMat', (0.004, 0.06, 0.03), 0.85)
    thread = principled('ThreadMat', (0.80, 0.70, 0.50), 0.6)
    W, H, T = 0.128 * scale, 0.138 * scale, 0.007 * scale
    objs = []

    def box(name, sx, sy, sz, loc, mat, bevel=0.0025):
        bm = bmesh.new()
        bmesh.ops.create_cube(bm, size=1.0)
        for v in bm.verts:
            v.co.x *= sx
            v.co.y *= sy
            v.co.z *= sz
        me = bpy.data.meshes.new(name)
        bm.to_mesh(me)
        bm.free()
        me.materials.append(mat)
        ob = bpy.data.objects.new(name, me)
        ob.location = loc
        bpy.context.collection.objects.link(ob)
        subsurf(ob, 2, bevel=bevel * scale)
        for p in me.polygons:
            p.use_smooth = True
        return ob

    parts = []
    for sx in (-1, 1):
        parts.append(box('WalletOuter', W, H, T, (sx * (W / 2 + 0.002), 0, 0), leather))
        parts.append(box('WalletLining', W - 0.012, H - 0.012, T * 0.5, (sx * (W / 2 + 0.002), 0, T * 0.62), lining,
                         bevel=0.001))
        # card pocket (open at the top): front leather flap, lower 60%
        parts.append(box('WalletPocket', W - 0.01, H * 0.58, T * 0.8, (sx * (W / 2 + 0.002), -H * 0.19, T * 1.3),
                         leather, bevel=0.0018))
        # stitching line along the pocket top edge and outer edge
        for k in range(14):
            x = sx * (W / 2 + 0.002) - (W - 0.03) / 2 + (W - 0.03) * k / 13
            parts.append(box('Stitch', 0.0065, 0.0016, 0.0012, (x, -H * 0.19 + H * 0.29 - 0.003, T * 1.3 + T * 0.4 + 0.0012),
                             thread, bevel=0.0004))
    # spine fold shadow strip
    parts.append(box('WalletSpine', 0.006, H, T * 0.7, (0, 0, -0.001), lining, bevel=0.001))
    # orient: local z -> normal_up ; local x -> width_dir
    z = unit(normal_up)
    x = unit(np.asarray(width_dir) - z * np.dot(width_dir, z))
    y = np.cross(z, x)
    M = Matrix(np.stack([x, y, z], 1).tolist()).to_4x4()
    M.translation = Vector(centre)
    for p in parts:
        p.matrix_world = M @ Matrix.Translation(p.location)
    return parts


# ------------------------------------------------------------------ sick-bed props
def _rounded_box(name, size, loc, mat, bevel, sub=2, rot=None, smooth=True):
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    for v in bm.verts:
        v.co.x *= size[0]
        v.co.y *= size[1]
        v.co.z *= size[2]
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    for p in me.polygons:
        p.use_smooth = smooth
    me.materials.append(mat)
    ob = bpy.data.objects.new(name, me)
    ob.location = loc
    if rot is not None:
        ob.rotation_euler = rot
    bpy.context.collection.objects.link(ob)
    subsurf(ob, sub, bevel=bevel)
    return ob


def fabric(name, color, rough=0.9, sheen=0.6, bump_scale=700, bump=0.25):
    m = principled(name, color, rough, Sheen_Weight=sheen, Sheen_Roughness=0.5)
    add_bump(m, scale=bump_scale, strength=bump, dist=0.0008)
    return m


def pillow(head_w, cfg_p, az):
    h = cfg_p.get('pillow_h', 0.2)
    mat = fabric('PillowMat', (0.66, 0.64, 0.58), 0.92, 0.3, 500, 0.2)
    a, b, c = 0.36, 0.29, h * 0.62          # half sizes (plan x, plan y, thickness)
    e_xy, e_z = 0.42, 0.62                  # superellipsoid exponents: squarish plan, soft edges
    nu, nv = 96, 64
    verts, faces = [], []

    def sp(w, e):
        return math.copysign(abs(w) ** e, w)
    for j in range(nv + 1):
        phi = -math.pi / 2 + math.pi * j / nv
        for i in range(nu):
            th = -math.pi + 2 * math.pi * i / nu
            cx, cy = math.cos(th), math.sin(th)
            cp, sp_ = math.cos(phi), math.sin(phi)
            x = a * sp(cp, e_z) * sp(cx, e_xy)
            y = b * sp(cp, e_z) * sp(sp_ * 0 + cy, e_xy)
            z = c * sp(sp_, e_z)
            # pinched corners (seams) + gentle belly
            r = abs(x / a) * abs(y / b)
            z *= 1.0 - 0.18 * r ** 2
            verts.append((x, y, z + c * 0.9))
    for j in range(nv):
        for i in range(nu):
            q = (j * nu + i, j * nu + (i + 1) % nu, (j + 1) * nu + (i + 1) % nu, (j + 1) * nu + i)
            faces.append(q)
    from mathutils import noise
    verts = [(x + 0.010 * noise.noise(Vector((x * 9, y * 9, z * 9))), y + 0.010 * noise.noise(Vector((y * 9, z * 9, x * 9 + 3))),
              z + 0.012 * noise.noise(Vector((z * 7, x * 7, y * 7 + 5)))) for x, y, z in verts]
    ob = mesh_obj('Pillow', verts, faces, mat, loc=(head_w[0], head_w[1] - 0.04, 0.0))
    ob.rotation_euler = (0, 0, math.radians(az))
    return [ob]


def icepack(rig, skin, cfg_p):
    from panda_body import head_ray
    p, n = head_ray(rig, skin, cfg_p.get('icepack_xz', (0.0, 0.165)))
    n = Vector(n)
    # orientation: local z along surface normal, local y along head-up
    up_h = Vector(rig.R @ rig.head_R @ np.array([0, 0, 1.0]))
    y = (up_h - n * up_h.dot(n)).normalized()
    x = y.cross(n).normalized()
    M = Matrix((x, y, n)).transposed().to_4x4()
    M.translation = Vector(p) + n * 0.0155
    gel = principled('IceGelMat', (0.35, 0.68, 0.92), 0.12, Coat_Weight=1.0, Coat_Roughness=0.03,
                     Subsurface_Weight=0.4, Subsurface_Radius=(0.15, 0.3, 0.5), Specular_IOR_Level=0.8)
    add_bump(gel, scale=300, strength=0.25, dist=0.001)
    cloth = fabric('IceBorderMat', (0.88, 0.93, 0.98), 0.6, 0.2, 400, 0.15)
    parts = [
        _rounded_box('IcePack', (0.145, 0.098, 0.034), (0, 0, 0), gel, bevel=0.012, sub=3),
        _rounded_box('IceBorder', (0.158, 0.110, 0.016), (0, 0, -0.005), cloth, bevel=0.006, sub=2),
    ]
    for ob in parts:
        ob.matrix_world = M @ Matrix.Translation(ob.location)
    return parts


def blanket(rig, skin, cfg_p):
    import mathutils
    from mathutils import noise
    a = rig.R @ np.array([0, 0, 1.0])
    a[2] = 0
    a /= np.linalg.norm(a)
    co = np.array([v.co[:] for v in skin.data.vertices])
    lo, hi = co.min(0) - 0.45, co.max(0) + 0.45
    n = 170
    xs, ys = np.linspace(lo[0], hi[0], n), np.linspace(lo[1], hi[1], n)
    X, Y = np.meshgrid(xs, ys, indexing='ij')
    H = np.zeros_like(X)
    for i in range(n):
        for j in range(n):
            ok, loc, nr, idx = skin.ray_cast(Vector((X[i, j], Y[i, j], 3.0)), Vector((0, 0, -1)))
            if ok:
                H[i, j] = loc[2]
    occ = (H > 0.02).astype(float)
    kd = 6
    Hd = H.copy()
    for di in range(-kd, kd + 1):
        for dj in range(-kd, kd + 1):
            if di * di + dj * dj <= kd * kd:
                Hd = np.maximum(Hd, np.roll(np.roll(H, di, 0), dj, 1))
    S = (X - rig.t[0]) * a[0] + (Y - rig.t[1]) * a[1]
    perp = -(X - rig.t[0]) * a[1] + (Y - rig.t[1]) * a[0]
    cut = cfg_p.get('blanket_cut', 0.5) + 0.035 * np.sin(perp * 9.0 + 0.7) + 0.02 * np.sin(perp * 21 + 2.0)
    covered = (S < cut).astype(float)
    cell = xs[1] - xs[0]

    def blur(A, r):
        k = max(1, int(round(r / cell)))
        out = A.copy()
        for _ in range(3):
            c = np.cumsum(np.pad(out, ((k + 1, k), (0, 0)), mode='edge'), axis=0)
            out = (c[2 * k + 1:] - c[:-2 * k - 1]) / (2 * k + 1)
            c = np.cumsum(np.pad(out, ((0, 0), (k + 1, k)), mode='edge'), axis=1)
            out = (c[:, 2 * k + 1:] - c[:, :-2 * k - 1]) / (2 * k + 1)
        return out

    base = (Hd + 0.045) * covered
    top = np.maximum(blur(base, 0.075), 0.62 * blur(base, 0.24))
    top = np.maximum(top, Hd * covered + 0.03)
    # hem: thicker rolled edge just below the cut line
    edge = np.exp(-((S - cut + 0.02) / 0.045) ** 2)
    top = top + 0.018 * edge
    # soft folds
    fold = np.array([[noise.fractal(Vector((x * 5.0, y * 5.0, 0.3)), 0.5, 2.0, 3) for y in ys] for x in xs])
    top = top + 0.028 * fold * (top > 0.1)
    keep = (covered > 0.5) & (blur(occ, 0.22) > 0.08) & (top > 0.06)
    # build grid mesh of kept cells
    idx = -np.ones((n, n), int)
    verts, faces = [], []
    for i in range(n):
        for j in range(n):
            if keep[i, j]:
                idx[i, j] = len(verts)
                verts.append((X[i, j], Y[i, j], top[i, j]))
    for i in range(n - 1):
        for j in range(n - 1):
            q = (idx[i, j], idx[i + 1, j], idx[i + 1, j + 1], idx[i, j + 1])
            if min(q) >= 0:
                faces.append(q)
    mat = fabric('BlanketMat', (0.0066, 0.117, 0.056), 0.95, 0.15, 260, 0.45)
    nt = mat.node_tree
    # knit look: fine ribs along local x
    wave = nt.nodes.new('ShaderNodeTexWave')
    wave.inputs['Scale'].default_value = 90
    wave.inputs['Distortion'].default_value = 6
    wave.inputs['Detail'].default_value = 2
    bump2 = nt.nodes.new('ShaderNodeBump')
    bump2.inputs['Strength'].default_value = 0.25
    bump2.inputs['Distance'].default_value = 0.002
    nt.links.new(wave.outputs['Fac'], bump2.inputs['Height'])
    prev = nt.nodes['Principled BSDF'].inputs['Normal'].links[0].from_node if nt.nodes['Principled BSDF'].inputs['Normal'].links else None
    if prev is not None:
        nt.links.new(prev.outputs['Normal'], bump2.inputs['Normal'])
    nt.links.new(bump2.outputs['Normal'], nt.nodes['Principled BSDF'].inputs['Normal'])
    ob = mesh_obj('Blanket', verts, faces, mat)
    sm = ob.modifiers.new('Smooth', 'SMOOTH')
    sm.factor = 0.8
    sm.iterations = 6
    sol = ob.modifiers.new('Solid', 'SOLIDIFY')
    sol.thickness = 0.03
    sol.offset = -1
    sub = ob.modifiers.new('Sub', 'SUBSURF')
    sub.levels = 1
    sub.render_levels = 1
    return [ob]


def build_props(pose, rig, skin, cfg):
    rng = np.random.default_rng(11)
    w = rig.to_world
    P = cfg.get('props', {})
    if pose == 'happy':
        return bamboo(w(P['bamboo_a']), w(P['bamboo_b']), rng)
    if pose == 'hungry':
        return bowl(w(P['bowl']), P.get('bowl_scale', 1.0))
    if pose == 'broke':
        n = rig.R @ np.array(P['wallet_normal'])
        return wallet(w(P['wallet']), n, rig.R @ np.array([1.0, 0, 0]), P.get('wallet_scale', 1.0))
    if pose == 'sick':
        hw = rig.to_world(rig.head_c)
        az = math.degrees(math.atan2(-(rig.R @ np.array([0, 0, 1.0]))[0], -(rig.R @ np.array([0, 0, 1.0]))[1]))
        return pillow(hw, P, -az) + blanket(rig, skin, P) + icepack(rig, skin, P)
    return []
