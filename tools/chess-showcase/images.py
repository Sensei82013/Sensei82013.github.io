"""Copies the Chess repo's renders into showcase/img as WebP: white backgrounds cut out, sizes capped."""
import os, glob, json, numpy as np
from PIL import Image, ImageDraw, ImageFilter
Image.MAX_IMAGE_PIXELS = None
R = os.path.expanduser('~/repos/chess-src/'); B = R + 'Chess Board/'
O = os.path.expanduser('~/repos/Sensei82013-github-io/projects/chess/showcase/img/'); os.makedirs(O, exist_ok=True)
def save(im, name, w, q=80):
    if im.width > w: im = im.resize((w, round(im.height * w / im.width)), Image.LANCZOS)
    im.save(O + name + '.webp', quality=q, method=6)
def cut(im):                                            # white around the part -> transparent
    if im.mode == 'RGBA' and im.getextrema()[3][0] < 10: b = im.getchannel('A').point(lambda v: 255 * (v > 90)).getbbox(); return im.crop((max(0, b[0] - 12), max(0, b[1] - 12), b[2] + 12, b[3] + 12))
    im = im.convert('RGB'); W, H = im.size; a = np.asarray(im).min(2) > 250; m = Image.fromarray((a * 255).astype('uint8')).convert('L')
    for p in [(0, 0), (W - 1, 0), (0, H - 1), (W - 1, H - 1), (W // 2, 0), (W // 2, H - 1), (0, H // 2), (W - 1, H // 2)]:
        if m.getpixel(p) == 255: ImageDraw.floodfill(m, p, 128)
    bg = np.asarray(m) == 128
    if bg.mean() < .02: return im
    al = Image.fromarray(((~bg) * 255).astype('uint8')).filter(ImageFilter.MinFilter(3)).filter(ImageFilter.GaussianBlur(.7)); im = im.convert('RGBA'); im.putalpha(al); return im
if __name__ == '__main__':
    for f in glob.glob(B + 'CAD/Board/preview-*.png'): save(cut(Image.open(f)), 'base-' + os.path.basename(f)[8:-4], 1400)
    for f in glob.glob(B + 'CAD/Pieces/Pawn/preview-*.png'): save(cut(Image.open(f)), 'pawn-' + os.path.basename(f)[8:-4], 1300)
    for f in glob.glob(R + 'docs/renders/*.webp'):
        if not f.endswith('-preview.webp'): save(Image.open(f), os.path.basename(f)[:-5], 1500, 78)
    for s in ('top', 'bottom'): save(Image.open(B + f'PCBs/product/Link Post/Link Post-{s}.png'), 'link-' + s, 900)
    P = B + 'PCBs/concepts/Piece PCBAs - component style (parked)/_lineup/'
    for f in glob.glob(P + '[!l]*.png'): save(cut(Image.open(f)), 'part-' + os.path.basename(f)[:-4].lower().replace(' ', '-'), 1800 if 'lineup.png' in f else 700)
    save(Image.open(R + 'docs/images/original-2023-board.webp').convert('RGB'), 'original-2023', 1000)
    T = B + 'PCBs/test boards/NFC Test 2x2/NFC Test 2x2-'
    for s in ('top', 'bottom'): save(Image.open(T + s + '.png'), 'nfc-test-' + s, 1000)
    import pypdfium2
    for f in glob.glob(R + 'docs/schematics/*.pdf'):
        if 'whole' in f: continue                        # its first sheet only names the four quadrants
        d = pypdfium2.PdfDocument(f); im = d[0].render(scale=1800 / d[0].get_size()[0]).to_pil().convert('L'); save(im, 'sch-' + os.path.basename(f)[:-4].lower(), 1800, 60)
    d = pypdfium2.PdfDocument(R + 'docs/schematics/tile-A1-D4.pdf'); save(d[1].render(scale=1800 / d[1].get_size()[0]).to_pil().convert('L'), 'sch-reader', 1800, 60)
