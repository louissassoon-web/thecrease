"""Stick figures of an extracted cycle, from the side and from the front: sticks.py <cycle.json> <out.png>"""
import sys, json
from PIL import Image, ImageDraw
src, out = sys.argv[1], sys.argv[2]
c = json.load(open(src))['cycle']; K = len(c['pelvis'])
bones = [('pelvis','chest'),('chest','head'),('hipL','kneeL'),('kneeL','ankleL'),('ankleL','toeL'),('hipR','kneeR'),('kneeR','ankleR'),('ankleR','toeR'),('hipL','hipR'),('rootL','rootR'),('rootL','elbowL'),('elbowL','wristL'),('rootR','elbowR'),('elbowR','wristR')]
cols = 8; W, H = 150, 210; img = Image.new('RGB', (cols * W, 2 * H), 'white'); d = ImageDraw.Draw(img)
for n in range(cols):
    k = n * K // cols
    for row, (ax, sign) in enumerate([(2, 1), (0, 1)]):          # side view (forward to the right), then front view
        ox, oy = n * W + W // 2, row * H + H - 12; S = 100
        d.line([(n * W + 6, oy), (n * W + W - 6, oy)], fill=(190, 190, 190))
        for a, b in bones:
            left = a.endswith('L') or b.endswith('L'); col = (200, 60, 40) if left else (30, 70, 160) if (a.endswith('R') or b.endswith('R')) else (20, 20, 20)
            pa, pb = c[a][k], c[b][k]
            d.line([(ox + sign * pa[ax] * S, oy - pa[1] * S), (ox + sign * pb[ax] * S, oy - pb[1] * S)], fill=col, width=3)
        hx, hy = c['head'][k][ax], c['head'][k][1]; d.ellipse([ox + hx * S - 8, oy - hy * S - 16, ox + hx * S + 8, oy - hy * S], outline=(20, 20, 20), width=2)
img.save(out); print(img.size)
