"""STEP (XCAF, colours) -> dict[(top_name, rgb)] -> (verts, faces) in mm."""
import sys, numpy as np
from OCP.STEPCAFControl import STEPCAFControl_Reader
from OCP.TDocStd import TDocStd_Document
from OCP.TCollection import TCollection_ExtendedString
from OCP.XCAFDoc import XCAFDoc_DocumentTool, XCAFDoc_ColorType
from OCP.collections import Sequence_TDF_Label as Seq
from OCP.TDF import TDF_Label
from OCP.TDataStd import TDataStd_Name
from OCP.Quantity import Quantity_ColorRGBA
from OCP.BRepMesh import BRepMesh_IncrementalMesh
from OCP.TopExp import TopExp_Explorer
from OCP.TopAbs import TopAbs_FACE, TopAbs_REVERSED
from OCP.TopoDS import TopoDS
from OCP.BRep import BRep_Tool
from OCP.TopLoc import TopLoc_Location

def load(path, lin=0.08, ang=0.5, depth=1):
    doc = TDocStd_Document(TCollection_ExtendedString("x"))
    r = STEPCAFControl_Reader(); r.SetColorMode(True); r.SetNameMode(True)
    r.ReadFile(path); r.Transfer(doc)
    st = XCAFDoc_DocumentTool.ShapeTool_s(doc.Main()); ct = XCAFDoc_DocumentTool.ColorTool_s(doc.Main())
    def name(l):
        n = TDataStd_Name()
        return n.Get().ToExtString() if l.FindAttribute(TDataStd_Name.GetID_s(), n) else ''
    def col(l):
        c = Quantity_ColorRGBA()
        for t in (XCAFDoc_ColorType.XCAFDoc_ColorSurf, XCAFDoc_ColorType.XCAFDoc_ColorGen):
            if ct.GetColor_s(l, t, c):
                q = c.GetRGB(); return (round(q.Red(), 3), round(q.Green(), 3), round(q.Blue(), 3))
        return None
    out = {}
    def emit(key, shape):
        BRepMesh_IncrementalMesh(shape, lin, False, ang, True)
        ex = TopExp_Explorer(shape, TopAbs_FACE)
        V, F = out.setdefault(key, ([], [])); 
        while ex.More():
            f = TopoDS.Face(ex.Current()); loc = TopLoc_Location()
            tri = BRep_Tool.Triangulation_s(f, loc)
            if tri is not None:
                tr = loc.Transformation(); base = sum(len(v) for v in V)
                pts = []
                for i in range(1, tri.NbNodes() + 1):
                    p = tri.Node(i).Transformed(tr); pts.append((p.X(), p.Y(), p.Z()))
                fs = []
                rev = f.Orientation() == TopAbs_REVERSED
                for i in range(1, tri.NbTriangles() + 1):
                    a, b, c = tri.Triangle(i).Get()
                    fs.append((a - 1 + base, c - 1 + base, b - 1 + base) if rev else (a - 1 + base, b - 1 + base, c - 1 + base))
                V.append(np.array(pts)); F.append(np.array(fs).reshape(-1, 3))
            ex.Next()
    def walk(l, loc, top, inherited, d):
        ref = l
        c = col(l) or inherited
        if st.IsReference_s(l):
            ref = TDF_Label(); st.GetReferredShape_s(l, ref)
            loc = loc.Multiplied(st.GetLocation_s(l)); c = col(l) or col(ref) or inherited
        nm = name(l) or name(ref)
        if d <= depth and nm: top = nm if d == depth or not top else top
        if d < depth and nm: top = nm
        comps = Seq(); st.GetComponents_s(ref, comps)
        if comps.Length():
            for i in range(1, comps.Length() + 1): walk(comps.Value(i), loc, top, c, d + 1)
            return
        subs = Seq(); st.GetSubShapes_s(ref, subs)
        shape = st.GetShape_s(ref).Moved(loc)
        subcols = {}
        for i in range(1, subs.Length() + 1):
            sc = col(subs.Value(i))
            if sc: subcols[st.GetShape_s(subs.Value(i)).Moved(loc)] = sc
        if not subcols:
            emit((top, c), shape); return
        # per-face colours
        from OCP.TopTools import TopTools_ShapeMapHasher
        done = []
        for s, sc in subcols.items():
            emit((top, sc), s); e = TopExp_Explorer(s, TopAbs_FACE)
            while e.More(): done.append(e.Current()); e.Next()
        e = TopExp_Explorer(shape, TopAbs_FACE)
        while e.More():
            f = e.Current()
            if not any(f.IsSame(x) for x in done): emit((top, c), f)
            e.Next()
    fs = Seq(); st.GetFreeShapes(fs)
    for i in range(1, fs.Length() + 1): walk(fs.Value(i), TopLoc_Location(), '', None, 0)
    res = {}
    for k, (V, F) in out.items():
        if V: res[k] = (np.vstack(V), np.vstack(F))
    return res

if __name__ == '__main__':
    r = load(sys.argv[1], depth=int(sys.argv[2]) if len(sys.argv) > 2 else 1)
    import collections
    agg = collections.Counter(); 
    for (n, c), (v, f) in r.items(): agg[(n, c)] += len(f)
    for k, n in sorted(agg.items(), key=lambda x: -x[1])[:80]: print(k, n, r[k][0].min(0).round(1), r[k][0].max(0).round(1))
    print(len(r), sum(agg.values()))
