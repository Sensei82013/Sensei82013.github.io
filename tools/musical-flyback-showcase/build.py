import os, sys, numpy as np, trimesh, collections, math
import conv, libcol
from OCP.TopExp import TopExp_Explorer
from OCP.TopAbs import TopAbs_FACE
T = os.path.expanduser('~/repos/Musical-Flyback/mechanical/tower/step/assembly-tower.step')
PCB_BOT = 5.6
groups = collections.defaultdict(lambda: collections.defaultdict(lambda: ([], [])))   # group -> material -> (V,F)
def add(group, mat, v, f):
    V, F = groups[group][mat]; base = sum(len(x) for x in V); V.append(np.asarray(v, float)); F.append(np.asarray(f) + base)
MAT = {}
def cmat(c):
    c = c or (0.5, 0.5, 0.5); n = 'c_%02x%02x%02x' % tuple(int(round(min(1, x) ** (1 / 2.2) * 255)) for x in c); MAT[n] = c; return n

# ---------------- tower (no colours in the STEP: material by group name)
tw = conv.load(T, lin=0.25, ang=0.35, depth=0)
ANG = [90.0 - 72.0 * k for k in range(5)]
PRINT = ['foot', 'bay', 'cage', 'pedestal', 'crown', 'spider_a', 'spider_b', 'arcpost_a', 'arcpost_b']
for (name, _), (v, f) in tw.items():
    kind, idx = name.rsplit('_', 1); idx = int(idx); v = v.copy()
    if kind in ('pcb', 'comp'): continue
    g, m = kind, kind
    if kind == 'fan': v[:, 2] -= 37.0
    if kind == 'print':
        g = PRINT[idx]; m = 'print'
        if idx == 5: v[:, 2] += 596.2
        if idx == 6: v[:, 2] += 778.2
    if kind == 'tungsten': v[:, 0] += 4.0 if idx == 0 else -4.0; g = 'rods'
    if kind == 'cap':
        a = math.radians(ANG[idx]); c, s = math.cos(a), math.sin(a)
        v[:, :2] = v[:, :2] @ np.array([[c, s], [-s, c]]); g = 'caps'
    if kind in ('ferrite', 'bobbin', 'copper', 'hvwire'): g = 'flyback'
    if kind in ('glass', 'electrode'): g = 'tubes'
    if kind == 'acrylic': g = 'spine'
    add(g, m, v, f)

# ---------------- board: kicad-cli STEP has no colours; take them face by face from the library models
import OCP
from OCP.STEPCAFControl import STEPCAFControl_Reader
bd = None
def board():
    from conv import TDocStd_Document, TCollection_ExtendedString, XCAFDoc_DocumentTool, Seq, TDF_Label, TDataStd_Name, BRepMesh_IncrementalMesh, BRep_Tool, TopLoc_Location, TopoDS, TopAbs_REVERSED
    doc = TDocStd_Document(TCollection_ExtendedString("x")); r = STEPCAFControl_Reader(); r.SetNameMode(True)
    r.ReadFile('out/board.step'); r.Transfer(doc); st = XCAFDoc_DocumentTool.ShapeTool_s(doc.Main())
    def name(l):
        n = TDataStd_Name(); return n.Get().ToExtString() if l.FindAttribute(TDataStd_Name.GetID_s(), n) else ''
    fs = Seq(); st.GetFreeShapes(fs); comps = Seq(); st.GetComponents_s(fs.Value(1), comps)
    miss = collections.Counter()
    for i in range(1, comps.Length() + 1):
        l = comps.Value(i); ref = TDF_Label(); st.GetReferredShape_s(l, ref); nm = name(ref)
        shape = st.GetShape_s(l)
        layer = nm.startswith('blue_')
        BRepMesh_IncrementalMesh(shape, 0.02 if layer else 0.06, False, 0.5, True)
        cols = None
        if not layer:
            p = libcol.find(nm); cols = libcol.face_colors(p) if p else None
        ex = TopExp_Explorer(shape, TopAbs_FACE); k = 0; faces = []
        while ex.More(): faces.append(TopoDS.Face(ex.Current())); ex.Next()
        if cols is not None and len(cols) != len(faces): miss[nm] += 1; cols = None
        if cols is None and not layer: miss['nocol ' + nm] += 1
        zs = []
        for k, f in enumerate(faces):
            loc = TopLoc_Location(); tri = BRep_Tool.Triangulation_s(f, loc)
            if tri is None: continue
            tr = loc.Transformation()
            v = np.array([(lambda p: (p.X(), p.Y(), p.Z()))(tri.Node(j).Transformed(tr)) for j in range(1, tri.NbNodes() + 1)])
            rev = f.Orientation() == TopAbs_REVERSED
            ff = np.array([(lambda a, b, c: (a - 1, c - 1, b - 1) if rev else (a - 1, b - 1, c - 1))(*tri.Triangle(j).Get()) for j in range(1, tri.NbTriangles() + 1)])
            top = v[:, 2].mean() > 0.8
            if layer:
                kind = nm[5:]
                if kind == 'PCB': g, m = 'pcb_core', 'fr4'
                elif kind == 'soldermask': g, m = ('pcb_mask_top' if top else 'pcb_mask_bot'), 'mask'; v[:, 2] += 0.02 if top else -0.02
                elif kind == 'silkscreen': g, m = ('pcb_mask_top' if top else 'pcb_mask_bot'), 'silk'; v[:, 2] += 0.04 if top else -0.04
                elif kind == 'copper': g, m = None, 'copper'
                else: g, m = None, 'gold'
                if g is None:   # copper / pads / vias: split per triangle by side; barrels stay with the core
                    cz = v[ff].mean(1)[:, 2]
                    for sel, gg in ((cz > 1.45, 'pcb_cu_top'), (cz < 0.1, 'pcb_cu_bot'), ((cz >= 0.1) & (cz <= 1.45), 'pcb_core')):
                        if sel.any(): w = v.copy(); w[:, 2] += PCB_BOT; add(gg, m, w, ff[sel])
                    continue
            else:
                zs.append(v[:, 2].mean()); g = None; m = cmat(cols[k] if cols else None)
            v[:, 2] += PCB_BOT
            if g: add(g, m, v, ff)
            else: faces[k] = (m, v, ff)
        if not layer:
            # part group: FETs hang under the board, the two big caps and the flyback connector are heroes
            g = 'fets' if nm.startswith('TO-2') and 'TO-263' not in nm else 'parts'
            for it in faces:
                if isinstance(it, tuple): add(g, *it)
    print('colour misses', dict(miss))
board()

# ---------------- export (metres, Y up)
sc = trimesh.Scene()
tot = 0
for g, mats in groups.items():
    for m, (V, F) in mats.items():
        v = np.vstack(V); f = np.vstack(F)
        mesh = trimesh.Trimesh(v, f, process=False); mesh.merge_vertices(digits_vertex=3) if False else None
        v = mesh.vertices[:, [0, 2, 1]] * [1, 1, -1] * 0.001
        mesh = trimesh.Trimesh(v, mesh.faces, process=False); mesh.merge_vertices(digits_vertex=6)
        mesh = trimesh.graph.smooth_shade(mesh, angle=np.radians(38)) if not g.startswith('pcb_') else mesh
        _ = mesh.vertex_normals
        col = MAT.get(m, (0.5, 0.5, 0.5))
        mesh.visual = trimesh.visual.TextureVisuals(material=trimesh.visual.material.PBRMaterial(name=m, baseColorFactor=[*col, 1.0], metallicFactor=0.0, roughnessFactor=0.6))
        sc.add_geometry(mesh, node_name=g + '__' + m, geom_name=g + '__' + m); tot += len(f)
        print(g, m, len(f), v.min(0).round(3), v.max(0).round(3))
print('tris', tot)
sc.export('out/tower-raw.glb', include_normals=True)
