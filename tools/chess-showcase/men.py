"""Round chessmen for the 3D view -> out/men.glb (mm, Y up). The pawn follows the outside of CAD/Pieces/Pawn/Pawn-Shell.step.
The other five are drawn here in its style on the same 31 mm base: the Chess repo has no CAD for their tops yet."""
import numpy as np, trimesh, shapely, fast_simplification
from scipy.interpolate import splprep, splev
from scipy.ndimage import distance_transform_edt, gaussian_filter
from skimage.measure import marching_cubes
SEG = 44
def lathe(p, n=SEG):
    p = [(0, p[0][1])] + [q for q in p if q[0] > 0] + [(0, p[-1][1])]
    return trimesh.creation.revolve(np.array(p, float), sections=n)
def arc(r, z, a0, a1, n=12, k=1.0): return [(max(r * np.cos(a), 0), z + k * r * np.sin(a)) for a in np.radians(np.linspace(a0, a1, n))]
def ease(p0, p1, n=8, pw=2.2): return [(p1[0] + (p0[0] - p1[0]) * (1 - t) ** pw, p0[1] + (p1[1] - p0[1]) * t) for t in np.linspace(0, 1, n)]
def collar(r, z, t=1.6, n=6): return [(r - t / 2 + x, z + t / 2 + y) for x, y in arc(t / 2, 0, -90, 90, n)]
def ball(r, c): m = trimesh.creation.icosphere(2, r); m.apply_translation(c); return m
def at(m, *c): m.apply_translation(c); return m
RING = lathe([(14.9, .55), (15.5, 1.1), (15.5, 3.6)])
BASE = [(15, 3.6), (15.5, 4.15), (15.5, 15.7)]
def body(neck, top, sh=24.5): return BASE + ease((14.9, 16.3), (neck + 1.1, sh), 9, 1.25) + ease((neck + 1.1, sh), (neck, top), 9)
join = lambda *m: trimesh.boolean.union(m, engine='manifold')
cut = lambda a, *b: trimesh.boolean.difference([a, *b], engine='manifold')

def pawn(): return lathe(BASE + [(9.8, 21.4), (7.9, 23.3), (7.17, 25.57), (6.8, 26.7), (6.8, 33.9), (9.4, 36.5), (9.4, 37.9), (6.8, 39.3)] + arc(8.4, 45.1, -40, 90, 20))
def rook():
    m = lathe(body(7.6, 41) + collar(9.8, 41.4) + [(8.4, 43.4), (10.8, 47.2), (11, 48), (11, 57), (10.5, 57.5), (7.3, 57.5), (7.3, 52.5)])
    return cut(m, *[at(trimesh.creation.box((30, 3.6, 8)), 0, 0, 57.8).apply_transform(trimesh.transformations.rotation_matrix(np.pi / 3 * i, (0, 0, 1))) for i in range(3)])
def bishop():
    head = [(8.3 * np.sin(np.pi * t ** .8) ** .72 * (1 - .12 * t) + .01, 47.4 + 19.5 * t) for t in np.linspace(.1, .985, 26)]
    m = lathe(body(6.4, 42) + collar(10, 42.4, 2) + collar(8, 44.6) + [(5.6, 46.6)] + head)
    slot = at(trimesh.creation.box((14, 30, 1.7)), 7.6, 0, 0); slot.apply_transform(trimesh.transformations.rotation_matrix(-np.radians(52), (0, 1, 0))); at(slot, -.6, 0, 55.5)
    return join(cut(m, slot), ball(2.3, (0, 0, 68)))
def queen():
    m = lathe(body(6.4, 51, 26) + collar(10.2, 51.4, 2.2) + collar(8.2, 53.8) + [(6.2, 55.6)] + ease((6.2, 56), (10.6, 69.5), 12, .55)[1:] + [(10.9, 71), (9.4, 71), (8.2, 67.6)] + [(8.2 * np.cos(a), 67.6 + 5.2 * np.sin(a)) for a in np.radians(np.linspace(10, 90, 10))])
    n = 9; bites = [at(trimesh.creation.cylinder(2.5, 12, sections=18).apply_transform(trimesh.transformations.rotation_matrix(np.pi / 2, (0, 1, 0))), 11, 0, 71.8).apply_transform(trimesh.transformations.rotation_matrix(2 * np.pi * i / n, (0, 0, 1))) for i in range(n)]
    dome = lathe([(8, 64), (8.2, 67.6)] + [(8.2 * np.cos(a), 67.6 + 5.2 * np.sin(a)) for a in np.radians(np.linspace(10, 90, 10))])
    return join(cut(m, *bites), dome, ball(2.7, (0, 0, 74.6)))
def king():
    m = lathe(body(6.6, 54, 26) + collar(10.4, 54.4, 2.2) + collar(8.4, 56.8) + [(6.4, 58.6)] + ease((6.4, 59), (9.6, 70.5), 10, .7)[1:] + [(9.9, 71.6), (9.3, 72.6)] + [(8.6 * np.cos(a), 72.6 + 4 * np.sin(a)) for a in np.radians(np.linspace(8, 90, 10))])
    p = shapely.unary_union([shapely.Polygon([(-1.1, 0), (1.1, 0), (2.2, 5.2), (-2.2, 5.2)]), shapely.Polygon([(-1.1, 0), (1.1, 0), (2.4, -6), (-2.4, -6)]), shapely.Polygon([(0, -1.1), (0, 1.1), (4.4, 2.2), (4.4, -2.2)]), shapely.Polygon([(0, -1.1), (0, 1.1), (-4.4, 2.2), (-4.4, -2.2)])]).buffer(.9).buffer(-.45)
    c = [trimesh.creation.extrude_polygon(p.buffer(-e), h) for e, h in ((0, 2.2), (.35, 2.9), (.8, 3.3))]
    for q in c: at(q, 0, 0, -q.extents[2] / 2); q.apply_transform(trimesh.transformations.rotation_matrix(np.pi / 2, (1, 0, 0))); at(q, 0, 0, 81)
    return join(m, *c)
def knight():
    pts = np.array([(9.4, 20), (9.6, 25), (8.6, 30), (5.4, 34.6), (3.2, 38.2), (4.4, 40), (8, 38.6), (11.2, 36), (13.6, 35.6), (15, 37.6), (15, 40.6), (13, 44.4), (10.2, 48.4), (7.6, 52.4), (5.6, 55.4), (4.6, 59), (3.2, 62.4), (1, 59), (-1.4, 56.6), (-6, 53.4), (-9.6, 47.4), (-11, 40), (-10.8, 32), (-10.4, 26), (-10.2, 20)])
    tck, _ = splprep(np.vstack([pts, pts[:1]]).T, s=1.2, per=True); sil = shapely.Polygon(np.array(splev(np.linspace(0, 1, 500), tck)).T)
    h = .4; xs, ys, zs = np.arange(-17, 18, h), np.arange(-13, 13.01, h), np.arange(14, 66, h)
    X, Z = np.meshgrid(xs, zs, indexing='ij'); ins = shapely.contains_xy(sil, X, Z); d = distance_transform_edt(ins) * h
    lerp = lambda v, a, b: np.interp(v, a, b)
    half = lerp(Z, [20, 30, 40, 50, 56, 62], [9.6, 8.2, 6.6, 5.6, 4.6, 3.4]); half = np.where((X > 5) & (Z > 33), np.minimum(half, lerp(X, [5, 9, 15], [6, 4.7, 4.1])), half)
    half = gaussian_filter(half, 4); R = lerp(Z, [20, 34, 50, 62], [7.5, 6.5, 5, 3]); t = np.clip(d / R, 0, 1); w = half * np.sqrt(np.clip(1 - (1 - t) ** 2, 0, 1))
    back = shapely.LineString(np.array([(1, 58), (-4.6, 53.4), (-8.4, 47), (-9.6, 40), (-9.4, 31), (-9, 24)])); P = shapely.points(X, Z); dm = shapely.distance(P, back); al = shapely.line_locate_point(back, P)
    w += np.where(ins, 1.5 * np.clip(1 - (dm / 4.6) ** 4, 0, 1) * (.62 + .38 * np.cos(al * 2 * np.pi / 4.6 + dm * .55)) * np.clip((Z - 23) / 5, 0, 1), 0)      # mane
    jaw = np.hypot((X - 4.6) / 4.6, (Z - 43.2) / 4.8); w += np.where(ins, .9 * np.clip(1 - jaw ** 2, 0, 1) ** .7, 0)                           # cheek
    Y = np.abs(ys)[None, :, None]; f = w[:, None, :] - Y; f = np.where(ins[:, None, :], f, np.minimum(f, -.4))
    XX, YY, ZZ = X[:, None, :], Y, Z[:, None, :]
    ear = (.55 + (ZZ - 56) * .28) - YY; f = np.where(ZZ > 56, np.minimum(f, -ear), f)                                                         # gap between the ears
    ey = np.sqrt((XX - 6.8) ** 2 + (ZZ - 48) ** 2 + (YY - 4.9) ** 2); f = np.maximum(f, 1.45 - ey)      # eye
    no = np.sqrt((XX - 13.2) ** 2 + (ZZ - 40.2) ** 2 + (YY - 4.2) ** 2); f = np.minimum(f, no - 1.1)                                          # nostril
    mo = np.abs((ZZ - 38.3) - (XX - 14) * .28); f = np.where((XX > 10) & (YY > 1), np.minimum(f, np.maximum(mo - .42, (w[:, None, :] - 1.1) - YY)), f)      # mouth
    f = gaussian_filter(f, .9); f[:, :, 0] = -1
    v, F, _, _ = marching_cubes(f, 0); v = v * h + [xs[0], ys[0], zs[0]]
    m = trimesh.Trimesh(v, F[:, ::-1]); m = max(m.split(only_watertight=False), key=lambda q: len(q.faces)); trimesh.smoothing.filter_taubin(m, iterations=12)
    vv, ff = fast_simplification.simplify(m.vertices.astype(np.float32), m.faces.astype(np.int32), target_count=5000); m = trimesh.Trimesh(vv, ff); m.fix_normals()
    plinth = lathe(BASE + ease((14.9, 16.3), (11.6, 19.6), 6, 1.3) + collar(12.4, 19.8, 1.8) + [(10, 21.8)])
    return join(plinth, m) if m.is_watertight else trimesh.util.concatenate([plinth, m])

if __name__ == '__main__':
    sc = trimesh.Scene()
    for k, fn in dict(P=pawn, R=rook, N=knight, B=bishop, Q=queen, K=king).items():
        for part, m in (('body', fn()), ('ring', RING.copy())):
            if k == 'N' and part == 'body': print('knight watertight', m.is_watertight)
            print(k, part, len(m.faces), m.bounds.round(1).tolist())
            m = trimesh.Trimesh(m.vertices[:, [0, 2, 1]] * [1, 1, -1], m.faces); m.fix_normals(); m = trimesh.graph.smooth_shade(m, angle=np.radians(38)); m.vertex_normals
            m.visual = trimesh.visual.TextureVisuals(material=trimesh.visual.material.PBRMaterial(name=part, baseColorFactor=[.9, .9, .9, 1.] if part == 'body' else [.03, .03, .03, 1.], metallicFactor=0., roughnessFactor=.45))
            sc.add_geometry(m, node_name=f'{k}_{part}', geom_name=f'{k}_{part}')
    sc.export('out/men.glb', include_normals=True)
