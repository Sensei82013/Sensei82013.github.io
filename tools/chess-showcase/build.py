"""Chess showcase model: base, four tiles, link PCB, guide and pawn from the Chess repo's STEP files -> out/chess-raw.glb (mm, Y up)."""
import os, re, sys, collections, numpy as np, trimesh, shapely, shapely.geometry as sg
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'musical-flyback-showcase'))
import conv
from conv import (STEPCAFControl_Reader, TDocStd_Document, TCollection_ExtendedString, XCAFDoc_DocumentTool, Seq, TDF_Label, TDataStd_Name,
                  BRepMesh_IncrementalMesh, BRep_Tool, TopLoc_Location, TopoDS, TopExp_Explorer, TopAbs_FACE, TopAbs_REVERSED)
B = os.path.expanduser('~/repos/chess-src/Chess Board/')
groups = collections.defaultdict(lambda: collections.defaultdict(list)); MAT = {}
def add(g, m, v, f): groups[g][m].append((np.asarray(v, float), np.asarray(f, int)))
def cmat(c):
    c = c or (.5, .5, .5); n = 'c_%02x%02x%02x' % tuple(int(round(min(1, x) ** (1 / 2.2) * 255)) for x in c); MAT[n] = c; return n
def box(lo, hi): m = trimesh.creation.box(bounds=[lo, hi]); return m.vertices, m.faces
C = 243.0                                            # board centre in the base's own frame

# ---- base: four corner prints, and stand-in O-rings on the 64 posts
for q, (x, y) in dict(SW=(0, 0), SE=(C, 0), NW=(0, C), NE=(C, C)).items():
    for (v, f) in conv.load(B + f'CAD/Board/quad_{q}.step', .3, .6, 0).values(): add('base_' + q, 'print', v + [x - C, y - C, 0], f)
def ring(cx, cy, cut):
    ap = np.full(8, 17.25)
    if cut: ap[int(round((np.degrees(np.arctan2(-cy, -cx)) % 360) / 45))] = 9.6
    a = np.radians(np.arange(8) * 45); p = []
    for i in range(8):
        j = (i + 1) % 8; p.append(np.linalg.solve([[np.cos(a[i]), np.sin(a[i])], [np.cos(a[j]), np.sin(a[j])]], [ap[i], ap[j]]))
    p = np.array(p); path = []
    for i in range(8):                               # rounded corners
        pr, nx = p[i - 1], p[(i + 1) % 8]
        for w, o in ((.12, pr), (.02, pr), (.02, nx), (.12, nx)): path.append(p[i] * (1 - w) + o * w)
    path = np.array(path); n = len(path); k = 6; V = []; F = []
    for i in range(n):
        t = path[(i + 1) % n] - path[i - 1]; t /= np.linalg.norm(t); o = np.array([t[1], -t[0]])
        for s in range(k): th = 2 * np.pi * s / k; V.append([*(path[i] + o * np.cos(th)), 51.1 + np.sin(th)])
    for i in range(n):
        for s in range(k): a0, a1, b0, b1 = i * k + s, i * k + (s + 1) % k, (i + 1) % n * k + s, (i + 1) % n * k + (s + 1) % k; F += [[a0, b0, b1], [a0, b1, a1]]
    return np.array(V) + [cx, cy, 0], F
for i in range(8):
    for j in range(8):
        x, y = (i - 3.5) * 50, (j - 3.5) * 50
        add('ring_' + ('S' if y < 0 else 'N') + ('W' if x < 0 else 'E'), 'ring', *ring(x, y, abs(x) < 30 and abs(y) < 30))

# ---- 6 x 3 mm magnets, at the holes in the corner prints: seam faces (magx_, magy_), columns under L2-L5 and the centre post (magc_)
def disc(c, ax):
    m = trimesh.creation.cylinder(radius=2.95, height=3, sections=28); v = m.vertices
    return (v if ax == 2 else np.roll(v, ax + 1, 1)) + c, m.faces
for q, sx, sy in (('SW', -1, -1), ('SE', 1, -1), ('NW', -1, 1), ('NE', 1, 1)):
    for a, z in ((226.5, 14), (226.5, 36), (150, 4), (50, 4)):
        add('magx_' + q, 'magnet', *disc([sx * 1.7, sy * a, z], 0)); add('magy_' + q, 'magnet', *disc([sx * a, sy * 1.7, z], 1))
    for a in (50, 150):
        for b in (49.25, 149.25): add('magc_' + q, 'magnet', *disc([sx * a, sy * b, 48.2], 2))
    for z in (45.3, 48.3): add('magp_' + q, 'magnet', *disc([sx * 5.61, sy * 6.9, z], 2))

# ---- link PCB and its guide
for (n, c), (v, f) in conv.load(B + 'PCBs/product/Link Post/Link Post.step', .12, .9, 1).items():
    add('link', 'mask' if n.startswith('=>') else cmat(c), v + [-100, 100, 46.4], f)
for (v, f) in conv.load(B + 'CAD/Board/link_guide.step', .1, .5, 0).values(): add('guide', 'guide', v + [-11.8, -14.2, 47.9], f)

# ---- tiles: outline plate (faces take the layer textures), parts from the KiCad STEP; full detail on A1-D4, boxes elsewhere
for t, (x, y) in {'A1-D4': (-224, -224), 'E1-H4': (0, -224), 'A5-D8': (-224, 0), 'E5-H8': (0, 0)}.items():
    r = conv.load(B + f'PCBs/product/Tile {t}/Tile {t}.step', .15, 1.0, 1); k = 't' + t[:2]; o = np.array([x, y, 52.0])
    bk = next(q for q in r if q[0].startswith('=>')); bv, bf = r.pop(bk)
    m = trimesh.Trimesh(bv, bf); sec = m.section([0, 0, 1], [0, 0, .75]); p2, T = sec.to_2D(); poly = max(p2.polygons_full, key=lambda p: p.area)
    poly = shapely.affinity.translate(poly, T[0, 3], T[1, 3]) if np.allclose(T[:2, :2], np.eye(2)) else shapely.transform(poly, lambda q: (np.c_[q, np.zeros(len(q)), np.ones(len(q))] @ T.T)[:, :2])
    poly = sg.Polygon(poly.exterior, [i for i in poly.interiors if sg.Polygon(i).area > 10]).simplify(.02)
    print(t, 'outline', np.round(poly.bounds, 2), 'holes', len(poly.interiors))
    fv, ff = trimesh.creation.triangulate_polygon(poly, engine='earcut'); fv = np.c_[fv, np.zeros(len(fv))]
    if np.cross(fv[ff[0, 1]] - fv[ff[0, 0]], fv[ff[0, 2]] - fv[ff[0, 0]])[2] < 0: ff = ff[:, ::-1]
    add(k + '_top', 'face', fv + o + [0, 0, 1.6], ff); add(k + '_bot', 'face', fv + o, ff[:, ::-1])
    for rg in [poly.exterior, *poly.interiors]:      # edge walls
        c = np.array(rg.coords)[:-1]; n = len(c); V = np.r_[np.c_[c, np.zeros(n)], np.c_[c, np.full(n, 1.6)]]; i = np.arange(n); j = (i + 1) % n
        F = np.r_[np.c_[i, j, j + n], np.c_[i, j + n, i + n]]
        add(k + '_core', 'fr4', V + o, F if not sg.polygon.LinearRing(c).is_ccw or rg is not poly.exterior else F)
    if t == 'A1-D4':
        by = collections.defaultdict(list)
        for (n, c), (v, f) in r.items(): by[n].append((c, v, f))
        for n, q in by.items():
            g = k + {'LS1': '_spk', 'U10': '_esp'}.get(n, '_parts')
            a = np.vstack([v for _, v, _ in q]); lo, hi = a.min(0), a.max(0); d = hi - lo
            if n.rstrip('0123456789') in ('R', 'C', 'L', 'FB') and d[:2].max() < 1.8:      # chip passives: two tinned ends and a body
                ax = int(d[1] > d[0]); body = min(q, key=lambda e: sum(e[0] or (9,)))[0] if n[0] != 'C' else (.45, .33, .2); e = np.zeros(3); e[ax] = d[ax] * .25; s = np.full(3, .02); s[ax] = 0
                add(k + '_parts', cmat((.6, .6, .6)), *(lambda b: (b[0] + o, b[1]))(box(lo + s, hi - s))); add(k + '_parts', cmat(body), *(lambda b: (b[0] + o, b[1]))(box(lo + e, hi - e)))
            else:
                for c, v, f in q: add(g, cmat(c), v + o, f)
    else:
        by = collections.defaultdict(list)
        for (n, c), (v, f) in r.items(): by[n].append((np.ptp(v, 0).prod(), c, v.min(0), v.max(0)))
        for n, q in by.items():
            q.sort(key=lambda a: -a[0]); lo, hi = np.min([a[2] for a in q], 0), np.max([a[3] for a in q], 0); add(k + '_parts', cmat(q[0][1]), *[(a + o if i == 0 else a) for i, a in enumerate(box(lo, hi))])

# ---- pawn: named solids
doc = TDocStd_Document(TCollection_ExtendedString('x')); rd = STEPCAFControl_Reader(); rd.SetNameMode(True); rd.ReadFile(B + 'CAD/Pieces/Pawn/Pawn-Assembly.step'); rd.Transfer(doc)
st = XCAFDoc_DocumentTool.ShapeTool_s(doc.Main())
def name(l): n = TDataStd_Name(); return n.Get().ToExtString() if l.FindAttribute(TDataStd_Name.GetID_s(), n) else ''
PM = dict(Shell='shell', Chassis='chassis', Hub='hub', tyre='tyre', motor='steel', coil_pcb='pcbgreen', main_pcb='pcbgreen', ferrite='tyre', felt='felt', supercap='cap', coil_wires='steel', line_led='ledred', line_sensor='clear', screw='steel', Bumper='tyre', chips='chip')
def walk(l, loc, nm):
    ref = l
    if st.IsReference_s(l): ref = TDF_Label(); st.GetReferredShape_s(l, ref); loc = loc.Multiplied(st.GetLocation_s(l))
    nm = next((n for n in (name(l), name(ref)) if any(n.startswith(p) for p in PM)), nm); cs = Seq(); st.GetComponents_s(ref, cs)
    if cs.Length():
        for i in range(1, cs.Length() + 1): walk(cs.Value(i), loc, nm)
        return
    if not nm or nm.startswith(('main_pcb', 'chips', 'supercap')): return
    s = st.GetShape_s(ref).Moved(loc); BRepMesh_IncrementalMesh(s, .04, False, .3, True); ex = TopExp_Explorer(s, TopAbs_FACE)
    key = next(p for p in PM if nm.startswith(p)); side = '_r' if 'right' in nm else '_l' if 'left' in nm else ''
    while ex.More():
        f = TopoDS.Face(ex.Current()); L = TopLoc_Location(); tri = BRep_Tool.Triangulation_s(f, L); ex.Next()
        if tri is None: continue
        tr = L.Transformation(); v = [(lambda p: (p.X(), p.Y(), p.Z()))(tri.Node(i).Transformed(tr)) for i in range(1, tri.NbNodes() + 1)]
        ix = np.array([tri.Triangle(i).Get() for i in range(1, tri.NbTriangles() + 1)]) - 1
        add('p_' + key + side, PM[key], v, ix[:, [0, 2, 1]] if f.Orientation() == TopAbs_REVERSED else ix)
fs = Seq(); st.GetFreeShapes(fs)
for i in range(1, fs.Length() + 1): walk(fs.Value(i), TopLoc_Location(), '')

# the pawn's two boards get their layer textures (ptex.py): flat faces to pD_/pC_ top and bot, the rest stays as edges
def faces(k, g, v, f):
    v, f = np.asarray(v), np.asarray(f); n = np.cross(v[f[:, 1]] - v[f[:, 0]], v[f[:, 2]] - v[f[:, 0]]); n = n[:, 2] / np.maximum(np.linalg.norm(n, axis=1), 1e-12); z = v[f][:, :, 2].mean(1)
    top, bot = (n > .99) & (z > v[:, 2].max() - .02), (n < -.99) & (z < v[:, 2].min() + .02)
    for q, mt, m in ((k + '_top', 'face', top), (k + '_bot', 'face', bot), (g, 'fr4', ~(top | bot))): u, i = np.unique(f[m], return_inverse=True); add(q, mt, v[u], i.reshape(-1, 3))
v, f, b = [], [], 0
for a in groups['p_coil_pcb'].pop('pcbgreen'): v.append(a[0]); f.append(a[1] + b); b += len(a[0])
faces('pC', 'p_coil_pcb', np.vstack(v), np.vstack(f))

# the pawn STEP drops the drive board's placements: board from its own KiCad export (out/drive.step), underside at Z 12.7; parts from KiCad's library models, which keep their colours
PZ = 12.7
def lathe(p, n=64):
    p = np.array(p, float); a = np.arange(n) * 2 * np.pi / n; V = np.vstack([np.c_[r * np.cos(a), r * np.sin(a), np.full(n, z)] for r, z in p]); i = np.arange(n); j = (i + 1) % n
    return V, np.vstack([np.r_[np.c_[k * n + i, k * n + j, k * n + n + j], np.c_[k * n + i, k * n + n + j, k * n + n + i]] for k in range(len(p) - 1)])
v, f = max(conv.load('out/drive.step', .04, .6, 1).values(), key=lambda q: np.ptp(q[0][:, 0])); faces('pD', 'p_main_pcb', v + [-100, 100, PZ], f)
LIB = '/usr/share/kicad/3dmodels/'; ZT = PZ + v[:, 2].max()
for fp in re.split(r'\n\t\(footprint ', open(B + 'PCBs/product/Piece Drive/Piece Drive.kicad_pcb').read())[1:]:
    x, y, r = ([float(q) for q in re.search(r'\n\t\t\(at ([^)]*)\)', fp)[1].split()] + [0])[:3]; ref = re.search(r'"Reference" "([^"]*)"', fp)[1]; md = re.findall(r'\(model "\$\{KICAD\d*_3DMODEL_DIR\}/([^"]*)"', fp)
    c, s = np.cos(np.radians(r)), np.sin(np.radians(r)); place = lambda q: q @ np.array([[c, s, 0], [-s, c, 0], [0, 0, 1]]) + [x - 100, 100 - y, ZT]
    if ref == 'SC1' or fp.startswith('"') and 'layer "B.Cu"' in fp[:300]: continue
    PKG = dict(U7=(1.6, 1.6, .5, 2, .5, 2), U1=(4, 4, .55, 7, .5, 7), **{f'U{k}': (2, 2, .75, 4, .5, 0) for k in (3, 4, 5, 6)})      # no KiCad model: a body with its leads, from the data sheets' outlines
    if ref in PKG:
        w, h, t, ny, pt, nx = PKG[ref]; bv, bf = box([-w / 2, -h / 2, .02], [w / 2, h / 2, t]); add('p_chips', cmat((.019, .018, .018)), place(bv), bf); d = .03
        for sg_ in (-1, 1):
            for k in range(ny): e = (k - (ny - 1) / 2) * pt; bv, bf = box([sg_ * w / 2 - (.2 if sg_ > 0 else d), e - .12, 0], [sg_ * w / 2 + (d if sg_ > 0 else .2), e + .12, .2]); add('p_chips', cmat((.645, .638, .572)), place(bv), bf)
            for k in range(nx): e = (k - (nx - 1) / 2) * pt; bv, bf = box([e - .12, sg_ * h / 2 - (.2 if sg_ > 0 else d), 0], [e + .12, sg_ * h / 2 + (d if sg_ > 0 else .2), .2]); add('p_chips', cmat((.645, .638, .572)), place(bv), bf)
        dv, df = lathe([(.001, t + .01), (.18, t + .01)], 16); add('p_chips', cmat((.5, .5, .5)), place(dv + [-w / 2 + .45, h / 2 - .45, 0]), df[:, ::-1]); continue
    if not md or not os.path.exists(LIB + md[-1]): print('no model', ref, md); continue
    for (n, col), (q, t) in conv.load(LIB + md[-1], .02, .6, 0).items(): add('p_chips', cmat(col), place(q), t)

# 5 F supercapacitor, sizes from tools/make_robot_pawn.py: a rolled sleeve with a bare top
Z0, L = ZT + 1.5, 22.3
add('p_supercap', 'cap', *lathe([(4.3, Z0), (4.85, Z0 + .12), (5, Z0 + .5), (5, Z0 + 2), (4.72, Z0 + 2.5), (4.72, Z0 + 2.8), (5, Z0 + 3.3), (5, Z0 + L - .5), (4.85, Z0 + L - .1), (4.2, Z0 + L)]))
add('p_supercap', 'steel', *lathe([(4.2, Z0 + L), (4.1, Z0 + L - .3), (.001, Z0 + L - .3)])); add('p_supercap', 'tyre', *lathe([(.001, Z0 + .3), (4.3, Z0 + .3), (4.3, Z0)]))
for a in (0, np.pi / 2):                                  # vent score
    bv, bf = box([-2.6, -.12, Z0 + L - .32], [2.6, .12, Z0 + L - .27]); add('p_supercap', 'chip', bv @ np.array([[np.cos(a), np.sin(a), 0], [-np.sin(a), np.cos(a), 0], [0, 0, 1]]), bf)
for x in (-2.5, 2.5): add('p_supercap', 'steel', *(lambda q: (q[0] + [x, 0, 0], q[1]))(lathe([(.3, Z0 + .4), (.3, PZ - 1.2)], 12)))

sc = trimesh.Scene(); tot = 0
for g, mats in groups.items():
    for m, parts in mats.items():
        V, F, b = [], [], 0
        for v, f in parts: V.append(v); F.append(f + b); b += len(v)
        v = np.vstack(V)[:, [0, 2, 1]] * [1, 1, -1]; mesh = trimesh.Trimesh(v, np.vstack(F), process=False); mesh.merge_vertices(digits_vertex=3)
        if m != 'face': mesh = trimesh.graph.smooth_shade(mesh, angle=np.radians(35))
        _ = mesh.vertex_normals
        mesh.visual = trimesh.visual.TextureVisuals(material=trimesh.visual.material.PBRMaterial(name=m, baseColorFactor=[*MAT.get(m, (.5, .5, .5)), 1.0], metallicFactor=0.0, roughnessFactor=.6))
        sc.add_geometry(mesh, node_name=g + '__' + m, geom_name=g + '__' + m); tot += len(mesh.faces)
    a = np.vstack([v for ps in mats.values() for v, _ in ps]); print(g, sum(len(f) for ps in mats.values() for _, f in ps), a.min(0).round(1), a.max(0).round(1))
print('tris', tot); sc.export('out/chess-raw.glb', include_normals=True)
