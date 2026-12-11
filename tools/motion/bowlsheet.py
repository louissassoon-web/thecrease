# bowlsheet.py <in.json> <out.png>: each row of bowlsheet.cjs from behind and from the side, in the world, with the ground,
# the popping crease and the release point marked.
import json, sys
from PIL import Image, ImageDraw
D = json.load(open(sys.argv[1])); rows = D['rows']; ball = D['ball']
S, W, H = 120, 150, 300
n = max(len(r['frames']) for r in rows)
img = Image.new('RGB', (W * n + 20, (H * 2 + 30) * len(rows) + 10), 'white'); d = ImageDraw.Draw(img)
for r, row in enumerate(rows):
    y0 = r * (H * 2 + 30); d.text((6, y0 + 4), row['name'], fill='black')
    for view in (0, 1):
        base = y0 + 30 + view * H + H - 22
        d.line((0, base, img.width, base), fill=(190, 190, 190))
        for k, f in enumerate(row['frames']):
            cx = 10 + k * W + W / 2; root = f['root']; sign = -1 if f['arm'] == 'left' else 1
            def world(p): return (root['x'] + p['x'], p['y'], root['z'] + p['z'])
            def P(p):
                # About the figure's own root. From behind his right is on the right of the picture; from the side the batter is to the right.
                return (cx + (-p['x'] if view == 0 else -p['z']) * S, base - p['y'] * S)
            p = f['pts']
            def seg(a, b, col, w=3): d.line((*P(a), *P(b)), fill=col, width=w)
            # Green: the release point on the ground, where it lies from him. Grey, from the side: the popping crease.
            off = (root['x'] - ball['releaseX']) if view == 0 else (root['z'] - 18.4)
            if abs(off) * S < W / 2: d.line((cx + off * S, base - 4, cx + off * S, base + 7), fill=(0, 150, 0), width=2)
            if view == 1 and abs(root['z'] - 18.0976) * S < W / 2: px = cx + (root['z'] - 18.0976) * S; d.line((px, base - 3, px, base + 9), fill=(120, 120, 120), width=1)
            for i, col in ((0, (60, 110, 200)), (1, (210, 80, 60))):
                seg(p['hips'][i], p['knees'][i], col); seg(p['knees'][i], p['ankles'][i], col)
                seg(p['roots'][i], p['elbows'][i], col); seg(p['elbows'][i], p['wrists'][i], col)
            seg(p['pelvis'], p['shoulders'], (40, 40, 40)); seg(p['hips'][0], p['hips'][1], (40, 40, 40)); seg(p['roots'][0], p['roots'][1], (40, 40, 40))
            hx, hy = P(p['head']); d.ellipse((hx - 11, hy - 11, hx + 11, hy + 11), outline=(40, 40, 40), width=3)
            if view == 0: d.text((cx - 16, y0 + 18), f['label'], fill=(90, 90, 90))
        d.text((6, base + 8), 'from behind' if view == 0 else 'from the side (batter to the right)', fill=(120, 120, 120))
img.save(sys.argv[2]); print(img.size)
