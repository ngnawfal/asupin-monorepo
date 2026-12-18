"""Numpy fur groomer -> Blender Hair Curves objects (white + black), plus fur / skin materials."""
import numpy as np
import bpy
from panda_body import unit, smoothstep

K_PTS = 5          # points per strand (4 segments)


def _sample_surface(V, Nrm, tris, fields, n_strands, rng):
    a, b, c = V[tris[:, 0]], V[tris[:, 1]], V[tris[:, 2]]
    area = 0.5 * np.linalg.norm(np.cross(b - a, c - a), axis=1)
    dens = fields['density'][tris].mean(1)
    w = area * dens
    cdf = np.cumsum(w)
    cdf /= cdf[-1]
    fi = np.searchsorted(cdf, rng.random(n_strands))
    fi = np.minimum(fi, len(tris) - 1)
    u, v = rng.random(n_strands), rng.random(n_strands)
    flip = u + v > 1
    u[flip], v[flip] = 1 - u[flip], 1 - v[flip]
    bw = np.stack([1 - u - v, u, v], 1)
    tv = tris[fi]
    root = (V[tv] * bw[:, :, None]).sum(1)
    nrm = unit((Nrm[tv] * bw[:, :, None]).sum(1))

    def interp(arr):
        arr = np.asarray(arr)
        if arr.ndim == 1:
            return (arr[tv] * bw).sum(1)
        return (arr[tv] * bw[:, :, None]).sum(1)
    return root, nrm, interp


def _cluster_pull(root, size, rng, layers=3):
    """(centre - root) averaged over several randomly rotated/offset hashed grids, so the
    clumps do not line up on one visible lattice."""
    acc = np.zeros_like(root)
    for _ in range(layers):
        Q, _r = np.linalg.qr(rng.normal(size=(3, 3)))
        rr = root @ Q
        ij = np.floor((rr + rng.random(3) * size) / size).astype(np.int64)
        key = (ij[:, 0] * 73856093) ^ (ij[:, 1] * 19349663) ^ (ij[:, 2] * 83492791)
        _, inv = np.unique(key, return_inverse=True)
        cnt = np.bincount(inv).astype(float)
        cen = np.stack([np.bincount(inv, rr[:, k]) / cnt for k in range(3)], 1)
        acc += (cen[inv] - rr) @ Q.T
    return acc / layers


def groom(V, Nrm, tris, fields, n_strands, seed=7, fur_scale=1.0, droop=0.85):
    rng = np.random.default_rng(seed)
    root, nrm, interp = _sample_surface(V, Nrm, tris, fields, n_strands, rng)
    L = interp(fields['length']) * fur_scale
    flow = unit(interp(fields['flow']))
    black_w = interp(fields['black'])
    n = len(root)

    # per-strand variation of length + sparse long "flyaway" fuzz
    L = L * (0.72 + 0.56 * rng.random(n) ** 0.8)
    fly = rng.random(n) < 0.035
    L[fly] *= 1.55
    # tangent projection of flow
    ft = unit(flow - nrm * (flow * nrm).sum(1, keepdims=True))
    nw = 0.30 + 0.25 * rng.random(n)
    nw[fly] = 0.7
    d0 = unit(nrm * nw[:, None] + ft * (1 - nw)[:, None])
    # scatter growth directions so the coat looks tousled, not combed
    d0 = unit(d0 + rng.normal(size=d0.shape) * 0.30)
    d0 = unit(d0 - nrm * np.minimum((d0 * nrm).sum(1, keepdims=True), 0) * 1.0)   # never into the skin
    down = np.array([0, 0, -1.0])

    t = np.linspace(0, 1, K_PTS)[None, :, None]                # (1,K,1)
    g = (droop * np.clip(L / 0.038, 0.35, 1.0))[:, None, None]
    dirs = d0[:, None, :] * (1 - g * t * 0.95) + down * (g * t * 0.95)
    dirs = unit(dirs)
    steps = dirs * (L[:, None, None] / (K_PTS - 1))
    pos = np.concatenate([np.zeros((n, 1, 3)), np.cumsum(steps[:, :-1, :], axis=1)], axis=1)
    # (steps for K-1 segments)
    # wave / kink
    tmp = np.where(np.abs(d0[:, 2:3]) < 0.9, np.array([[0, 0, 1.0]]), np.array([[1.0, 0, 0]]))
    u = unit(np.cross(d0, tmp))
    v = np.cross(d0, u)
    ph = rng.random(n)[:, None] * 6.2832
    freq = (1.2 + 1.8 * rng.random(n))[:, None]
    amp = (0.05 + 0.13 * rng.random(n))[:, None] * L[:, None]
    tt = t[:, :, 0]
    wave = np.sin(tt * freq * 6.2832 + ph) * tt
    wave2 = np.cos(tt * freq * 6.2832 + ph * 1.7) * tt
    pos += (u[:, None, :] * (wave * amp)[:, :, None]) + (v[:, None, :] * (wave2 * amp)[:, :, None])
    # clumping into locks: fine + coarse, tips pulled towards cluster centres
    pull_fine = _cluster_pull(root, 0.011, rng)
    pull_coarse = _cluster_pull(root, 0.034, rng)
    amt_f = (0.55 + 0.25 * rng.random(n))[:, None]
    amt_c = (0.30 + 0.2 * rng.random(n))[:, None]
    pull = pull_fine * amt_f + pull_coarse * amt_c
    # no clumping for very short fur (face) -> keep it smooth
    short = smoothstep(0.012, 0.03, L)[:, None]
    pos += pull[:, None, :] * (tt ** 1.4)[:, :, None] * short[:, :, None]
    # tiny jitter of the root inside the surface to avoid visible skin
    root_in = root - nrm * 0.004
    pts = root_in[:, None, :] + pos

    # colour class per strand: noisy threshold gives a fuzzy boundary
    is_black = (black_w + (rng.random(n) - 0.5) * 0.35) > 0.5
    return pts.astype(np.float32), is_black, L


def make_curves_object(name, pts, root_r, tip_r, mat):
    n = len(pts)
    c = bpy.data.hair_curves.new(name)
    c.add_curves([K_PTS] * n)
    c.points.foreach_set('position', pts.reshape(-1))
    t = np.linspace(0, 1, K_PTS)
    rad = (root_r + (tip_r - root_r) * t ** 0.8).astype(np.float32)
    rr = np.tile(rad, n)
    if 'radius' not in c.attributes:
        c.attributes.new('radius', 'FLOAT', 'POINT')
    c.attributes['radius'].data.foreach_set('value', rr)
    c.materials.append(mat)
    ob = bpy.data.objects.new(name, c)
    bpy.context.collection.objects.link(ob)
    return ob


def build_fur(skin, V, Nrm, tris, fields, n_strands, mats, seed=7, fur_scale=1.0,
              root_r=0.00046, tip_r=0.00012):
    pts, is_black, L = groom(V, Nrm, tris, fields, n_strands, seed, fur_scale)
    out = []
    for nm, sel, mat in (('FurWhite', ~is_black, mats['white']), ('FurBlack', is_black, mats['black'])):
        if sel.sum() == 0:
            continue
        ob = make_curves_object(nm, pts[sel], root_r, tip_r, mat)
        out.append(ob)
    return out


# ----------------------------------------------------------------------------- materials
def _hair_material(name, root_col, tip_col, rough=0.32, radial=0.45, coat=0.15, ior=1.55,
                   rand_col=0.06, tint=None, diffuse_mix=0.0, offset=0.035):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    nt.nodes.clear()
    out = nt.nodes.new('ShaderNodeOutputMaterial')
    hair = nt.nodes.new('ShaderNodeBsdfHairPrincipled')
    hair.model = 'CHIANG'
    hair.parametrization = 'COLOR'
    hair.inputs['Roughness'].default_value = rough
    hair.inputs['Radial Roughness'].default_value = radial
    hair.inputs['Coat'].default_value = coat
    hair.inputs['IOR'].default_value = ior
    hair.inputs['Offset'].default_value = offset
    hair.inputs['Random Roughness'].default_value = 0.2
    info = nt.nodes.new('ShaderNodeHairInfo')
    ramp = nt.nodes.new('ShaderNodeValToRGB')
    ramp.color_ramp.elements[0].position = 0.0
    ramp.color_ramp.elements[0].color = (*root_col, 1)
    ramp.color_ramp.elements[1].position = 0.85
    ramp.color_ramp.elements[1].color = (*tip_col, 1)
    nt.links.new(info.outputs['Intercept'], ramp.inputs['Fac'])
    # per-strand brightness variation
    var = nt.nodes.new('ShaderNodeMix')
    var.data_type = 'RGBA'
    var.blend_type = 'MULTIPLY'
    var.inputs['Factor'].default_value = 1.0
    mr = nt.nodes.new('ShaderNodeMapRange')
    mr.inputs['To Min'].default_value = 0.88
    mr.inputs['To Max'].default_value = 1.06
    nt.links.new(info.outputs['Random'], mr.inputs['Value'])
    gray = nt.nodes.new('ShaderNodeCombineColor')
    for k in ('Red', 'Green', 'Blue'):
        nt.links.new(mr.outputs['Result'], gray.inputs[k])
    nt.links.new(ramp.outputs['Color'], var.inputs[6])
    nt.links.new(gray.outputs['Color'], var.inputs[7])
    nt.links.new(var.outputs[2], hair.inputs['Color'])
    if diffuse_mix > 0:
        df = nt.nodes.new('ShaderNodeBsdfDiffuse')
        nt.links.new(var.outputs[2], df.inputs['Color'])
        mx = nt.nodes.new('ShaderNodeMixShader')
        mx.inputs['Fac'].default_value = diffuse_mix
        nt.links.new(hair.outputs['BSDF'], mx.inputs[1])
        nt.links.new(df.outputs['BSDF'], mx.inputs[2])
        nt.links.new(mx.outputs['Shader'], out.inputs['Surface'])
    else:
        nt.links.new(hair.outputs['BSDF'], out.inputs['Surface'])
    return m


def fur_materials():
    white = _hair_material('FurWhiteMat', root_col=(0.62, 0.58, 0.52), tip_col=(0.93, 0.91, 0.86),
                           rough=0.38, radial=0.5, coat=0.1, diffuse_mix=0.0)
    black = _hair_material('FurBlackMat', root_col=(0.004, 0.004, 0.005), tip_col=(0.020, 0.018, 0.017),
                           rough=0.55, radial=0.65, coat=0.0, ior=1.05)
    return dict(white=white, black=black)


def skin_material():
    m = bpy.data.materials.new('SkinMat')
    m.use_nodes = True
    nt = m.node_tree
    nt.nodes.clear()
    out = nt.nodes.new('ShaderNodeOutputMaterial')
    bsdf = nt.nodes.new('ShaderNodeBsdfDiffuse')
    att = nt.nodes.new('ShaderNodeAttribute')
    att.attribute_name = 'zone'
    ramp = nt.nodes.new('ShaderNodeValToRGB')
    ramp.color_ramp.interpolation = 'EASE'
    ramp.color_ramp.elements[0].position = 0.35
    ramp.color_ramp.elements[0].color = (0.40, 0.36, 0.31, 1)
    ramp.color_ramp.elements[1].position = 0.65
    ramp.color_ramp.elements[1].color = (0.012, 0.012, 0.013, 1)
    nt.links.new(att.outputs['Fac'], ramp.inputs['Fac'])
    nt.links.new(ramp.outputs['Color'], bsdf.inputs['Color'])
    nt.links.new(bsdf.outputs['BSDF'], out.inputs['Surface'])
    return m
