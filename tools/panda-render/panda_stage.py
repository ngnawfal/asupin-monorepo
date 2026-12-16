"""Cycles GPU setup, studio lighting, shadow-catcher floor, auto-framing camera, face parts."""
import math
import numpy as np
import bpy
from mathutils import Vector, Matrix
from bpy_extras.object_utils import world_to_camera_view


# ------------------------------------------------------------------ render / GPU
def setup_render(scene, height, samples, adaptive=True):
    scene.render.engine = 'CYCLES'
    prefs = bpy.context.preferences.addons['cycles'].preferences
    used = 'CPU'
    for t in ('OPTIX', 'CUDA'):
        try:
            prefs.compute_device_type = t
            prefs.get_devices()
        except Exception:
            continue
        devs = [d for d in prefs.devices if d.type == t]
        if devs:
            for d in prefs.devices:
                d.use = d.type == t
            used = t
            break
    scene.cycles.device = 'GPU' if used != 'CPU' else 'CPU'
    scene.render.resolution_x = int(round(height * 3 / 4))
    scene.render.resolution_y = height
    scene.render.resolution_percentage = 100
    scene.render.film_transparent = True
    scene.render.image_settings.file_format = 'PNG'
    scene.render.image_settings.color_mode = 'RGBA'
    scene.render.image_settings.color_depth = '8'
    c = scene.cycles
    c.samples = samples
    c.use_adaptive_sampling = adaptive
    c.adaptive_threshold = 0.01
    c.use_denoising = True
    c.denoiser = 'OPTIX' if used == 'OPTIX' else 'OPENIMAGEDENOISE'
    c.max_bounces = 10
    c.diffuse_bounces = 4
    c.glossy_bounces = 4
    c.transmission_bounces = 8
    c.transparent_max_bounces = 8
    c.sample_clamp_indirect = 8.0
    scene.cycles_curves.shape = 'THICK'
    scene.cycles_curves.subdivisions = 2
    scene.render.filter_size = 1.3
    scene.view_settings.view_transform = 'Filmic'
    scene.view_settings.look = 'High Contrast'
    scene.view_settings.exposure = 0.0
    scene.display_settings.display_device = 'sRGB'
    return used


# ------------------------------------------------------------------ world / lights / floor
def setup_world(scene, strength=0.55):
    w = bpy.data.worlds.new('Studio')
    w.use_nodes = True
    nt = w.node_tree
    nt.nodes.clear()
    out = nt.nodes.new('ShaderNodeOutputWorld')
    bg = nt.nodes.new('ShaderNodeBackground')
    bg.inputs['Strength'].default_value = strength
    tc = nt.nodes.new('ShaderNodeTexCoord')
    sep = nt.nodes.new('ShaderNodeSeparateXYZ')
    ramp = nt.nodes.new('ShaderNodeValToRGB')
    ramp.color_ramp.elements[0].position = 0.35
    ramp.color_ramp.elements[0].color = (0.62, 0.56, 0.48, 1)     # warm floor bounce
    ramp.color_ramp.elements[1].position = 0.9
    ramp.color_ramp.elements[1].color = (0.80, 0.86, 0.97, 1)     # cool sky
    mr = nt.nodes.new('ShaderNodeMapRange')
    mr.inputs['From Min'].default_value = -1.0
    mr.inputs['From Max'].default_value = 1.0
    nt.links.new(tc.outputs['Generated'], sep.inputs['Vector']) if False else None
    geo = nt.nodes.new('ShaderNodeNewGeometry')
    nt.links.new(geo.outputs['Incoming'], sep.inputs['Vector'])
    nt.links.new(sep.outputs['Z'], mr.inputs['Value'])
    nt.links.new(mr.outputs['Result'], ramp.inputs['Fac'])
    nt.links.new(ramp.outputs['Color'], bg.inputs['Color'])
    nt.links.new(bg.outputs['Background'], out.inputs['Surface'])
    scene.world = w


def area_light(name, loc, target, size, power, color=(1, 1, 1), shape='RECTANGLE', size_y=None,
               spread=None):
    ld = bpy.data.lights.new(name, 'AREA')
    ld.shape = shape
    ld.size = size
    if shape == 'RECTANGLE':
        ld.size_y = size_y or size
    ld.energy = power
    ld.color = color
    if spread is not None:
        ld.spread = math.radians(spread)
    ob = bpy.data.objects.new(name, ld)
    ob.location = loc
    d = Vector(target) - Vector(loc)
    ob.rotation_euler = d.to_track_quat('-Z', 'Y').to_euler()
    bpy.context.collection.objects.link(ob)
    return ob


def setup_lights(center, scale=1.0, key=0.62):
    cx, cy, cz = center
    c = Vector(center)
    # large soft key, upper left front (warm); fill right (cool); two rims; top kicker
    area_light('Key', (cx - 2.0 * scale, cy - 2.4 * scale, cz + 3.5 * scale), c, 2.4 * scale,
               420 * key * scale ** 2 * 1.6, (1.0, 0.96, 0.9), size_y=1.8 * scale)
    area_light('Fill', (cx + 3.0 * scale, cy - 2.2 * scale, cz + 0.5 * scale), c, 2.6 * scale,
               85 * key * scale ** 2 * 1.6, (0.88, 0.93, 1.0), size_y=2.2 * scale)
    area_light('RimR', (cx + 2.0 * scale, cy + 2.4 * scale, cz + 2.4 * scale), c, 1.2 * scale,
               420 * key * scale ** 2 * 1.6, (1.0, 0.97, 0.92), size_y=2.2 * scale)
    area_light('RimL', (cx - 2.2 * scale, cy + 2.2 * scale, cz + 2.0 * scale), c, 1.2 * scale,
               260 * key * scale ** 2 * 1.6, (0.95, 0.97, 1.0), size_y=2.0 * scale)
    area_light('Top', (cx, cy - 0.6 * scale, cz + 3.2 * scale), c, 2.0 * scale,
               110 * key * scale ** 2 * 1.6, (1, 1, 1), size_y=2.0 * scale)


def make_floor(z=0.0, size=40.0):
    me = bpy.data.meshes.new('Floor')
    me.from_pydata([(-size, -size, z), (size, -size, z), (size, size, z), (-size, size, z)], [],
                   [(0, 1, 2, 3)])
    ob = bpy.data.objects.new('Floor', me)
    bpy.context.collection.objects.link(ob)
    ob.is_shadow_catcher = True
    m = bpy.data.materials.new('FloorMat')
    m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (0.82, 0.79, 0.74, 1)
    b.inputs['Roughness'].default_value = 0.9
    me.materials.append(m)
    return ob


# ------------------------------------------------------------------ camera framing
def _scene_points(objs, extra=0.0, max_pts=40000):
    pts = []
    dg = bpy.context.evaluated_depsgraph_get()
    for ob in objs:
        if ob.type == 'MESH':
            me = ob.data
            n = len(me.vertices)
            co = np.empty(n * 3, np.float32)
            me.vertices.foreach_get('co', co)
            co = co.reshape(-1, 3)
            if n > max_pts:
                co = co[:: max(1, n // max_pts)]
            M = np.array(ob.matrix_world)
            pts.append(co @ M[:3, :3].T + M[:3, 3])
        elif ob.type in ('CURVE', 'CURVES'):
            for corner in ob.bound_box:
                v = ob.matrix_world @ Vector(corner)
                pts.append(np.array([v[:]]))
    return np.concatenate(pts, 0)


def frame_camera(scene, cam_ob, pts, azimuth_deg, elevation_deg, margin=0.08, focal=85.0, fstop=4.0):
    cam = cam_ob.data
    cam.lens = focal
    cam.sensor_width = 36
    cam.sensor_fit = 'VERTICAL'
    cam.clip_start, cam.clip_end = 0.1, 100
    cam.shift_x = cam.shift_y = 0.0
    centre = 0.5 * (pts.min(0) + pts.max(0))
    az, el = math.radians(azimuth_deg), math.radians(elevation_deg)
    direction = Vector((math.sin(az) * math.cos(el), -math.cos(az) * math.cos(el), math.sin(el)))

    def place(dist, aim):
        cam_ob.location = Vector(aim) + direction * dist
        fwd = (Vector(aim) - cam_ob.location)
        cam_ob.rotation_euler = fwd.to_track_quat('-Z', 'Y').to_euler()
        bpy.context.view_layer.update()

    def project(dist, aim):
        place(dist, aim)
        uv = np.array([world_to_camera_view(scene, cam_ob, Vector(p))[:2] for p in pts[::5]])
        return uv.min(0), uv.max(0)

    aim = centre
    dist = 5.0
    for _ in range(14):
        lo, hi = project(dist, aim)
        span = hi - lo
        need = max(span[0] / (1 - 2 * margin), span[1] / (1 - 2 * margin))
        dist *= need ** 0.9 if need > 0 else 1
        mid = (lo + hi) / 2
        # shift the aim in camera space to centre the subject
        right = cam_ob.matrix_world.to_quaternion() @ Vector((1, 0, 0))
        up = cam_ob.matrix_world.to_quaternion() @ Vector((0, 1, 0))
        w_view = 2 * dist * math.tan(math.atan(18.0 / focal))   # vertical extent at distance
        aim = Vector(aim) + right * (mid[0] - 0.5) * w_view * (scene.render.resolution_x /
                                                                scene.render.resolution_y) + \
            up * (mid[1] - 0.5) * w_view
    place(dist, aim)
    lo, hi = project(dist, aim)
    cam.dof.use_dof = fstop is not None
    if fstop is not None:
        cam.dof.focus_distance = dist - 0.3        # focus on the face, not the middle of the bbox
        cam.dof.aperture_fstop = fstop
    return lo, hi, dist


# ------------------------------------------------------------------ face parts
def eye_material():
    m = bpy.data.materials.new('EyeMat')
    m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (0.012, 0.007, 0.005, 1)
    b.inputs['Roughness'].default_value = 0.03
    b.inputs['IOR'].default_value = 1.42
    b.inputs['Specular IOR Level'].default_value = 0.6
    return m


def nose_material():
    m = bpy.data.materials.new('NoseMat')
    m.use_nodes = True
    nt = m.node_tree
    b = nt.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (0.012, 0.012, 0.014, 1)
    b.inputs['Roughness'].default_value = 0.38
    b.inputs['Coat Weight'].default_value = 0.25
    b.inputs['Coat Roughness'].default_value = 0.2
    tex = nt.nodes.new('ShaderNodeTexNoise')
    tex.inputs['Scale'].default_value = 900
    tex.inputs['Detail'].default_value = 4
    bump = nt.nodes.new('ShaderNodeBump')
    bump.inputs['Strength'].default_value = 0.35
    bump.inputs['Distance'].default_value = 0.0005
    nt.links.new(tex.outputs['Fac'], bump.inputs['Height'])
    nt.links.new(bump.outputs['Normal'], b.inputs['Normal'])
    return m


def sphere(name, loc, radii, mat, rot=None, seg=48):
    import bmesh
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=seg, v_segments=seg // 2, radius=1.0)
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    for p in me.polygons:
        p.use_smooth = True
    ob = bpy.data.objects.new(name, me)
    ob.location = loc
    ob.scale = radii
    if rot is not None:
        ob.rotation_euler = rot
    me.materials.append(mat)
    bpy.context.collection.objects.link(ob)
    return ob


def add_face(rig, skin, feat, eye_r=0.019):
    objs = []
    em, nm = eye_material(), nose_material()
    head_rot = Matrix((rig.R @ rig.head_R).tolist()).to_euler()
    for key in ('eyeL', 'eyeR'):
        p, n = feat[key]
        loc = Vector(p) - Vector(n) * 0.004
        objs.append(sphere(key, loc, (eye_r,) * 3, em))
    # nose: flattened rounded wedge at muzzle tip, sits slightly proud of the surface
    p, n = feat['nose']
    n = Vector(n)
    ob = sphere('Nose', Vector(p) - n * 0.004, (0.034, 0.021, 0.024), nm, rot=head_rot)
    objs.append(ob)
    # mouth line: thin dark bevelled curve following the muzzle surface
    cu = bpy.data.curves.new('Mouth', 'CURVE')
    cu.dimensions = '3D'
    cu.bevel_depth = 0.0022
    cu.bevel_resolution = 3
    left = list(reversed(feat['mouth_left']))
    smile = [(p0, n0) for (p0, n0, x, z) in left] + [(p0, n0) for (p0, n0, x, z) in feat['mouth'][1:]]
    philtrum = [(p0, n0) for (p0, n0, x, z) in feat['mouth'][:2]]
    for path in (smile, philtrum):
        ok = [(p0, n0) for (p0, n0) in path if p0 is not None]
        sp = cu.splines.new('POLY')
        sp.points.add(len(ok) - 1)
        for i, (p0, n0) in enumerate(ok):
            q = Vector(p0) + Vector(n0) * 0.001
            sp.points[i].co = (q.x, q.y, q.z, 1)
    mo = bpy.data.objects.new('Mouth', cu)
    mm = bpy.data.materials.new('MouthMat')
    mm.use_nodes = True
    mm.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (0.01, 0.008, 0.008, 1)
    mm.node_tree.nodes['Principled BSDF'].inputs['Roughness'].default_value = 0.5
    cu.materials.append(mm)
    bpy.context.collection.objects.link(mo)
    objs.append(mo)
    return objs
