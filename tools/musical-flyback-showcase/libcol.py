import os, glob, functools
from OCP.STEPCAFControl import STEPCAFControl_Reader
from OCP.TDocStd import TDocStd_Document
from OCP.TCollection import TCollection_ExtendedString
from OCP.XCAFDoc import XCAFDoc_DocumentTool, XCAFDoc_ColorType
from OCP.collections import Sequence_TDF_Label as Seq
from OCP.TDF import TDF_Label
from OCP.Quantity import Quantity_ColorRGBA
from OCP.TopExp import TopExp_Explorer
from OCP.TopAbs import TopAbs_FACE
from OCP.TopLoc import TopLoc_Location
DIRS = ['/usr/share/kicad/3dmodels', os.path.expanduser('~/repos/mf-build/board/Components')]
@functools.lru_cache(None)
def find(name):
    for d in DIRS:
        for p in glob.glob(os.path.join(glob.escape(d), '**', glob.escape(name) + '.st*p'), recursive=True): return p
@functools.lru_cache(None)
def face_colors(path):
    doc = TDocStd_Document(TCollection_ExtendedString("x"))
    r = STEPCAFControl_Reader(); r.SetColorMode(True); r.ReadFile(path); r.Transfer(doc)
    st = XCAFDoc_DocumentTool.ShapeTool_s(doc.Main()); ct = XCAFDoc_DocumentTool.ColorTool_s(doc.Main())
    def col(l):
        c = Quantity_ColorRGBA()
        for t in (XCAFDoc_ColorType.XCAFDoc_ColorSurf, XCAFDoc_ColorType.XCAFDoc_ColorGen):
            if ct.GetColor_s(l, t, c):
                q = c.GetRGB(); return (round(q.Red(), 3), round(q.Green(), 3), round(q.Blue(), 3))
    out = []
    def walk(l, inh):
        ref = l; c = col(l) or inh
        if st.IsReference_s(l):
            ref = TDF_Label(); st.GetReferredShape_s(l, ref); c = col(l) or col(ref) or inh
        comps = Seq(); st.GetComponents_s(ref, comps)
        if comps.Length():
            for i in range(1, comps.Length() + 1): walk(comps.Value(i), c)
            return
        shape = st.GetShape_s(ref); subs = Seq(); st.GetSubShapes_s(ref, subs); sc = []
        for i in range(1, subs.Length() + 1):
            k = col(subs.Value(i))
            if k: sc.append((st.GetShape_s(subs.Value(i)), k))
        e = TopExp_Explorer(shape, TopAbs_FACE)
        while e.More():
            f = e.Current(); k = c
            for s, kk in sc:
                if s.IsSame(f): k = kk; break
                e2 = TopExp_Explorer(s, TopAbs_FACE); hit = False
                while e2.More():
                    if e2.Current().IsSame(f): hit = True; break
                    e2.Next()
                if hit: k = kk; break
            out.append(k); e.Next()
    fs = Seq(); st.GetFreeShapes(fs)
    for i in range(1, fs.Length() + 1): walk(fs.Value(i), None)
    return out
if __name__ == '__main__':
    import sys, collections
    for n in sys.argv[1:]:
        p = find(n); fc = face_colors(p) if p else []
        print(n, p, len(fc), collections.Counter(fc).most_common(6))
