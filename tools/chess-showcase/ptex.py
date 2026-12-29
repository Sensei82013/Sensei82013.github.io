"""Layer plots of the pawn's two round boards -> out/pD-top.webp etc. Same packing as tex.py: R silkscreen, G copper, B mask opening. 32 mm = 1024 px, centred on the board outline, both sides seen from the top."""
import cairosvg, io, re, numpy as np
from PIL import Image
K = 1024 / 32
def ras(t, l):
    s = open(f'svg/{t}-{l}.svg').read(); w = float(re.search(r'width="([\d.]+)mm"', s)[1]); h = float(re.search(r'height="([\d.]+)mm"', s)[1])
    return 255 - np.asarray(Image.open(io.BytesIO(cairosvg.svg2png(bytestring=s.encode(), output_width=round(w * K * 2), output_height=round(h * K * 2), background_color='white'))).convert('L'))
for t, o in (('Piece-Drive', 'pD'), ('Piece-Coil', 'pC')):
    e = np.pad(ras(t, 'Edge.Cuts'), 1100); ys, xs = np.where(e > 128); X, Y = (xs.min() + xs.max()) // 2 - 1024, (ys.min() + ys.max()) // 2 - 1024
    print(t, 'size mm', np.ptp(xs) / K / 2, np.ptp(ys) / K / 2)
    for side, n in (('F', 'top'), ('B', 'bot')):
        im = Image.fromarray(np.dstack([np.pad(ras(t, f'{side}.{l}'), 1100)[Y:Y + 2048, X:X + 2048] for l in ('Silkscreen', 'Cu', 'Mask')]).astype('uint8')).resize((1024, 1024), Image.LANCZOS)
        im.save(f'out/{o}-{n}.png'); im.save(f'out/{o}-{n}.webp', quality=62, method=6, exact=True)
