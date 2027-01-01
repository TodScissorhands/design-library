"""One salt crystal seen very close, as a place. 
pip install bpy, then: python salt-render.py out.exr 1920 64, and: python salt-dye.py out.npy . for the colours.
Add the word blend after the seed to also save a file that opens in Blender."""
import bpy, os, sys, random
import numpy as np
out, W, SPP = sys.argv[1], int(sys.argv[2]), int(sys.argv[3]); seed = int(sys.argv[4]) if len(sys.argv) > 4 else 21
R = random.Random(seed); N = 560; CELL = .05; S = N * CELL          # a slab 28 units wide
h = np.zeros((N, N)); X, Y = np.meshgrid((np.arange(N) + .5) * CELL - S / 2, (np.arange(N) + .5) * CELL - S / 2, indexing="ij")
def rect(x0, x1, y0, y1): return (X > x0) & (X < x1) & (Y > y0) & (Y < y1)
def hopper(cx, cy, w, levels, drop, top=0.):
    """Salt grows fastest at its edges, so each face sinks inwards in square steps."""
    s = [w * R.uniform(.9, 1.1) for _ in range(4)]; z = top
    for k in range(levels):
        m = rect(cx - s[0], cx + s[1], cy - s[2], cy + s[3]); z -= drop * R.choice([.35, .6, .6, 1, 1, 1.9]); h[m] = np.minimum(h[m], z)
        # A step is often broken by a smaller one that grew part of the way along it.
        for _ in range(2):
            i = R.randrange(4); a, b = sorted((R.uniform(-1, 1), R.uniform(-1, 1))); t = w / levels * R.uniform(.25, .8)
            if i == 0: q = rect(cx - s[0], cx - s[0] + t, cy + a * s[2], cy + b * s[3])
            elif i == 1: q = rect(cx + s[1] - t, cx + s[1], cy + a * s[2], cy + b * s[3])
            elif i == 2: q = rect(cx + a * s[0], cx + b * s[1], cy - s[2], cy - s[2] + t)
            else: q = rect(cx + a * s[0], cx + b * s[1], cy + s[3] - t, cy + s[3])
            h[q & m] = z + drop * R.uniform(.2, .6)
        s = [v - w / levels * R.choice([.3, .6, .8, .9, 1.1, 1.9]) for v in s]
        if min(s) < .5: break
# slow plateaus on the outer face, then the great hollow and lesser ones
for _ in range(26):
    x, y, a, b = R.uniform(-14, 14), R.uniform(-14, 14), R.uniform(1, 6), R.uniform(1, 6); h[rect(x - a, x + a, y - b, y + b)] += R.choice([-.15, .1, .2, .3])
hopper(0, 0, 8.6, 18, .6)
hopper(11.2, 6.5, 2.6, 8, .4); hopper(-11.5, -4, 2.4, 7, .4); hopper(9.5, -10.8, 2.8, 8, .35); hopper(-8, 11.6, 2.6, 8, .4)
for _ in range(16):                                                   # young cubes sitting on the steps
    x, y, a = R.uniform(-9, 9), R.uniform(-9, 9), R.choice([.15, .2, .3, .5]); m = rect(x - a, x + a, y - a, y + a)
    if m.any(): h[m] = h[m].max() + a * 1.2
h = np.round(h / .02) * .02
# the heights as solid blocks, closed underneath
DEEP = -13.; e = (np.arange(N + 1)) * CELL - S / 2; V = []
def quads(a, b, c, d): V.append(np.stack([a, b, c, d], 1))
I, J = np.indices((N, N)); I, J, H = I.ravel(), J.ravel(), h.ravel(); p = lambda x, y, z: np.stack([x, y, z], -1); x0, x1, y0, y1 = e[I], e[I + 1], e[J], e[J + 1]
quads(p(x0, y0, H), p(x1, y0, H), p(x1, y1, H), p(x0, y1, H))
def wall(a, b, fx):
    m = a != b; i, j = np.nonzero(m); za, zb = a[m], b[m]; up = za > zb
    if fx: x, ya, yb = e[i], e[j], e[j + 1]; P = [p(x, ya, zb), p(x, yb, zb), p(x, yb, za), p(x, ya, za)]
    else: y, xa, xb = e[j], e[i], e[i + 1]; P = [p(xb, y, zb), p(xa, y, zb), p(xa, y, za), p(xb, y, za)]
    quads(*P)
pad = np.full((1, N), DEEP)
a = np.vstack([pad, h]); b = np.vstack([h, pad]); wall(a, b, True)
a = np.hstack([pad.T, h]); b = np.hstack([h, pad.T]); wall(a, b, False)
s = S / 2; V.append(np.array([[[-s, -s, DEEP], [-s, s, DEEP], [s, s, DEEP], [s, -s, DEEP]]]))
# Small square pockets of trapped brine, lying in sheets as the crystal grew. Every real salt crystal has them.
for _ in range(34):
    x, y = R.uniform(-9, 9), R.uniform(-9, 9); z = h[int((x + s) / CELL), int((y + s) / CELL)] - R.uniform(.25, 1.6)
    for _ in range(R.randrange(10, 40)):
        a, b, r = x + R.gauss(0, 1.1), y + R.gauss(0, 1.1), R.choice([.02, .03, .03, .05, .05, .09, .16]); t = z + R.uniform(-.04, .04); u, w_ = r * R.uniform(.7, 1.6), r * R.uniform(.7, 1.6)
        i0, i1, j0, j1 = [int((v + s) / CELL) for v in (a - u - .06, a + u + .06, b - w_ - .06, b + w_ + .06)]
        if min(i0, j0) < 0 or max(i1, j1) >= N - 1 or h[i0:i1 + 1, j0:j1 + 1].min() < t + r + .06: continue
        A = np.array([[sx * u + a, sy * w_ + b, sz * r + t] for sx in (-1, 1) for sy in (-1, 1) for sz in (-1, 1)])
        V.append(A[np.array([[0, 2, 3, 1], [4, 5, 7, 6], [0, 1, 5, 4], [2, 6, 7, 3], [0, 4, 6, 2], [1, 3, 7, 5]])])  # inside out
V = np.concatenate(V).reshape(-1, 3); n = len(V) // 4
bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene
me = bpy.data.meshes.new("salt"); me.vertices.add(len(V)); me.vertices.foreach_set("co", V.ravel().astype("f4")); me.loops.add(len(V)); me.loops.foreach_set("vertex_index", np.arange(len(V), dtype="i4"))
me.polygons.add(n); me.polygons.foreach_set("loop_start", np.arange(n, dtype="i4") * 4); me.update(calc_edges=True)
ob = bpy.data.objects.new("salt", me); sc.collection.objects.link(ob)
# the salt: clear, a little frosted, cloudy in layers. Red, green and blue hold three strengths of the same dye.
mt = bpy.data.materials.new("salt"); mt.use_nodes = True; nt = mt.node_tree; nt.nodes.clear(); L = nt.links.new
def node(t, **k):
    o = nt.nodes.new(t)
    for a, v in k.items(): setattr(o, a, v) if hasattr(o, a) else o.inputs.__getitem__(a.replace("_", " ")).__setattr__("default_value", v)
    return o
outn = node("ShaderNodeOutputMaterial"); g = node("ShaderNodeBsdfGlass"); g.inputs["IOR"].default_value = 1.5; L(g.outputs[0], outn.inputs["Surface"])
tc = node("ShaderNodeTexCoord"); nz = node("ShaderNodeTexNoise"); nz.inputs["Scale"].default_value = .5; nz.inputs["Detail"].default_value = 5; L(tc.outputs["Object"], nz.inputs["Vector"])
mr = node("ShaderNodeMapRange"); mr.inputs["From Min"].default_value = .35; mr.inputs["From Max"].default_value = .7; mr.inputs["To Min"].default_value = .05; mr.inputs["To Max"].default_value = .27; L(nz.outputs[0], mr.inputs[0]); L(mr.outputs[0], g.inputs["Roughness"])
bv = node("ShaderNodeBevel"); bv.samples = 4; bv.inputs["Radius"].default_value = .035
nb = node("ShaderNodeTexNoise"); nb.inputs["Scale"].default_value = 3; nb.inputs["Detail"].default_value = 6; L(tc.outputs["Object"], nb.inputs["Vector"])
bu = node("ShaderNodeBump"); bu.inputs["Strength"].default_value = .03; bu.inputs["Distance"].default_value = .05; L(nb.outputs[0], bu.inputs["Height"]); L(bv.outputs[0], bu.inputs["Normal"]); L(bu.outputs[0], g.inputs["Normal"])
ab = node("ShaderNodeVolumeAbsorption"); ab.inputs["Color"].default_value = (.95, .72, 0, 1); ab.inputs["Density"].default_value = .32
vs = node("ShaderNodeVolumeScatter"); vs.inputs["Color"].default_value = (1, 1, 1, 1); vs.inputs["Density"].default_value = .18; vs.inputs["Anisotropy"].default_value = .35
ad = node("ShaderNodeAddShader"); L(ab.outputs[0], ad.inputs[0]); L(vs.outputs[0], ad.inputs[1]); L(ad.outputs[0], outn.inputs["Volume"]); me.materials.append(mt)
# light: a pale window high on the far side, a low one beneath, and very little else
def area(loc, at, size, sy, power):
    d = bpy.data.lights.new("l", "AREA"); d.shape = "RECTANGLE"; d.size = size; d.size_y = sy; d.energy = power; o = bpy.data.objects.new("l", d); sc.collection.objects.link(o); o.location = loc
    import mathutils; o.rotation_euler = (mathutils.Vector(at) - mathutils.Vector(loc)).to_track_quat("-Z", "Y").to_euler(); return o
area((-9, 24, 17), (0, 0, -3), 16, 9, 2500); area((6, 9, -19), (0, 1, -6), 12, 12, 9000)
w = bpy.data.worlds.new("w"); sc.world = w; w.use_nodes = True; w.node_tree.nodes["Background"].inputs[0].default_value = (1, 1, 1, 1); w.node_tree.nodes["Background"].inputs[1].default_value = .035
import mathutils
c = bpy.data.cameras.new("c"); co = bpy.data.objects.new("c", c); sc.collection.objects.link(co); sc.camera = co
loc = mathutils.Vector((2.5, -10.5, 13.5)); at = mathutils.Vector((-.3, -.6, -4)); co.location = loc; co.rotation_euler = (at - loc).to_track_quat("-Z", "Y").to_euler()
c.lens = 40; c.dof.use_dof = True; c.dof.focus_distance = (at - loc).length * 1.0; c.dof.aperture_fstop = .3
sc.render.engine = "CYCLES"; cy = sc.cycles; cy.device = "CPU"; cy.samples = SPP; cy.use_adaptive_sampling = False; cy.use_denoising = True; cy.denoiser = "OPENIMAGEDENOISE"
cy.max_bounces = 24; cy.transmission_bounces = 24; cy.glossy_bounces = 8; cy.volume_bounces = 6; cy.diffuse_bounces = 2; cy.sample_clamp_indirect = 6; cy.caustics_refractive = True
sc.render.resolution_x = W; sc.render.resolution_y = W * 5 // 8; sc.render.resolution_percentage = 100; sc.view_settings.view_transform = "Raw"
sc.render.image_settings.file_format = "OPEN_EXR"; sc.render.image_settings.color_depth = "32"; sc.render.filepath = out
if "blend" in sys.argv: bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath("salt.blend"))
bpy.ops.render.render(write_still=True)
im = bpy.data.images.load(out); a = np.empty(W * (W * 5 // 8) * 4, "f4"); im.pixels.foreach_get(a); np.save(out.replace(".exr", ".npy"), a.reshape(-1, W, 4)[::-1, :, :3])
