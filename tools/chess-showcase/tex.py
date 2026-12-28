"""Layer plots -> one texture per tile side: R = silkscreen, G = copper, B = solder mask opening. 224 mm = 2048 px."""
import cairosvg, io, sys, re, numpy as np
from PIL import Image
Image.MAX_IMAGE_PIXELS = None
def ras(t, l):
    s = open(f'svg/{t}-{l}.svg').read(); w = float(re.search(r'width="([\d.]+)mm"', s)[1]); h = float(re.search(r'height="([\d.]+)mm"', s)[1])
    im = Image.open(io.BytesIO(cairosvg.svg2png(bytestring=s.encode(), output_width=round(w * 18.2857), output_height=round(h * 18.2857), background_color='white'))).convert('L')
    return 255 - np.asarray(im), w, h
for t in ['A1-D4', 'E1-H4', 'A5-D8', 'E5-H8']:
    e, w, h = ras(t, 'Edge.Cuts'); ys, xs = np.where(e > 128); X, Y = round((xs.min() + xs.max()) / 2) - 2048, round((ys.min() + ys.max()) / 2) - 2048; print(t, 'edge', np.ptp(xs) / 18.2857, np.ptp(ys) / 18.2857, w, h)
    for side, n in (('F', 'top'), ('B', 'bot')):
        ch = []; S = 2048 if n == 'top' or t == 'A1-D4' else 1024
        for l in ('Silkscreen', 'Cu', 'Mask'):
            a, w, h = ras(t, f'{side}.{l}'); a = np.pad(a, 40); ch.append(a[Y + 40:Y + 4136, X + 40:X + 4136])
        im = Image.fromarray(np.dstack(ch).astype('uint8')).resize((S, S), Image.LANCZOS)
        im.save(f'out/t{t[:2]}-{n}.png'); im.save(f'out/t{t[:2]}-{n}.webp', quality=58 if S == 2048 else 50, method=6, exact=True)
        print(t, n, round(w, 2), round(h, 2), len(open(f'out/t{t[:2]}-{n}.webp', 'rb').read()))
