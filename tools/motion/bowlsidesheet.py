# bowlsidesheet.py <in.json> <out.png>: bowlside.cjs's two bowlers drawn one over the other, in the plane of the side
# film's picture: grey, the joints measured from the film at the rig's size; colours, the rig seen by the same camera.
# Each tile is one moment; the mark on the ground is where the front ankle stays once planted, the post is the stumps.
import json, sys
from PIL import Image, ImageDraw
D = json.load(open(sys.argv[1])); rows = D['rows']; S, W, H, cols = 105, 330, 270, 4
want = [-.40, -.35, -.30, -.25, -.20, -.15, -.10, -.05, 0, .04, .08, .11]
pick = [min(rows, key=lambda r: abs(r['rig'] - t)) for t in want]
img = Image.new('RGB', (W * cols, H * ((len(pick) + cols - 1) // cols)), 'white'); d = ImageDraw.Draw(img)
for i, r in enumerate(pick):
    x0, y0 = (i % cols) * W, (i // cols) * H; base = y0 + H - 24; cx = x0 + W - 70
    P = lambda p: (cx + p[0] * S, base - (p[1] + .055) * S)
    d.line((x0, base, x0 + W, base), fill=(200, 200, 200)); d.line((cx, base - 3, cx, base + 6), fill=(0, 150, 0), width=2)
    sx = cx + D['stumps'] * S; d.line((sx, base, sx, base - .711 * S), fill=(205, 170, 90), width=3)
    def figure(j, cols_, w):
        seg = lambda a, b, c: (a in j and b in j) and d.line((*P(j[a]), *P(j[b])), fill=c, width=w)
        seg('pelvis', 'chest', cols_[2]); seg('backHip', 'backKnee', cols_[1]); seg('backKnee', 'backAnkle', cols_[1]); seg('frontHip', 'frontKnee', cols_[0]); seg('frontKnee', 'frontAnkle', cols_[0])
        seg('bowlShoulder', 'bowlElbow', cols_[1]); seg('bowlElbow', 'bowlWrist', cols_[1]); seg('leadShoulder', 'leadWrist', cols_[0]); seg('leadShoulder', 'bowlShoulder', cols_[2])
        if 'head' in j: hx, hy = P(j['head']); d.ellipse((hx - 9, hy - 9, hx + 9, hy + 9), outline=cols_[2], width=w)
    figure(r['seen'], [(150, 150, 150)] * 3, 6); figure(r['drawn'], [(60, 110, 200), (210, 80, 60), (30, 30, 30)], 2)
    d.text((x0 + 6, y0 + 4), '%+.2f s' % r['rig'], fill='black')
img.save(sys.argv[2]); print(img.size)
